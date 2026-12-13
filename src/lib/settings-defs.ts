import type { PricingConfig, RoundingMode } from "./pricing";

export const SETTING_DEFAULTS = {
  businessName: "MALZAMA",
  businessPhone: "",
  businessAddress: "",
  supportName: "م/ وائل الجمال",
  supportPhone: "01222355769",
  currency: "ج.م",
  theme: "light",
  bannerVariant: "aurora",
  bannerTitle: "MALZAMA",
  bannerSubtitle: "مكتبتك التعليمية في مكان واحد",
  bannerWelcome: "أهلاً بك في MALZAMA",
  bannerShowStats: "1",
  bannerImage: "",
  paperCostPerSheet: "0.30",
  bwCostPerPage: "0.15",
  colorCostPerPage: "1.50",
  wireCost: "3",
  coverCost: "2",
  packagingCost: "0.5",
  wastePercent: "3",
  marginPercent: "30",
  roundingMode: "half",
  roundingCustom: "0.1",
  invoiceFooter: "شكراً لتعاملكم معنا",
  foxitPath: "",
  defaultPrinter: "",
} as const;

export type SettingKey = keyof typeof SETTING_DEFAULTS;
export type AppSettings = Record<SettingKey, string>;

export function pricingConfig(s: AppSettings): PricingConfig {
  const n = (v: string) => {
    const x = parseFloat(v);
    return Number.isFinite(x) ? x : 0;
  };
  return {
    paperCostPerSheet: n(s.paperCostPerSheet),
    bwCostPerPage: n(s.bwCostPerPage),
    colorCostPerPage: n(s.colorCostPerPage),
    wireCost: n(s.wireCost),
    coverCost: n(s.coverCost),
    packagingCost: n(s.packagingCost),
    wastePercent: n(s.wastePercent),
    marginPercent: n(s.marginPercent),
    roundingMode: (s.roundingMode as RoundingMode) || "half",
    roundingStep: n(s.roundingCustom) || 0.1,
  };
}
