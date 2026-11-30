import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { MenuPage } from "@/components/MenuPage";
import cover from "./wrapped-2026/mix/three/cover.webp";
import css from "./menu-preview/preview.module.css";

export const metadata = {
  title: {
    default: "Food Court Menus - The Indian Kitchen",
    template: "%s - The Indian Kitchen",
  },
  description: "A fast, friendly viewer for weekly menus with time-aware highlighting (IST).",
  alternates: {
    canonical: "/",
  },
};

export default function Home() {
  return (
    <MenuPage>
      <Link href="/wrapped-2026" prefetch={false} className={css.card}>
        <Image src={cover} alt="" width={64} height={64} className={css.thali} />
        <span>Wrapped 2026</span>
        <ArrowRight size={22} aria-hidden="true" className={css.arrow} />
      </Link>
    </MenuPage>
  );
}
