import { supabase } from '@/lib/supabase';
import { getAuthenticatedUserId } from '@/services/dataService';

export const expenseCategories = ['TRAVEL', 'FOOD', 'SIGHTSEEING', 'STAY', 'SHOPPING', 'TRANSPORT', 'OTHER'] as const;
export type ExpenseCategory = (typeof expenseCategories)[number];
export type ExpenseSplitMethod = 'equal' | 'custom' | 'percentage' | 'shares';
export type ExpenseStatus = 'active' | 'voided';
export type SettlementStatus = 'pending' | 'settled' | 'cancelled';

export type TripExpensePermissions = {
  canAddExpenses: boolean;
  canEditExpenses: boolean;
  canDeleteExpenses: boolean;
};

export type TripSettlementPermissions = {
  canManageSettlements: boolean;
};

export type ExpenseSplitInput = {
  userId: string;
  shareAmount?: number;
  percentage?: number;
  shares?: number;
};

export type ExpenseSplit = {
  id: string;
  userId: string;
  shareAmount: number;
  percentage: number | null;
  shares: number | null;
};

export type ExpenseSplitPreview = {
  userId: string;
  shareAmount: number;
};

export type ExpenseInput = {
  tripId: string;
  category: ExpenseCategory;
  description: string;
  amount: number;
  expenseDate?: string;
  notes?: string;
  details?: string;
  currencyCode?: string;
  paidBy?: string;
  splitMethod?: ExpenseSplitMethod;
  splits?: ExpenseSplitInput[];
};

export type TravelExpense = {
  id: string;
  tripId: string;
  title: string;
  description: string;
  details: string;
  category: ExpenseCategory;
  amount: number;
  currencyCode: string;
  paidBy: string;
  createdBy: string;
  expenseDate: string;
  notes: string;
  splitMethod: ExpenseSplitMethod;
  splits: ExpenseSplit[];
  status: ExpenseStatus;
  voidedBy: string | null;
  voidedAt: string | null;
  voidReason: string | null;
};

export type ExpenseSettlementInput = {
  tripId: string;
  fromUserId: string;
  toUserId: string;
  amount: number;
  currencyCode: string;
};

export type ExpenseSettlement = {
  id: string;
  tripId: string;
  fromUserId: string;
  toUserId: string;
  amount: number;
  currencyCode: string;
  status: SettlementStatus;
  createdBy: string;
  settledAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
};

type ExpenseRow = {
  id: string;
  trip_id: string;
  title: string;
  description: string;
  amount: string | number;
  currency_code: string;
  paid_by: string;
  created_by: string;
  category: ExpenseCategory;
  expense_date: string;
  notes: string;
  split_method: ExpenseSplitMethod;
  status: ExpenseStatus;
  voided_by: string | null;
  voided_at: string | null;
  void_reason: string | null;
};

type ExpenseSplitRow = {
  id: string;
  expense_id: string;
  user_id: string;
  share_amount: string | number;
  percentage: string | number | null;
  shares: string | number | null;
};

type SettlementRow = {
  id: string;
  trip_id: string;
  from_user_id: string;
  to_user_id: string;
  amount: string | number;
  currency_code: string;
  status: SettlementStatus;
  created_by: string;
  settled_at: string | null;
  cancelled_at: string | null;
  created_at: string;
};

export type ExpenseTotals = {
  total: number;
  byCategory: Record<string, number>;
};

const expenseColumns =
  'id, trip_id, title, description, amount, currency_code, paid_by, created_by, category, expense_date, notes, split_method, status, voided_by, voided_at, void_reason';
const settlementColumns =
  'id, trip_id, from_user_id, to_user_id, amount, currency_code, status, created_by, settled_at, cancelled_at, created_at';

function mapExpenseSplit(row: ExpenseSplitRow): ExpenseSplit {
  return {
    id: row.id,
    userId: row.user_id,
    shareAmount: Number(row.share_amount),
    percentage: row.percentage === null ? null : Number(row.percentage),
    shares: row.shares === null ? null : Number(row.shares),
  };
}

