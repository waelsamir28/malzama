import { cookies } from "next/headers";
import { getSettings } from "@/lib/settings";
import { SettingsClient } from "@/components/SettingsClient";

export default async function SettingsPage() {
  const [s, ck] = await Promise.all([getSettings(), cookies()]);
  return <SettingsClient initial={s} defaultView={ck.get("mz_view")?.value ?? "shelf"} />;
}
