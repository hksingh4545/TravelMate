import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Card, Chip, PrimaryButton, SecondaryButton, StatusBadge, TextInput } from '@/components/ui/design-system';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { formatExpenseCurrency } from '@/data/travelData';
import type { TripMember } from '@/services/collaborationService';
import {
  cancelExpenseSettlement,
  createExpenseSettlement,
  ExpenseSettlement,
  fetchExpenseSettlementsForTrip,
  fetchExpensesForTrip,
  fetchTripSettlementPermissions,
  settleExpenseSettlement,
  TravelExpense,
} from '@/services/expenseService';
import {
  calculateTripBalanceSummary,
  parseSettlementAmountToCents,
  SettlementSuggestion,
  TripBalanceSummary,
} from '@/services/tripBalanceService';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  tripId: string;
  currencyCode: string;
  members: TripMember[];
};

type FinanceData = {
  expenses: TravelExpense[];
  settlements: ExpenseSettlement[];
  canManageSettlements: boolean;
};

type PaymentDraft = {
  fromUserId: string;
  toUserId: string;
  amount: string;
  reviewing: boolean;
};

type SettlementTransition = {
  settlementId: string;
  action: 'confirm' | 'cancel';
};

type Theme = ReturnType<typeof useTheme>;

function createStyles(theme: Theme) {
  return StyleSheet.create({
    section: {
      gap: Spacing.three,
    },
    sectionHeading: {
      gap: Spacing.one,
    },
    sectionSubtitle: {
      ...Typography.bodySmall,
      color: theme.textSecondary,
    },
    card: {
      gap: Spacing.three,
      padding: Spacing.three,
    },
    metricGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: Spacing.two,
    },
    metric: {
      backgroundColor: theme.backgroundSelected,
      borderRadius: Radii.control,
      flexBasis: '47%',
      flexGrow: 1,
      gap: Spacing.one,
      minWidth: 130,
      padding: Spacing.two,
    },
    metricLabel: {
      ...Typography.caption,
      color: theme.textSecondary,
    },
    metricValue: {
      ...Typography.label,
      color: theme.text,
    },
    memberList: {
      gap: Spacing.two,
    },
    memberRow: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderRadius: Radii.control,
      borderWidth: 1,
      gap: Spacing.two,
      padding: Spacing.three,
    },
    memberHeading: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: Spacing.two,
      justifyContent: 'space-between',
    },
    memberName: {
      ...Typography.label,
      color: theme.text,
      flex: 1,
    },
    balanceValue: {
      ...Typography.label,
      color: theme.text,
    },
    memberBreakdown: {
      ...Typography.caption,
      color: theme.textSecondary,
    },
    subheading: {
      ...Typography.label,
      color: theme.text,
    },
    itemList: {
      gap: Spacing.two,
    },
    settlementRow: {
      borderColor: theme.border,
      borderRadius: Radii.control,
      borderWidth: 1,
      gap: Spacing.two,
      padding: Spacing.three,
    },
    settlementHeading: {
      alignItems: 'center',
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: Spacing.two,
      justifyContent: 'space-between',
    },
    settlementNames: {
      ...Typography.label,
      color: theme.text,
      flex: 1,
      minWidth: 170,
    },
    detailText: {
      ...Typography.caption,
      color: theme.textSecondary,
    },
    actionRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: Spacing.two,
    },
    actionButton: {
      flexGrow: 1,
    },
    stateText: {
      ...Typography.bodySmall,
      color: theme.textSecondary,
    },
    errorText: {
      ...Typography.bodySmall,
      color: theme.danger,
    },
    permissionText: {
      ...Typography.caption,
      color: theme.textSecondary,
    },
    modalBackdrop: {
      alignItems: 'center',
      backgroundColor: theme.overlay,
      flex: 1,
      justifyContent: 'center',
      padding: Spacing.three,
    },
    modalCard: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderRadius: Radii.large,
      borderWidth: 1,
      gap: Spacing.three,
      maxHeight: '90%',
      maxWidth: 520,
      padding: Spacing.medium,
      width: '100%',
    },
    modalContent: {
      gap: Spacing.three,
      paddingBottom: Spacing.one,
    },
    modalTitle: {
      ...Typography.title,
      color: theme.text,
    },
    modalCopy: {
      ...Typography.bodySmall,
      color: theme.textSecondary,
    },
    selector: {
      gap: Spacing.two,
    },
    selectorOptions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: Spacing.two,
    },
    input: {
      marginBottom: 0,
    },
    reviewCard: {
      backgroundColor: theme.backgroundSelected,
      borderRadius: Radii.control,
      gap: Spacing.two,
      padding: Spacing.three,
    },
    reviewText: {
      ...Typography.bodySmall,
      color: theme.text,
    },
  });
}