function mapExpense(row: ExpenseRow, splits: ExpenseSplitRow[]): TravelExpense {
  return {
    id: row.id,
    tripId: row.trip_id,
    title: row.title,
    description: row.title,
    details: row.description,
    category: row.category,
    amount: Number(row.amount),
    currencyCode: row.currency_code,
    paidBy: row.paid_by,
    createdBy: row.created_by,
    expenseDate: row.expense_date,
    notes: row.notes,
    splitMethod: row.split_method,
    splits: splits.map(mapExpenseSplit),
    status: row.status,
    voidedBy: row.voided_by,
    voidedAt: row.voided_at,
    voidReason: row.void_reason,
  };
}

function mapSettlement(row: SettlementRow): ExpenseSettlement {
  return {
    id: row.id,
    tripId: row.trip_id,
    fromUserId: row.from_user_id,
    toUserId: row.to_user_id,
    amount: Number(row.amount),
    currencyCode: row.currency_code,
    status: row.status,
    createdBy: row.created_by,
    settledAt: row.settled_at,
    cancelledAt: row.cancelled_at,
    createdAt: row.created_at,
  };
}

function toSplitPayload(method: ExpenseSplitMethod, splits: ExpenseSplitInput[]) {
  return splits.map((split) => {
    if (!split.userId) throw new Error('Every expense split must identify a participant.');
    if (method === 'equal') return { user_id: split.userId };
    if (method === 'custom') {
      if (split.shareAmount === undefined) {
        throw new Error('Custom splits require an amount for each participant.');
      }
      return { user_id: split.userId, share_amount: split.shareAmount };
    }
    if (method === 'percentage') {
      if (split.percentage === undefined) {
        throw new Error('Percentage splits require a percentage for each participant.');
      }
      return { user_id: split.userId, percentage: split.percentage };
    }
    if (split.shares === undefined) {
      throw new Error('Shares splits require share units for each participant.');
    }
    return { user_id: split.userId, shares: split.shares };
  });
}

const MAX_AMOUNT_CENTS = 999_999_999_999n;
const MAX_SHARE_UNITS = 999_999_999_999n;
const PERCENTAGE_UNITS = 1_000_000n;

function toScaledInteger(value: number, precision: number, label: string): bigint {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`${label} must be a finite non-negative number.`);
  }
  const rawValue = String(value);
  const match = /^(\d+)(?:\.(\d+))?$/.exec(rawValue);
  if (!match || (match[2]?.length ?? 0) > precision) {
    throw new Error(`${label} supports at most ${precision} decimal places.`);
  }
  const scale = 10n ** BigInt(precision);
  const fraction = (match[2] ?? '').padEnd(precision, '0');
  return BigInt(match[1]) * scale + BigInt(fraction || '0');
}

function compareUserIds(left: string, right: string): number {
  const normalizedLeft = left.toLowerCase();
  const normalizedRight = right.toLowerCase();
  return normalizedLeft < normalizedRight ? -1 : normalizedLeft > normalizedRight ? 1 : 0;
}

