"use client";

import { useState } from "react";
import { PAYMENT_METHODS } from "@/lib/constants";
import type {
  Category,
  CurrencyCode,
  Expense,
  PaymentMethod,
} from "@/lib/types";
import { getTodayISO } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface ExpenseDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: Category[];
  currency: CurrencyCode;
  initialExpense: Expense | null;
  onSave: (
    data: Omit<Expense, "id" | "created_at">,
    existingId?: string
  ) => Promise<void>;
}

const QUICK_AMOUNTS: Record<CurrencyCode, number[]> = {
  INR: [100, 250, 500, 1000, 2500],
  USD: [10, 25, 50, 100, 250],
  EUR: [10, 25, 50, 100, 250],
  GBP: [10, 25, 50, 100, 250],
};

function ExpenseDialogForm({
  onOpenChange,
  categories,
  currency,
  initialExpense,
  onSave,
}: Omit<ExpenseDialogProps, "open">) {
  const [title, setTitle] = useState(initialExpense?.title ?? "");
  const [amount, setAmount] = useState(
    initialExpense ? String(initialExpense.amount) : ""
  );
  const [categoryName, setCategoryName] = useState(
    initialExpense?.category_name ?? categories[0]?.name ?? "Food & Dining"
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    initialExpense?.payment_method ?? "UPI"
  );
  const [spentAt, setSpentAt] = useState(
    initialExpense?.spent_at ?? getTodayISO()
  );
  const [notes, setNotes] = useState(initialExpense?.notes ?? "");
  const [isRecurring, setIsRecurring] = useState(
    initialExpense?.is_recurring ?? false
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!title.trim()) {
      setError("Please enter a short description.");
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError("Enter a valid amount greater than 0.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const matchedCategory = categories.find((c) => c.name === categoryName);
      await onSave(
        {
          title: title.trim(),
          amount: Math.round(numericAmount * 100) / 100,
          category_id: matchedCategory?.id ?? null,
          category_name: categoryName,
          payment_method: paymentMethod,
          spent_at: spentAt || getTodayISO(),
          notes: notes.trim() || null,
          is_recurring: isRecurring,
        },
        initialExpense?.id
      );
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save expense.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 pt-1">
      <div className="space-y-2">
        <Label htmlFor="expense-amount">Amount ({currency})</Label>
        <Input
          id="expense-amount"
          type="number"
          step="0.01"
          min="0"
          placeholder="0.00"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className="h-11 text-lg font-semibold tabular-nums"
          autoFocus
        />
        <div className="flex flex-wrap gap-1.5">
          {QUICK_AMOUNTS[currency].map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setAmount(String(preset))}
              className="rounded-md border border-border bg-secondary/70 px-2.5 py-1 text-xs font-medium text-secondary-foreground transition-colors hover:bg-secondary cursor-pointer"
            >
              +{preset}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="expense-title">Title</Label>
        <Input
          id="expense-title"
          placeholder="e.g., Lunch, Metro pass, Groceries"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-2">
          <Label>Category</Label>
          <Select value={categoryName} onValueChange={setCategoryName}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {categories.map((cat) => (
                <SelectItem key={cat.name} value={cat.name}>
                  {cat.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="expense-date">Date</Label>
          <Input
            id="expense-date"
            type="date"
            value={spentAt}
            onChange={(e) => setSpentAt(e.target.value)}
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label>Payment Method</Label>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {PAYMENT_METHODS.map((method) => (
            <button
              key={method}
              type="button"
              onClick={() => setPaymentMethod(method)}
              className={`rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                paymentMethod === method
                  ? "border-primary bg-accent text-accent-foreground"
                  : "border-border bg-background hover:bg-secondary"
              }`}
            >
              {method}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="expense-notes">Notes (optional)</Label>
        <Input
          id="expense-notes"
          placeholder="Any extra context..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>

      <label className="flex items-center gap-2.5 rounded-lg border border-border px-3 py-2.5 text-sm cursor-pointer">
        <input
          type="checkbox"
          checked={isRecurring}
          onChange={(e) => setIsRecurring(e.target.checked)}
          className="h-4 w-4 accent-primary"
        />
        <span>Recurring bill or subscription</span>
      </label>

      {error && (
        <p className="rounded-lg bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
          {error}
        </p>
      )}

      <div className="flex justify-end gap-2 pt-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => onOpenChange(false)}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={saving}>
          {saving
            ? "Saving..."
            : initialExpense
              ? "Update Expense"
              : "Save Expense"}
        </Button>
      </div>
    </form>
  );
}

export function ExpenseDialog({
  open,
  onOpenChange,
  categories,
  currency,
  initialExpense,
  onSave,
}: ExpenseDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {initialExpense ? "Edit Expense" : "Log New Expense"}
          </DialogTitle>
          <DialogDescription>
            Record where and how you spent your money.
          </DialogDescription>
        </DialogHeader>
        {open && (
          <ExpenseDialogForm
            key={initialExpense?.id ?? "new"}
            onOpenChange={onOpenChange}
            categories={categories}
            currency={currency}
            initialExpense={initialExpense}
            onSave={onSave}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
