"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  Home,
  Library,
  Layers3,
  GraduationCap,
  BookCopy,
  Users,
  Scissors,
  ShoppingBasket,
  Printer,
  ClipboardList,
  Receipt,
  Boxes,
  UserRound,
  Truck,
  BarChart3,
  Star,
  Settings,
  ChevronsRight,
  ChevronsLeft,
  Search,
  Plus,
  FilePlus2,
  Bell,
  Moon,
  Sun,
  type LucideIcon,
} from "lucide-react";
import { Banner, type BannerProps } from "./Banner";
import { ToastProvider } from "./Toast";
import { saveSettings } from "@/app/actions/inventory";
import type { Notice } from "@/lib/data";

const NAV: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/", label: "الرئيسية", icon: Home },
  { href: "/library", label: "المكتبة الرقمية", icon: Library },
  { href: "/stages", label: "المراحل التعليمية", icon: Layers3 },
  { href: "/grades", label: "الصفوف الدراسية", icon: GraduationCap },
  { href: "/subjects", label: "المواد الدراسية", icon: BookCopy },
  { href: "/teachers", label: "المدرسون", icon: Users },
  { href: "/pdf-split", label: "تقسيم PDF", icon: Scissors },
  { href: "/basket", label: "سلة الطالب", icon: ShoppingBasket },
  { href: "/print", label: "مركز الطباعة", icon: Printer },
  { href: "/orders", label: "الطلبات", icon: ClipboardList },
  { href: "/sales", label: "المبيعات والفواتير", icon: Receipt },
  { href: "/inventory", label: "المخزون", icon: Boxes },
  { href: "/customers", label: "العملاء", icon: UserRound },
  { href: "/suppliers", label: "الموردون", icon: Truck },
  { href: "/reports", label: "التقارير", icon: BarChart3 },
  { href: "/favorites", label: "المفضلة", icon: Star },
  { href: "/settings", label: "الإعدادات", icon: Settings },
];

export type ShellProps = {
  banner: BannerProps;
  basketCount: number;
  notices: Notice[];
  collapsed: boolean;
  theme: string;
  businessName: string;
  support: { name: string; phone: string };
  children: ReactNode;
};