export function calculateExpenseSplitPreview(
  amount: number,
  method: ExpenseSplitMethod,
  splits: ExpenseSplitInput[],
): ExpenseSplitPreview[] {
  const amountCents = toScaledInteger(amount, 2, 'Expense amount');
  if (amountCents <= 0n || amountCents > MAX_AMOUNT_CENTS) {
    throw new Error('Expense amount must be positive, within range, and precise to cents.');
  }
  if (splits.length === 0 || splits.some((split) => !split.userId)) {
    throw new Error('Select at least one participant for the expense.');
  }
  if (new Set(splits.map((split) => split.userId)).size !== splits.length) {
    throw new Error('A participant may appear only once in an expense split.');
  }

  if (method === 'custom') {
    const amounts = splits.map((split) => {
      if (split.shareAmount === undefined) {
        throw new Error('Enter a custom amount for each selected participant.');
      }
      const cents = toScaledInteger(split.shareAmount, 2, 'Custom split amount');
      if (cents > MAX_AMOUNT_CENTS) {
        throw new Error('Custom split amounts are outside the supported range.');
      }
      return cents;
    });
    if (amounts.reduce((sum, cents) => sum + cents, 0n) !== amountCents) {
      throw new Error('Custom split amounts must equal the expense total.');
    }
    return splits.map((split, index) => ({
      userId: split.userId,
      shareAmount: Number(amounts[index]) / 100,
    }));
  }

  if (method === 'percentage') {
    const percentages = splits.map((split) => {
      if (split.percentage === undefined) {
        throw new Error('Enter a percentage for each selected participant.');
      }
      const units = toScaledInteger(split.percentage, 4, 'Percentage');
      if (units > PERCENTAGE_UNITS) {
        throw new Error('Percentages must be between zero and one hundred.');
      }
      return units;
    });
    if (percentages.reduce((sum, units) => sum + units, 0n) !== PERCENTAGE_UNITS) {
      throw new Error('Percentage splits must total exactly 100.');
    }
    return allocateRemainderByUserId(
      splits,
      percentages.map((units) => ({
        baseCents: amountCents * units / PERCENTAGE_UNITS,
        remainder: amountCents * units % PERCENTAGE_UNITS,
      })),
      amountCents,
    );
  }

  if (method === 'shares') {
    const weights = splits.map((split) => {
      if (split.shares === undefined) {
        throw new Error('Enter share units for each selected participant.');
      }
      const units = toScaledInteger(split.shares, 4, 'Share units');
      if (units <= 0n || units > MAX_SHARE_UNITS) {
        throw new Error('Share units must be positive and within the supported range.');
      }
      return units;
    });
    const totalUnits = weights.reduce((sum, units) => sum + units, 0n);
    return allocateRemainderByUserId(
      splits,
      weights.map((units) => ({
        baseCents: amountCents * units / totalUnits,
        remainder: amountCents * units % totalUnits,
      })),
      amountCents,
    );
  }

  const baseCents = amountCents / BigInt(splits.length);
  const extraCents = amountCents % BigInt(splits.length);
  const orderedIds = [...splits].sort((left, right) => compareUserIds(left.userId, right.userId));
  const extraUsers = new Set(orderedIds.slice(0, Number(extraCents)).map((split) => split.userId));
  return splits.map((split) => ({
    userId: split.userId,
    shareAmount: Number(baseCents + (extraUsers.has(split.userId) ? 1n : 0n)) / 100,
  }));
}

function allocateRemainderByUserId(
  splits: ExpenseSplitInput[],
  parts: { baseCents: bigint; remainder: bigint }[],
  totalCents: bigint,
): ExpenseSplitPreview[] {
  const baseTotal = parts.reduce((sum, part) => sum + part.baseCents, 0n);
  const extraCents = totalCents - baseTotal;
  const rankedIndexes = parts
    .map((part, index) => ({ ...part, index }))
    .sort((left, right) => {
      if (left.remainder !== right.remainder) return left.remainder > right.remainder ? -1 : 1;
      return compareUserIds(splits[left.index].userId, splits[right.index].userId);
    });
  const extraIndexes = new Set(
    rankedIndexes.slice(0, Number(extraCents)).map((part) => part.index),
  );
  return splits.map((split, index) => ({
    userId: split.userId,
    shareAmount: Number(parts[index].baseCents + (extraIndexes.has(index) ? 1n : 0n)) / 100,
  }));
}

async function queryTripCurrency(tripId: string): Promise<string> {
  const { data, error } = await supabase
    .from('trips')
    .select('currency')
    .eq('id', tripId)
    .single();

  if (error) throw error;
  return data.currency;
}

export async function fetchTripCurrency(tripId: string): Promise<string> {
  await getAuthenticatedUserId();
  return queryTripCurrency(tripId);
}

