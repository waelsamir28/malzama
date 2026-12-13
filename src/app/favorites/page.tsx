import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { books } from "@/db/schema";
import { getBookRows, getOptions } from "@/lib/data";
import { LibraryClient } from "@/components/LibraryClient";

export default async function FavoritesPage() {
  const [rows, opts, ck] = await Promise.all([getBookRows(eq(books.isFavorite, true)), getOptions(), cookies()]);
  const v = ck.get("mz_view")?.value;
  const view = v === "grid" || v === "list" || v === "compact" ? v : "shelf";
  return <LibraryClient books={rows} opts={opts} initialView={view} title="المفضلة" subtitle="الكتب التي أضفتها إلى المفضلة" allowAdd={false} />;
}
