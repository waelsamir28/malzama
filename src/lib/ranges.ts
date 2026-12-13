export type Range = { name: string; from: number; to: number };

export type RangeCheck = {
  errors: string[];
  warnings: string[];
  covered: number;
  missing: number[];
  ok: boolean;
};

// فحص نطاقات التقسيم: عدم فقد صفحات، عدم تداخل، عدم تجاوز عدد الصفحات
export function checkRanges(ranges: Range[], total: number): RangeCheck {
  const errors: string[] = [];
  const warnings: string[] = [];
  const seen = new Map<number, number>();
  ranges.forEach((r, i) => {
    if (!Number.isInteger(r.from) || !Number.isInteger(r.to)) {
      errors.push(`الجزء ${i + 1}: أدخل أرقام صفحات صحيحة`);
      return;
    }
    if (r.from < 1 || r.to < 1) errors.push(`الجزء ${i + 1}: أرقام الصفحات يجب أن تبدأ من 1`);
    else if (r.from > r.to) errors.push(`الجزء ${i + 1}: بداية النطاق أكبر من نهايته`);
    else if (total && r.to > total) errors.push(`الجزء ${i + 1}: النطاق يتجاوز عدد صفحات الملف (${total})`);
    else {
      for (let p = r.from; p <= r.to; p++) {
        if (seen.has(p) && seen.get(p) !== i) {
          const msg = `تداخل بين الجزء ${seen.get(p)! + 1} والجزء ${i + 1} عند الصفحة ${p}`;
          if (!warnings.includes(msg) && warnings.length < 5) warnings.push(msg);
        } else seen.set(p, i);
      }
    }
  });
  const missing: number[] = [];
  for (let p = 1; p <= total; p++) if (!seen.has(p)) missing.push(p);
  if (ranges.length === 0) errors.push("أضف جزءًا واحدًا على الأقل");
  return { errors, warnings, covered: seen.size, missing, ok: errors.length === 0 };
}

export function compressPages(pages: number[]): string {
  if (!pages.length) return "";
  const out: string[] = [];
  let s = pages[0];
  let prev = pages[0];
  for (let i = 1; i <= pages.length; i++) {
    const p = pages[i];
    if (p !== prev + 1) {
      out.push(s === prev ? `${s}` : `${s}–${prev}`);
      s = p;
    }
    prev = p;
  }
  return out.join("، ");
}