async function hasTripPermission(tripId: string, permissionKey: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('has_trip_permission', {
    p_trip_id: tripId,
    p_permission_key: permissionKey,
  });
  if (error) throw error;
  return data === true;
}

export async function fetchTripExpensePermissions(tripId: string): Promise<TripExpensePermissions> {
  await getAuthenticatedUserId();
  const [canAddExpenses, canEditExpenses, canDeleteExpenses] = await Promise.all([
    hasTripPermission(tripId, 'add_expenses'),
    hasTripPermission(tripId, 'edit_expenses'),
    hasTripPermission(tripId, 'delete_expenses'),
  ]);
  return { canAddExpenses, canEditExpenses, canDeleteExpenses };
}

export async function fetchTripSettlementPermissions(tripId: string): Promise<TripSettlementPermissions> {
  await getAuthenticatedUserId();
  return {
    canManageSettlements: await hasTripPermission(tripId, 'manage_settlements'),
  };
}

async function mapExpenseRows(rows: ExpenseRow[]): Promise<TravelExpense[]> {
  if (rows.length === 0) return [];
  const { data, error } = await supabase
    .from('expense_splits')
    .select('id, expense_id, user_id, share_amount, percentage, shares')
    .in('expense_id', rows.map((row) => row.id))
    .order('user_id', { ascending: true });

  if (error) throw error;
  const splitsByExpense = new Map<string, ExpenseSplitRow[]>();
  for (const split of (data ?? []) as ExpenseSplitRow[]) {
    const currentSplits = splitsByExpense.get(split.expense_id) ?? [];
    currentSplits.push(split);
    splitsByExpense.set(split.expense_id, currentSplits);
  }

  return rows.map((row) => mapExpense(row, splitsByExpense.get(row.id) ?? []));
}

async function fetchActiveExpenseById(expenseId: string): Promise<TravelExpense> {
  const { data, error } = await supabase
    .from('expenses')
    .select(expenseColumns)
    .eq('id', expenseId)
    .eq('status', 'active')
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error('Active expense was not found or is not accessible.');
  const [expense] = await mapExpenseRows([data as ExpenseRow]);
  return expense;
}

function getExistingSplits(expense: TravelExpense): ExpenseSplitInput[] {
  if (expense.splits.length === 0) {
    throw new Error('This expense has no saved split records and cannot be safely edited.');
  }
  return expense.splits.map((split) => ({
    userId: split.userId,
    shareAmount: split.shareAmount,
    percentage: split.percentage ?? undefined,
    shares: split.shares ?? undefined,
  }));
}

export async function fetchExpensesForTrip(
  tripId: string,
  options: { includeVoided?: boolean } = {},
): Promise<TravelExpense[]> {
  await getAuthenticatedUserId();
  let query = supabase.from('expenses').select(expenseColumns).eq('trip_id', tripId);
  if (!options.includeVoided) query = query.eq('status', 'active');
  const { data, error } = await query.order('expense_date', { ascending: false });

  if (error) throw error;
  return mapExpenseRows((data ?? []) as ExpenseRow[]);
}

export async function addExpense(input: ExpenseInput): Promise<TravelExpense> {
  await getAuthenticatedUserId();
  if (!input.paidBy || !input.splitMethod || !input.splits) {
    throw new Error('Provide a payer, split method, and participant split details before creating this expense.');
  }

  const currencyCode = input.currencyCode ?? await queryTripCurrency(input.tripId);
  const { data, error } = await supabase.rpc('create_expense_with_splits', {
    p_trip_id: input.tripId,
    p_title: input.description.trim(),
    p_description: input.details?.trim() ?? '',
    p_amount: input.amount,
    p_currency_code: currencyCode,
    p_paid_by: input.paidBy,
    p_category: input.category,
    p_expense_date: input.expenseDate ?? null,
    p_split_method: input.splitMethod,
    p_splits: toSplitPayload(input.splitMethod, input.splits),
    p_notes: input.notes?.trim() ?? null,
  });

  if (error) throw error;
  if (typeof data !== 'string' || !data) {
    throw new Error('Expense creation succeeded without returning an expense ID.');
  }
  return fetchActiveExpenseById(data);
}

