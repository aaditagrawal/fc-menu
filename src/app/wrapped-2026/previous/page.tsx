import wrappedData from "@/data/wrapped-2026.json";
import { Wrapped2026Deck } from "./Wrapped2026Deck";
import type { Wrapped2026Data } from "../types";

const DATA: Wrapped2026Data = wrappedData;

export default function PreviousWrappedPage() {
  return <Wrapped2026Deck data={DATA} />;
}