function amountFromCents(cents: bigint, currencyCode: string): string {
  return formatExpenseCurrency(Number(cents) / 100, currencyCode);
}

function centsAsInput(cents: bigint): string {
  return `${cents / 100n}.${String(cents % 100n).padStart(2, '0')}`;
}

function displayDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Date unavailable'
    : date.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Trip finance details could not be loaded.';
}

export default function TripBalancesSection({
  tripId,
  currencyCode,
  members,
}: Props) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [financeData, setFinanceData] = useState<FinanceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [savingAction, setSavingAction] = useState<string | null>(null);
  const [paymentDraft, setPaymentDraft] = useState<PaymentDraft | null>(null);
  const [settlementTransition, setSettlementTransition] = useState<SettlementTransition | null>(null);
  const requestId = useRef(0);

  const reload = useCallback(async () => {
    const currentRequestId = ++requestId.current;
    setFinanceData(null);
    setLoadError(null);
    setActionError(null);
    setLoading(true);
    try {
      const [expenses, settlements, permissions] = await Promise.all([
        fetchExpensesForTrip(tripId),
        fetchExpenseSettlementsForTrip(tripId),
        fetchTripSettlementPermissions(tripId),
      ]);
      if (currentRequestId === requestId.current) {
        setFinanceData({
          expenses,
          settlements,
          canManageSettlements: permissions.canManageSettlements,
        });
      }
    } catch (error) {
      if (currentRequestId === requestId.current) setLoadError(errorMessage(error));
      throw error;
    } finally {
      if (currentRequestId === requestId.current) setLoading(false);
    }
  }, [tripId]);

  useFocusEffect(useCallback(() => {
    void reload().catch(() => undefined);
    return () => {
      requestId.current += 1;
    };
  }, [reload]));

  const balanceResult = useMemo(() => {
    if (!financeData) return null;
    try {
      return {
        summary: calculateTripBalanceSummary(
          financeData.expenses,
          financeData.settlements,
          members,
          currencyCode,
        ),
        error: null,
      };
    } catch (error) {
      return { summary: null, error: errorMessage(error) };
    }
  }, [currencyCode, financeData, members]);

  const summary: TripBalanceSummary | null = balanceResult?.summary ?? null;
  const canManageSettlements = financeData?.canManageSettlements === true;
  const activeDebtors = summary?.memberBalances.filter(
    (member) => member.isActiveMember && member.balanceCents < 0n,
  ) ?? [];
  const activeCreditors = summary?.memberBalances.filter(
    (member) => member.isActiveMember && member.balanceCents > 0n,
  ) ?? [];
  const memberById = useMemo(
    () => new Map(summary?.memberBalances.map((member) => [member.userId, member]) ?? []),
    [summary],
  );
  const formValidation = useMemo(() => {
    if (!paymentDraft || !summary) return 'Balance details are not ready.';
    if (paymentDraft.fromUserId === paymentDraft.toUserId) return 'Choose two different members.';
    const payer = memberById.get(paymentDraft.fromUserId);
    const recipient = memberById.get(paymentDraft.toUserId);
    if (!payer?.isActiveMember || !recipient?.isActiveMember) {
      return 'Both settlement participants must be active trip members.';
    }
    if (payer.balanceCents >= 0n || recipient.balanceCents <= 0n) {
      return 'Choose a member who owes and a member who is owed.';
    }
    const amountCents = parseSettlementAmountToCents(paymentDraft.amount);
    if (amountCents === null) return 'Enter a positive amount with no more than two decimal places.';
    const limit = -payer.balanceCents < recipient.balanceCents
      ? -payer.balanceCents
      : recipient.balanceCents;
    if (amountCents > limit) {
      return `The amount cannot exceed the remaining obligation of ${amountFromCents(limit, currencyCode)}.`;
    }
    return null;
  }, [currencyCode, memberById, paymentDraft, summary]);

  const openPaymentForm = (suggestion: SettlementSuggestion) => {
    if (!summary) return;
    const payer = memberById.get(suggestion.fromUserId);
    const recipient = memberById.get(suggestion.toUserId);
    if (!payer?.isActiveMember || !recipient?.isActiveMember) return;
    setActionError(null);
    setPaymentDraft({
      fromUserId: suggestion.fromUserId,
      toUserId: suggestion.toUserId,
      amount: centsAsInput(suggestion.amountCents),
      reviewing: false,
    });
  };

  const runSettlementAction = async (
    actionId: string,
    successLabel: string,
    operation: () => Promise<void>,
  ) => {
    if (savingAction) return;
    setSavingAction(actionId);
    setActionError(null);
    let completed = false;
    try {
      await operation();
      completed = true;
      setPaymentDraft(null);
      setSettlementTransition(null);
      await reload();
    } catch (error) {
      const message = errorMessage(error);
      setActionError(completed
        ? `${successLabel}, but the latest balances and history could not be loaded: ${message}`
        : message);
    } finally {
      setSavingAction(null);
    }
  };

  const createPayment = async () => {
    if (!paymentDraft || !summary || !canManageSettlements || formValidation) return;
    const amountCents = parseSettlementAmountToCents(paymentDraft.amount);
    if (amountCents === null) return;
    await runSettlementAction('create', 'Payment recorded', async () => {
      await createExpenseSettlement({
        tripId,
        fromUserId: paymentDraft.fromUserId,
        toUserId: paymentDraft.toUserId,
        amount: Number(amountCents) / 100,
        currencyCode,
      });
    });
  };

  const transitionSettlement = async () => {
    if (!settlementTransition || !canManageSettlements) return;
    const transition = settlementTransition;
    const isConfirm = transition.action === 'confirm';
    await runSettlementAction(
      `${transition.action}-${transition.settlementId}`,
      isConfirm ? 'Settlement confirmed' : 'Settlement cancelled',
      () => isConfirm
        ? settleExpenseSettlement(transition.settlementId)
        : cancelExpenseSettlement(transition.settlementId),
    );
  };

  const unavailableMessage = loadError ?? balanceResult?.error ?? null;

  return (
    <View style={styles.section}>
      <View style={styles.sectionHeading}>
        <Text accessibilityRole="header" style={[Typography.title, { color: theme.text }]}>
          Trip balances
        </Text>
        <Text style={styles.sectionSubtitle}>
          Remaining balances include pending and confirmed settlements; pending transfers are not counted as paid.
        </Text>
      </View>

      {loading ? (
        <Card style={styles.card}>
          <Text style={styles.stateText}>Loading current balances and settlement history…</Text>
        </Card>
      ) : unavailableMessage ? (
        <Card style={styles.card}>
          <Text accessibilityRole="alert" style={styles.errorText}>{unavailableMessage}</Text>
          <PrimaryButton title="Retry balances" onPress={() => void reload().catch(() => undefined)} />
        </Card>
      ) : summary ? (
        <>
          <Card style={styles.card}>
            <Text style={styles.subheading}>Overall trip spending</Text>
            <View style={styles.metricGrid}>
              <Metric label="Active expenses" value={amountFromCents(summary.totalExpenseCents, currencyCode)} styles={styles} />
              <Metric label="Paid for expenses" value={amountFromCents(summary.totalPaidCents, currencyCode)} styles={styles} />
              <Metric label="Confirmed transfers" value={amountFromCents(summary.settledCents, currencyCode)} styles={styles} />
              <Metric label="Pending transfers" value={amountFromCents(summary.pendingCents, currencyCode)} styles={styles} />
            </View>
          </Card>

          <Card style={styles.card}>
            <Text style={styles.subheading}>Member balances</Text>
            {summary.totalExpenseCents === 0n ? (
              <Text style={styles.stateText}>No active expenses yet. Add a trip expense to start tracking balances.</Text>
            ) : null}
            {summary.memberBalances.length === 0 ? (
              <Text style={styles.stateText}>No active trip members are available for this balance view.</Text>
            ) : (
              <View style={styles.memberList}>
                {summary.memberBalances.map((member) => (
                  <View key={member.userId} style={styles.memberRow}>
                    <View style={styles.memberHeading}>
                      <Text numberOfLines={2} style={styles.memberName}>{member.name}</Text>
                      {!member.isActiveMember ? <StatusBadge label="Former member" tone="neutral" /> : null}
                      <Text style={styles.balanceValue}>
                        {member.balanceCents > 0n
                          ? `Gets back ${amountFromCents(member.balanceCents, currencyCode)}`
                          : member.balanceCents < 0n
                            ? `Owes ${amountFromCents(-member.balanceCents, currencyCode)}`
                            : 'Settled'}
                      </Text>
                    </View>
                    <Text style={styles.memberBreakdown}>
                      Paid {amountFromCents(member.paidCents, currencyCode)} · Share {amountFromCents(member.shareCents, currencyCode)}
                    </Text>
                  </View>
                ))}
              </View>
            )}
            {members.length < 2 ? (
              <Text style={styles.stateText}>There are no other active trip members to settle with.</Text>
            ) : null}
          </Card>

          <Card style={styles.card}>
            <View style={styles.sectionHeading}>
              <Text style={styles.subheading}>Suggested transfers</Text>
              <Text style={styles.stateText}>Suggestions account for pending transfers and never exceed either member’s remaining balance.</Text>
            </View>
            {summary.suggestions.length === 0 ? (
              <Text style={styles.stateText}>No outstanding balances need a suggested transfer.</Text>
            ) : (
              <View style={styles.itemList}>
                {summary.suggestions.map((suggestion) => {
                  const payer = memberById.get(suggestion.fromUserId);
                  const recipient = memberById.get(suggestion.toUserId);
                  const canRecord = canManageSettlements
                    && payer?.isActiveMember === true
                    && recipient?.isActiveMember === true;
                  return (
                    <View key={`${suggestion.fromUserId}-${suggestion.toUserId}`} style={styles.settlementRow}>
                      <Text style={styles.settlementNames}>
                        {payer?.name ?? 'Unknown member'} owes {recipient?.name ?? 'Unknown member'}
                      </Text>
                      <Text style={[Typography.label, { color: theme.primary }]}>
                        {amountFromCents(suggestion.amountCents, currencyCode)}
                      </Text>
                      {canRecord ? (
                        <SecondaryButton
                          title="Record payment"
                          disabled={savingAction !== null}
                          onPress={() => openPaymentForm(suggestion)}
                        />
                      ) : !canManageSettlements ? (
                        <Text style={styles.permissionText}>Settlement-management permission is required to record this transfer.</Text>
                      ) : (
                        <Text style={styles.permissionText}>A settlement can only be recorded between active trip members.</Text>
                      )}
                    </View>
                  );
                })}
              </View>
            )}
            {financeData?.canManageSettlements === false ? (
              <Text style={styles.permissionText}>Your current trip permissions do not allow settlement management.</Text>
            ) : null}
          </Card>

          <Card style={styles.card}>
            <Text style={styles.subheading}>Settlement history</Text>
            {financeData?.settlements.length === 0 ? (
              <Text style={styles.stateText}>No settlements have been recorded for this trip.</Text>
            ) : (
              <View style={styles.itemList}>
                {[...(financeData?.settlements ?? [])]
                  .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
                  .map((settlement) => (
                    <SettlementHistoryRow
                      key={settlement.id}
                      settlement={settlement}
                      fromName={memberById.get(settlement.fromUserId)?.name ?? `Former member · ${settlement.fromUserId.slice(0, 8)}`}
                      toName={memberById.get(settlement.toUserId)?.name ?? `Former member · ${settlement.toUserId.slice(0, 8)}`}
                      canManage={canManageSettlements}
                      busy={savingAction !== null}
                      styles={styles}
                      onTransition={(action) => {
                        setActionError(null);
                        setSettlementTransition({ settlementId: settlement.id, action });
                      }}
                    />
                  ))}
              </View>
            )}
          </Card>

          <PrimaryButton title="Refresh balances" onPress={() => void reload().catch(() => undefined)} />
        </>
      ) : null}

      {!paymentDraft && !settlementTransition && actionError ? (
        <Text accessibilityRole="alert" style={styles.errorText}>{actionError}</Text>
      ) : null}

      <Modal
        transparent
        visible={paymentDraft !== null}
        animationType="fade"
        onRequestClose={() => {
          if (!savingAction) setPaymentDraft(null);
        }}
      >
        <View style={styles.modalBackdrop}>
          <ScrollView
            style={styles.modalCard}
            contentContainerStyle={styles.modalContent}
            keyboardShouldPersistTaps="handled"
          >
            <Text accessibilityRole="header" style={styles.modalTitle}>
              {paymentDraft?.reviewing ? 'Review payment' : 'Record a payment'}
            </Text>
            <Text style={styles.modalCopy}>
              This creates a pending settlement. It will not be marked paid until an authorized member confirms it.
            </Text>
            {paymentDraft?.reviewing ? (
              <View style={styles.reviewCard}>
                <Text style={styles.reviewText}>
                  {memberById.get(paymentDraft.fromUserId)?.name ?? 'Member'} will pay{' '}
                  {memberById.get(paymentDraft.toUserId)?.name ?? 'Member'}{' '}
                  {formatExpenseCurrency(Number(parseSettlementAmountToCents(paymentDraft.amount) ?? 0n) / 100, currencyCode)}.
                </Text>
                <Text style={styles.reviewText}>Both members are active, and the amount is within their current outstanding obligation.</Text>
              </View>
            ) : (
              <>
                <MemberSelector
                  label="Person paying"
                  members={activeDebtors}
                  selectedUserId={paymentDraft?.fromUserId ?? ''}
                  styles={styles}
                  onSelect={(userId) => setPaymentDraft((current) => current
                    ? { ...current, fromUserId: userId, reviewing: false }
                    : null)}
                />
                <MemberSelector
                  label="Person receiving"
                  members={activeCreditors}
                  selectedUserId={paymentDraft?.toUserId ?? ''}
                  styles={styles}
                  onSelect={(userId) => setPaymentDraft((current) => current
                    ? { ...current, toUserId: userId, reviewing: false }
                    : null)}
                />
                <TextInput
                  label={`Amount (${currencyCode})`}
                  value={paymentDraft?.amount ?? ''}
                  onChangeText={(amount) => setPaymentDraft((current) => current
                    ? { ...current, amount, reviewing: false }
                    : null)}
                  keyboardType="decimal-pad"
                  maxLength={13}
                  placeholder="0.00"
                  containerStyle={styles.input}
                  error={formValidation ?? undefined}
                />
              </>
            )}
            {actionError ? <Text accessibilityRole="alert" style={styles.errorText}>{actionError}</Text> : null}
            <View style={styles.actionRow}>
              <SecondaryButton
                title={paymentDraft?.reviewing ? 'Edit details' : 'Cancel'}
                disabled={savingAction !== null}
                onPress={() => paymentDraft?.reviewing
                  ? setPaymentDraft((current) => current ? { ...current, reviewing: false } : null)
                  : setPaymentDraft(null)}
                style={styles.actionButton}
              />
              {paymentDraft?.reviewing ? (
                <PrimaryButton
                  title="Create pending payment"
                  loading={savingAction === 'create'}
                  disabled={!canManageSettlements || formValidation !== null || savingAction !== null}
                  onPress={() => void createPayment()}
                  style={styles.actionButton}
                />
              ) : (
                <PrimaryButton
                  title="Review payment"
                  disabled={!canManageSettlements || formValidation !== null || savingAction !== null}
                  onPress={() => setPaymentDraft((current) => current ? { ...current, reviewing: true } : null)}
                  style={styles.actionButton}
                />
              )}
            </View>
          </ScrollView>
        </View>
      </Modal>

      <Modal
        transparent
        visible={settlementTransition !== null}
        animationType="fade"
        onRequestClose={() => {
          if (!savingAction) setSettlementTransition(null);
        }}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text accessibilityRole="header" style={styles.modalTitle}>
              {settlementTransition?.action === 'confirm' ? 'Confirm settlement?' : 'Cancel pending settlement?'}
            </Text>
            <Text style={styles.modalCopy}>
              {settlementTransition?.action === 'confirm'
                ? 'This confirms the pending payment as completed. The change is saved only after the server authorizes it.'
                : 'This cancels the pending settlement and returns the obligation to the trip balance.'}
            </Text>
            {actionError ? <Text accessibilityRole="alert" style={styles.errorText}>{actionError}</Text> : null}
            <View style={styles.actionRow}>
              <SecondaryButton
                title="Keep pending"
                disabled={savingAction !== null}
                onPress={() => setSettlementTransition(null)}
                style={styles.actionButton}
              />
              <PrimaryButton
                title={settlementTransition?.action === 'confirm' ? 'Confirm payment' : 'Cancel settlement'}
                tone={settlementTransition?.action === 'cancel' ? 'danger' : 'primary'}
                loading={savingAction === `${settlementTransition?.action}-${settlementTransition?.settlementId}`}
                disabled={!canManageSettlements || savingAction !== null}
                onPress={() => void transitionSettlement()}
                style={styles.actionButton}
              />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function Metric({
  label,
  value,
  styles,
}: {
  label: string;
  value: string;
  styles: ReturnType<typeof createStyles>;
}) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit style={styles.metricValue}>{value}</Text>
    </View>
  );
}