export async function updateExpense(
  expenseId: string,
  updates: Partial<ExpenseInput>,
): Promise<TravelExpense> {
  await getAuthenticatedUserId();
  const current = await fetchActiveExpenseById(expenseId);
  if (updates.tripId !== undefined && updates.tripId !== current.tripId) {
    throw new Error('An expense cannot be moved to another trip.');
  }

  const splitMethod = updates.splitMethod ?? current.splitMethod;
  if (updates.splitMethod && updates.splitMethod !== current.splitMethod && updates.splits === undefined) {
    throw new Error('Changing the split method requires new participant split details.');
  }
  const splits = updates.splits ?? getExistingSplits(current);

  const { error } = await supabase.rpc('edit_expense', {
    p_expense_id: expenseId,
    p_title: updates.description?.trim() ?? current.title,
    p_description: updates.details?.trim() ?? current.details,
    p_amount: updates.amount ?? current.amount,
    p_currency_code: updates.currencyCode ?? current.currencyCode,
    p_paid_by: updates.paidBy ?? current.paidBy,
    p_category: updates.category ?? current.category,
    p_expense_date: updates.expenseDate ?? current.expenseDate,
    p_notes: updates.notes?.trim() ?? current.notes,
    p_split_method: splitMethod,
    p_splits: toSplitPayload(splitMethod, splits),
  });

  if (error) throw error;
  return fetchActiveExpenseById(expenseId);
}

export async function deleteExpense(expenseId: string, reason?: string): Promise<void> {
  await getAuthenticatedUserId();
  const { error } = await supabase.rpc('void_expense', {
    p_expense_id: expenseId,
    p_reason: reason?.trim() || null,
  });

  if (error) throw error;
}

export async function fetchExpenseSettlementsForTrip(tripId: string): Promise<ExpenseSettlement[]> {
  await getAuthenticatedUserId();
  const { data, error } = await supabase
    .from('expense_settlements')
    .select(settlementColumns)
    .eq('trip_id', tripId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return ((data ?? []) as SettlementRow[]).map(mapSettlement);
}

export async function createExpenseSettlement(input: ExpenseSettlementInput): Promise<string> {
  await getAuthenticatedUserId();
  const { data, error } = await supabase.rpc('create_expense_settlement', {
    p_trip_id: input.tripId,
    p_from_user_id: input.fromUserId,
    p_to_user_id: input.toUserId,
    p_amount: input.amount,
    p_currency_code: input.currencyCode,
  });

  if (error) throw error;
  if (typeof data !== 'string' || !data) {
    throw new Error('Settlement creation succeeded without returning a settlement ID.');
  }
  return data;
}

export async function settleExpenseSettlement(settlementId: string): Promise<void> {
  await getAuthenticatedUserId();
  const { error } = await supabase.rpc('settle_expense_settlement', {
    p_settlement_id: settlementId,
  });

  if (error) throw error;
}

export async function cancelExpenseSettlement(
  settlementId: string,
  reason?: string,
): Promise<void> {
  await getAuthenticatedUserId();
  const { error } = await supabase.rpc('cancel_expense_settlement', {
    p_settlement_id: settlementId,
    p_reason: reason ?? null,
  });

  if (error) throw error;
}

export function calculateExpenseTotals(expenses: TravelExpense[]): ExpenseTotals {
  return expenses.reduce<ExpenseTotals>(
    (totals, expense) => {
      if (expense.status === 'voided') return totals;
      totals.total += expense.amount;
      totals.byCategory[expense.category] = (totals.byCategory[expense.category] ?? 0) + expense.amount;
      return totals;
    },
    { total: 0, byCategory: {} },
  );
}
