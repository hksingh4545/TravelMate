import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { BottomTabBar, CategoryChip, ConfirmationModal, PrimaryButton, SecondaryButton } from '@/components/travel-ui';
import { useTravel } from '@/context/travel-context';
import { formatCurrency } from '@/data/travelData';
import { ExpenseCategory, expenseCategories } from '@/services/expenseService';

export default function BudgetScreen() {
  const params = useLocalSearchParams<{ tripId?: string }>();
  const { trips, expenses, expensesState, refreshExpenses, addExpense, updateExpense, deleteExpense } = useTravel();
  const trip = trips.find((item) => item.id === params.tripId) ?? (params.tripId ? undefined : trips[0]);
  const tripExpenses = trip ? expenses.filter((expense) => expense.tripId === trip.id) : [];
  const totalExpenses = tripExpenses.reduce((sum, item) => sum + item.amount, 0);
  const remainingBudget = trip ? trip.estimatedBudget - totalExpenses : 0;
  const [category, setCategory] = useState<ExpenseCategory>('TRAVEL');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [expenseToDelete, setExpenseToDelete] = useState<string | null>(null);

  if (!trip) {
    return (
      <View style={styles.screen}>
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.title}>Budget & Expenses</Text>
          <Text style={styles.infoText}>Create a trip before recording expenses.</Text>
          <PrimaryButton title="Create Trip" onPress={() => router.push('/create-trip' as any)} />
        </ScrollView>
        <BottomTabBar active="budget" />
      </View>
    );
  }

  const resetForm = () => {
    setEditingExpenseId(null);
    setDescription('');
    setAmount('');
    setCategory('TRAVEL');
  };

  const handleSaveExpense = async () => {
    setActionError(null);
    const parsedAmount = Number(amount);
    if (!description.trim() || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setActionError('Enter a description and an amount greater than zero.');
      return;
    }
    try {
      const input = {
        tripId: trip.id,
        category,
        description: description.trim(),
        amount: parsedAmount,
      };
      if (editingExpenseId) await updateExpense(editingExpenseId, input);
      else await addExpense({ ...input, expenseDate: new Date().toISOString().slice(0, 10) });
      resetForm();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Expense could not be saved.');
    }
  };

  const confirmDeleteExpense = async () => {
    if (!expenseToDelete) return;
    setActionError(null);
    try {
      await deleteExpense(expenseToDelete);
      setExpenseToDelete(null);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Expense could not be deleted.');
      setExpenseToDelete(null);
    }
  };

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Budget & Expenses</Text>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>Estimated budget</Text>
          <Text style={styles.summaryValue}>{formatCurrency(trip.estimatedBudget, trip.currency)}</Text>
          <Text style={styles.summaryLabel}>Total expenses</Text>
          <Text style={styles.summaryValue}>{formatCurrency(totalExpenses, trip.currency)}</Text>
          <Text style={styles.summaryLabel}>Remaining</Text>
          <Text style={styles.summaryValue}>{formatCurrency(remainingBudget, trip.currency)}</Text>
        </View>

        {expensesState.loading ? <Text style={styles.infoText}>Loading expenses…</Text> : null}
        {expensesState.error ? (
          <View style={styles.errorCard}>
            <Text accessibilityRole="alert" style={styles.errorText}>{expensesState.error}</Text>
            <PrimaryButton title="Retry" onPress={() => void refreshExpenses(trip.id).catch(() => undefined)} />
          </View>
        ) : null}
        {actionError ? <Text accessibilityRole="alert" style={styles.errorText}>{actionError}</Text> : null}
        <Text style={styles.sectionTitle}>By category</Text>
        {Object.entries(tripExpenses.reduce<Record<string, number>>((totals, item) => {
          totals[item.category] = (totals[item.category] ?? 0) + item.amount;
          return totals;
        }, {})).map(([expenseCategory, total]) => (
          <Text key={expenseCategory} style={styles.categorySummary}>
            {expenseCategory}: {formatCurrency(total, trip.currency)}
          </Text>
        ))}
        {tripExpenses.length === 0 && !expensesState.loading ? <Text style={styles.infoText}>No expenses recorded for this trip yet.</Text> : null}
        {tripExpenses.map((item) => (
          <View key={item.id} style={styles.expenseRow}>
            <View>
              <Text style={styles.expenseCategory}>{item.category}</Text>
              <Text style={styles.expenseText}>{item.description}</Text>
            </View>
            <View style={styles.expenseActions}>
              <Text style={styles.expenseAmount}>{formatCurrency(item.amount, trip.currency)}</Text>
              <Pressable onPress={() => {
                setEditingExpenseId(item.id);
                setCategory(item.category);
                setDescription(item.description);
                setAmount(String(item.amount));
              }}>
                <Text style={styles.actionText}>Edit</Text>
              </Pressable>
              <Pressable onPress={() => setExpenseToDelete(item.id)}>
                <Text style={styles.deleteText}>Delete</Text>
              </Pressable>
            </View>
          </View>
        ))}

        <Text style={styles.label}>{editingExpenseId ? 'Edit Expense' : 'Add Expense'}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {expenseCategories.map((item) => (
            <CategoryChip key={item} label={item} selected={category === item} onPress={() => setCategory(item)} />
          ))}
        </ScrollView>
        <Text style={styles.label}>Description</Text>
        <TextInput value={description} onChangeText={setDescription} style={styles.input} />
        <Text style={styles.label}>Amount</Text>
        <TextInput value={amount} onChangeText={setAmount} keyboardType="numeric" style={styles.input} />

        <PrimaryButton title={editingExpenseId ? 'Update Expense' : 'Save Expense'} onPress={() => void handleSaveExpense()} style={styles.button} />
        {editingExpenseId ? <SecondaryButton title="Cancel Edit" onPress={resetForm} style={styles.button} /> : null}
        <SecondaryButton title="Back" onPress={() => router.back()} style={styles.button} />
      </ScrollView>
      <BottomTabBar active="budget" />
      <ConfirmationModal
        visible={expenseToDelete !== null}
        title="Delete expense?"
        message="This expense will be permanently removed from the trip budget."
        primaryText="Delete"
        secondaryText="Cancel"
        onPrimary={() => void confirmDeleteExpense()}
        onSecondary={() => setExpenseToDelete(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 20, paddingBottom: 110 },
  title: { fontSize: 28, fontWeight: '700', color: '#101828', marginBottom: 18 },
  summaryCard: { backgroundColor: '#fff', borderRadius: 18, borderWidth: 1, borderColor: '#E5E7EB', padding: 18, marginBottom: 18 },
  summaryLabel: { fontSize: 12, color: '#667085', fontWeight: '700', marginTop: 8 },
  summaryValue: { fontSize: 22, color: '#155EEF', fontWeight: '700', marginTop: 6 },
  expenseRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#E5E7EB', padding: 14, marginBottom: 12 },
  expenseCategory: { fontWeight: '700', color: '#101828' },
  expenseText: { color: '#475467', marginTop: 4 },
  expenseAmount: { fontWeight: '700', color: '#155EEF' },
  label: { fontWeight: '700', color: '#475467', marginBottom: 8, marginTop: 12 },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, color: '#101828' },
  button: { marginTop: 16 },
  infoText: { color: '#667085', marginVertical: 12 },
  errorCard: { backgroundColor: '#FEF3F2', borderRadius: 16, padding: 14, marginBottom: 14 },
  errorText: { color: '#B42318', marginBottom: 10 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: '#101828', marginBottom: 8 },
  categorySummary: { color: '#475467', marginVertical: 3 },
  expenseActions: { alignItems: 'flex-end', gap: 5 },
  actionText: { color: '#155EEF', fontWeight: '600', fontSize: 12 },
  deleteText: { color: '#B42318', fontWeight: '600', fontSize: 12 },
});
