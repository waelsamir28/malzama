"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Database, Download, Upload, ImageUp, Save } from "lucide-react";
import { pricingConfig, type AppSettings } from "@/lib/settings-defs";
import { saveSettings } from "@/app/actions/inventory";
import { calcPricing } from "@/lib/pricing";
import { Field, PageHeader, money, useRun } from "./ui";
import { useToast } from "./Toast";

const VARIANTS = [
  { k: "aurora", label: "متدرج مع إضاءة", css: "linear-gradient(115deg,#172554,#1e3a8a 45%,#2563EB)" },
  { k: "gradient", label: "متدرج هادئ", css: "linear-gradient(115deg,#172554,#2563EB)" },
  { k: "solid", label: "كحلي ثابت", css: "#172554" },
  { k: "image", label: "صورة مخصصة", css: "linear-gradient(115deg,#334155,#64748b)" },
];

function Section({ title, desc, children, onSave, pending }: { title: string; desc?: string; children: React.ReactNode; onSave?: () => void; pending?: boolean }) {
  return (
    <section className="card p-5">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold">{title}</h2>
          {desc && <p className="text-xs text-muted">{desc}</p>}
        </div>
        {onSave && (
          <button className="btn btn-primary btn-sm" onClick={onSave} disabled={pending}>
            <Save size={14} /> حفظ
          </button>
        )}
      </div>
      {children}
    </section>
  );
}

