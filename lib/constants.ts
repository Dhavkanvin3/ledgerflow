import type { Category, CurrencyCode, Expense, PaymentMethod } from "./types";

export const CURRENCIES: { code: CurrencyCode; label: string; symbol: string }[] = [
  { code: "INR", label: "Indian Rupee (₹)", symbol: "₹" },
  { code: "USD", label: "US Dollar ($)", symbol: "$" },
  { code: "EUR", label: "Euro (€)", symbol: "€" },
  { code: "GBP", label: "British Pound (£)", symbol: "£" },
];

export const PAYMENT_METHODS: PaymentMethod[] = [
  "UPI",
  "Card",
  "Cash",
  "Bank Transfer",
];

export const DEFAULT_CATEGORIES: Category[] = [
  { id: "cat-food", name: "Food & Dining", icon: "Utensils", color: "#f97316", budget_limit: 7000 },
  { id: "cat-groceries", name: "Groceries", icon: "ShoppingBag", color: "#10b981", budget_limit: 6000 },
  { id: "cat-transport", name: "Transport", icon: "Car", color: "#3b82f6", budget_limit: 3500 },
  { id: "cat-bills", name: "Bills & Utilities", icon: "Zap", color: "#eab308", budget_limit: 5000 },
  { id: "cat-shopping", name: "Shopping", icon: "Tag", color: "#ec4899", budget_limit: 4000 },
  { id: "cat-entertainment", name: "Entertainment", icon: "Film", color: "#8b5cf6", budget_limit: 2500 },
  { id: "cat-health", name: "Health", icon: "HeartPulse", color: "#ef4444", budget_limit: 2000 },
  { id: "cat-other", name: "Other", icon: "Wallet", color: "#64748b", budget_limit: 2000 },
];

function daysAgoISO(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function prevMonthISO(day: number): string {
  const d = new Date();
  d.setMonth(d.getMonth() - 1);
  const maxDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  const clamped = Math.min(day, maxDay);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}-${String(clamped).padStart(2, "0")}`;
}

export function createSeedExpenses(): Expense[] {
  return [
    {
      id: "demo-1",
      category_name: "Bills & Utilities",
      title: "Fiber Internet & Mobile Plan",
      amount: 1499,
      payment_method: "UPI",
      spent_at: daysAgoISO(1),
      notes: "Monthly broadband + 5G recharge",
      is_recurring: true,
    },
    {
      id: "demo-2",
      category_name: "Food & Dining",
      title: "Dinner at Spice Route",
      amount: 1240,
      payment_method: "Card",
      spent_at: daysAgoISO(2),
      notes: "Weekend dinner with friends",
      is_recurring: false,
    },
    {
      id: "demo-3",
      category_name: "Groceries",
      title: "Fresh Produce & Dairy",
      amount: 1860,
      payment_method: "UPI",
      spent_at: daysAgoISO(3),
      notes: "Weekly grocery basket",
      is_recurring: false,
    },
    {
      id: "demo-4",
      category_name: "Transport",
      title: "Metro Card Top-up",
      amount: 800,
      payment_method: "UPI",
      spent_at: daysAgoISO(4),
      notes: "Commute pass",
      is_recurring: true,
    },
    {
      id: "demo-5",
      category_name: "Entertainment",
      title: "Streaming & Music Bundle",
      amount: 649,
      payment_method: "Card",
      spent_at: daysAgoISO(5),
      notes: "Monthly subscriptions",
      is_recurring: true,
    },
    {
      id: "demo-6",
      category_name: "Shopping",
      title: "Running Socks & Water Bottle",
      amount: 1350,
      payment_method: "Card",
      spent_at: daysAgoISO(6),
      notes: "Gym gear",
      is_recurring: false,
    },
    {
      id: "demo-7",
      category_name: "Health",
      title: "Pharmacy & Vitamins",
      amount: 720,
      payment_method: "Cash",
      spent_at: daysAgoISO(8),
      notes: "",
      is_recurring: false,
    },
    {
      id: "demo-8",
      category_name: "Food & Dining",
      title: "Coffee & Lunch",
      amount: 480,
      payment_method: "UPI",
      spent_at: daysAgoISO(0),
      notes: "Workday lunch",
      is_recurring: false,
    },
    {
      id: "demo-9",
      category_name: "Bills & Utilities",
      title: "Electricity Bill",
      amount: 2650,
      payment_method: "Bank Transfer",
      spent_at: prevMonthISO(14),
      notes: "Last month power bill",
      is_recurring: true,
    },
    {
      id: "demo-10",
      category_name: "Groceries",
      title: "Supermarket Bulk Restock",
      amount: 3420,
      payment_method: "Card",
      spent_at: prevMonthISO(9),
      notes: "Monthly pantry staples",
      is_recurring: false,
    },
    {
      id: "demo-11",
      category_name: "Food & Dining",
      title: "Family Brunch",
      amount: 2150,
      payment_method: "Card",
      spent_at: prevMonthISO(21),
      notes: "Sunday outing",
      is_recurring: false,
    },
    {
      id: "demo-12",
      category_name: "Transport",
      title: "Cab Rides",
      amount: 1480,
      payment_method: "UPI",
      spent_at: prevMonthISO(18),
      notes: "Airport & late rides",
      is_recurring: false,
    },
  ];
}
