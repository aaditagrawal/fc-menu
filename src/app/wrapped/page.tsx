import { WrappedClient, type SlideStats } from "./WrappedClient";
import wrappedStats from "./stats.json";

export const metadata = {
  title: "FC2 Menu Wrapped",
  description: "A look back at what Food Court 2 served this semester - Spotify Wrapped style!",
  alternates: {
    canonical: "/wrapped",
  },
};

const {
  dateRange,
  mostRepeated,
  categories,
  topBreakfastItems,
  topDinnerItems,
  sweetTreats,
  snackHighlights,
  dayPatterns,
} = wrappedStats;
const stats: SlideStats = {
  dateRange,
  mostRepeated,
  categories: { paneer: categories.paneer, chicken: categories.chicken, dal: categories.dal },
  topBreakfastItems: topBreakfastItems.slice(0, 5),
  topDinnerItems: topDinnerItems.slice(0, 5),
  sweetTreats: sweetTreats.slice(0, 12),
  snackHighlights: snackHighlights.slice(0, 12),
  dayPatterns: dayPatterns
    .slice(0, 6)
    .map(({ dayName, signature }) => ({ dayName, signature: signature.slice(0, 2) })),
};

export default function WrappedPage() {
  return <WrappedClient stats={stats} />;
}
