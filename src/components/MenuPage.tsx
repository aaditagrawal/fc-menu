import * as stylex from "@stylexjs/stylex";

import { MenuViewer } from "@/components/MenuViewer";
import { getEffectiveWeekMenu } from "@/data/weeks";
import { sxc } from "@/lib/utils";

const styles = stylex.create({
  page: {
    paddingInline: {
      default: "1rem",
      "@media (min-width: 640px)": "1.5rem",
      "@media (min-width: 768px)": "2rem",
    },
    paddingBlock: "2rem",
  },
  inner: {
    marginInline: "auto",
    maxWidth: "56rem",
    display: "flex",
    flexDirection: "column",
    rowGap: "1.5rem",
  },
});

export async function MenuPage({ children }: { children?: React.ReactNode }) {
  const initialWeek = await getEffectiveWeekMenu();

  return (
    <div {...sxc("scroll-optimized", styles.page)}>
      <div {...stylex.props(styles.inner)}>
        <MenuViewer initialWeekId={null} initialWeek={initialWeek}>
          {children}
        </MenuViewer>
      </div>
    </div>
  );
}
