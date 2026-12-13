import Link from "next/link";
import { sql, desc, notInArray, lte } from "drizzle-orm";
import { BookMarked, Layers, FileStack, ClipboardCheck, Banknote, Wallet, Hourglass, Printer, PackageX, Sparkles } from "lucide-react";
import { db } from "@/db";
import { books, bookParts, orders, invoices, payments, printJobs, materials, activities } from "@/db/schema";
import { getBookRows, fmtMoney } from "@/lib/data";
import { getSettings } from "@/lib/settings";
import { BookCover } from "@/components/BookCover";

export const dynamic = "force-dynamic";

export default async function Dashboard() {
  const s = await getSettings();
  const n = sql<number>`count(*)`;
  const [bookAgg, [partAgg], [ordersToday], [salesToday], [revenue], [openOrders], [activeJobs], low, acts, latest] = await Promise.all([
    db.select({ c: n, pages: sql<number>`coalesce(sum(${books.pages}), 0)` }).from(books),
    db.select({ c: n }).from(bookParts),
    db.select({ c: n }).from(orders).where(sql`date(${orders.createdAt}, 'localtime') = date('now', 'localtime')`),
    db.select({ t: sql<number>`coalesce(sum(${invoices.total}), 0)` }).from(invoices).where(sql`date(${invoices.createdAt}, 'localtime') = date('now', 'localtime') and ${invoices.status} <> 'cancelled'`),
    db.select({ t: sql<number>`coalesce(sum(${payments.amount}), 0)` }).from(payments),
    db.select({ c: n }).from(orders).where(notInArray(orders.status, ["delivered", "cancelled"])),
    db.select({ c: n }).from(printJobs).where(notInArray(printJobs.status, ["completed", "cancelled", "failed"])),
    db.select().from(materials).where(lte(materials.quantity, materials.reorderLevel)),
    db.select().from(activities).orderBy(desc(activities.id)).limit(8),
    getBookRows(),
  ]);
  const b = bookAgg[0];
  const cards = [
    { label: "إجمالي الكتب", value: b.c, icon: BookMarked, href: "/library", tone: "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300" },
    { label: "إجمالي الأجزاء", value: partAgg.c, icon: Layers, href: "/library", tone: "bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300" },
    { label: "إجمالي الصفحات", value: b.pages.toLocaleString("ar-EG"), icon: FileStack, href: "/library", tone: "bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300" },
    { label: "طلبات اليوم", value: ordersToday.c, icon: ClipboardCheck, href: "/orders", tone: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300" },
    { label: "مبيعات اليوم", value: fmtMoney(salesToday.t, s.currency), icon: Banknote, href: "/sales", tone: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300" },
    { label: "الإيرادات المحصّلة", value: fmtMoney(revenue.t, s.currency), icon: Wallet, href: "/reports", tone: "bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-teal-300" },
    { label: "طلبات قيد التنفيذ", value: openOrders.c, icon: Hourglass, href: "/orders", tone: "bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300" },
    { label: "عمليات الطباعة الجارية", value: activeJobs.c, icon: Printer, href: "/print", tone: "bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300" },
    { label: "مخزون منخفض", value: low.length, icon: PackageX, href: "/inventory", tone: low.length ? "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300" : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300" },
  ];
  const kindDot: Record<string, string> = { success: "bg-emerald-500", warn: "bg-amber-500", info: "bg-royal", system: "bg-indigo-400" };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-[repeat(auto-fill,minmax(210px,1fr))] gap-4">
        {cards.map((c) => (
          <Link key={c.label} href={c.href} className="card flex items-center gap-3 p-4 transition hover:-translate-y-0.5 hover:border-royal/50">
            <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${c.tone}`}>
              <c.icon size={22} />
            </span>
            <span>
              <span className="block text-xs font-semibold text-muted">{c.label}</span>
              <span className="block text-xl font-extrabold">{c.value}</span>
            </span>
          </Link>
        ))}
      </div>

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-extrabold">
            <Sparkles size={18} className="text-accent" /> أحدث الكتب
          </h2>
          <Link href="/library" className="text-sm font-bold text-royal">
            كل المكتبة ←
          </Link>
        </div>
        {latest.length === 0 ? (
          <div className="card p-8 text-center text-sm text-muted">لا توجد كتب بعد. ابدأ بإضافة أول كتاب من زر «إضافة كتاب».</div>
        ) : (
          <div className="card overflow-x-auto !rounded-xl bg-gradient-to-b from-soft/70 to-surface">
            <div className="flex w-max min-w-full">
              {latest.slice(0, 10).map((bk) => (
                <Link key={bk.id} href={`/library/${bk.id}`} className="book-hover w-44 shrink-0">
                  <div className="flex h-[220px] items-end justify-center px-3">
                    <BookCover book={bk} className="w-32" />
                  </div>
                  <div className="shelf-board" />
                  <div className="px-3 pb-3 pt-2">
                    <p className="line-clamp-1 text-sm font-extrabold">{bk.title}</p>
                    <p className="line-clamp-1 text-xs text-muted">{bk.teacherName ?? "—"}</p>
                  </div>
                </Link>
              ))}
              <div className="flex flex-1 flex-col">
                <div className="h-[220px]" />
                <div className="shelf-board" />
              </div>
            </div>
          </div>
        )}
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="mb-3 text-lg font-extrabold">آخر النشاطات</h2>
          <ul className="space-y-2.5">
            {acts.length === 0 && <li className="text-sm text-muted">لا توجد نشاطات.</li>}
            {acts.map((a) => (
              <li key={a.id} className="flex items-start gap-2.5 text-sm">
                <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${kindDot[a.kind] ?? "bg-slate-400"}`} />
                <span className="flex-1">{a.text}</span>
                <span className="shrink-0 text-xs text-muted">{new Date(a.createdAt).toLocaleString("ar-EG", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="card p-5">
          <h2 className="mb-3 text-lg font-extrabold">تنبيهات المخزون</h2>
          {low.length === 0 ? (
            <p className="text-sm text-emerald-600">كل الأصناف فوق حد إعادة الطلب ✓</p>
          ) : (
            <ul className="space-y-2">
              {low.map((m) => (
                <li key={m.id} className="flex items-center justify-between rounded-xl bg-red-50 px-3 py-2 text-sm dark:bg-red-950/40">
                  <b>{m.name}</b>
                  <span className="text-red-600">
                    {m.quantity} / {m.reorderLevel} {m.unit}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <Link href="/inventory" className="mt-3 inline-block text-sm font-bold text-royal">
            إدارة المخزون ←
          </Link>
        </section>
      </div>
    </div>
  );
}
