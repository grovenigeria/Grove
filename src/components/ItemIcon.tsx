import {
  BookOpen,
  Coffee,
  Gift,
  HandCoins,
  Heart,
  Music,
  Sprout,
  Utensils,
} from "lucide-react";
import type { ItemIconId } from "@/lib/types";

export function ItemIcon({
  icon,
  className = "h-4 w-4",
}: {
  icon?: ItemIconId | string | null;
  className?: string;
}) {
  switch (icon) {
    case "coffee":
      return <Coffee className={className} aria-hidden="true" />;
    case "utensils":
      return <Utensils className={className} aria-hidden="true" />;
    case "heart":
      return <Heart className={className} aria-hidden="true" />;
    case "hand-coins":
      return <HandCoins className={className} aria-hidden="true" />;
    case "sprout":
      return <Sprout className={className} aria-hidden="true" />;
    case "book":
      return <BookOpen className={className} aria-hidden="true" />;
    case "music":
      return <Music className={className} aria-hidden="true" />;
    case "gift":
    default:
      return <Gift className={className} aria-hidden="true" />;
  }
}
