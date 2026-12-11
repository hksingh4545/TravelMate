import { SymbolView } from 'expo-symbols';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInUp } from 'react-native-reanimated';

import { Chip, PrimaryButton, TextInput } from '@/components/ui/design-system';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { formatExpenseCurrency } from '@/data/travelData';
import type { TripMember } from '@/services/collaborationService';
import {
  calculateExpenseSplitPreview,
  expenseCategories,
  ExpenseCategory,
  ExpenseInput,
  ExpenseSplitInput,
  ExpenseSplitMethod,
  TravelExpense,
} from '@/services/expenseService';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  tripId: string;
  currencyCode: string;
  members: TripMember[];
  currentUserId: string | null;
  initialExpense?: TravelExpense;
  loading?: boolean;
  onSave: (input: ExpenseInput) => Promise<void>;
};

const splitMethods: { value: ExpenseSplitMethod; label: string; description: string }[] = [
  { value: 'equal', label: 'Equal', description: 'Split evenly among selected people.' },
  { value: 'custom', label: 'Custom', description: 'Enter the exact amount each person owes.' },
  { value: 'percentage', label: 'Percentage', description: 'Assign percentages that total 100%.' },
  { value: 'shares', label: 'Shares', description: 'Assign relative share units.' },
];

const categoryIconNames = {
  TRAVEL: { ios: 'airplane', android: 'flight', web: 'flight' },
  FOOD: { ios: 'fork.knife', android: 'restaurant', web: 'restaurant' },
  SIGHTSEEING: { ios: 'binoculars', android: 'travel_explore', web: 'travel_explore' },
  STAY: { ios: 'bed.double', android: 'hotel', web: 'hotel' },
  SHOPPING: { ios: 'bag', android: 'shopping_bag', web: 'shopping_bag' },
  TRANSPORT: { ios: 'bus', android: 'directions_bus', web: 'directions_bus' },
  OTHER: { ios: 'ellipsis.circle', android: 'more_horiz', web: 'more_horiz' },
} as const satisfies Record<ExpenseCategory, { ios: string; android: string; web: string }>;

const primaryCategories: ExpenseCategory[] = ['FOOD', 'STAY', 'TRAVEL', 'OTHER'];
const primaryCategorySet: ReadonlySet<ExpenseCategory> = new Set(primaryCategories);

