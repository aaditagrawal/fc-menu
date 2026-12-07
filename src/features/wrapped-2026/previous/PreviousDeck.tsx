import wrappedData from "../data.json";
import type { Wrapped2026Data } from "../types";
import { Wrapped2026Deck } from "./Wrapped2026Deck";

const DATA: Wrapped2026Data = wrappedData;

export function PreviousDeck() {
  return <Wrapped2026Deck data={DATA} />;
}
