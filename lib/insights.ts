import { PAYMENT_METHODS } from "./constants";
import type {
  Category,
  CategoryBreakdown,
  CurrencyCode,
  DailyPoint,
  DashboardAnalytics,
  Expense,
  MonthlyTrendPoint,
  PaymentBreakdown,
  SpendingInsight,
} from "./types";
import {
  daysInMonth,
  formatCurrency,
  formatMonthLabel,
  getMonthKey,
  shiftMonthKey,
} from "./utils";

export function computeDashboardAnalytics(
  expenses: Expense[],
  categories: Category[],
  monthKey: string,
  monthlyBudget: number,
  currency: CurrencyCode
): DashboardAnalytics {
  const monthExpenses = expenses.filter(
    (e) => getMonthKey(e.spent_at) === monthKey
  );
  const prevKey = shiftMonthKey(monthKey, -1);
  const prevExpenses = expenses.filter(
    (e) => getMonthKey(e.spent_at) === prevKey
  );

  const totalSpent = monthExpenses.reduce((sum, e) => sum + e.amount, 0);
  const prevMonthSpent = prevExpenses.reduce((sum, e) => sum + e.amount, 0);
  const momDeltaPct =
    prevMonthSpent > 0
      ? ((totalSpent - prevMonthSpent) / prevMonthSpent) * 100
      : null;

  const transactionCount = monthExpenses.length;
  const avgTransaction =
    transactionCount > 0 ? totalSpent / transactionCount : 0;

  const totalDays = daysInMonth(monthKey);
  const today = new Date();
  const currentMonthKey = getMonthKey(today);
  const elapsedDays =
    monthKey === currentMonthKey
      ? Math.max(1, today.getDate())
      : totalDays;

  const dailyBurnRate = totalSpent / elapsedDays;
  const projectedMonthTotal =
    monthKey === currentMonthKey ? dailyBurnRate * totalDays : totalSpent;

  const safeBudget = Math.max(0, monthlyBudget);
  const budgetRemaining = safeBudget - totalSpent;
  const budgetUsedPct = safeBudget > 0 ? (totalSpent / safeBudget) * 100 : 0;

  const recurringTotal = monthExpenses
    .filter((e) => e.is_recurring)
    .reduce((sum, e) => sum + e.amount, 0);
  const recurringShare =
    totalSpent > 0 ? (recurringTotal / totalSpent) * 100 : 0;

  // Weekend vs weekday spend
  let weekendSum = 0;
  const weekendDates = new Set<string>();
  let weekdaySum = 0;
  const weekdayDates = new Set<string>();

  for (const exp of monthExpenses) {
    const [y, m, d] = exp.spent_at.split("-").map(Number);
    const dayOfWeek = new Date(y, (m || 1) - 1, d || 1).getDay();
    if (dayOfWeek === 0 || dayOfWeek === 6) {
      weekendSum += exp.amount;
      weekendDates.add(exp.spent_at);
    } else {
      weekdaySum += exp.amount;
      weekdayDates.add(exp.spent_at);
    }
  }

  const weekendDailyAvg =
    weekendDates.size > 0 ? weekendSum / weekendDates.size : 0;
  const weekdayDailyAvg =
    weekdayDates.size > 0 ? weekdaySum / weekdayDates.size : 0;

  const biggestExpense =
    monthExpenses.length > 0
      ? monthExpenses.reduce((max, cur) =>
          cur.amount > max.amount ? cur : max
        )
      : null;

  // Category breakdown
  const catMap = new Map<string, Category>();
  for (const cat of categories) {
    catMap.set(cat.name, cat);
  }

  const catTotals = new Map<string, { total: number; count: number }>();
  for (const exp of monthExpenses) {
    const prev = catTotals.get(exp.category_name) ?? { total: 0, count: 0 };
    catTotals.set(exp.category_name, {
      total: prev.total + exp.amount,
      count: prev.count + 1,
    });
  }

  const categoryBreakdown: CategoryBreakdown[] = Array.from(catTotals.entries())
    .map(([name, stat]) => {
      const meta = catMap.get(name);
      const budgetLimit = meta?.budget_limit ?? null;
      return {
        name,
        color: meta?.color ?? "#64748b",
        icon: meta?.icon ?? "Wallet",
        total: stat.total,
        count: stat.count,
        share: totalSpent > 0 ? (stat.total / totalSpent) * 100 : 0,
        budgetLimit,
        budgetUsedPct:
          budgetLimit && budgetLimit > 0
            ? (stat.total / budgetLimit) * 100
            : null,
      };
    })
    .sort((a, b) => b.total - a.total);

  // Payment method breakdown
  const paymentBreakdown: PaymentBreakdown[] = PAYMENT_METHODS.map((method) => {
    const matching = monthExpenses.filter((e) => e.payment_method === method);
    const total = matching.reduce((sum, e) => sum + e.amount, 0);
    return {
      method,
      total,
      count: matching.length,
      share: totalSpent > 0 ? (total / totalSpent) * 100 : 0,
    };
  })
    .filter((p) => p.total > 0)
    .sort((a, b) => b.total - a.total);

  // Daily series for the selected month
  const dailyTotals = new Map<number, number>();
  for (const exp of monthExpenses) {
    const day = Number(exp.spent_at.slice(8, 10));
    dailyTotals.set(day, (dailyTotals.get(day) ?? 0) + exp.amount);
  }
  const dailySeries: DailyPoint[] = Array.from(
    { length: totalDays },
    (_, idx) => {
      const day = idx + 1;
      return {
        day,
        date: `${monthKey}-${String(day).padStart(2, "0")}`,
        total: dailyTotals.get(day) ?? 0,
      };
    }
  );

  // 6-month trend ending at selected monthKey
  const monthlyTrend: MonthlyTrendPoint[] = [];
  for (let i = 5; i >= 0; i--) {
    const k = shiftMonthKey(monthKey, -i);
    const total = expenses
      .filter((e) => getMonthKey(e.spent_at) === k)
      .reduce((sum, e) => sum + e.amount, 0);
    monthlyTrend.push({
      monthKey: k,
      label: formatMonthLabel(k, true),
      total,
    });
  }

  // Generate smart human-readable insights
  const insights: SpendingInsight[] = [];

  if (monthExpenses.length === 0) {
    insights.push({
      id: "empty-month",
      tone: "info",
      title: "No expenses logged this month yet",
      description:
        "Add your first transaction to unlock category breakdowns, burn-rate projections, and spending habits.",
    });
  } else {
    if (safeBudget > 0) {
      if (totalSpent > safeBudget) {
        insights.push({
          id: "over-budget",
          tone: "warning",
          title: "Monthly budget exceeded",
          description: `You have spent ${formatCurrency(totalSpent - safeBudget, currency)} above your ${formatCurrency(safeBudget, currency)} monthly limit.`,
          metric: `${Math.round(budgetUsedPct)}% used`,
        });
      } else if (
        monthKey === currentMonthKey &&
        projectedMonthTotal > safeBudget * 1.05
      ) {
        insights.push({
          id: "pace-warning",
          tone: "warning",
          title: "Current pace exceeds monthly budget",
          description: `At ${formatCurrency(dailyBurnRate, currency)}/day, you are on track to spend ${formatCurrency(projectedMonthTotal, currency)} by month-end.`,
          metric: `+${formatCurrency(projectedMonthTotal - safeBudget, currency)}`,
        });
      } else {
        insights.push({
          id: "pace-good",
          tone: "positive",
          title: "On track with your budget",
          description: `You still have ${formatCurrency(budgetRemaining, currency)} left (${Math.max(0, 100 - Math.round(budgetUsedPct))}% remaining) for the rest of the month.`,
          metric: `${Math.round(budgetUsedPct)}% used`,
        });
      }
    }

    const topCat = categoryBreakdown[0];
    if (topCat) {
      insights.push({
        id: "top-category",
        tone: topCat.share >= 40 ? "warning" : "info",
        title: `${topCat.name} is your #1 spend`,
        description: `Accounts for ${Math.round(topCat.share)}% (${formatCurrency(topCat.total, currency)}) across ${topCat.count} transaction${topCat.count > 1 ? "s" : ""}.`,
        metric: `${Math.round(topCat.share)}%`,
      });
    }

    const overBudgetCats = categoryBreakdown.filter(
      (c) => c.budgetUsedPct !== null && c.budgetUsedPct > 100
    );
    if (overBudgetCats.length > 0) {
      const first = overBudgetCats[0];
      insights.push({
        id: "cat-limit-hit",
        tone: "warning",
        title: `${first.name} crossed its category cap`,
        description: `Spent ${formatCurrency(first.total, currency)} vs your ${formatCurrency(first.budgetLimit ?? 0, currency)} limit.`,
        metric: `${Math.round(first.budgetUsedPct ?? 0)}%`,
      });
    }

    if (weekendDailyAvg > 0 && weekdayDailyAvg > 0) {
      const ratio = weekendDailyAvg / weekdayDailyAvg;
      if (ratio >= 1.25) {
        insights.push({
          id: "weekend-spike",
          tone: "info",
          title: "Higher weekend spending",
          description: `Your active weekend days average ${formatCurrency(weekendDailyAvg, currency)}/day vs ${formatCurrency(weekdayDailyAvg, currency)}/day on weekdays.`,
          metric: `${ratio.toFixed(1)}x`,
        });
      } else if (ratio <= 0.8) {
        insights.push({
          id: "weekday-heavy",
          tone: "info",
          title: "Most spending happens on weekdays",
          description: `Weekday spending averages ${formatCurrency(weekdayDailyAvg, currency)}/day compared to ${formatCurrency(weekendDailyAvg, currency)}/day on weekends.`,
        });
      }
    }

    if (momDeltaPct !== null) {
      if (momDeltaPct <= -10) {
        insights.push({
          id: "mom-down",
          tone: "positive",
          title: "Spending down vs last month",
          description: `You are ${Math.abs(Math.round(momDeltaPct))}% lower than ${formatMonthLabel(prevKey, true)}'s ${formatCurrency(prevMonthSpent, currency)}.`,
          metric: `${Math.round(momDeltaPct)}%`,
        });
      } else if (momDeltaPct >= 15) {
        insights.push({
          id: "mom-up",
          tone: "warning",
          title: "Spending up vs last month",
          description: `You are ${Math.round(momDeltaPct)}% higher than ${formatMonthLabel(prevKey, true)}'s ${formatCurrency(prevMonthSpent, currency)}.`,
          metric: `+${Math.round(momDeltaPct)}%`,
        });
      }
    }

    if (recurringShare >= 25) {
      insights.push({
        id: "recurring-share",
        tone: "info",
        title: "Fixed & recurring bills",
        description: `${Math.round(recurringShare)}% of this month's spend (${formatCurrency(recurringTotal, currency)}) comes from recurring bills and subscriptions.`,
        metric: `${Math.round(recurringShare)}%`,
      });
    }
  }

  return {
    monthKey,
    totalSpent,
    prevMonthSpent,
    momDeltaPct,
    transactionCount,
    avgTransaction,
    dailyBurnRate,
    projectedMonthTotal,
    budgetRemaining,
    budgetUsedPct,
    recurringTotal,
    recurringShare,
    weekendDailyAvg,
    weekdayDailyAvg,
    biggestExpense,
    categoryBreakdown,
    paymentBreakdown,
    dailySeries,
    monthlyTrend,
    insights,
  };
}
