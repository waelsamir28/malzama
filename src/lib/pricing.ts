// MALZAMA Pricing Engine — دالة نقية مستقلة تُستخدم في الخادم والواجهة
export type RoundingMode = "none" | "quarter" | "half" | "one" | "custom";

export type PricingConfig = {
  paperCostPerSheet: number;
  bwCostPerPage: number;
  colorCostPerPage: number;
  wireCost: number;
  coverCost: number;
  packagingCost: number;
  wastePercent: number;
  marginPercent: number;
  roundingMode: RoundingMode;
  roundingStep: number;
};

export type PricingInput = {
  pages: number;
  copies: number;
  duplex: boolean;
  color: boolean;
  binding?: boolean;
  cover?: boolean;
  packaging?: boolean;
  discount?: number;
};

export type PricingResult = {
  sheetsPerCopy: number;
  sheetsWithWaste: number;
  paperCost: number;
  printCost: number;
  extrasCost: number;
  costPerCopy: number;
  totalCost: number;
  unitPrice: number;
  subtotal: number;
  discount: number;
  total: number;
  profit: number;
};

const r2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;

export function roundPrice(value: number, mode: RoundingMode, step = 0.1): number {
  let s = 0;
  if (mode === "quarter") s = 0.25;
  else if (mode === "half") s = 0.5;
  else if (mode === "one") s = 1;
  else if (mode === "custom") s = step > 0 ? step : 0;
  if (!s) return r2(value);
  return r2(Math.ceil(value / s - 1e-9) * s);
}

export function sheetsFor(pages: number, duplex: boolean): number {
  const p = Math.max(0, Math.floor(pages));
  return duplex ? Math.ceil(p / 2) : p;
}

export function calcPricing(input: PricingInput, cfg: PricingConfig): PricingResult {
  const pages = Math.max(0, Math.floor(input.pages));
  const copies = Math.max(0, Math.floor(input.copies));
  const sheetsPerCopy = sheetsFor(pages, input.duplex);
  const sheetsWithWaste = Math.ceil(sheetsPerCopy * (1 + cfg.wastePercent / 100));
  const paperCost = sheetsWithWaste * cfg.paperCostPerSheet;
  const printCost = pages * (input.color ? cfg.colorCostPerPage : cfg.bwCostPerPage);
  const extrasCost =
    (input.binding === false ? 0 : cfg.wireCost) +
    (input.cover === false ? 0 : cfg.coverCost) +
    (input.packaging ? cfg.packagingCost : 0);
  const costPerCopy = r2(paperCost + printCost + extrasCost);
  const unitPrice = roundPrice(costPerCopy * (1 + cfg.marginPercent / 100), cfg.roundingMode, cfg.roundingStep);
  const subtotal = r2(unitPrice * copies);
  const discount = Math.min(Math.max(0, input.discount ?? 0), subtotal);
  const total = r2(subtotal - discount);
  const totalCost = r2(costPerCopy * copies);
  return {
    sheetsPerCopy,
    sheetsWithWaste,
    paperCost: r2(paperCost),
    printCost: r2(printCost),
    extrasCost: r2(extrasCost),
    costPerCopy,
    totalCost,
    unitPrice,
    subtotal,
    discount,
    total,
    profit: r2(total - totalCost),
  };
}
