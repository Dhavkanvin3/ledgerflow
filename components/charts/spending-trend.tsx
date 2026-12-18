"use client";

import { useState } from "react";
import type { CurrencyCode, DailyPoint, MonthlyTrendPoint } from "@/lib/types";
import { formatCurrency, formatDisplayDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";

interface SpendingTrendProps {
  dailySeries: DailyPoint[];
  monthlyTrend: MonthlyTrendPoint[];
  currency: CurrencyCode;
}

export function SpendingTrend({
  dailySeries,
  monthlyTrend,
  currency,
}: SpendingTrendProps) {
  const [mode, setMode] = useState<"daily" | "monthly">("daily");
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const bars =
    mode === "daily"
      ? dailySeries.map((d) => ({
          label: String(d.day),
          tooltipTitle: formatDisplayDate(d.date),
          value: d.total,
        }))
      : monthlyTrend.map((m) => ({
          label: m.label,
          tooltipTitle: m.label,
          value: m.total,
        }));

  const maxVal = Math.max(1, ...bars.map((b) => b.value));
  const active = hoveredIdx !== null ? bars[hoveredIdx] : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs text-muted-foreground">
          {active ? (
            <span>
              <strong className="text-foreground">{active.tooltipTitle}:</strong>{" "}
              <span className="tabular-nums font-medium text-foreground">
                {formatCurrency(active.value, currency)}
              </span>
            </span>
          ) : mode === "daily" ? (
            "Hover any day to inspect daily spend"
          ) : (
            "6-month spending trajectory"
          )}
        </div>
        <div className="inline-flex rounded-lg bg-muted p-0.5">
          <Button
            type="button"
            variant={mode === "daily" ? "secondary" : "ghost"}
            size="sm"
            className="h-7 px-2.5 text-xs"
            onClick={() => {
              setHoveredIdx(null);
              setMode("daily");
            }}
          >
            Daily
          </Button>
          <Button
            type="button"
            variant={mode === "monthly" ? "secondary" : "ghost"}
            size="sm"
            className="h-7 px-2.5 text-xs"
            onClick={() => {
              setHoveredIdx(null);
              setMode("monthly");
            }}
          >
            6 Months
          </Button>
        </div>
      </div>

      <div className="flex h-48 items-end gap-1 pt-4">
        {bars.map((bar, idx) => {
          const heightPct = bar.value > 0 ? Math.max(6, (bar.value / maxVal) * 100) : 2;
          const isHovered = hoveredIdx === idx;
          return (
            <div
              key={`${mode}-${bar.label}-${idx}`}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="group flex h-full flex-1 flex-col items-center justify-end gap-1.5 cursor-pointer"
            >
              <div className="flex w-full flex-1 items-end">
                <div
                  className={`w-full rounded-t-md transition-all duration-200 ${
                    bar.value === 0
                      ? "bg-muted/70"
                      : isHovered
                        ? "bg-primary"
                        : "bg-primary/75"
                  }`}
                  style={{ height: `${heightPct}%` }}
                />
              </div>
              <span
                className={`text-[10px] tabular-nums ${
                  mode === "daily" && Number(bar.label) % 5 !== 0 && bar.label !== "1"
                    ? "hidden sm:block text-muted-foreground/70"
                    : "text-muted-foreground"
                }`}
              >
                {bar.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