export default function ExpenseSplitForm({
  tripId,
  currencyCode,
  members,
  currentUserId,
  initialExpense,
  loading = false,
  onSave,
}: Props) {
  const theme = useTheme();
  const [title, setTitle] = useState(initialExpense?.title ?? '');
  const [details] = useState(initialExpense?.details ?? '');
  const [notes, setNotes] = useState(initialExpense?.notes ?? '');
  const [notesExpanded, setNotesExpanded] = useState(Boolean(initialExpense?.notes));
  const [amount, setAmount] = useState(initialExpense ? String(initialExpense.amount) : '');
  const [expenseDate, setExpenseDate] = useState(
    initialExpense?.expenseDate ?? getLocalDateString(),
  );
  const [category, setCategory] = useState<ExpenseCategory>(initialExpense?.category ?? 'TRAVEL');
  const [payerId, setPayerId] = useState(
    initialExpense?.paidBy ?? members.find((member) => member.userId === currentUserId)?.userId ?? '',
  );
  const [method, setMethod] = useState<ExpenseSplitMethod>(initialExpense?.splitMethod ?? 'equal');
  const [selectedParticipantIds, setSelectedParticipantIds] = useState(
    () => new Set(initialExpense
      ? initialExpense.splits.map((split) => split.userId)
      : members.map((member) => member.userId)),
  );
  const [advancedExpanded, setAdvancedExpanded] = useState(
    () => initialExpense !== undefined && initialExpense.splitMethod !== 'equal',
  );
  const [payerExpanded, setPayerExpanded] = useState(false);
  const [participantsExpanded, setParticipantsExpanded] = useState(
    () => initialExpense !== undefined && initialExpense.splitMethod !== 'equal',
  );
  const [categoriesExpanded, setCategoriesExpanded] = useState(
    () => initialExpense !== undefined && !primaryCategorySet.has(initialExpense.category),
  );
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [customAmounts, setCustomAmounts] = useState<Record<string, string>>(() =>
    Object.fromEntries(initialExpense?.splits.map((split) => [split.userId, String(split.shareAmount)]) ?? []),
  );
  const [percentages, setPercentages] = useState<Record<string, string>>(() =>
    Object.fromEntries(initialExpense?.splits.map((split) => [
      split.userId,
      split.percentage === null ? '' : String(split.percentage),
    ]) ?? []),
  );
  const [shareUnits, setShareUnits] = useState<Record<string, string>>(() =>
    Object.fromEntries(initialExpense?.splits.map((split) => [
      split.userId,
      split.shares === null ? '' : String(split.shares),
    ]) ?? []),
  );

  const activeMemberIds = useMemo(() => new Set(members.map((member) => member.userId)), [members]);
  const selectedActiveMemberCount = members.filter((member) => selectedParticipantIds.has(member.userId)).length;
  const payer = members.find((member) => member.userId === payerId);
  const currencySymbol = useMemo(() => getCurrencySymbol(currencyCode), [currencyCode]);
  const inactiveSelectedIds = useMemo(
    () => [...selectedParticipantIds].filter((userId) => !activeMemberIds.has(userId)),
    [activeMemberIds, selectedParticipantIds],
  );
  const splitInputs = useMemo(
    () => [...selectedParticipantIds]
      .filter((userId) => activeMemberIds.has(userId))
      .map((userId) => {
        const input: ExpenseSplitInput = { userId };
        if (method === 'custom' && customAmounts[userId]?.trim()) {
          input.shareAmount = Number(customAmounts[userId]);
        } else if (method === 'percentage' && percentages[userId]?.trim()) {
          input.percentage = Number(percentages[userId]);
        } else if (method === 'shares' && shareUnits[userId]?.trim()) {
          input.shares = Number(shareUnits[userId]);
        }
        return input;
      }),
    [customAmounts, method, percentages, selectedParticipantIds, shareUnits, activeMemberIds],
  );

  const preview = useMemo(() => {
    if (!amount.trim()) return { values: [], error: 'Enter an expense amount to calculate shares.' };
    if (inactiveSelectedIds.length > 0) {
      return { values: [], error: 'Remove participants who are no longer active on this trip.' };
    }
    try {
      assertInputPrecision(amount, 2, 'Expense amount');
      for (const split of splitInputs) {
        const rawValue = method === 'custom'
          ? customAmounts[split.userId]
          : method === 'percentage'
            ? percentages[split.userId]
            : method === 'shares'
              ? shareUnits[split.userId]
              : undefined;
        if (rawValue?.trim()) {
          assertInputPrecision(
            rawValue,
            method === 'custom' ? 2 : 4,
            method === 'custom' ? 'Custom split amount' : method === 'percentage' ? 'Percentage' : 'Share units',
          );
        }
      }
      return {
        values: calculateExpenseSplitPreview(Number(amount), method, splitInputs),
        error: null,
      };
    } catch (error) {
      return {
        values: [],
        error: error instanceof Error ? error.message : 'Split details are invalid.',
      };
    }
  }, [amount, customAmounts, inactiveSelectedIds.length, method, percentages, shareUnits, splitInputs]);

  const validationError = !amount.trim()
    ? 'Enter an expense amount.'
    : !Number.isFinite(Number(amount)) || Number(amount) <= 0
      ? 'Enter an amount greater than zero.'
      : !title.trim()
        ? 'Enter an expense title.'
    : title.trim().length > 180
      ? 'Expense titles must be 180 characters or fewer.'
      : !isValidExpenseDate(expenseDate)
        ? 'Enter a valid expense date in YYYY-MM-DD format.'
        : !activeMemberIds.has(payerId)
          ? 'Choose an active trip member who paid.'
          : selectedActiveMemberCount === 0
            ? 'Choose at least one trip member to split this expense.'
            : preview.error;

  const updateParticipant = (userId: string, selected: boolean) => {
    setSelectedParticipantIds((current) => {
      const next = new Set(current);
      if (selected) next.add(userId);
      else next.delete(userId);
      return next;
    });
  };

  const handleSave = async () => {
    setSubmitAttempted(true);
    if (loading || validationError) return;
    await onSave({
      tripId,
      category,
      description: title.trim(),
      details: details.trim(),
      notes: notes.trim(),
      amount: Number(amount),
      expenseDate,
      currencyCode,
      paidBy: payerId,
      splitMethod: method,
      splits: splitInputs,
    });
  };

  const previewByUserId = new Map(preview.values.map((share) => [share.userId, share.shareAmount]));
  const splitValueLabel = method === 'custom' ? 'Amount' : method === 'percentage' ? 'Percent' : 'Shares';
  const participantSummary = selectedActiveMemberCount === members.length
    ? 'All active trip members'
    : `${selectedActiveMemberCount} ${selectedActiveMemberCount === 1 ? 'member' : 'members'} selected`;
  const additionalCategories = expenseCategories.filter((item) => !primaryCategorySet.has(item));
  const renderCategoryOption = (item: ExpenseCategory) => (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: category === item }}
      key={item}
      onPress={() => setCategory(item)}
      style={[
        styles.categoryOption,
        {
          backgroundColor: category === item ? theme.backgroundSelected : theme.surface,
          borderColor: category === item ? theme.primary : theme.border,
        },
      ]}
    >
      <ExpenseCategoryIcon category={item} color={category === item ? theme.primary : theme.textSecondary} />
      <Text
        numberOfLines={1}
        style={[
          Typography.caption,
          styles.categoryOptionLabel,
          { color: category === item ? theme.primary : theme.text },
        ]}
      >
        {formatCategoryLabel(item)}
      </Text>
    </Pressable>
  );

  return (
    <View style={styles.form}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <TextInput
          label={`Amount (${currencyCode})`}
          value={amount}
          onChangeText={setAmount}
          keyboardType="decimal-pad"
          placeholder="0.00"
          leadingElement={<Text style={[Typography.title, { color: theme.textSecondary }]}>{currencySymbol}</Text>}
          containerStyle={styles.input}
          style={styles.amountInput}
        />
        <TextInput
          label="Expense name"
          value={title}
          onChangeText={setTitle}
          placeholder="What was this expense for?"
          autoCapitalize="sentences"
          maxLength={180}
          containerStyle={styles.input}
        />

        <Text style={[Typography.label, styles.sectionLabel, { color: theme.text }]}>Category</Text>
        <View style={styles.categoryGrid}>{primaryCategories.map(renderCategoryOption)}</View>
        {categoriesExpanded ? (
          <Animated.View entering={FadeIn.duration(160)} style={styles.categoryGrid}>
            {additionalCategories.map(renderCategoryOption)}
          </Animated.View>
        ) : null}
        {additionalCategories.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: categoriesExpanded }}
            onPress={() => setCategoriesExpanded((expanded) => !expanded)}
            style={styles.subtleToggle}
          >
            <Text style={[Typography.caption, { color: theme.primary }]}>
              {categoriesExpanded
                ? 'Show fewer categories'
                : primaryCategorySet.has(category)
                  ? 'More categories'
                  : `${formatCategoryLabel(category)} selected · More categories`}
            </Text>
          </Pressable>
        ) : null}

        <View style={styles.selectorSection}>
          <Text style={[Typography.label, styles.sectionLabel, { color: theme.text }]}>Paid by</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: payerExpanded }}
            onPress={() => setPayerExpanded((expanded) => !expanded)}
            style={[styles.selector, { backgroundColor: theme.surface, borderColor: theme.border }]}
          >
            <View style={[styles.avatar, { backgroundColor: theme.backgroundSelected }]}>
              <Text style={[Typography.caption, { color: theme.primary }]}>
                {payer ? getInitials(payer.name) : '?'}
              </Text>
            </View>
            <Text numberOfLines={1} style={[Typography.bodySmall, styles.selectorText, { color: theme.text }]}>
              {payer ? memberLabel(payer, currentUserId) : 'Choose a payer'}
            </Text>
            <SymbolView
              name={{ ios: 'chevron.down', android: 'expand_more', web: 'expand_more' }}
              size={18}
              tintColor={theme.textSecondary}
            />
          </Pressable>
          {payerExpanded ? (
            <Animated.View entering={FadeIn.duration(160)} style={styles.expandedList}>
              {members.map((member) => {
                const selected = payerId === member.userId;
                return (
                  <Pressable
                    key={member.userId}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    onPress={() => {
                      setPayerId(member.userId);
                      setPayerExpanded(false);
                    }}
                    style={[
                      styles.memberChoice,
                      {
                        borderColor: selected ? theme.primary : theme.border,
                        backgroundColor: selected ? theme.backgroundSelected : theme.surface,
                      },
                    ]}
                  >
                    <View style={[styles.avatar, { backgroundColor: selected ? theme.primary : theme.backgroundSelected }]}>
                      <Text style={[Typography.caption, { color: selected ? theme.onPrimary : theme.primary }]}>
                        {getInitials(member.name)}
                      </Text>
                    </View>
                    <Text style={[Typography.bodySmall, styles.memberName, { color: theme.text }]}>
                      {memberLabel(member, currentUserId)}
                    </Text>
                    <Text style={[Typography.caption, { color: theme.textSecondary }]}>{formatRole(member.role)}</Text>
                  </Pressable>
                );
              })}
            </Animated.View>
          ) : null}
        </View>

        <View style={styles.selectorSection}>
          <Text style={[Typography.label, styles.sectionLabel, { color: theme.text }]}>Split between</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: participantsExpanded }}
            onPress={() => setParticipantsExpanded((expanded) => !expanded)}
            style={[styles.selector, { backgroundColor: theme.surface, borderColor: theme.border }]}
          >
            <SymbolView
              name={{ ios: 'person.2.fill', android: 'group', web: 'group' }}
              size={19}
              tintColor={theme.primary}
            />
            <Text numberOfLines={1} style={[Typography.bodySmall, styles.selectorText, { color: theme.text }]}>
              {participantSummary}
            </Text>
            <SymbolView
              name={{ ios: 'chevron.down', android: 'expand_more', web: 'expand_more' }}
              size={18}
              tintColor={theme.textSecondary}
            />
          </Pressable>
          {participantsExpanded ? (
            <Animated.View entering={FadeIn.duration(160)} style={styles.expandedList}>
              <Text style={[Typography.caption, styles.helperText, { color: theme.textSecondary }]}>
                Everyone starts included in an equal split. Excluded members receive no share.
              </Text>
              <View style={styles.memberList}>
                {members.map((member) => {
                  const selected = selectedParticipantIds.has(member.userId);
                  const shareAmount = previewByUserId.get(member.userId);
                  const inputValue = method === 'custom'
                    ? customAmounts[member.userId] ?? ''
                    : method === 'percentage'
                      ? percentages[member.userId] ?? ''
                      : shareUnits[member.userId] ?? '';
                  const setInputValue = method === 'custom'
                    ? (value: string) => setCustomAmounts((current) => ({ ...current, [member.userId]: value }))
                    : method === 'percentage'
                      ? (value: string) => setPercentages((current) => ({ ...current, [member.userId]: value }))
                      : (value: string) => setShareUnits((current) => ({ ...current, [member.userId]: value }));
                  return (
                    <View
                      key={member.userId}
                      style={[
                        styles.participantRow,
                        {
                          borderColor: selected ? theme.primary : theme.border,
                          backgroundColor: selected ? theme.backgroundSelected : theme.surface,
                        },
                      ]}
                    >
                      <Pressable
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: selected }}
                        onPress={() => updateParticipant(member.userId, !selected)}
                        style={styles.participantSelector}
                      >
                        <View style={[
                          styles.checkbox,
                          {
                            borderColor: selected ? theme.primary : theme.border,
                            backgroundColor: selected ? theme.primary : theme.surface,
                          },
                        ]}>
                          {selected ? <Text style={[Typography.caption, { color: theme.onPrimary }]}>✓</Text> : null}
                        </View>
                        <View style={styles.participantNameBlock}>
                          <Text style={[Typography.bodySmall, { color: theme.text }]}>
                            {memberLabel(member, currentUserId)}
                          </Text>
                          <Text style={[Typography.caption, { color: theme.textSecondary }]}>
                            {selected && shareAmount !== undefined
                              ? formatExpenseCurrency(shareAmount, currencyCode)
                              : selected ? 'Share not calculated' : formatExpenseCurrency(0, currencyCode)}
                          </Text>
                        </View>
                      </Pressable>
                      {advancedExpanded && selected && method !== 'equal' ? (
                        <TextInput
                          accessibilityLabel={`${splitValueLabel} for ${member.name}`}
                          value={inputValue}
                          onChangeText={setInputValue}
                          keyboardType="decimal-pad"
                          placeholder={method === 'custom' ? '0.00' : '0'}
                          containerStyle={styles.shareInput}
                        />
                      ) : null}
                    </View>
                  );
                })}
                {inactiveSelectedIds.map((userId) => (
                  <View
                    key={userId}
                    style={[styles.participantRow, { borderColor: theme.danger, backgroundColor: theme.dangerSurface }]}
                  >
                    <Pressable
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: true }}
                      onPress={() => updateParticipant(userId, false)}
                      style={styles.participantSelector}
                    >
                      <View style={[styles.checkbox, { borderColor: theme.danger, backgroundColor: theme.danger }]}>
                        <Text style={[Typography.caption, { color: theme.onDanger }]}>✓</Text>
                      </View>
                      <Text style={[Typography.bodySmall, styles.participantNameBlock, { color: theme.onDangerSurface }]}>
                        Inactive member · {userId.slice(0, 8)} · Remove
                      </Text>
                    </Pressable>
                  </View>
                ))}
              </View>
            </Animated.View>
          ) : null}
        </View>

        <View style={[styles.advancedPanel, { borderColor: theme.border, backgroundColor: theme.surface }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: advancedExpanded }}
            onPress={() => {
              const nextExpanded = !advancedExpanded;
              setAdvancedExpanded(nextExpanded);
              if (nextExpanded) setParticipantsExpanded(true);
            }}
            style={({ pressed }) => [styles.advancedToggle, pressed && styles.pressed]}
          >
            <Text style={[Typography.bodySmall, styles.advancedTitle, { color: theme.text }]}>
              Advanced Split Options
            </Text>
            <SymbolView
              name={{ ios: advancedExpanded ? 'chevron.up' : 'chevron.down', android: advancedExpanded ? 'expand_less' : 'expand_more', web: advancedExpanded ? 'expand_less' : 'expand_more' }}
              size={18}
              tintColor={theme.text}
            />
          </Pressable>
          {advancedExpanded ? (
            <Animated.View entering={FadeIn.duration(160)} style={styles.advancedContent}>
              <TextInput
                label="Date"
                value={expenseDate}
                onChangeText={setExpenseDate}
                placeholder="YYYY-MM-DD"
                autoCapitalize="none"
                containerStyle={styles.input}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: notesExpanded }}
                onPress={() => setNotesExpanded((expanded) => !expanded)}
                style={styles.optionalToggle}
              >
                <Text style={[Typography.bodySmall, { color: theme.textSecondary }]}>
                  {notes ? 'Edit notes' : 'Add notes (optional)'}
                </Text>
                <SymbolView
                  name={{ ios: notesExpanded ? 'minus' : 'plus', android: notesExpanded ? 'remove' : 'add', web: notesExpanded ? 'remove' : 'add' }}
                  size={16}
                  tintColor={theme.primary}
                />
              </Pressable>
              {notesExpanded ? (
                <Animated.View entering={FadeIn.duration(160)}>
                  <TextInput
                    label="Notes"
                    value={notes}
                    onChangeText={setNotes}
                    placeholder="Add a note about this expense"
                    autoCapitalize="sentences"
                    multiline
                    textAlignVertical="top"
                    containerStyle={styles.input}
                    style={styles.multilineInput}
                  />
                </Animated.View>
              ) : null}
              <View style={styles.methodPicker}>
                {splitMethods.map((item) => (
                  <Chip
                    key={item.value}
                    label={item.label}
                    selected={method === item.value}
                    onPress={() => setMethod(item.value)}
                    style={styles.methodChip}
                  />
                ))}
              </View>
              <Text style={[Typography.caption, { color: theme.textSecondary }]}>
                {method === 'shares'
                  ? 'Shares are relative portions: 2 shares means twice the amount of someone with 1 share.'
                  : splitMethods.find((item) => item.value === method)?.description}
              </Text>
              {method !== 'equal' ? (
                <Text style={[Typography.caption, { color: theme.textSecondary }]}>
                  Enter a value for each included person. The share amounts update as you edit.
                </Text>
              ) : null}
            </Animated.View>
          ) : null}
        </View>
      </ScrollView>

      <Animated.View entering={FadeInUp.duration(220)} style={[styles.stickyFooter, { backgroundColor: theme.background, borderTopColor: theme.border }]}>
        {submitAttempted && validationError ? (
          <Text accessibilityRole="alert" style={[Typography.caption, styles.validationMessage, { color: theme.danger }]}>
            {validationError}
          </Text>
        ) : null}
        <PrimaryButton
          title={initialExpense ? 'Update Expense' : 'Save Expense'}
          onPress={() => void handleSave()}
          disabled={loading}
          loading={loading}
          style={styles.formButton}
        />
      </Animated.View>
    </View>
  );
}

function isValidExpenseDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function getLocalDateString(): string {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function assertInputPrecision(value: string, precision: number, label: string): void {
  const match = /^(?:\d+(?:\.(\d*))?|\.(\d+))$/.exec(value.trim());
  if (!match) throw new Error(`${label} must be a non-negative number.`);
  const decimalPlaces = (match[1] ?? match[2] ?? '').length;
  if (decimalPlaces > precision) {
    throw new Error(`${label} supports at most ${precision} decimal places.`);
  }
}

function formatRole(role: TripMember['role']): string {
  return role.charAt(0).toUpperCase() + role.slice(1);
}

function formatCategoryLabel(category: string): string {
  return category
    .toLowerCase()
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function ExpenseCategoryIcon({ category, color }: { category: ExpenseCategory; color: string }) {
  return <SymbolView name={categoryIconNames[category]} size={20} tintColor={color} />;
}

function getCurrencySymbol(currencyCode: string): string {
  return new Intl.NumberFormat('en', { style: 'currency', currency: currencyCode })
    .formatToParts(0)
    .find((part) => part.type === 'currency')?.value ?? currencyCode;
}

function getInitials(name: string): string {
  return name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join('') || '?';
}

function memberLabel(member: TripMember, currentUserId: string | null): string {
  return member.userId === currentUserId ? 'You' : member.name;
}

const styles = StyleSheet.create({
  form: {
    flex: 1,
    minHeight: 0,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    alignSelf: 'center',
    gap: Spacing.one,
    maxWidth: 760,
    paddingHorizontal: Spacing.medium,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.three,
    width: '100%',
  },
  input: {
    marginTop: 0,
  },
  amountInput: {
    fontSize: 28,
    fontWeight: '700',
    lineHeight: 34,
  },
  multilineInput: {
    minHeight: 88,
  },
  sectionLabel: {
    marginTop: Spacing.two,
    marginBottom: Spacing.half,
  },
  categoryGrid: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  categoryOption: {
    alignItems: 'center',
    borderRadius: Radii.control,
    borderWidth: 1,
    gap: Spacing.one,
    flex: 1,
    justifyContent: 'center',
    minHeight: 52,
    minWidth: 0,
    paddingHorizontal: Spacing.one,
    paddingVertical: Spacing.one,
  },
  categoryOptionLabel: {
    textAlign: 'center',
  },
  subtleToggle: {
    alignSelf: 'flex-end',
    paddingVertical: Spacing.half,
  },
  optionalToggle: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 40,
    paddingHorizontal: Spacing.one,
  },
  selectorSection: {
    marginTop: 0,
  },
  selector: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    borderWidth: 1,
    borderRadius: Radii.pill,
    paddingHorizontal: Spacing.three,
  },
  selectorText: {
    flex: 1,
  },
  avatar: {
    width: 28,
    height: 28,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  expandedList: {
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
  memberList: {
    gap: Spacing.two,
  },
  memberChoice: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    borderWidth: 1,
    borderRadius: Radii.control,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.two,
  },
  memberName: {
    flex: 1,
  },
  helperText: {
    marginBottom: Spacing.one,
  },
  participantRow: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    borderWidth: 1,
    borderRadius: Radii.control,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
  },
  participantSelector: {
    flex: 1,
    minWidth: 0,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderWidth: 1,
    borderRadius: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  participantNameBlock: {
    flex: 1,
    minWidth: 0,
  },
  advancedPanel: {
    borderWidth: 1,
    borderRadius: Radii.control,
    marginTop: Spacing.two,
    paddingHorizontal: Spacing.three,
  },
  advancedToggle: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: Spacing.two,
    justifyContent: 'space-between',
    minHeight: 48,
  },
  advancedContent: {
    gap: Spacing.two,
    paddingBottom: Spacing.three,
    paddingTop: Spacing.one,
  },
  advancedTitle: {
    flex: 1,
  },
  methodPicker: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  methodChip: {
    marginBottom: Spacing.one,
  },
  shareInput: {
    width: 96,
  },
  validationMessage: {
    marginBottom: Spacing.two,
  },
  formButton: {
    marginTop: 0,
  },
  stickyFooter: {
    alignSelf: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    maxWidth: 760,
    paddingHorizontal: Spacing.medium,
    paddingTop: Spacing.one,
    paddingBottom: Spacing.one,
    width: '100%',
  },
  pressed: {
    opacity: 0.72,
  },
});
