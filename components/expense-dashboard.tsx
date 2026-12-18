"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudOff,
  CreditCard,
  Download,
  LayoutDashboard,
  Lightbulb,
  ListFilter,
  LogOut,
  Moon,
  Pencil,
  Plus,
  RefreshCw,
  Repeat,
  Search,
  Settings2,
  Sun,
  Trash2,
  TrendingUp,
  Wallet,
} from "lucide-react";
import type { User } from "@supabase/supabase-js";
import { CURRENCIES, DEFAULT_CATEGORIES, PAYMENT_METHODS } from "@/lib/constants";
import { computeDashboardAnalytics } from "@/lib/insights";
import {
  loadLocalState,
  resetDemoLocalState,
  saveLocalState,
} from "@/lib/storage";
import {
  getSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";
import type {
  Category,
  CurrencyCode,
  Expense,
  PaymentMethod,
} from "@/lib/types";
import {
  formatCurrency,
  formatDisplayDate,
  formatMonthLabel,
  getMonthKey,
  shiftMonthKey,
} from "@/lib/utils";
import { AuthDialog } from "@/components/auth-dialog";
import { CategoryIcon } from "@/components/category-icon";
import { CategoryDonut } from "@/components/charts/category-donut";
import { SpendingTrend } from "@/components/charts/spending-trend";
import { ExpenseDialog } from "@/components/expense-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type ActiveTab = "overview" | "transactions" | "insights" | "settings";

const emptySubscribe = () => () => {};

export function ExpenseDashboard() {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [dark, setDark] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>("overview");
  const [monthKey, setMonthKey] = useState("");

  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [categories, setCategories] = useState<Category[]>(DEFAULT_CATEGORIES);
  const [currency, setCurrency] = useState<CurrencyCode>("INR");
  const [monthlyBudget, setMonthlyBudget] = useState<number>(30000);

  const [user, setUser] = useState<User | null>(null);
  const [syncing, setSyncing] = useState(false);

  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  // Transaction filters
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [paymentFilter, setPaymentFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState<"date" | "amount">("date");

  // Budget form draft
  const [budgetDraft, setBudgetDraft] = useState("30000");

  const supabaseReady = isSupabaseConfigured();
  const isCloudMode = Boolean(supabaseReady && user);

  const syncFromSupabase = useCallback(async (currentUser: User) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    setSyncing(true);
    try {
      const [profileRes, categoriesRes, expensesRes] = await Promise.all([
        supabase
          .from("profiles")
          .select("currency, monthly_budget")
          .eq("id", currentUser.id)
          .maybeSingle(),
        supabase
          .from("categories")
          .select("id, name, icon, color, budget_limit")
          .eq("user_id", currentUser.id)
          .order("name"),
        supabase
          .from("expenses")
          .select(
            "id, category_id, category_name, title, amount, payment_method, spent_at, notes, is_recurring, created_at"
          )
          .eq("user_id", currentUser.id)
          .order("spent_at", { ascending: false }),
      ]);

      if (profileRes.data) {
        setCurrency((profileRes.data.currency as CurrencyCode) ?? "INR");
        const b = Number(profileRes.data.monthly_budget ?? 30000);
        setMonthlyBudget(b);
        setBudgetDraft(String(b));
      }

      if (categoriesRes.data && categoriesRes.data.length > 0) {
        setCategories(
          categoriesRes.data.map((c) => ({
            id: c.id,
            name: c.name,
            icon: c.icon,
            color: c.color,
            budget_limit: c.budget_limit ? Number(c.budget_limit) : null,
          }))
        );
      }

      if (expensesRes.data) {
        setExpenses(
          expensesRes.data.map((e) => ({
            id: e.id,
            category_id: e.category_id,
            category_name: e.category_name,
            title: e.title,
            amount: Number(e.amount),
            payment_method: (e.payment_method as PaymentMethod) ?? "UPI",
            spent_at: e.spent_at,
            notes: e.notes,
            is_recurring: Boolean(e.is_recurring),
            created_at: e.created_at,
          }))
        );
      }
    } finally {
      setSyncing(false);
    }
  }, []);

  const loadInitial = useCallback(async () => {
    const savedTheme = window.localStorage.getItem("ledgerflow.theme");
    const prefersDark =
      savedTheme === "dark" ||
      (!savedTheme &&
        window.matchMedia("(prefers-color-scheme: dark)").matches);
    setDark(prefersDark);
    document.documentElement.classList.toggle("dark", prefersDark);
    setMonthKey(getMonthKey(new Date()));

    const local = loadLocalState();
    setExpenses(local.expenses);
    setCategories(local.categories);
    setCurrency(local.currency);
    setMonthlyBudget(local.monthlyBudget);
    setBudgetDraft(String(local.monthlyBudget));

    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      const { data } = await supabase.auth.getUser();
      if (data.user) {
        setUser(data.user);
        await syncFromSupabase(data.user);
      } else {
        setUser(null);
      }
    }
  }, [syncFromSupabase]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadInitial();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadInitial]);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    window.localStorage.setItem("ledgerflow.theme", next ? "dark" : "light");
  }

  // Persist local state whenever running locally
  useEffect(() => {
    if (!mounted || isCloudMode) return;
    saveLocalState({
      expenses,
      categories,
      currency,
      monthlyBudget,
    });
  }, [mounted, isCloudMode, expenses, categories, currency, monthlyBudget]);

  const analytics = useMemo(
    () =>
      mounted && monthKey
        ? computeDashboardAnalytics(
            expenses,
            categories,
            monthKey,
            monthlyBudget,
            currency
          )
        : null,
    [mounted, expenses, categories, monthKey, monthlyBudget, currency]
  );

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return expenses
      .filter((e) => {
        if (getMonthKey(e.spent_at) !== monthKey) return false;
        if (categoryFilter !== "ALL" && e.category_name !== categoryFilter) {
          return false;
        }
        if (paymentFilter !== "ALL" && e.payment_method !== paymentFilter) {
          return false;
        }
        if (
          q &&
          !e.title.toLowerCase().includes(q) &&
          !e.category_name.toLowerCase().includes(q) &&
          !(e.notes ?? "").toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "amount") return b.amount - a.amount;
        return b.spent_at.localeCompare(a.spent_at);
      });
  }, [expenses, monthKey, categoryFilter, paymentFilter, searchQuery, sortBy]);

  async function handleSaveExpense(
    data: Omit<Expense, "id" | "created_at">,
    existingId?: string
  ) {
    if (isCloudMode && user) {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) return;

      if (existingId) {
        const { data: updated, error } = await supabase
          .from("expenses")
          .update({
            title: data.title,
            amount: data.amount,
            category_id: data.category_id,
            category_name: data.category_name,
            payment_method: data.payment_method,
            spent_at: data.spent_at,
            notes: data.notes,
            is_recurring: data.is_recurring,
            updated_at: new Date().toISOString(),
          })
          .eq("id", existingId)
          .eq("user_id", user.id)
          .select()
          .single();

        if (error) throw new Error(error.message);
        if (updated) {
          setExpenses((prev) =>
            prev.map((item) =>
              item.id === existingId
                ? {
                    ...updated,
                    amount: Number(updated.amount),
                    payment_method: updated.payment_method as PaymentMethod,
                  }
                : item
            )
          );
        }
      } else {
        const { data: inserted, error } = await supabase
          .from("expenses")
          .insert({
            user_id: user.id,
            title: data.title,
            amount: data.amount,
            category_id: data.category_id,
            category_name: data.category_name,
            payment_method: data.payment_method,
            spent_at: data.spent_at,
            notes: data.notes,
            is_recurring: data.is_recurring,
          })
          .select()
          .single();

        if (error) throw new Error(error.message);
        if (inserted) {
          setExpenses((prev) => [
            {
              ...inserted,
              amount: Number(inserted.amount),
              payment_method: inserted.payment_method as PaymentMethod,
            },
            ...prev,
          ]);
        }
      }
      return;
    }

    // Local Storage mode
    if (existingId) {
      setExpenses((prev) =>
        prev.map((item) =>
          item.id === existingId ? { ...item, ...data } : item
        )
      );
    } else {
      const created: Expense = {
        ...data,
        id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        created_at: new Date().toISOString(),
      };
      setExpenses((prev) => [created, ...prev]);
    }
  }

  async function handleDeleteExpense(id: string) {
    if (isCloudMode && user) {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) return;
      const { error } = await supabase
        .from("expenses")
        .delete()
        .eq("id", id)
        .eq("user_id", user.id);
      if (error) return;
    }
    setExpenses((prev) => prev.filter((item) => item.id !== id));
  }

  async function handleSavePreferences(
    nextBudget: number,
    nextCurrency: CurrencyCode
  ) {
    setMonthlyBudget(nextBudget);
    setCurrency(nextCurrency);

    if (isCloudMode && user) {
      const supabase = getSupabaseBrowserClient();
      if (supabase) {
        await supabase
          .from("profiles")
          .update({
            monthly_budget: nextBudget,
            currency: nextCurrency,
            updated_at: new Date().toISOString(),
          })
          .eq("id", user.id);
      }
    }
  }

  async function handleUpdateCategoryLimit(
    categoryId: string,
    limitStr: string
  ) {
    const parsed = limitStr.trim() === "" ? null : Number(limitStr);
    if (parsed !== null && (!Number.isFinite(parsed) || parsed < 0)) return;

    setCategories((prev) =>
      prev.map((cat) =>
        cat.id === categoryId ? { ...cat, budget_limit: parsed } : cat
      )
    );

    if (isCloudMode && user) {
      const supabase = getSupabaseBrowserClient();
      if (supabase) {
        await supabase
          .from("categories")
          .update({ budget_limit: parsed })
          .eq("id", categoryId)
          .eq("user_id", user.id);
      }
    }
  }

  async function handleSignOut() {
    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    setUser(null);
    const local = loadLocalState();
    setExpenses(local.expenses);
    setCategories(local.categories);
    setCurrency(local.currency);
    setMonthlyBudget(local.monthlyBudget);
    setBudgetDraft(String(local.monthlyBudget));
  }

  function handleExportCsv() {
    const header = [
      "Date",
      "Title",
      "Category",
      "Payment Method",
      "Amount",
      "Recurring",
      "Notes",
    ];
    const rows = filteredTransactions.map((e) => [
      e.spent_at,
      `"${e.title.replace(/"/g, '""')}"`,
      `"${e.category_name}"`,
      e.payment_method,
      String(e.amount),
      e.is_recurring ? "Yes" : "No",
      `"${(e.notes ?? "").replace(/"/g, '""')}"`,
    ]);
    const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `expenses-${monthKey}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const categoryMetaMap = useMemo(() => {
    const map = new Map<string, Category>();
    for (const c of categories) map.set(c.name, c);
    return map;
  }, [categories]);

  if (!mounted || !analytics) {
    return (
      <div className="mx-auto flex min-h-screen w-full max-w-6xl items-center justify-center p-6 text-sm text-muted-foreground">
        Loading LedgerFlow...
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-24 md:pb-10">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-xs">
              <Wallet className="h-4 w-4" />
            </div>
            <div>
              <span className="text-base font-semibold tracking-tight">
                LedgerFlow
              </span>
              <p className="hidden text-[11px] text-muted-foreground sm:block">
                Personal Money Insights
              </p>
            </div>
          </div>

          {/* Month Switcher */}
          <div className="flex items-center gap-1 rounded-xl border border-border bg-card px-1.5 py-1">
            <button
              type="button"
              onClick={() => setMonthKey((k) => shiftMonthKey(k, -1))}
              className="rounded-lg p-1 text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer"
              aria-label="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[110px] text-center text-xs font-semibold sm:min-w-[132px] sm:text-sm">
              {formatMonthLabel(monthKey)}
            </span>
            <button
              type="button"
              onClick={() => setMonthKey((k) => shiftMonthKey(k, 1))}
              className="rounded-lg p-1 text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer"
              aria-label="Next month"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="hidden gap-1.5 sm:inline-flex"
              onClick={() => setAuthModalOpen(true)}
            >
              {isCloudMode ? (
                <>
                  <Cloud className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>{syncing ? "Syncing..." : "Cloud Synced"}</span>
                </>
              ) : (
                <>
                  <CloudOff className="h-3.5 w-3.5 text-muted-foreground" />
                  <span>Local Mode</span>
                </>
              )}
            </Button>

            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={toggleTheme}
              aria-label="Toggle theme"
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>

            <Button
              type="button"
              size="sm"
              onClick={() => {
                setEditingExpense(null);
                setExpenseModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">Add Expense</span>
              <span className="sm:hidden">Add</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as ActiveTab)}
        >
          <div className="mb-6 hidden items-center justify-between md:flex">
            <TabsList>
              <TabsTrigger value="overview" className="gap-1.5">
                <LayoutDashboard className="h-4 w-4" />
                Overview
              </TabsTrigger>
              <TabsTrigger value="transactions" className="gap-1.5">
                <ListFilter className="h-4 w-4" />
                Transactions
              </TabsTrigger>
              <TabsTrigger value="insights" className="gap-1.5">
                <Lightbulb className="h-4 w-4" />
                Insights
              </TabsTrigger>
              <TabsTrigger value="settings" className="gap-1.5">
                <Settings2 className="h-4 w-4" />
                Budgets &amp; Sync
              </TabsTrigger>
            </TabsList>

            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span>{analytics.transactionCount} transactions this month</span>
            </div>
          </div>

          {/* OVERVIEW TAB */}
          <TabsContent value="overview" className="space-y-6 mt-0">
            {/* KPI Grid */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Total Spent</CardDescription>
                  <CardTitle className="text-2xl font-bold tabular-nums">
                    {formatCurrency(analytics.totalSpent, currency)}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {analytics.momDeltaPct !== null ? (
                    <div className="flex items-center gap-1 text-xs">
                      {analytics.momDeltaPct > 0 ? (
                        <ArrowUpRight className="h-3.5 w-3.5 text-amber-600" />
                      ) : (
                        <ArrowDownRight className="h-3.5 w-3.5 text-emerald-600" />
                      )}
                      <span
                        className={
                          analytics.momDeltaPct > 0
                            ? "font-medium text-amber-600 dark:text-amber-400"
                            : "font-medium text-emerald-600 dark:text-emerald-400"
                        }
                      >
                        {analytics.momDeltaPct > 0 ? "+" : ""}
                        {Math.round(analytics.momDeltaPct)}%
                      </span>
                      <span className="text-muted-foreground">
                        vs last month
                      </span>
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Across {analytics.transactionCount} expenses
                    </p>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Monthly Budget Left</CardDescription>
                  <CardTitle
                    className={`text-2xl font-bold tabular-nums ${
                      analytics.budgetRemaining < 0 ? "text-destructive" : ""
                    }`}
                  >
                    {formatCurrency(analytics.budgetRemaining, currency)}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <Progress
                    value={Math.min(100, analytics.budgetUsedPct)}
                    indicatorClassName={
                      analytics.budgetUsedPct > 100
                        ? "bg-destructive"
                        : analytics.budgetUsedPct > 80
                          ? "bg-amber-500"
                          : "bg-primary"
                    }
                  />
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {Math.round(analytics.budgetUsedPct)}% of{" "}
                    {formatCurrency(monthlyBudget, currency)}
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Daily Average</CardDescription>
                  <CardTitle className="text-2xl font-bold tabular-nums">
                    {formatCurrency(analytics.dailyBurnRate, currency)}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    Projected month-end:{" "}
                    <span className="font-medium text-foreground">
                      {formatCurrency(analytics.projectedMonthTotal, currency)}
                    </span>
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Top Spending Area</CardDescription>
                  <CardTitle className="truncate text-xl font-bold">
                    {analytics.categoryBreakdown[0]?.name ?? "—"}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {analytics.categoryBreakdown[0] ? (
                    <p className="text-xs text-muted-foreground tabular-nums">
                      <span className="font-medium text-foreground">
                        {formatCurrency(
                          analytics.categoryBreakdown[0].total,
                          currency
                        )}
                      </span>{" "}
                      ({Math.round(analytics.categoryBreakdown[0].share)}% of
                      total)
                    </p>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      No expenses logged
                    </p>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Charts Grid */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <Card className="lg:col-span-6">
                <CardHeader>
                  <CardTitle>Where Your Money Goes</CardTitle>
                  <CardDescription>
                    Spending share by category for {formatMonthLabel(monthKey)}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <CategoryDonut
                    items={analytics.categoryBreakdown}
                    totalSpent={analytics.totalSpent}
                    currency={currency}
                  />
                </CardContent>
              </Card>

              <Card className="lg:col-span-6">
                <CardHeader>
                  <CardTitle>How &amp; When You Spend</CardTitle>
                  <CardDescription>
                    Daily rhythm and 6-month trajectory
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <SpendingTrend
                    dailySeries={analytics.dailySeries}
                    monthlyTrend={analytics.monthlyTrend}
                    currency={currency}
                  />
                </CardContent>
              </Card>
            </div>

            {/* Insights Strip + Recent Transactions */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <Card className="lg:col-span-5">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
                  <div>
                    <CardTitle>Smart Insights</CardTitle>
                    <CardDescription>
                      Automated takeaways from your activity
                    </CardDescription>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setActiveTab("insights")}
                  >
                    See all
                  </Button>
                </CardHeader>
                <CardContent className="space-y-3">
                  {analytics.insights.slice(0, 3).map((insight) => (
                    <div
                      key={insight.id}
                      className="rounded-xl border border-border bg-muted/35 p-3.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold">{insight.title}</p>
                        {insight.metric && (
                          <Badge
                            variant={
                              insight.tone === "warning"
                                ? "warning"
                                : insight.tone === "positive"
                                  ? "positive"
                                  : "secondary"
                            }
                          >
                            {insight.metric}
                          </Badge>
                        )}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                        {insight.description}
                      </p>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card className="lg:col-span-7">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
                  <div>
                    <CardTitle>Recent Expenses</CardTitle>
                    <CardDescription>
                      Latest entries in {formatMonthLabel(monthKey)}
                    </CardDescription>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setActiveTab("transactions")}
                  >
                    View all
                  </Button>
                </CardHeader>
                <CardContent>
                  {filteredTransactions.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-10 text-center">
                      <p className="text-sm font-medium">
                        No transactions in {formatMonthLabel(monthKey)}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Tap &ldquo;Add Expense&rdquo; to log your first spend.
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-border">
                      {filteredTransactions.slice(0, 5).map((exp) => {
                        const meta = categoryMetaMap.get(exp.category_name);
                        const color = meta?.color ?? "#64748b";
                        return (
                          <div
                            key={exp.id}
                            className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <span
                                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                                style={{
                                  backgroundColor: `${color}1a`,
                                  color,
                                }}
                              >
                                <CategoryIcon
                                  name={meta?.icon ?? "Wallet"}
                                  className="h-4 w-4"
                                />
                              </span>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <p className="truncate text-sm font-medium">
                                    {exp.title}
                                  </p>
                                  {exp.is_recurring && (
                                    <Repeat className="h-3 w-3 shrink-0 text-muted-foreground" />
                                  )}
                                </div>
                                <p className="truncate text-xs text-muted-foreground">
                                  {exp.category_name} · {exp.payment_method} ·{" "}
                                  {formatDisplayDate(exp.spent_at)}
                                </p>
                              </div>
                            </div>
                            <span className="shrink-0 text-sm font-semibold tabular-nums">
                              {formatCurrency(exp.amount, currency)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* TRANSACTIONS TAB */}
          <TabsContent value="transactions" className="space-y-4 mt-0">
            <Card>
              <CardHeader className="pb-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <CardTitle>All Expenses</CardTitle>
                    <CardDescription>
                      {filteredTransactions.length} matching transactions in{" "}
                      {formatMonthLabel(monthKey)}
                    </CardDescription>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleExportCsv}
                      disabled={filteredTransactions.length === 0}
                    >
                      <Download className="h-4 w-4" />
                      Export CSV
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => {
                        setEditingExpense(null);
                        setExpenseModalOpen(true);
                      }}
                    >
                      <Plus className="h-4 w-4" />
                      Add
                    </Button>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-4">
                  <div className="relative sm:col-span-2">
                    <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search title, category, or notes..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-9"
                    />
                  </div>
                  <Select
                    value={categoryFilter}
                    onValueChange={setCategoryFilter}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Category" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">All Categories</SelectItem>
                      {categories.map((cat) => (
                        <SelectItem key={cat.name} value={cat.name}>
                          {cat.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <div className="flex gap-2">
                    <Select
                      value={paymentFilter}
                      onValueChange={setPaymentFilter}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Method" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ALL">All Methods</SelectItem>
                        {PAYMENT_METHODS.map((m) => (
                          <SelectItem key={m} value={m}>
                            {m}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="shrink-0"
                      onClick={() =>
                        setSortBy((s) => (s === "date" ? "amount" : "date"))
                      }
                    >
                      {sortBy === "date" ? "Newest" : "Highest"}
                    </Button>
                  </div>
                </div>

                {filteredTransactions.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border py-12 text-center text-sm text-muted-foreground">
                    No expenses match your filters for this month.
                  </div>
                ) : (
                  <div className="divide-y divide-border rounded-xl border border-border">
                    {filteredTransactions.map((exp) => {
                      const meta = categoryMetaMap.get(exp.category_name);
                      const color = meta?.color ?? "#64748b";
                      return (
                        <div
                          key={exp.id}
                          className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-muted/35"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span
                              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                              style={{
                                backgroundColor: `${color}1a`,
                                color,
                              }}
                            >
                              <CategoryIcon
                                name={meta?.icon ?? "Wallet"}
                                className="h-4 w-4"
                              />
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <p className="truncate text-sm font-semibold">
                                  {exp.title}
                                </p>
                                {exp.is_recurring && (
                                  <Badge variant="outline" className="text-[10px]">
                                    Recurring
                                  </Badge>
                                )}
                              </div>
                              <p className="truncate text-xs text-muted-foreground">
                                {exp.category_name} · {exp.payment_method} ·{" "}
                                {formatDisplayDate(exp.spent_at)}
                                {exp.notes ? ` · ${exp.notes}` : ""}
                              </p>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            <span className="text-sm font-bold tabular-nums">
                              {formatCurrency(exp.amount, currency)}
                            </span>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => {
                                setEditingExpense(exp);
                                setExpenseModalOpen(true);
                              }}
                              aria-label="Edit expense"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-destructive hover:text-destructive"
                              onClick={() => void handleDeleteExpense(exp.id)}
                              aria-label="Delete expense"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* INSIGHTS TAB */}
          <TabsContent value="insights" className="space-y-6 mt-0">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {analytics.insights.map((insight) => (
                <Card key={insight.id}>
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between gap-2">
                      <CardTitle className="text-base leading-snug">
                        {insight.title}
                      </CardTitle>
                      {insight.metric && (
                        <Badge
                          variant={
                            insight.tone === "warning"
                              ? "warning"
                              : insight.tone === "positive"
                                ? "positive"
                                : "secondary"
                          }
                        >
                          {insight.metric}
                        </Badge>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {insight.description}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <CreditCard className="h-4 w-4 text-primary" />
                    How You Pay (Payment Methods)
                  </CardTitle>
                  <CardDescription>
                    Distribution across UPI, Cards, Cash, and Bank Transfers
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {analytics.paymentBreakdown.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No transactions logged this month.
                    </p>
                  ) : (
                    analytics.paymentBreakdown.map((item) => (
                      <div key={item.method} className="space-y-1.5">
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-medium">
                            {item.method}{" "}
                            <span className="text-xs text-muted-foreground">
                              ({item.count}x)
                            </span>
                          </span>
                          <span className="font-semibold tabular-nums">
                            {formatCurrency(item.total, currency)} ·{" "}
                            {Math.round(item.share)}%
                          </span>
                        </div>
                        <Progress value={item.share} />
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <TrendingUp className="h-4 w-4 text-primary" />
                    Spending Habits Spotlight
                  </CardTitle>
                  <CardDescription>
                    Weekday vs weekend cadence &amp; biggest ticket item
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl border border-border bg-muted/35 p-3.5">
                      <p className="text-xs text-muted-foreground">
                        Weekday Daily Avg
                      </p>
                      <p className="mt-1 text-lg font-bold tabular-nums">
                        {formatCurrency(analytics.weekdayDailyAvg, currency)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-border bg-muted/35 p-3.5">
                      <p className="text-xs text-muted-foreground">
                        Weekend Daily Avg
                      </p>
                      <p className="mt-1 text-lg font-bold tabular-nums">
                        {formatCurrency(analytics.weekendDailyAvg, currency)}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-xl border border-border bg-muted/35 p-4">
                    <p className="text-xs font-medium text-muted-foreground">
                      Largest Single Expense
                    </p>
                    {analytics.biggestExpense ? (
                      <div className="mt-1.5 flex items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold">
                            {analytics.biggestExpense.title}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {analytics.biggestExpense.category_name} ·{" "}
                            {formatDisplayDate(
                              analytics.biggestExpense.spent_at
                            )}
                          </p>
                        </div>
                        <span className="text-base font-bold tabular-nums">
                          {formatCurrency(
                            analytics.biggestExpense.amount,
                            currency
                          )}
                        </span>
                      </div>
                    ) : (
                      <p className="mt-1 text-sm text-muted-foreground">
                        None yet this month
                      </p>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* BUDGETS & SYNC TAB */}
          <TabsContent value="settings" className="space-y-6 mt-0">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <Card className="lg:col-span-5">
                <CardHeader>
                  <CardTitle>Budget &amp; Currency</CardTitle>
                  <CardDescription>
                    Set your monthly target and display currency.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label>Currency</Label>
                    <Select
                      value={currency}
                      onValueChange={(val) =>
                        void handleSavePreferences(
                          monthlyBudget,
                          val as CurrencyCode
                        )
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {CURRENCIES.map((c) => (
                          <SelectItem key={c.code} value={c.code}>
                            {c.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="monthly-budget-input">
                      Monthly Budget ({currency})
                    </Label>
                    <div className="flex gap-2">
                      <Input
                        id="monthly-budget-input"
                        type="number"
                        min="0"
                        value={budgetDraft}
                        onChange={(e) => setBudgetDraft(e.target.value)}
                      />
                      <Button
                        type="button"
                        onClick={() => {
                          const num = Number(budgetDraft);
                          if (Number.isFinite(num) && num >= 0) {
                            void handleSavePreferences(num, currency);
                          }
                        }}
                      >
                        Save
                      </Button>
                    </div>
                  </div>

                  <div className="border-t border-border pt-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-semibold">
                          {isCloudMode
                            ? "Connected to Supabase"
                            : "Local Storage Mode"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {isCloudMode
                            ? `Signed in as ${user?.email}`
                            : "Data is saved in this browser. Connect Supabase to sync with your phone."}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {isCloudMode ? (
                        <>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => user && void syncFromSupabase(user)}
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                            Refresh Sync
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => void handleSignOut()}
                          >
                            <LogOut className="h-3.5 w-3.5" />
                            Sign Out
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => setAuthModalOpen(true)}
                          >
                            <Cloud className="h-3.5 w-3.5" />
                            {supabaseReady
                              ? "Sign In / Sync"
                              : "Setup Supabase"}
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              const fresh = resetDemoLocalState();
                              setExpenses(fresh.expenses);
                              setCategories(fresh.categories);
                              setMonthlyBudget(fresh.monthlyBudget);
                              setBudgetDraft(String(fresh.monthlyBudget));
                            }}
                          >
                            Reset Demo Data
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="lg:col-span-7">
                <CardHeader>
                  <CardTitle>Category Limits</CardTitle>
                  <CardDescription>
                    Monitor spending per category against monthly caps.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {categories.map((cat) => {
                    const spent =
                      analytics.categoryBreakdown.find(
                        (c) => c.name === cat.name
                      )?.total ?? 0;
                    const pct =
                      cat.budget_limit && cat.budget_limit > 0
                        ? (spent / cat.budget_limit) * 100
                        : 0;
                    return (
                      <div key={cat.id} className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span
                              className="flex h-7 w-7 items-center justify-center rounded-lg"
                              style={{
                                backgroundColor: `${cat.color}1a`,
                                color: cat.color,
                              }}
                            >
                              <CategoryIcon
                                name={cat.icon}
                                className="h-3.5 w-3.5"
                              />
                            </span>
                            <span className="text-sm font-medium">
                              {cat.name}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-muted-foreground tabular-nums">
                              Spent {formatCurrency(spent, currency)} /
                            </span>
                            <Input
                              type="number"
                              min="0"
                              className="h-8 w-28 text-right text-xs tabular-nums"
                              defaultValue={cat.budget_limit ?? ""}
                              placeholder="No cap"
                              onBlur={(e) =>
                                void handleUpdateCategoryLimit(
                                  cat.id,
                                  e.target.value
                                )
                              }
                            />
                          </div>
                        </div>
                        {cat.budget_limit ? (
                          <Progress
                            value={Math.min(100, pct)}
                            indicatorStyle={{
                              backgroundColor:
                                pct > 100 ? "var(--destructive)" : cat.color,
                            }}
                          />
                        ) : null}
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 border-t border-border bg-card/95 backdrop-blur-md md:hidden">
        <div className="grid grid-cols-4">
          {[
            { id: "overview", label: "Overview", icon: LayoutDashboard },
            { id: "transactions", label: "Expenses", icon: ListFilter },
            { id: "insights", label: "Insights", icon: BarChart3 },
            { id: "settings", label: "Budgets", icon: Settings2 },
          ].map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id as ActiveTab)}
                className={`flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium cursor-pointer ${
                  active ? "text-primary" : "text-muted-foreground"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <ExpenseDialog
        open={expenseModalOpen}
        onOpenChange={setExpenseModalOpen}
        categories={categories}
        currency={currency}
        initialExpense={editingExpense}
        onSave={handleSaveExpense}
      />

      <AuthDialog
        open={authModalOpen}
        onOpenChange={setAuthModalOpen}
        onSuccess={loadInitial}
      />
    </div>
  );
}
