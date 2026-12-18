"use client";

import { useState } from "react";
import type { CategoryBreakdown, CurrencyCode } from "@/lib/types";
import { formatCurrency } from "@/lib/utils";
import { CategoryIcon } from "@/components/category-icon";

interface CategoryDonutProps {
  items: CategoryBreakdown[];
  totalSpent: number;
  currency: CurrencyCode;
}

export function CategoryDonut({
  items,
  totalSpent,
  currency,
}: CategoryDonutProps) {
  const [hovered, setHovered] = useState<string | null>(null);

  if (items.length === 0 || totalSpent <= 0) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
        No category data for this month yet.
      </div>
    );
  }

  const size = 184;
  const strokeWidth = 24;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const segments = items.reduce<
    Array<CategoryBreakdown & { dashLength: number; offset: number }>
  >((acc, item) => {
    const prevEnd =
      acc.length > 0
        ? acc[acc.length - 1].offset + acc[acc.length - 1].dashLength
        : 0;
    const dashLength = (item.total / totalSpent) * circumference;
    acc.push({
      ...item,
      dashLength,
      offset: prevEnd,
    });
    return acc;
  }, []);

  const active = items.find((i) => i.name === hovered) ?? null;

  return (
    <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
      <div className="relative mx-auto flex shrink-0 items-center justify-center">
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="-rotate-90"
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            className="text-muted/60"
          />
          {segments.map((seg) => {
            const isDimmed = hovered !== null && hovered !== seg.name;
            return (
              <circle
                key={seg.name}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={hovered === seg.name ? strokeWidth + 4 : strokeWidth}
                strokeDasharray={`${Math.max(0, seg.dashLength - 2)} ${circumference}`}
                strokeDashoffset={-seg.offset}
                strokeLinecap="butt"
                opacity={isDimmed ? 0.35 : 1}
                className="transition-all duration-200 cursor-pointer"
                onMouseEnter={() => setHovered(seg.name)}
                onMouseLeave={() => setHovered(null)}
              />
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
          <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            {active ? active.name : "Total Spent"}
          </span>
          <span className="mt-0.5 text-lg font-bold tracking-tight tabular-nums">
            {formatCurrency(active ? active.total : totalSpent, currency, true)}
          </span>
          {active && (
            <span className="text-xs text-muted-foreground tabular-nums">
              {Math.round(active.share)}% of spend
            </span>
          )}
        </div>
      </div>

      <div className="flex-1 space-y-2.5">
        {items.slice(0, 6).map((item) => (
          <div
            key={item.name}
            onMouseEnter={() => setHovered(item.name)}
            onMouseLeave={() => setHovered(null)}
            className="group flex items-center justify-between gap-3 rounded-lg px-2 py-1.5 transition-colors hover:bg-muted/60 cursor-pointer"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
                style={{ backgroundColor: `${item.color}1a`, color: item.color }}
              >
                <CategoryIcon name={item.icon} className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{item.name}</p>
                <p className="text-xs text-muted-foreground">
                  {item.count} txn{item.count > 1 ? "s" : ""} ·{" "}
                  {Math.round(item.share)}%
                </p>
              </div>
            </div>
            <div className="text-right tabular-nums">
              <p className="text-sm font-semibold">
                {formatCurrency(item.total, currency)}
              </p>
              {item.budgetLimit ? (
                <p
                  className={`text-[11px] ${
                    (item.budgetUsedPct ?? 0) > 100
                      ? "text-destructive font-medium"
                      : "text-muted-foreground"
                  }`}
                >
                  of {formatCurrency(item.budgetLimit, currency, true)}
                </p>
              ) : null}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
