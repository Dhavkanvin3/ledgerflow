import {
  Car,
  Film,
  HeartPulse,
  ShoppingBag,
  Tag,
  Utensils,
  Wallet,
  Zap,
  type LucideIcon,
} from "lucide-react";

const ICON_MAP: Record<string, LucideIcon> = {
  Utensils,
  ShoppingBag,
  Car,
  Zap,
  Tag,
  Film,
  HeartPulse,
  Wallet,
};

export function CategoryIcon({
  name,
  className,
  style,
}: {
  name: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  const Icon = ICON_MAP[name] ?? Wallet;
  return <Icon className={className} style={style} />;
}
