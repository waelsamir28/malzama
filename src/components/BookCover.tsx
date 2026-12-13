import { BookOpen } from "lucide-react";

export type CoverBook = {
  id: number;
  title: string;
  coverColor: string;
  hasCover: boolean;
  v: number;
  teacherName?: string | null;
  subjectName?: string | null;
};

// غلاف الكتاب: صورة الغلاف المرفوعة أو غلاف مولَّد بهوية MALZAMA
export function BookCover({ book, className = "w-36" }: { book: CoverBook; className?: string }) {
  return (
    <div className={`book-cover aspect-[3/4] shrink-0 overflow-hidden ${className}`} style={{ background: book.coverColor }}>
      {book.hasCover ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/api/books/${book.id}/files?kind=cover&v=${book.v}`} alt={book.title} className="h-full w-full object-cover" loading="lazy" />
      ) : (
        <div
          className="flex h-full w-full flex-col justify-between p-[9%] text-white"
          style={{ background: `linear-gradient(155deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0) 45%, rgba(0,0,0,0.3) 100%), ${book.coverColor}` }}
        >
          <div className="flex items-center justify-between text-[0.55em] font-bold opacity-80" style={{ fontSize: "clamp(7px, 0.9vw, 10px)" }}>
            <span className="rounded bg-white/20 px-1.5 py-0.5">{book.subjectName ?? "مذكرة"}</span>
            <BookOpen size={12} />
          </div>
          <div>
            <div className="mb-2 h-0.5 w-8 rounded bg-white/70" />
            <p className="line-clamp-4 font-extrabold leading-snug" style={{ fontSize: "clamp(11px, 1.25vw, 16px)" }}>
              {book.title}
            </p>
            {book.teacherName && (
              <p className="mt-1.5 line-clamp-1 opacity-85" style={{ fontSize: "clamp(8px, 0.85vw, 11px)" }}>
                {book.teacherName}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
