import { supabase } from '@/lib/supabase';
import { getAuthenticatedUserId } from '@/services/dataService';

export const expenseCategories = ['TRAVEL', 'FOOD', 'SIGHTSEEING', 'STAY', 'SHOPPING', 'TRANSPORT', 'OTHER'] as const;
export type ExpenseCategory = (typeof expenseCategories)[number];

export type ExpenseInput = {
  tripId: string;
  category: ExpenseCategory;
  description: string;
  amount: number;
  expenseDate?: string;
  notes?: string;
};

export type TravelExpense = {
  id: string;
  tripId: string;
  category: ExpenseCategory;
  description: string;
  amount: number;
  expenseDate: string;
  notes: string;
};

type ExpenseRow = {
  id: string;
  trip_id: string;
  category: ExpenseCategory;
  description: string;
  amount: string | number;
  expense_date: string;
  notes: string;
};

export type ExpenseTotals = {
  total: number;
  byCategory: Record<string, number>;
};

function mapExpense(row: ExpenseRow): TravelExpense {
  return {
    id: row.id,
    tripId: row.trip_id,
    category: row.category,
    description: row.description,
    amount: Number(row.amount),
    expenseDate: row.expense_date,
    notes: row.notes,
  };
}

function toExpenseRow(input: Partial<ExpenseInput>) {
  return {
    ...(input.tripId !== undefined && { trip_id: input.tripId }),
    ...(input.category !== undefined && { category: input.category }),
    ...(input.description !== undefined && { description: input.description.trim() }),
    ...(input.amount !== undefined && { amount: input.amount }),
    ...(input.expenseDate !== undefined && { expense_date: input.expenseDate }),
    ...(input.notes !== undefined && { notes: input.notes.trim() }),
  };
}

const expenseColumns = 'id, trip_id, category, description, amount, expense_date, notes';

export async function fetchExpensesForTrip(tripId: string): Promise<TravelExpense[]> {
  await getAuthenticatedUserId();
  const { data, error } = await supabase
    .from('expenses')
    .select(expenseColumns)
    .eq('trip_id', tripId)
    .order('expense_date', { ascending: false });

  if (error) throw error;
  return (data as ExpenseRow[]).map(mapExpense);
}

export async function addExpense(input: ExpenseInput): Promise<TravelExpense> {
  await getAuthenticatedUserId();
  const { data, error } = await supabase
    .from('expenses')
    .insert(toExpenseRow(input))
    .select(expenseColumns)
    .single();

  if (error) throw error;
  return mapExpense(data as ExpenseRow);
}

export async function updateExpense(expenseId: string, input: Partial<ExpenseInput>): Promise<TravelExpense> {
  await getAuthenticatedUserId();
  const { data, error } = await supabase
    .from('expenses')
    .update(toExpenseRow(input))
    .eq('id', expenseId)
    .select(expenseColumns)
    .single();

  if (error) throw error;
  return mapExpense(data as ExpenseRow);
}

export async function deleteExpense(expenseId: string): Promise<void> {
  await getAuthenticatedUserId();
  const { data, error } = await supabase.from('expenses').delete().eq('id', expenseId).select('id').maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('Expense was not found or you do not have permission to delete it.');
}

export function calculateExpenseTotals(expenses: TravelExpense[]): ExpenseTotals {
  return expenses.reduce<ExpenseTotals>(
    (totals, expense) => {
      totals.total += expense.amount;
      totals.byCategory[expense.category] = (totals.byCategory[expense.category] ?? 0) + expense.amount;
      return totals;
    },
    { total: 0, byCategory: {} },
  );
}