export function SettingsClient({ initial, defaultView }: { initial: AppSettings; defaultView: string }) {
  const router = useRouter();
  const toast = useToast();
  const { run, pending } = useRun();
  const [v, setV] = useState<AppSettings>(initial);
  const [view, setView] = useState(defaultView);
  const [busy, setBusy] = useState(false);
  const imgRef = useRef<HTMLInputElement>(null);
  const restoreRef = useRef<HTMLInputElement>(null);
  const set = (k: keyof AppSettings, val: string) => setV((s) => ({ ...s, [k]: val }));
  const save = (keys: (keyof AppSettings)[], msg = "تم حفظ الإعدادات") => run(() => saveSettings(Object.fromEntries(keys.map((k) => [k, v[k]]))), msg, () => router.refresh());
  const txt = (k: keyof AppSettings, label: string, type = "text") => (
    <Field label={label}>
      <input className="input" type={type} step={type === "number" ? "0.01" : undefined} value={v[k]} onChange={(e) => set(k, e.target.value)} />
    </Field>
  );

  const pickImage = (f?: File) => {
    if (!f) return;
    const img = new Image();
    img.onload = () => {
      const max = 1600;
      const sc = Math.min(1, max / img.width);
      const c = document.createElement("canvas");
      c.width = img.width * sc;
      c.height = img.height * sc;
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      set("bannerImage", c.toDataURL("image/jpeg", 0.8));
      set("bannerVariant", "image");
    };
    img.onerror = () => toast("تعذر قراءة الصورة", "err");
    img.src = URL.createObjectURL(f);
  };

  const restore = async (f?: File) => {
    if (!f) return;
    if (!confirm("سيتم استبدال كل البيانات الحالية بمحتوى النسخة المختارة. تُحفظ نسخة أمان تلقائيًا قبل الاستبدال. هل تريد المتابعة؟")) return;
    setBusy(true);
    try {
      const res = await fetch("/api/backup", { method: "POST", body: await f.text() });
      const j = await res.json();
      if (j.ok) {
        toast("تمت الاستعادة بنجاح");
        setTimeout(() => (window.location.href = "/"), 800);
      } else toast(j.error || "فشلت الاستعادة", "err");
    } catch {
      toast("فشلت الاستعادة", "err");
    } finally {
      setBusy(false);
    }
  };

  const demo = calcPricing({ pages: 100, copies: 1, duplex: true, color: false }, pricingConfig(v));

  return (
    <div>
      <PageHeader title="الإعدادات" subtitle="كل الإعدادات تُحفظ في قاعدة البيانات وتُطبَّق فورًا" />
      <div className="grid gap-5 xl:grid-cols-2">
        <Section title="بيانات النشاط والدعم" onSave={() => save(["businessName", "businessPhone", "businessAddress", "currency", "invoiceFooter", "supportName", "supportPhone"])} pending={pending}>
          <div className="grid gap-3 sm:grid-cols-2">
            {txt("businessName", "اسم النشاط")}
            {txt("businessPhone", "هاتف النشاط")}
            <div className="sm:col-span-2">{txt("businessAddress", "العنوان")}</div>
            {txt("currency", "العملة")}
            {txt("invoiceFooter", "تذييل الفاتورة")}
            {txt("supportName", "المطور والدعم الفني")}
            {txt("supportPhone", "رقم التواصل")}
          </div>
        </Section>

        <Section title="الهيدر (Header Banner)" desc="العنوان والوصف ونمط الخلفية وصورة مخصصة" onSave={() => save(["bannerVariant", "bannerTitle", "bannerSubtitle", "bannerWelcome", "bannerShowStats", "bannerImage"])} pending={pending}>
          <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {VARIANTS.map((x) => (
              <button key={x.k} onClick={() => (x.k === "image" && !v.bannerImage ? imgRef.current?.click() : set("bannerVariant", x.k))} className={`overflow-hidden rounded-xl border-2 text-center text-xs font-bold transition ${v.bannerVariant === x.k ? "border-accent" : "border-line"}`}>
                <div className="h-12" style={{ background: x.k === "image" && v.bannerImage ? `url(${v.bannerImage}) center/cover` : x.css }} />
                <div className="p-1.5">{x.label}</div>
              </button>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {txt("bannerTitle", "العنوان")}
            {txt("bannerSubtitle", "الوصف")}
            <div className="sm:col-span-2">{txt("bannerWelcome", "رسالة الترحيب / إعلان")}</div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm font-semibold">
              <input type="checkbox" checked={v.bannerShowStats === "1"} onChange={(e) => set("bannerShowStats", e.target.checked ? "1" : "0")} /> إظهار الإحصائيات
            </label>
            <input ref={imgRef} type="file" accept="image/*" hidden onChange={(e) => pickImage(e.target.files?.[0])} />
            <button className="btn btn-sm" onClick={() => imgRef.current?.click()}>
              <ImageUp size={14} /> رفع صورة خلفية
            </button>
            {v.bannerImage && (
              <button className="btn btn-sm btn-danger" onClick={() => (set("bannerImage", ""), set("bannerVariant", "aurora"))}>
                إزالة الصورة
              </button>
            )}
          </div>
          <p className="mt-2 text-xs text-muted">اضغط «حفظ» لتطبيق التغييرات على البانر.</p>
        </Section>

        <Section title="المظهر وطرق العرض" onSave={() => { document.cookie = `mz_view=${view}; path=/; max-age=31536000`; save(["theme"]); }} pending={pending}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="الوضع">
              <select className="input" value={v.theme} onChange={(e) => set("theme", e.target.value)}>
                <option value="light">فاتح</option>
                <option value="dark">داكن</option>
              </select>
            </Field>
            <Field label="طريقة عرض المكتبة الافتراضية">
              <select className="input" value={view} onChange={(e) => setView(e.target.value)}>
                <option value="shelf">رفوف (Bookshelf)</option>
                <option value="grid">بطاقات (Grid)</option>
                <option value="list">جدول (List)</option>
                <option value="compact">مختصر (Compact)</option>
              </select>
            </Field>
          </div>
        </Section>

        <Section
          title="محرك التسعير"
          desc="جميع الأسعار قابلة للتعديل، وتُحفظ الأسعار التاريخية داخل كل طلب وفاتورة"
          onSave={() => save(["paperCostPerSheet", "bwCostPerPage", "colorCostPerPage", "wireCost", "coverCost", "packagingCost", "wastePercent", "marginPercent", "roundingMode", "roundingCustom"])}
          pending={pending}
        >
          <div className="grid gap-3 sm:grid-cols-3">
            {txt("paperCostPerSheet", "سعر الورقة", "number")}
            {txt("bwCostPerPage", "طباعة أبيض/أسود (للصفحة)", "number")}
            {txt("colorCostPerPage", "طباعة ملوّنة (للصفحة)", "number")}
            {txt("wireCost", "التجليد بالسلك (للنسخة)", "number")}
            {txt("coverCost", "الأغلفة (للنسخة)", "number")}
            {txt("packagingCost", "التغليف", "number")}
            {txt("wastePercent", "الهالك %", "number")}
            {txt("marginPercent", "هامش الربح %", "number")}
            <Field label="التقريب">
              <select className="input" value={v.roundingMode} onChange={(e) => set("roundingMode", e.target.value)}>
                <option value="none">بدون تقريب</option>
                <option value="quarter">أقرب 0.25</option>
                <option value="half">أقرب 0.50</option>
                <option value="one">أقرب جنيه</option>
                <option value="custom">تقريب مخصص</option>
              </select>
            </Field>
            {v.roundingMode === "custom" && txt("roundingCustom", "خطوة التقريب", "number")}
          </div>
          <p className="mt-3 rounded-xl bg-soft p-3 text-xs">
            مثال: كتاب 100 صفحة، وجهان، أبيض/أسود ← {demo.sheetsPerCopy} ورقة (+هالك = {demo.sheetsWithWaste}) · التكلفة {money(demo.costPerCopy, v.currency)} · السعر <b className="text-royal">{money(demo.unitPrice, v.currency)}</b>
          </p>
        </Section>

        <Section title="الطباعة وFoxit" onSave={() => save(["defaultPrinter", "foxitPath"])} pending={pending}>
          <div className="grid gap-3">
            {txt("defaultPrinter", "الطابعة الافتراضية (للتسجيل)")}
            {txt("foxitPath", "مسار Foxit (لنسخة سطح المكتب)")}
          </div>
          <p className="mt-2 text-xs text-muted">لا يشترط وجود Foxit لتشغيل البرنامج. التشغيل المباشر لـ Foxit غير متاح من المتصفح.</p>
        </Section>

        <Section title="النسخ الاحتياطي والاستعادة" desc="نسخة JSON كاملة لكل بيانات قاعدة البيانات (لا تتضمن ملفات PDF والأغلفة)">
          <div className="flex flex-wrap gap-2">
            <a className="btn btn-primary" href="/api/backup?save=1">
              <Download size={15} /> نسخة احتياطية الآن
            </a>
            <input ref={restoreRef} type="file" accept="application/json,.json" hidden onChange={(e) => restore(e.target.files?.[0])} />
            <button className="btn" disabled={busy} onClick={() => restoreRef.current?.click()}>
              <Upload size={15} /> {busy ? "جارٍ الاستعادة…" : "استعادة نسخة"}
            </button>
          </div>
          <p className="mt-3 flex items-start gap-2 text-xs text-muted">
            <Database size={14} className="mt-0.5 shrink-0" />
            تُحفظ نسخة على الخادم داخل MALZAMA-DATA/Backups/Manual، وتُؤخذ نسخة أمان تلقائيًا قبل أي استعادة. تتم الاستعادة داخل Transaction واحدة وتُلغى بالكامل عند أي خطأ. ملفات PDF والأغلفة تبقى في مجلد Documents.
          </p>
        </Section>
      </div>
    </div>
  );
}
