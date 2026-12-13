import { db } from "@/db";
import { settings } from "@/db/schema";
import { SETTING_DEFAULTS, type AppSettings } from "./settings-defs";

export { SETTING_DEFAULTS, pricingConfig } from "./settings-defs";
export type { AppSettings, SettingKey } from "./settings-defs";

export async function getSettings(): Promise<AppSettings> {
  const rows = await db.select().from(settings);
  const out: Record<string, string> = { ...SETTING_DEFAULTS };
  for (const r of rows) if (r.key in SETTING_DEFAULTS) out[r.key] = r.value;
  return out as AppSettings;
}

