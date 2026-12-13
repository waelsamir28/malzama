import { BookMarked, Layers, ClipboardList } from "lucide-react";

export type BannerProps = {
  variant: string;
  title: string;
  subtitle: string;
  welcome: string;
  showStats: boolean;
  image: string;
  stats: { bookCount: number; partCount: number; openOrders: number };
};

function Illustration() {
  // رسمة Vector: كتب ومذكرة وأوراق
  return (
    <svg viewBox="0 0 320 150" className="floaty h-full w-full max-w-[300px]" aria-hidden>
      <defs>
        <linearGradient id="bk1" x1="0" x2="1">
          <stop offset="0" stopColor="#F59E0B" />
          <stop offset="1" stopColor="#FBBF24" />
        </linearGradient>
        <linearGradient id="bk2" x1="0" x2="1">
          <stop offset="0" stopColor="#1D4ED8" />
          <stop offset="1" stopColor="#3B82F6" />
        </linearGradient>
        <linearGradient id="bk3" x1="0" x2="1">
          <stop offset="0" stopColor="#E2E8F0" />
          <stop offset="1" stopColor="#FFFFFF" />
        </linearGradient>
      </defs>
      <ellipse cx="160" cy="140" rx="130" ry="8" fill="rgba(0,0,0,.25)" />
      {/* أوراق */}
      <g transform="rotate(-8 230 90)">
        <rect x="200" y="30" width="78" height="104" rx="6" fill="url(#bk3)" />
        {[48, 60, 72, 84, 96].map((y) => (
          <rect key={y} x="212" y={y} width={y === 96 ? 30 : 54} height="4" rx="2" fill="#93C5FD" />
        ))}
        <rect x="212" y="38" width="30" height="6" rx="3" fill="#F59E0B" />
      </g>
      {/* مذكرة مفتوحة */}
      <g>
        <path d="M60 118 L110 104 L160 118 L160 56 L110 42 L60 56 Z" fill="#fff" opacity=".95" />
        <path d="M160 118 L210 104 L210 42 L160 56 Z" fill="#E2E8F0" />
        <path d="M110 104 L110 42" stroke="#CBD5E1" strokeWidth="1.5" />
        {[60, 70, 80, 90].map((y, i) => (
          <rect key={y} x="72" y={y} width={i % 2 ? 26 : 32} height="3" rx="1.5" fill="#93C5FD" transform={`skewY(10) translate(0 ${-10})`} />
        ))}
      </g>
      {/* كتب مكدسة */}
      <g>
        <rect x="30" y="104" width="120" height="20" rx="4" fill="url(#bk2)" />
        <rect x="38" y="84" width="104" height="20" rx="4" fill="url(#bk1)" />
        <rect x="46" y="64" width="90" height="20" rx="4" fill="#172554" stroke="#3B82F6" strokeOpacity=".6" />
        <rect x="52" y="71" width="40" height="3" rx="1.5" fill="#fff" opacity=".7" />
        <rect x="44" y="91" width="50" height="3" rx="1.5" fill="#172554" opacity=".5" />
        <rect x="36" y="111" width="60" height="3" rx="1.5" fill="#fff" opacity=".6" />
      </g>
      {/* قلم */}
      <g transform="rotate(35 270 80)">
        <rect x="262" y="30" width="9" height="70" rx="3" fill="#F59E0B" />
        <polygon points="262,100 271,100 266.5,112" fill="#FDE68A" />
      </g>
      <circle cx="300" cy="20" r="4" fill="#FDE68A" />
      <circle cx="20" cy="30" r="3" fill="#fff" opacity=".6" />
    </svg>
  );
}

export function Banner(p: BannerProps) {
  const bg =
    p.variant === "solid"
      ? { background: "#172554" }
      : p.variant === "image" && p.image
        ? { backgroundImage: `linear-gradient(100deg, rgba(23,37,84,.92), rgba(37,99,235,.55)), url(${p.image})`, backgroundSize: "cover", backgroundPosition: "center" }
        : { background: "linear-gradient(115deg, #172554 0%, #1e3a8a 45%, #2563EB 100%)" };

  const stats = [
    { icon: BookMarked, label: "كتاب", value: p.stats.bookCount },
    { icon: Layers, label: "جزء", value: p.stats.partCount },
    { icon: ClipboardList, label: "طلب جارٍ", value: p.stats.openOrders },
  ];

  return (
    <header className="no-print relative isolate overflow-hidden text-white" style={bg}>
      {(p.variant === "aurora" || p.variant === "gradient") && (
        <>
          <div className="pointer-events-none absolute -top-24 left-1/4 h-64 w-64 rounded-full bg-accent/25 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-28 right-1/3 h-64 w-64 rounded-full bg-sky-400/20 blur-3xl" />
        </>
      )}
      {p.variant === "aurora" && (
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.12]"
          style={{ backgroundImage: "radial-gradient(#fff 1px, transparent 1px)", backgroundSize: "18px 18px" }}
        />
      )}
      <div className="relative mx-auto flex min-h-[140px] items-center justify-between gap-6 px-6 py-4">
        <div className="min-w-0">
          <p className="mb-1 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-0.5 text-xs font-semibold text-amber-200 ring-1 ring-white/15">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" /> {p.welcome}
          </p>
          <h1 className="text-4xl font-black leading-tight tracking-wide md:text-5xl" dir="ltr" style={{ textAlign: "right" }}>
            {p.title}
          </h1>
          <p className="mt-0.5 text-sm font-medium text-blue-100 md:text-base">{p.subtitle}</p>
        </div>

        <div className="hidden items-center gap-6 md:flex">
          {p.showStats && (
            <div className="flex gap-2.5">
              {stats.map((s) => (
                <div key={s.label} className="min-w-[88px] rounded-2xl bg-white/10 px-3.5 py-2.5 text-center ring-1 ring-white/15 backdrop-blur">
                  <s.icon size={16} className="mx-auto mb-1 text-accent" />
                  <div className="text-xl font-extrabold leading-none">{s.value.toLocaleString("ar-EG")}</div>
                  <div className="mt-1 text-[11px] text-blue-100">{s.label}</div>
                </div>
              ))}
            </div>
          )}
          <div className="hidden h-[128px] w-[260px] lg:block">
            <Illustration />
          </div>
        </div>
      </div>
    </header>
  );
}