function MemberSelector({
  label,
  members,
  selectedUserId,
  styles,
  onSelect,
}: {
  label: string;
  members: TripBalanceSummary['memberBalances'];
  selectedUserId: string;
  styles: ReturnType<typeof createStyles>;
  onSelect: (userId: string) => void;
}) {
  return (
    <View style={styles.selector}>
      <Text style={styles.subheading}>{label}</Text>
      {members.length === 0 ? (
        <Text style={styles.stateText}>No active member currently has this balance.</Text>
      ) : (
        <View style={styles.selectorOptions}>
          {members.map((member) => (
            <Chip
              key={member.userId}
              label={member.name}
              selected={member.userId === selectedUserId}
              onPress={() => onSelect(member.userId)}
            />
          ))}
        </View>
      )}
    </View>
  );
}

function SettlementHistoryRow({
  settlement,
  fromName,
  toName,
  canManage,
  busy,
  styles,
  onTransition,
}: {
  settlement: ExpenseSettlement;
  fromName: string;
  toName: string;
  canManage: boolean;
  busy: boolean;
  styles: ReturnType<typeof createStyles>;
  onTransition: (action: 'confirm' | 'cancel') => void;
}) {
  const theme = useTheme();
  const tone = settlement.status === 'settled'
    ? 'success'
    : settlement.status === 'pending'
      ? 'warning'
      : 'neutral';

  return (
    <View style={styles.settlementRow}>
      <View style={styles.settlementHeading}>
        <Text style={styles.settlementNames}>From {fromName} to {toName}</Text>
        <StatusBadge label={settlement.status} tone={tone} />
      </View>
      <Text style={[Typography.label, { color: theme.text }]}>
        {formatExpenseCurrency(settlement.amount, settlement.currencyCode)}
      </Text>
      <Text style={styles.detailText}>Recorded {displayDate(settlement.createdAt)}</Text>
      {settlement.status === 'pending' ? (
        <>
          <Text style={styles.detailText}>Awaiting confirmation; not counted as a completed payment.</Text>
          {canManage ? (
            <View style={styles.actionRow}>
              <SecondaryButton
                title="Cancel pending"
                disabled={busy}
                onPress={() => onTransition('cancel')}
                style={styles.actionButton}
              />
              <PrimaryButton
                title="Confirm settlement"
                disabled={busy}
                onPress={() => onTransition('confirm')}
                style={styles.actionButton}
              />
            </View>
          ) : null}
        </>
      ) : settlement.status === 'settled' ? (
        <Text style={styles.detailText}>
          Confirmed {settlement.settledAt ? displayDate(settlement.settledAt) : 'date unavailable'}
        </Text>
      ) : (
        <Text style={styles.detailText}>
          Cancelled {settlement.cancelledAt ? displayDate(settlement.cancelledAt) : 'date unavailable'}
        </Text>
      )}
    </View>
  );
}
