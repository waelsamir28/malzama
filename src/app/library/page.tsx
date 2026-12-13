import { cookies } from "next/headers";
import { getBookRows, getOptions } from "@/lib/data";
import { LibraryClient } from "@/components/LibraryClient";

export default async function LibraryPage({ searchParams }: { searchParams: Promise<{ q?: string; new?: string }> }) {
  const sp = await searchParams;
  const [books, opts, ck] = await Promise.all([getBookRows(), getOptions(), cookies()]);
  const v = ck.get("mz_view")?.value;
  const view = v === "grid" || v === "list" || v === "compact" ? v : "shelf";
  return <LibraryClient books={books} opts={opts} initialView={view} initialQ={sp.q ?? ""} openNew={sp.new === "1"} />;
}