export function Shell(p: ShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(p.collapsed);
  const [dark, setDark] = useState(p.theme === "dark");
  const [q, setQ] = useState("");
  const [bell, setBell] = useState(false);

  const toggleSidebar = () => {
    const n = !collapsed;
    setCollapsed(n);
    document.cookie = `mz_sidebar=${n ? 1 : 0}; path=/; max-age=31536000`;
  };
  const toggleTheme = () => {
    const n = !dark;
    setDark(n);
    document.documentElement.classList.toggle("dark", n);
    saveSettings({ theme: n ? "dark" : "light" });
  };
  const active = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/"));

  const quick = [
    { href: "/library?new=1", label: "إضافة كتاب", icon: Plus, cls: "btn-primary" },
    { href: "/pdf-split", label: "تقسيم PDF", icon: Scissors, cls: "" },
    { href: "/basket", label: "طلب جديد", icon: ShoppingBasket, cls: "" },
    { href: "/sales?new=1", label: "فاتورة جديدة", icon: FilePlus2, cls: "" },
  ];

  return (
    <ToastProvider>
      <div className="flex min-h-screen">
        {/* الشريط الجانبي (يمين) */}
        <aside
          className={`no-print sticky top-0 z-30 flex h-screen shrink-0 flex-col bg-navy text-blue-100 transition-[width] duration-300 dark:bg-[#0d1530] ${collapsed ? "w-[72px]" : "w-64"}`}
        >
          <Link href="/" className="flex items-center gap-3 border-b border-white/10 px-4 py-4">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-accent to-amber-300 text-lg font-black text-navy shadow-lg">م</span>
            {!collapsed && (
              <span className="leading-tight">
                <span className="block text-lg font-black tracking-wider text-white" dir="ltr">
                  MALZAMA
                </span>
                <span className="block text-[11px] text-blue-200/80">إدارة المذكرات والكتب</span>
              </span>
            )}
          </Link>
          <nav className="flex-1 space-y-0.5 overflow-y-auto px-2.5 py-3">
            {NAV.map((n) => {
              const on = active(n.href);
              return (
                <Link
                  key={n.href}
                  href={n.href}
                  title={n.label}
                  className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                    on ? "bg-white/12 text-white" : "text-blue-200/85 hover:bg-white/8 hover:text-white"
                  } ${collapsed ? "justify-center" : ""}`}
                >
                  {on && <span className="absolute right-0 top-2 bottom-2 w-1 rounded-l bg-accent" />}
                  <n.icon size={19} className={on ? "text-accent" : ""} />
                  {!collapsed && <span className="flex-1">{n.label}</span>}
                  {n.href === "/basket" && p.basketCount > 0 && (
                    <span className={`grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-[11px] font-black text-navy ${collapsed ? "absolute left-1 top-1" : ""}`}>
                      {p.basketCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
          <button onClick={toggleSidebar} className="m-3 flex items-center justify-center gap-2 rounded-xl border border-white/10 py-2 text-xs font-semibold text-blue-200 transition hover:bg-white/10">
            {collapsed ? <ChevronsLeft size={16} /> : <ChevronsRight size={16} />}
            {!collapsed && "طيّ القائمة"}
          </button>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <Banner {...p.banner} />

          {/* شريط الأدوات */}
          <div className="no-print sticky top-0 z-20 flex flex-wrap items-center gap-2 border-b border-line bg-surface/90 px-5 py-2.5 backdrop-blur">
            <form
              className="relative min-w-[200px] max-w-md flex-1"
              onSubmit={(e) => {
                e.preventDefault();
                router.push(`/library?q=${encodeURIComponent(q.trim())}`);
              }}
            >
              <Search size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted" />
              <input className="input !pr-9" placeholder="بحث عام: كتاب، مدرس، مادة، صف…" value={q} onChange={(e) => setQ(e.target.value)} />
            </form>
            <div className="flex flex-wrap items-center gap-2">
              {quick.map((b) => (
                <Link key={b.href} href={b.href} className={`btn btn-sm ${b.cls}`} title={b.label}>
                  <b.icon size={15} />
                  <span className="hidden xl:inline">{b.label}</span>
                </Link>
              ))}
            </div>
            <div className="mr-auto flex items-center gap-2">
              <div className="relative">
                <button className="btn btn-sm relative" onClick={() => setBell(!bell)} aria-label="الإشعارات">
                  <Bell size={16} />
                  {p.notices.length > 0 && <span className="absolute -left-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">{p.notices.length}</span>}
                </button>
                {bell && (
                  <div className="card page-enter absolute left-0 top-11 z-40 w-72 p-2">
                    <p className="px-2 py-1 text-xs font-bold text-muted">الإشعارات</p>
                    {p.notices.length === 0 && <p className="px-2 py-4 text-center text-sm text-muted">لا توجد تنبيهات 🎉</p>}
                    {p.notices.map((n) => (
                      <Link key={n.text} href={n.href} onClick={() => setBell(false)} className="block rounded-lg px-2 py-2 text-sm font-semibold hover:bg-soft">
                        {n.kind === "stock" ? "📦" : n.kind === "late" ? "⏰" : "💳"} {n.text}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
              <button className="btn btn-sm" onClick={toggleTheme} aria-label="تبديل الوضع">
                {dark ? <Sun size={16} /> : <Moon size={16} />}
              </button>
              <Link href="/settings" className="btn btn-sm" aria-label="الإعدادات">
                <Settings size={16} />
              </Link>
              <div className="flex items-center gap-2 rounded-xl border border-line px-2.5 py-1">
                <span className="grid h-7 w-7 place-items-center rounded-full bg-royal text-xs font-bold text-white">و</span>
                <span className="hidden text-xs leading-tight md:block">
                  <b className="block">{p.support.name}</b>
                  <span className="text-muted">{p.businessName}</span>
                </span>
              </div>
            </div>
          </div>

          <main className="page-enter min-w-0 flex-1 p-5">{p.children}</main>
          <footer className="no-print border-t border-line px-5 py-3 text-center text-xs text-muted">
            MALZAMA © {new Date().getFullYear()} — المطور والدعم الفني: {p.support.name} — <span dir="ltr">{p.support.phone}</span>
          </footer>
        </div>
      </div>
    </ToastProvider>
  );
}
