import type { Metadata } from "next";
import { DM_Sans } from "next/font/google";

const dmSans = DM_Sans({ variable: "--font-dm-sans", subsets: ["latin"] });
const WRAPPER_STYLE = { display: "contents" } satisfies React.CSSProperties;

export const metadata: Metadata = {
  title: "The Indian Kitchen Wrapped 2026",
  description: "A year of eating at the Indian Kitchen, January to November 2026.",
};

export default function Wrapped2026Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className={dmSans.variable} style={WRAPPER_STYLE}>
      {children}
    </div>
  );
}
