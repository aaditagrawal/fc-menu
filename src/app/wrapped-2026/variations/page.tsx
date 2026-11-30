import Link from "next/link";
import shared from "../shared.module.css";
import css from "./picker.module.css";

const TAKES = [
  {
    href: "/wrapped-2026",
    name: "Mix",
    blurb: "Tap. Reel posters with the year grid. The current pick.",
  },
  {
    href: "/wrapped-2026/thali",
    name: "One Plate",
    blurb: "Scroll. A single plate becomes the whole year.",
  },
  { href: "/wrapped-2026/reel", name: "Reel", blurb: "Tap. Loud colour posters, one number each." },
  {
    href: "/wrapped-2026/dots",
    name: "Every Day",
    blurb: "Scroll. One dot per day, lit by what was served.",
  },
  { href: "/wrapped-2026/previous", name: "First draft", blurb: "The original 13-slide deck." },
];

export default function VariationsPage() {
  return (
    <div className={`${shared.root} ${css.root}`}>
      <header className={css.head}>
        <p className={shared.kicker}>All the takes</p>
        <h1 className={css.title}>
          <span className={shared.rose}>FC2</span> Menu Wrapped{" "}
          <span className={shared.yellow}>2026</span>
        </h1>
      </header>
      <div className={css.cards}>
        {TAKES.map((take) => (
          <Link key={take.href} href={take.href} className={css.card}>
            <h2>{take.name}</h2>
            <p>{take.blurb}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
