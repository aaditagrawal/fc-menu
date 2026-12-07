export interface SummerGap {
  from: string;
  to: string;
  missingDays: number;
}

export interface AlmanacMeta {
  year: number;
  generatedAt: string;
  firstDate: string;
  lastDate: string;
  normalWeeks: number;
  jainWeeks: number;
  normalDays: number;
  totalMeals: number;
  totalDishSlots: number;
  uniqueExactItems: number;
  uniqueNormalizedItems: number;
  missingBreakfastCount: number;
  missingBreakfastRange: string;
  summerGap: SummerGap;
  hiTeaTransitionDate: string;
  curdPickleTax: number;
  iceCreamDays: number;
  jalebiDays: number;
  focacciaDays: number;
}

export interface MealSplit {
  breakfast: number;
  lunch: number;
  snacks: number;
  dinner: number;
}

export interface WeekdaySignature {
  name: string;
  meal: string;
  count: number;
  total: number;
  pct: number;
}

export interface WeekdayProfile {
  day: string;
  short: string;
  totalDays: number;
  title: string;
  blurb: string;
  nonVegPct: MealSplit;
  nonVegCounts: MealSplit;
  signatures: WeekdaySignature[];
}

export interface RotiVariant {
  name: string;
  count: number;
}

export interface RotiSwatch {
  id: string;
  label: string;
  pantoneCode: string;
  swatchHex: string;
  inkHex: string;
  count: number;
  note: string;
  sampleDate: string;
  topVariants: RotiVariant[];
}

export interface MonthStat {
  key: string;
  label: string;
  days: number;
  meals: number;
  items: number;
  nonVeg: number;
  paneer: number;
  iceCream: number;
  jalebi: number;
  biryaniDays: number;
}

export interface BiryaniSighting {
  date: string;
  dow: string;
  meal: string;
  items: string[];
}

export interface BiryaniChronicle {
  totalDays: number;
  totalMentions: number;
  longestDroughtDays: number;
  longestDroughtFrom: string;
  longestDroughtTo: string;
  sightings: BiryaniSighting[];
}

export interface CapsLockEvent {
  date: string;
  dow: string;
  meal: string;
  label: string;
  itemCount: number;
  isMysterySingleItem: boolean;
  highlights: string[];
}

export interface BiggestMeal {
  date: string;
  dow: string;
  meal: string;
  itemCount: number;
  items: string[];
}

export interface SpellingContender {
  label: string;
  count: number;
}

export interface SpellingWar {
  id: string;
  topic: string;
  quip: string;
  contenders: SpellingContender[];
}

export interface TypoExhibit {
  id: string;
  exactText: string;
  date: string;
  dow: string;
  meal: string;
  count: number;
  verdict: string;
}

export interface RationedItem {
  name: string;
  pieces: string;
  count: number;
}

export interface DrinkStat {
  name: string;
  kind: string;
  count: number;
}

export interface NamedCount {
  name: string;
  count: number;
}

export interface EggFruitEntry {
  fruit: string;
  count: number;
}

export interface OtherSpecialEntry {
  name: string;
  count: number;
  isSweet: boolean;
}

export interface VarietyCount {
  label: string;
  count: number;
}

export interface SeafoodSighting {
  date: string;
  dow: string;
  meal: string;
  name: string;
}

export interface MultiverseData {
  rationed: RationedItem[];
  drinks: DrinkStat[];
  wildDrinkCameos: NamedCount[];
  eggFruitBarter: EggFruitEntry[];
  otherSpecial: OtherSpecialEntry[];
  varieties: VarietyCount[];
  breadPulaoCount: number;
  seafoodSightings: SeafoodSighting[];
  diySandwichCount: number;
  royalCourt: NamedCount[];
}

export interface JainLeakSample {
  date: string;
  meal: string;
  name: string;
}

export interface JainUniverseData {
  jainWeeks: number;
  overlapDays: number;
  jainPaneer: number;
  normalPaneer: number;
  paneerLiftPct: number;
  jainRawBanana: number;
  normalRawBanana: number;
  liveKitchenTags: number;
  mainKitchenTags: number;
  sep21LeakCount: number;
  sep21Samples: JainLeakSample[];
  topJainExclusives: NamedCount[];
}

export interface CompactDish {
  n: string;
  c: number;
  f: string;
  l: string;
  m: string;
  d: string;
  nv: number;
  sp: number;
}

export interface CalendarDay {
  /** Bit flags, see CAL in story.ts. */
  f: number;
  /** Dish slots served that day. */
  n: number;
}

export interface YearCalendar {
  start: string;
  days: CalendarDay[];
}

export interface WrappedExtras {
  oneHit: { count: number; total: number; names: string[] };
  dal: { servings: number; names: number; top: NamedCount[] };
  protein: NamedCount[];
  desserts: NamedCount[];
  pieceCount: { servings: number; dishes: number };
  regulars: NamedCount[];
  dosa: { days: number; sundays: number };
  iceCreamTuesdays: number;
  fishDays: number;
  teaCoffee: number;
}

export interface FruitDay {
  day: string;
  fruit: string;
  count: number;
  total: number;
  kinds: number;
}

export interface WrappedFun {
  words: number;
  dalDays: number;
  dalNames: number;
  curdMeals: number;
  mainMeals: number;
  plain: number;
  runnersUp: NamedCount[];
  lunches: number;
  distinctLunches: number;
  oneHitNames: number;
  distinctNames: number;
  places: NamedCount[];
  chicken: { meals: number; onTimetable: number };
  fruitDays: FruitDay[];
  maltBreakfasts: number;
  cerealBreakfasts: number;
  bothBreakfasts: number;
  sundayScript: { sundays: number; allSix: number };
  saturdayTea: { saturdays: number; kinds: number };
  jamun: { total: number; sundayLunch: number };
  vermicelli: NamedCount[];
  pieceWays: NamedCount[];
  biryani: { days: number; specials: number };
  yesToEverything: NamedCount[];
}

export interface Wrapped2026Data {
  meta: AlmanacMeta;
  weekdays: WeekdayProfile[];
  rotiPalette: RotiSwatch[];
  months: MonthStat[];
  biryaniChronicle: BiryaniChronicle;
  capsLockEvents: CapsLockEvent[];
  biggestMeal: BiggestMeal;
  spellingWars: SpellingWar[];
  typoExhibits: TypoExhibit[];
  multiverse: MultiverseData;
  jainUniverse: JainUniverseData;
  dishIndex: CompactDish[];
  calendar: YearCalendar;
  extras: WrappedExtras;
  fun: WrappedFun;
}
