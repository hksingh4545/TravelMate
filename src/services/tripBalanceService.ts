import type { TripMember } from '@/services/collaborationService';
import type { ExpenseSettlement, TravelExpense } from '@/services/expenseService';

const MAX_AMOUNT_CENTS = 999_999_999_999n;

export type TripMemberBalance = {
  userId: string;
  name: string;
  isActiveMember: boolean;
  paidCents: bigint;
  shareCents: bigint;
  balanceCents: bigint;
};

export type SettlementSuggestion = {
  fromUserId: string;
  toUserId: string;
  amountCents: bigint;
};

export type TripBalanceSummary = {
  totalExpenseCents: bigint;
  totalPaidCents: bigint;
  settledCents: bigint;
  pendingCents: bigint;
  memberBalances: TripMemberBalance[];
  suggestions: SettlementSuggestion[];
};

export function amountToCents(amount: number): bigint {
  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error('Financial amounts must be finite and non-negative.');
  }

  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(String(amount));
  if (!match) {
    throw new Error('Financial amounts must be precise to cents.');
  }

  const whole = BigInt(match[1]);
  const fraction = BigInt((match[2] ?? '').padEnd(2, '0') || '0');
  const cents = whole * 100n + fraction;
  if (cents > MAX_AMOUNT_CENTS) {
    throw new Error('Financial amount exceeds the supported range.');
  }
  return cents;
}

export function parseSettlementAmountToCents(value: string): bigint | null {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(value.trim());
  if (!match) return null;

  const cents = BigInt(match[1]) * 100n + BigInt((match[2] ?? '').padEnd(2, '0') || '0');
  return cents > 0n && cents <= MAX_AMOUNT_CENTS ? cents : null;
}

function compareUserIds(left: string, right: string): number {
  const normalizedLeft = left.toLowerCase();
  const normalizedRight = right.toLowerCase();
  return normalizedLeft < normalizedRight ? -1 : normalizedLeft > normalizedRight ? 1 : 0;
}

export function calculateTripBalanceSummary(
  expenses: TravelExpense[],
  settlements: ExpenseSettlement[],
  activeMembers: TripMember[],
  currencyCode: string,
): TripBalanceSummary {
  const balances = new Map<string, { paidCents: bigint; shareCents: bigint; balanceCents: bigint }>();
  const getBalance = (userId: string) => {
    let balance = balances.get(userId);
    if (!balance) {
      balance = { paidCents: 0n, shareCents: 0n, balanceCents: 0n };
      balances.set(userId, balance);
    }
    return balance;
  };

  let totalExpenseCents = 0n;
  for (const expense of expenses) {
    if (expense.status !== 'active') continue;
    if (expense.currencyCode !== currencyCode) {
      throw new Error('This trip contains expenses in a different currency; balances cannot be combined safely.');
    }

    const amountCents = amountToCents(expense.amount);
    const payer = getBalance(expense.paidBy);
    payer.paidCents += amountCents;
    payer.balanceCents += amountCents;
    totalExpenseCents += amountCents;

    let splitTotalCents = 0n;
    for (const split of expense.splits) {
      const shareCents = amountToCents(split.shareAmount);
      const participant = getBalance(split.userId);
      participant.shareCents += shareCents;
      participant.balanceCents -= shareCents;
      splitTotalCents += shareCents;
    }
    if (splitTotalCents !== amountCents) {
      throw new Error('Expense split totals do not match the recorded expense amount.');
    }
  }

  let settledCents = 0n;
  let pendingCents = 0n;
  for (const settlement of settlements) {
    if (settlement.currencyCode !== currencyCode) {
      throw new Error('This trip contains settlements in a different currency; balances cannot be combined safely.');
    }
    if (settlement.status === 'cancelled') continue;

    const amountCents = amountToCents(settlement.amount);
    if (settlement.status === 'settled') settledCents += amountCents;
    else pendingCents += amountCents;

    getBalance(settlement.fromUserId).balanceCents += amountCents;
    getBalance(settlement.toUserId).balanceCents -= amountCents;
  }

  const activeByUserId = new Map(activeMembers.map((member) => [member.userId, member]));
  const memberBalances = [...balances.entries()].map(([userId, balance]): TripMemberBalance => {
    const member = activeByUserId.get(userId);
    return {
      userId,
      name: member?.name ?? `Former member · ${userId.slice(0, 8)}`,
      isActiveMember: member?.status === 'active',
      ...balance,
    };
  });

  for (const member of activeMembers) {
    if (balances.has(member.userId)) continue;
    memberBalances.push({
      userId: member.userId,
      name: member.name,
      isActiveMember: true,
      paidCents: 0n,
      shareCents: 0n,
      balanceCents: 0n,
    });
  }
  memberBalances.sort((left, right) => compareUserIds(left.userId, right.userId));

  const balanceTotal = memberBalances.reduce((sum, member) => sum + member.balanceCents, 0n);
  if (balanceTotal !== 0n) {
    throw new Error('The trip ledger does not reconcile, so settlement suggestions are unavailable.');
  }

  const debtors = memberBalances
    .filter((member) => member.balanceCents < 0n)
    .map((member) => ({ userId: member.userId, remainingCents: -member.balanceCents }));
  const creditors = memberBalances
    .filter((member) => member.balanceCents > 0n)
    .map((member) => ({ userId: member.userId, remainingCents: member.balanceCents }));
  const suggestions: SettlementSuggestion[] = [];

  let debtorIndex = 0;
  let creditorIndex = 0;
  while (debtorIndex < debtors.length && creditorIndex < creditors.length) {
    const debtor = debtors[debtorIndex];
    const creditor = creditors[creditorIndex];
    const amountCents = debtor.remainingCents < creditor.remainingCents
      ? debtor.remainingCents
      : creditor.remainingCents;
    suggestions.push({
      fromUserId: debtor.userId,
      toUserId: creditor.userId,
      amountCents,
    });
    debtor.remainingCents -= amountCents;
    creditor.remainingCents -= amountCents;
    if (debtor.remainingCents === 0n) debtorIndex += 1;
    if (creditor.remainingCents === 0n) creditorIndex += 1;
  }

  return {
    totalExpenseCents,
    totalPaidCents: memberBalances.reduce((sum, member) => sum + member.paidCents, 0n),
    settledCents,
    pendingCents,
    memberBalances,
    suggestions,
  };
}
