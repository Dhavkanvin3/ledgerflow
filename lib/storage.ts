import { createSeedExpenses, DEFAULT_CATEGORIES } from "./constants";
import type { Category, CurrencyCode, Expense } from "./types";

const STORAGE_KEY = "ledgerflow.local.v1";

export interface LocalStoreState {
  expenses: Expense[];
  categories: Category[];
  currency: CurrencyCode;
  monthlyBudget: number;
}

export function loadLocalState(): LocalStoreState {
  if (typeof window === "undefined") {
    return {
      expenses: [],
      categories: DEFAULT_CATEGORIES,
      currency: "INR",
      monthlyBudget: 30000,
    };
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial: LocalStoreState = {
        expenses: createSeedExpenses(),
        categories: DEFAULT_CATEGORIES,
        currency: "INR",
        monthlyBudget: 30000,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<LocalStoreState>;
    return {
      expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
      categories:
        Array.isArray(parsed.categories) && parsed.categories.length > 0
          ? parsed.categories
          : DEFAULT_CATEGORIES,
      currency: parsed.currency ?? "INR",
      monthlyBudget:
        typeof parsed.monthlyBudget === "number" ? parsed.monthlyBudget : 30000,
    };
  } catch {
    return {
      expenses: createSeedExpenses(),
      categories: DEFAULT_CATEGORIES,
      currency: "INR",
      monthlyBudget: 30000,
    };
  }
}

export function saveLocalState(state: LocalStoreState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors
  }
}

export function resetDemoLocalState(): LocalStoreState {
  const initial: LocalStoreState = {
    expenses: createSeedExpenses(),
    categories: DEFAULT_CATEGORIES,
    currency: "INR",
    monthlyBudget: 30000,
  };
  saveLocalState(initial);
  return initial;
}
