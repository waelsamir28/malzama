"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, Scissors, Pencil, Star, ShoppingBasket, Info, Library, LayoutGrid, List, Rows4, Plus, Search, ChevronLeft, FolderOpen, FileText } from "lucide-react";
import type { BookRow } from "@/lib/data";
import { BOOK_STATUS } from "@/lib/entities";
import { toggleFavorite, addToBasket } from "@/app/actions/books";
import { BookCover } from "./BookCover";
import { BookForm } from "./BookForm";
import { Badge, Empty, Modal, PageHeader, money, useRun } from "./ui";

type Opts = {
  stages: { id: number; name: string }[];
  grades: { id: number; name: string; stageId: number | null }[];
  subjects: { id: number; name: string; gradeId: number | null; teacherId: number | null }[];
  teachers: { id: number; name: string }[];
};
type View = "shelf" | "grid" | "list" | "compact";
type Sort = "date" | "name" | "price" | "pages" | "teacher" | "popular";

const VIEWS: { k: View; label: string; icon: typeof Library }[] = [
  { k: "shelf", label: "رفوف", icon: Library },
  { k: "grid", label: "بطاقات", icon: LayoutGrid },
  { k: "list", label: "جدول", icon: List },
  { k: "compact", label: "مختصر", icon: Rows4 },
];

const statusTone = (s: string) => (s === "available" ? "green" : s === "draft" ? "orange" : "gray");

