export type CurrencyCode = "INR" | "USD" | "EUR" | "GBP";

export type PaymentMethod = "UPI" | "Card" | "Cash" | "Bank Transfer";

export interface Profile {
  id: string;
  full_name: string | null;
  currency: CurrencyCode;
  monthly_budget: number;
}

export interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  budget_limit: number | null;
}

export interface Expense {
  id: string;
  category_id?: string | null;
  category_name: string;
  title: string;
  amount: number;
  payment_method: PaymentMethod;
  spent_at: string; // YYYY-MM-DD
  notes?: string | null;
  is_recurring: boolean;
  created_at?: string;
}

export interface CategoryBreakdown {
  name: string;
  color: string;
  icon: string;
  total: number;
  count: number;
  share: number; // 0-100
  budgetLimit: number | null;
  budgetUsedPct: number | null;
}

export interface PaymentBreakdown {
  method: PaymentMethod;
  total: number;
  count: number;
  share: number;
}

export interface DailyPoint {
  day: number;
  date: string;
  total: number;
}

export interface MonthlyTrendPoint {
  monthKey: string;
  label: string;
  total: number;
}

export interface SpendingInsight {
  id: string;
  tone: "positive" | "warning" | "info";
  title: string;
  description: string;
  metric?: string;
}

export interface DashboardAnalytics {
  monthKey: string;
  totalSpent: number;
  prevMonthSpent: number;
  momDeltaPct: number | null;
  transactionCount: number;
  avgTransaction: number;
  dailyBurnRate: number;
  projectedMonthTotal: number;
  budgetRemaining: number;
  budgetUsedPct: number;
  recurringTotal: number;
  recurringShare: number;
  weekendDailyAvg: number;
  weekdayDailyAvg: number;
  biggestExpense: Expense | null;
  categoryBreakdown: CategoryBreakdown[];
  paymentBreakdown: PaymentBreakdown[];
  dailySeries: DailyPoint[];
  monthlyTrend: MonthlyTrendPoint[];
  insights: SpendingInsight[];
}
