import type { Metadata } from "next";
import type { ReactNode } from "react";
import { cookies } from "next/headers";
import "@fontsource-variable/cairo";
import "./globals.css";
import { Shell } from "@/components/Shell";
import { ensureBootstrap } from "@/lib/bootstrap";
import { getSettings } from "@/lib/settings";
import { getShellData } from "@/lib/data";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "MALZAMA — مكتبتك التعليمية في مكان واحد",
  description: "نظام احترافي لإدارة المذكرات والكتب التعليمية وتقسيم PDF والطباعة والمبيعات والمخزون",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  await ensureBootstrap();
  const [s, shell, ck] = await Promise.all([getSettings(), getShellData(), cookies()]);
  return (
    <html lang="ar" dir="rtl" className={s.theme === "dark" ? "dark" : ""}>
      <body className="antialiased">
        <Shell
          banner={{
            variant: s.bannerVariant,
            title: s.bannerTitle,
            subtitle: s.bannerSubtitle,
            welcome: s.bannerWelcome,
            showStats: s.bannerShowStats === "1",
            image: s.bannerImage,
            stats: { bookCount: shell.bookCount, partCount: shell.partCount, openOrders: shell.openOrders },
          }}
          basketCount={shell.basketCount}
          notices={shell.notices}
          collapsed={ck.get("mz_sidebar")?.value === "1"}
          theme={s.theme}
          businessName={s.businessName}
          support={{ name: s.supportName, phone: s.supportPhone }}
        >
          {children}
        </Shell>
      </body>
    </html>
  );
}
