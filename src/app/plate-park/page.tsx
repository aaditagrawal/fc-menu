import type { Metadata } from "next";
import { PlatePark } from "./PlatePark";

export const metadata: Metadata = {
  title: { absolute: "Plate Park · The Indian Kitchen" },
  description: "Ride a BMX around a breakfast thali on the Udupi coast.",
};

export default function PlateParkPage() {
  return <PlatePark />;
}