export function LibraryClient({
  books,
  opts,
  initialView,
  initialQ = "",
  openNew = false,
  title = "المكتبة الرقمية",
  subtitle = "المرحلة ← الصف ← المادة ← الكتب ← الأجزاء",
  allowAdd = true,
}: {
  books: BookRow[];
  opts: Opts;
  initialView: View;
  initialQ?: string;
  openNew?: boolean;
  title?: string;
  subtitle?: string;
  allowAdd?: boolean;
}) {
  const router = useRouter();
  const { run } = useRun();
  const [view, setViewState] = useState<View>(initialView);
  const [q, setQ] = useState(initialQ);
  const [stageId, setStageId] = useState<number | null>(null);
  const [gradeId, setGradeId] = useState<number | null>(null);
  const [subjectId, setSubjectId] = useState<number | null>(null);
  const [teacherId, setTeacherId] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState<Sort>("date");
  const [selected, setSelected] = useState<number | null>(null);
  const [preview, setPreview] = useState<BookRow | null>(null);
  const [form, setForm] = useState<{ open: boolean; book: BookRow | null }>({ open: openNew, book: null });

  useEffect(() => setQ(initialQ), [initialQ]);

  const setView = (v: View) => {
    setViewState(v);
    document.cookie = `mz_view=${v}; path=/; max-age=31536000`;
  };

  // Space يفتح/يغلق المعاينة للكتاب المحدد
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.code !== "Space" || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName) || form.open) return;
      if (preview) {
        e.preventDefault();
        setPreview(null);
      } else if (selected) {
        const b = books.find((x) => x.id === selected);
        if (b) {
          e.preventDefault();
          setPreview(b);
        }
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [preview, selected, books, form.open]);

  const base = useMemo(() => {
    const s = q.trim().toLowerCase();
    return books
      .filter((b) => !s || [b.title, b.teacherName, b.subjectName, b.stageName, b.gradeName, b.description, `جزء ${b.partsCount}`].some((x) => x?.toLowerCase().includes(s)))
      .filter((b) => !teacherId || String(b.teacherId) === teacherId)
      .filter((b) => !status || b.status === status);
  }, [books, q, teacherId, status]);

  const filtered = useMemo(() => {
    const out = base.filter((b) => (!stageId || b.stageId === stageId) && (!gradeId || b.gradeId === gradeId) && (!subjectId || b.subjectId === subjectId));
    const cmp: Record<Sort, (a: BookRow, b: BookRow) => number> = {
      date: (a, b) => b.createdAt.localeCompare(a.createdAt),
      name: (a, b) => a.title.localeCompare(b.title, "ar"),
      price: (a, b) => b.price - a.price,
      pages: (a, b) => b.pages - a.pages,
      teacher: (a, b) => (a.teacherName ?? "").localeCompare(b.teacherName ?? "", "ar"),
      popular: (a, b) => b.printCount - a.printCount,
    };
    return [...out].sort(cmp[sort]);
  }, [base, stageId, gradeId, subjectId, sort]);

  // مجلدات التنقل التالية
  const folders = useMemo(() => {
    const count = (pred: (b: BookRow) => boolean) => base.filter(pred).length;
    if (!stageId) return opts.stages.map((s) => ({ id: s.id, name: s.name, n: count((b) => b.stageId === s.id), level: "stage" as const })).filter((f) => f.n);
    if (!gradeId) return opts.grades.filter((g) => g.stageId === stageId).map((g) => ({ id: g.id, name: g.name, n: count((b) => b.gradeId === g.id), level: "grade" as const })).filter((f) => f.n);
    if (!subjectId)
      return opts.subjects
        .filter((s) => s.gradeId === gradeId)
        .map((s) => ({ id: s.id, name: s.name, n: count((b) => b.subjectId === s.id), level: "subject" as const }))
        .filter((f) => f.n);
    return [];
  }, [base, opts, stageId, gradeId, subjectId]);

  const crumbs = [
    { label: "المكتبة", on: () => (setStageId(null), setGradeId(null), setSubjectId(null)) },
    ...(stageId ? [{ label: opts.stages.find((s) => s.id === stageId)?.name ?? "", on: () => (setGradeId(null), setSubjectId(null)) }] : []),
    ...(gradeId ? [{ label: opts.grades.find((s) => s.id === gradeId)?.name ?? "", on: () => setSubjectId(null) }] : []),
    ...(subjectId ? [{ label: opts.subjects.find((s) => s.id === subjectId)?.name ?? "", on: () => {} }] : []),
  ];

  const groups = useMemo(() => {
    const m = new Map<string, { label: string; items: BookRow[] }>();
    for (const b of filtered) {
      const k = `${b.gradeId}-${b.subjectId}`;
      if (!m.has(k)) m.set(k, { label: [b.gradeName ?? "بدون صف", b.subjectName ?? "بدون مادة"].join(" ‹ "), items: [] });
      m.get(k)!.items.push(b);
    }
    return [...m.values()];
  }, [filtered]);

  const Actions = ({ b, labels = false }: { b: BookRow; labels?: boolean }) => (
    <div className="flex flex-wrap items-center gap-1">
      <button className="btn btn-sm !px-2" title="معاينة (Space)" onClick={() => setPreview(b)}>
        <Eye size={14} />
        {labels && "معاينة"}
      </button>
      <Link className="btn btn-sm !px-2" title="تقسيم PDF" href={`/pdf-split?book=${b.id}`}>
        <Scissors size={14} />
        {labels && "تقسيم"}
      </Link>
      <button className="btn btn-sm !px-2" title="تعديل" onClick={() => setForm({ open: true, book: b })}>
        <Pencil size={14} />
        {labels && "تعديل"}
      </button>
      <button className="btn btn-sm !px-2" title="المفضلة" onClick={() => run(() => toggleFavorite(b.id))}>
        <Star size={14} className={b.isFavorite ? "fill-accent text-accent" : ""} />
      </button>
      <button className="btn btn-sm !px-2" title="إضافة لسلة الطالب" onClick={() => run(() => addToBasket(b.id, null), "أُضيف إلى سلة الطالب")}>
        <ShoppingBasket size={14} />
        {labels && "للسلة"}
      </button>
      <Link className="btn btn-sm !px-2" title="عرض التفاصيل" href={`/library/${b.id}`}>
        <Info size={14} />
        {labels && "التفاصيل"}
      </Link>
    </div>
  );

  const sel = (b: BookRow) => ({
    tabIndex: 0,
    onClick: () => setSelected(b.id),
    onFocus: () => setSelected(b.id),
    onDoubleClick: () => router.push(`/library/${b.id}`),
  });

  return (
    <div>
      <PageHeader
        title={title}
        subtitle={subtitle}
        actions={
          allowAdd && (
            <button className="btn btn-primary" onClick={() => setForm({ open: true, book: null })}>
              <Plus size={16} /> إضافة كتاب
            </button>
          )
        }
      />

      {/* شريط البحث والفلاتر وطرق العرض */}
      <div className="card mb-4 flex flex-wrap items-center gap-2 p-3">
        <div className="relative min-w-[220px] flex-1">
          <Search size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted" />
          <input className="input !pr-9" placeholder="بحث فوري: كتاب، مدرس، مادة، مرحلة، صف، جزء…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className="input !w-auto" value={teacherId} onChange={(e) => setTeacherId(e.target.value)}>
          <option value="">كل المدرسين</option>
          {opts.teachers.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        <select className="input !w-auto" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">كل الحالات</option>
          {Object.entries(BOOK_STATUS).map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
        <select className="input !w-auto" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
          <option value="date">الأحدث</option>
          <option value="name">الاسم</option>
          <option value="price">السعر</option>
          <option value="pages">عدد الصفحات</option>
          <option value="teacher">المدرس</option>
          <option value="popular">الأكثر استخدامًا</option>
        </select>
        <div className="flex overflow-hidden rounded-xl border border-line">
          {VIEWS.map((v) => (
            <button key={v.k} onClick={() => setView(v.k)} title={v.label} className={`flex items-center gap-1.5 px-3 py-2 text-xs font-bold transition ${view === v.k ? "bg-royal text-white" : "bg-surface text-muted hover:bg-soft"}`}>
              <v.icon size={15} />
              <span className="hidden md:inline">{v.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* مسار التنقل + المجلدات */}
      <div className="mb-4 flex flex-wrap items-center gap-1.5 text-sm">
        {crumbs.map((c, i) => (
          <span key={i} className="flex items-center gap-1.5">
            {i > 0 && <ChevronLeft size={14} className="text-muted" />}
            <button onClick={c.on} className={`rounded-lg px-2 py-1 font-bold ${i === crumbs.length - 1 ? "bg-soft text-royal" : "text-muted hover:bg-soft"}`}>
              {c.label}
            </button>
          </span>
        ))}
        <span className="mr-2 text-xs text-muted">({filtered.length.toLocaleString("ar-EG")} كتاب)</span>
      </div>
      {folders.length > 0 && (
        <div className="mb-5 flex flex-wrap gap-2">
          {folders.map((f) => (
            <button
              key={`${f.level}-${f.id}`}
              onClick={() => (f.level === "stage" ? setStageId(f.id) : f.level === "grade" ? setGradeId(f.id) : setSubjectId(f.id))}
              className="card flex items-center gap-2 px-3.5 py-2 text-sm font-bold transition hover:-translate-y-0.5 hover:border-royal"
            >
              <FolderOpen size={16} className="text-accent" />
              {f.name}
              <span className="rounded-full bg-soft px-2 text-xs text-royal">{f.n}</span>
            </button>
          ))}
        </div>
      )}

      {filtered.length === 0 && (
        <div className="card">
          <Empty text="لا توجد كتب مطابقة. جرّب تغيير البحث أو أضف كتابًا جديدًا." icon={<Library size={34} />} />
        </div>
      )}

      {/* عرض الرفوف */}
      {view === "shelf" &&
        groups.map((g) => (
          <section key={g.label} className="mb-8">
            <h3 className="mb-2 flex items-center gap-2 text-base font-extrabold">
              <span className="h-5 w-1.5 rounded bg-accent" />
              {g.label}
              <span className="text-xs font-semibold text-muted">{g.items.length} كتاب</span>
            </h3>
            <div className="card overflow-x-auto !rounded-xl bg-gradient-to-b from-soft/70 to-surface">
              <div className="flex min-w-full w-max">
                {g.items.map((b) => (
                  <div key={b.id} className={`book-hover group w-48 shrink-0 outline-none ${selected === b.id ? "bg-royal/5" : ""}`} {...sel(b)}>
                    <div className="relative flex h-[232px] items-end justify-center px-3 pb-0">
                      <div className="relative">
                        <BookCover book={b} className="w-36" />
                        <div className="absolute inset-x-0 bottom-2 z-10 flex justify-center opacity-0 transition group-hover:opacity-100 group-focus:opacity-100">
                          <div className="rounded-xl bg-navy/90 p-1 shadow-lg backdrop-blur">
                            <div className="flex gap-0.5 [&_.btn]:border-0 [&_.btn]:bg-transparent [&_.btn]:text-white [&_.btn:hover]:bg-white/15">
                              <button className="btn btn-sm !px-1.5" onClick={() => setPreview(b)} title="معاينة">
                                <Eye size={14} />
                              </button>
                              <button className="btn btn-sm !px-1.5" onClick={() => run(() => toggleFavorite(b.id))} title="مفضلة">
                                <Star size={14} className={b.isFavorite ? "fill-accent text-accent" : ""} />
                              </button>
                              <button className="btn btn-sm !px-1.5" onClick={() => run(() => addToBasket(b.id, null), "أُضيف إلى السلة")} title="للسلة">
                                <ShoppingBasket size={14} />
                              </button>
                            </div>
                          </div>
                        </div>
                        {b.isFavorite && <Star size={16} className="absolute -top-1 left-1 z-10 fill-accent text-accent drop-shadow" />}
                      </div>
                    </div>
                    <div className="shelf-board" />
                    <div className="space-y-0.5 px-3 pb-4 pt-2.5">
                      <Link href={`/library/${b.id}`} className="line-clamp-2 text-sm font-extrabold leading-snug hover:text-royal">
                        {b.title}
                      </Link>
                      <p className="line-clamp-1 text-xs text-muted">{b.teacherName ?? "—"}</p>
                      <p className="text-[11px] text-muted">
                        {b.partsCount} أجزاء · {b.pages} ص
                      </p>
                      <div className="flex items-center justify-between pt-1">
                        <b className="text-sm text-royal">{money(b.price)}</b>
                        <Badge tone={statusTone(b.status)}>{BOOK_STATUS[b.status]}</Badge>
                      </div>
                    </div>
                  </div>
                ))}
                <div className="flex min-w-6 flex-1 flex-col">
                  <div className="h-[232px]" />
                  <div className="shelf-board" />
                </div>
              </div>
            </div>
          </section>
        ))}

      {/* عرض البطاقات */}
      {view === "grid" && (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(290px,1fr))] gap-4">
          {filtered.map((b) => (
            <div key={b.id} className={`card book-hover flex gap-4 p-4 outline-none transition hover:border-royal/50 ${selected === b.id ? "ring-2 ring-royal/40" : ""}`} {...sel(b)}>
              <BookCover book={b} className="w-28" />
              <div className="flex min-w-0 flex-1 flex-col">
                <Link href={`/library/${b.id}`} className="line-clamp-2 font-extrabold leading-snug hover:text-royal">
                  {b.title}
                </Link>
                <p className="mt-1 text-xs text-muted">{b.teacherName ?? "—"}</p>
                <p className="text-xs text-muted">
                  {b.subjectName ?? "—"} · {b.gradeName ?? "—"}
                </p>
                <p className="mt-1 text-xs text-muted">
                  {b.partsCount} أجزاء · {b.pages} صفحة
                </p>
                <div className="mt-2 flex items-center justify-between">
                  <b className="text-royal">{money(b.price)}</b>
                  <Badge tone={statusTone(b.status)}>{BOOK_STATUS[b.status]}</Badge>
                </div>
                <div className="mt-auto pt-3">
                  <Actions b={b} />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* عرض الجدول */}
      {view === "list" && filtered.length > 0 && (
        <div className="card overflow-x-auto">
          <table className="w-full">
            <thead className="border-b border-line bg-soft/60">
              <tr>
                {["", "الكتاب", "المدرس", "المادة", "الصف", "الأجزاء", "الصفحات", "السعر", "الطباعة", "الحالة", "إجراءات"].map((h) => (
                  <th key={h} className="th">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((b) => (
                <tr key={b.id} className={`border-b border-line/60 outline-none last:border-0 hover:bg-soft/40 ${selected === b.id ? "bg-royal/5" : ""}`} {...sel(b)}>
                  <td className="td w-12">
                    <BookCover book={b} className="w-9" />
                  </td>
                  <td className="td max-w-64 font-bold">
                    <Link href={`/library/${b.id}`} className="hover:text-royal">
                      {b.title}
                    </Link>
                    {b.hasPdf && <FileText size={12} className="mr-1 inline text-royal" />}
                  </td>
                  <td className="td">{b.teacherName ?? "—"}</td>
                  <td className="td">{b.subjectName ?? "—"}</td>
                  <td className="td">{b.gradeName ?? "—"}</td>
                  <td className="td">{b.partsCount}</td>
                  <td className="td">{b.pages}</td>
                  <td className="td font-bold text-royal">{money(b.price)}</td>
                  <td className="td">{b.printCount}</td>
                  <td className="td">
                    <Badge tone={statusTone(b.status)}>{BOOK_STATUS[b.status]}</Badge>
                  </td>
                  <td className="td">
                    <Actions b={b} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* العرض المختصر */}
      {view === "compact" && filtered.length > 0 && (
        <div className="card divide-y divide-line/70">
          {filtered.map((b) => (
            <div key={b.id} className={`flex items-center gap-3 px-3 py-1.5 outline-none hover:bg-soft/50 ${selected === b.id ? "bg-royal/5" : ""}`} {...sel(b)}>
              <span className="h-6 w-1.5 shrink-0 rounded" style={{ background: b.coverColor }} />
              <Link href={`/library/${b.id}`} className="min-w-0 flex-1 truncate text-sm font-bold hover:text-royal">
                {b.title}
              </Link>
              <span className="hidden w-32 truncate text-xs text-muted md:block">{b.teacherName ?? "—"}</span>
              <span className="hidden w-28 truncate text-xs text-muted lg:block">{b.subjectName ?? "—"}</span>
              <span className="w-16 text-xs text-muted">{b.pages} ص</span>
              <b className="w-20 text-sm text-royal">{money(b.price)}</b>
              <Actions b={b} />
            </div>
          ))}
        </div>
      )}

      <p className="mt-4 text-xs text-muted">نصيحة: اضغط على أي كتاب ثم اضغط Space للمعاينة السريعة، وانقر مرتين لفتح التفاصيل.</p>

      <Modal open={!!preview} onClose={() => setPreview(null)} title={preview?.title ?? ""} wide>
        {preview && (
          <div className="grid gap-5 md:grid-cols-[180px_1fr]">
            <div className="space-y-3">
              <BookCover book={preview} className="w-full" />
              <Actions b={preview} labels />
            </div>
            <div>
              <dl className="mb-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                {[
                  ["المدرس", preview.teacherName],
                  ["المادة", preview.subjectName],
                  ["المرحلة", preview.stageName],
                  ["الصف", preview.gradeName],
                  ["الأجزاء", preview.partsCount],
                  ["الصفحات", preview.pages],
                  ["السعر", money(preview.price)],
                  ["مرات الطباعة", preview.printCount],
                ].map(([k, v]) => (
                  <div key={String(k)}>
                    <dt className="text-xs text-muted">{k}</dt>
                    <dd className="font-bold">{v ?? "—"}</dd>
                  </div>
                ))}
              </dl>
              {preview.description && <p className="mb-3 text-sm text-muted">{preview.description}</p>}
              {preview.hasPdf ? (
                <iframe title="معاينة PDF" src={`/api/books/${preview.id}/files?kind=pdf`} className="h-[420px] w-full rounded-xl border border-line" />
              ) : (
                <div className="grid h-40 place-items-center rounded-xl border border-dashed border-line text-sm text-muted">لا يوجد ملف PDF مرتبط. ارفعه من صفحة التفاصيل.</div>
              )}
            </div>
          </div>
        )}
      </Modal>

      <BookForm open={form.open} onClose={() => setForm({ open: false, book: null })} book={form.book} opts={opts} onSaved={(id) => !form.book && router.push(`/library/${id}`)} />
    </div>
  );
}
