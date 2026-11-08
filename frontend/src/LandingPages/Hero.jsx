import { useRef, useState } from "react";
import {
    AnimatePresence,
    motion,
    useMotionValue,
    useScroll,
    useSpring,
    useTransform,
} from "framer-motion";
import {
    ArrowRight,
    CalendarDays,
    ChevronLeft,
    ChevronRight,
    Gavel,
    Radio,
    Users,
} from "lucide-react";
import { HERO_STATS, IMG } from "./data";

/* =========================================================
   Self-contained styles for the hero — fonts, keyframes and the
   few helpers Tailwind can't express. Everything is prefixed
   `hero-` so it cannot clash with anything else in the app.
   Colours used (inline as Tailwind arbitrary values):
     brand  #e5215f   brand-soft #fde7ef
     lime   #8cc63e   lime-soft  #eef7dc   lime-dark #5e8f1c
     ink    #0f1218   charcoal   #1a1d24
     paper  #f7f7f3   muted      #6b7280
========================================================= */
function HeroStyles() {
    return (
        <style>{`
      @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800;900&display=swap');

      .hero-root { font-family: 'Outfit', ui-sans-serif, system-ui, sans-serif; }
      .hero-display { font-family: 'Outfit', ui-sans-serif, sans-serif; }

      .hero-dotgrid {
        background-image: radial-gradient(rgba(26,29,36,.22) 1px, transparent 1px);
        background-size: 22px 22px;
      }
      .hero-outline {
        color: transparent;
        -webkit-text-stroke: 1.5px rgba(26,29,36,.1);
      }

      .hero-duotone { position: relative; isolation: isolate; }
      .hero-duotone img { filter: contrast(1.05) saturate(.9); }
      .hero-duotone::after {
        content: "";
        position: absolute;
        inset: 0;
        background: linear-gradient(135deg, rgba(229,33,95,.16), rgba(140,198,62,.10));
        mix-blend-mode: multiply;
        pointer-events: none;
      }

      @keyframes hero-pulse {
        0%, 100% { opacity: 1; transform: scale(1); }
        50% { opacity: .45; transform: scale(.75); }
      }
      .hero-pulse { animation: hero-pulse 1.6s ease-in-out infinite; }

      /* uses the 'translate' property so it doesn't fight framer-motion's transform */
      @keyframes hero-floaty {
        0%, 100% { translate: 0 0; }
        50% { translate: 0 -8px; }
      }
      .hero-floaty { animation: hero-floaty 4s ease-in-out infinite; }

      /* hide the scrollbar on the auctions row (it scrolls with the arrow buttons) */
      .hero-noscroll { scrollbar-width: none; -ms-overflow-style: none; }
      .hero-noscroll::-webkit-scrollbar { display: none; }

      @media (prefers-reduced-motion: reduce) {
        .hero-pulse, .hero-floaty { animation: none; }
      }
    `}</style>
    );
}

const ease = [0.16, 1, 0.3, 1];

/* ---------------------------------------------------------------------- */
/* Auctions shown in the strip. These are SAMPLE entries — replace them    */
/* with your real data (or an API response with the same shape).           */
/*   status: "ongoing" | "upcoming"                                        */
/*   ongoing  -> uses `sold` / `players` for the progress bar              */
/*   upcoming -> uses `date`, `time`, `startsIn`                           */
/* ---------------------------------------------------------------------- */
const AUCTIONS = [
    { id: 1, status: "ongoing", name: "Karnataka Premier League", teams: 8, players: 120, sold: 45 },
    { id: 2, status: "ongoing", name: "Mumbai Corporate Cup", teams: 6, players: 84, sold: 31 },
    { id: 3, status: "ongoing", name: "Pune College Fest", teams: 12, players: 150, sold: 92 },
    {
        id: 4,
        status: "upcoming",
        name: "Bengaluru Box Cricket League",
        teams: 8,
        players: 96,
        date: "Sat, 14 Nov",
        time: "6:00 PM IST",
        startsIn: "In 6 days",
    },
    {
        id: 5,
        status: "upcoming",
        name: "Delhi Street Premier League",
        teams: 10,
        players: 110,
        date: "Sun, 22 Nov",
        time: "5:30 PM IST",
        startsIn: "In 14 days",
    },
    {
        id: 6,
        status: "upcoming",
        name: "Hyderabad Club Championship",
        teams: 6,
        players: 72,
        date: "Sat, 28 Nov",
        time: "7:00 PM IST",
        startsIn: "In 20 days",
    },
];

const RevealLine = ({ children, delay = 0 }) => (
    <span className="block overflow-hidden pb-[0.08em] -mb-[0.08em]">
        <motion.span
            className="block"
            initial={{ y: "115%" }}
            animate={{ y: 0 }}
            transition={{ duration: 0.9, delay, ease }}
        >
            {children}
        </motion.span>
    </span>
);

function PhoneMockup() {
    return (
        <div className="w-[250px] rounded-[2.2rem] border border-slate-700/60 bg-[#1a1d24] p-2 shadow-[0_30px_60px_rgba(26,29,36,0.35)] sm:w-[270px]">
            <div className="overflow-hidden rounded-[1.7rem] bg-[#f7f7f3]">
                <div className="flex items-center justify-between bg-white px-4 pb-2 pt-3">
                    <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#1a1d24]">
                        <span className="hero-pulse h-1.5 w-1.5 rounded-full bg-[#e5215f]" />
                        MCT · Live auction
                    </span>
                    <span className="hero-display text-[10px] font-bold text-[#e5215f]">
                        00:12
                    </span>
                </div>
                <div className="px-4 pb-4 pt-3">
                    <div className="flex items-center gap-3">
                        <img
                            src={IMG.batsman}
                            alt="Player"
                            className="h-12 w-12 rounded-xl object-cover"
                        />
                        <div>
                            <p className="text-sm font-extrabold text-[#0f1218]">
                                Arjun Mehta
                            </p>
                            <p className="text-[10px] font-medium text-[#6b7280]">
                                RHB · All-rounder · 26 yrs
                            </p>
                        </div>
                    </div>
                    <div className="mt-3 rounded-xl bg-[#eef7dc] px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-[#5e8f1c]">
                        Royal Phoenix · purse 2,100 pts
                    </div>
                    <div className="mt-3 text-center">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6b7280]">
                            Current bid
                        </p>
                        <p className="hero-display text-3xl font-extrabold text-[#e5215f]">
                            2,750
                            <span className="text-sm text-[#1a1d24]"> pts</span>
                        </p>
                        <p className="mt-1 text-[10px] font-medium text-[#6b7280]">
                            Base 500 · Increment +100
                        </p>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                        <div className="rounded-xl bg-[#8cc63e] py-2.5 text-center text-xs font-extrabold text-[#0f1218]">
                            +100 BID
                        </div>
                        <div className="rounded-xl bg-[#e5215f] py-2.5 text-center text-xs font-extrabold text-white">
                            SOLD
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

/* ---------------------------------------------------------------------- */
/* Ongoing / Upcoming auctions strip                                       */
/* ---------------------------------------------------------------------- */
function AuctionCard({ auction, index, onOpen }) {
    const live = auction.status === "ongoing";
    const pct = live ? Math.round((auction.sold / auction.players) * 100) : 0;

    return (
        <motion.article
            data-testid={`hero-auction-card-${auction.id}`}
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: index * 0.07, ease }}
            whileHover={{ y: -4 }}
            className="group relative flex w-[280px] shrink-0 snap-start flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_6px_20px_rgba(26,29,36,0.06)] transition-shadow hover:shadow-[0_14px_34px_rgba(229,33,95,0.14)] sm:w-[300px]"
        >
            {/* status + date */}
            <div className="flex items-center justify-between gap-2">
                {live ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e5215f] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white">
                        <span className="hero-pulse h-1.5 w-1.5 rounded-full bg-white" />
                        Live now
                    </span>
                ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#eef7dc] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#5e8f1c] ring-1 ring-[#8cc63e]/50">
                        <CalendarDays size={11} />
                        {auction.startsIn}
                    </span>
                )}
                <span className="text-[11px] font-semibold text-[#6b7280]">
                    {live ? "In progress" : `${auction.date} · ${auction.time}`}
                </span>
            </div>

            {/* name */}
            <h3 className="hero-display mt-4 line-clamp-2 min-h-[2.75rem] text-lg font-extrabold leading-snug text-[#0f1218]">
                {auction.name}
            </h3>

            {/* meta */}
            <div className="mt-3 flex items-center gap-4 text-xs font-semibold text-[#1a1d24]">
                <span className="inline-flex items-center gap-1.5">
                    <Users size={14} className="text-[#e5215f]" />
                    {auction.teams} teams
                </span>
                <span className="inline-flex items-center gap-1.5">
                    <Gavel size={14} className="text-[#5e8f1c]" />
                    {auction.players} players
                </span>
            </div>

            {/* progress (ongoing) / spacer (upcoming) so every card is the same height */}
            <div className="mt-4 h-9">
                {live ? (
                    <>
                        <div className="flex items-center justify-between text-[11px] font-bold">
                            <span className="text-[#6b7280]">Players sold</span>
                            <span className="text-[#e5215f]">
                                {auction.sold}/{auction.players}
                            </span>
                        </div>
                        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#fde7ef]">
                            <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${pct}%` }}
                                transition={{ duration: 0.9, delay: 0.2 + index * 0.07, ease }}
                                className="h-full rounded-full bg-[#e5215f]"
                            />
                        </div>
                    </>
                ) : (
                    <p className="text-[11px] font-semibold leading-snug text-[#6b7280]">
                        Registration open. Teams and players are being added.
                    </p>
                )}
            </div>

            {/* CTA */}
            <button
                data-testid={`hero-auction-cta-${auction.id}`}
                onClick={() => onOpen(auction)}
                className={`group/btn mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition-all hover:gap-3 ${
                    live
                        ? "bg-[#e5215f] text-white shadow-[0_8px_20px_rgba(229,33,95,0.3)] hover:brightness-110"
                        : "bg-[#8cc63e] text-[#0f1218] shadow-[0_8px_20px_rgba(140,198,62,0.35)] hover:bg-[#9ad84a]"
                }`}
            >
                {live ? (
                    <>
                        <Radio size={14} />
                        Watch live
                    </>
                ) : (
                    "View details"
                )}
                <ArrowRight size={14} />
            </button>
        </motion.article>
    );
}

function AuctionsPanel({ onOpen }) {
    const [tab, setTab] = useState("ongoing");
    const scroller = useRef(null);

    const ongoing = AUCTIONS.filter((a) => a.status === "ongoing");
    const upcoming = AUCTIONS.filter((a) => a.status === "upcoming");
    const list = tab === "ongoing" ? ongoing : upcoming;

    const tabs = [
        { key: "ongoing", label: "Ongoing", count: ongoing.length },
        { key: "upcoming", label: "Upcoming", count: upcoming.length },
    ];

    const switchTab = (key) => {
        setTab(key);
        scroller.current?.scrollTo({ left: 0 });
    };

    const scrollBy = (dir) =>
        scroller.current?.scrollBy({ left: dir * 320, behavior: "smooth" });

    return (
        <motion.div
            id="auctions"
            data-testid="hero-auctions-panel"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 1.05, ease }}
            className="relative scroll-mt-24 rounded-[28px] border border-white bg-white/90 p-4 shadow-[0_24px_60px_rgba(229,33,95,0.14)] backdrop-blur sm:p-6"
        >
            {/* header: tabs + arrows */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-4">
                    <div className="inline-flex rounded-full bg-[#fde7ef] p-1">
                        {tabs.map((t) => {
                            const active = tab === t.key;
                            return (
                                <button
                                    key={t.key}
                                    data-testid={`hero-auction-tab-${t.key}`}
                                    onClick={() => switchTab(t.key)}
                                    className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-extrabold uppercase tracking-wider transition-all duration-200 sm:px-5 ${
                                        active
                                            ? "bg-white text-[#e5215f] shadow-[0_4px_12px_rgba(229,33,95,0.18)]"
                                            : "text-[#6b7280] hover:text-[#0f1218]"
                                    }`}
                                >
                                    {t.key === "ongoing" && (
                                        <span
                                            className={`h-1.5 w-1.5 rounded-full bg-[#e5215f] ${
                                                active ? "hero-pulse" : "opacity-50"
                                            }`}
                                        />
                                    )}
                                    {t.label}
                                    <span
                                        className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                                            active
                                                ? "bg-[#e5215f] text-white"
                                                : "bg-white/70 text-[#6b7280]"
                                        }`}
                                    >
                                        {t.count}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                    <p className="hidden text-sm font-semibold text-[#6b7280] md:block">
                        {tab === "ongoing"
                            ? "Auctions happening right now"
                            : "Auctions starting soon"}
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        data-testid="hero-auction-prev"
                        onClick={() => scrollBy(-1)}
                        aria-label="Previous auctions"
                        className="flex h-9 w-9 items-center justify-center rounded-full bg-[#fde7ef] text-[#e5215f] transition-colors hover:bg-[#e5215f] hover:text-white"
                    >
                        <ChevronLeft size={18} />
                    </button>
                    <button
                        data-testid="hero-auction-next"
                        onClick={() => scrollBy(1)}
                        aria-label="Next auctions"
                        className="flex h-9 w-9 items-center justify-center rounded-full bg-[#eef7dc] text-[#5e8f1c] transition-colors hover:bg-[#8cc63e] hover:text-[#0f1218]"
                    >
                        <ChevronRight size={18} />
                    </button>
                </div>
            </div>

            {/* cards row */}
            <div
                ref={scroller}
                className="hero-noscroll -mx-1 mt-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-1 pb-3 pt-1"
            >
                <AnimatePresence mode="popLayout">
                    {list.length === 0 ? (
                        <p
                            key="empty"
                            className="w-full py-10 text-center text-sm font-semibold text-[#6b7280]"
                        >
                            No {tab} auctions right now. Check back soon.
                        </p>
                    ) : (
                        list.map((a, i) => (
                            <AuctionCard key={`${tab}-${a.id}`} auction={a} index={i} onOpen={onOpen} />
                        ))
                    )}
                </AnimatePresence>
            </div>
        </motion.div>
    );
}

// Smooth-scrolls to a "#section-id". Used when the parent doesn't pass onNavigate.
const defaultNavigate = (hash) =>
    document.querySelector(hash)?.scrollIntoView({ behavior: "smooth" });

/* onAuctionClick(auction) is optional: use it to open that auction's page.
   If you don't pass it, the card buttons scroll to the contact section. */
export default function Hero({ onNavigate = defaultNavigate, onAuctionClick }) {
    const ref = useRef(null);
    const mx = useMotionValue(0);
    const my = useMotionValue(0);
    const rX = useSpring(useTransform(my, [-0.5, 0.5], [7, -7]), {
        stiffness: 120,
        damping: 18,
    });
    const rY = useSpring(useTransform(mx, [-0.5, 0.5], [-9, 9]), {
        stiffness: 120,
        damping: 18,
    });

    const { scrollYProgress } = useScroll({
        target: ref,
        offset: ["start start", "end start"],
    });
    const badgeY = useTransform(scrollYProgress, [0, 1], [0, -70]);
    const imgY = useTransform(scrollYProgress, [0, 1], [0, 50]);

    const onMouseMove = (e) => {
        const r = ref.current?.getBoundingClientRect();
        if (!r) return;
        mx.set((e.clientX - r.left) / r.width - 0.5);
        my.set((e.clientY - r.top) / r.height - 0.5);
    };

    const openAuction = (auction) =>
        onAuctionClick ? onAuctionClick(auction) : onNavigate("#contact");

    const liveCount = AUCTIONS.filter((a) => a.status === "ongoing").length;

    return (
        <section
            id="top"
            ref={ref}
            onMouseMove={onMouseMove}
            className="hero-root relative overflow-hidden bg-[#f7f7f3] pb-20 pt-28 lg:min-h-screen lg:pt-32"
        >
            <HeroStyles />

            <div className="hero-dotgrid pointer-events-none absolute inset-0 opacity-40" />
            <div className="pointer-events-none absolute -left-40 top-24 h-[480px] w-[480px] rounded-full bg-[#eef7dc] blur-3xl" />
            <div className="pointer-events-none absolute -right-40 bottom-0 h-[520px] w-[520px] rounded-full bg-[#fde7ef] blur-3xl" />
            {/* Outlined background word. SVG + textLength stretches it to the full
                width, so "AUCTION" is always completely visible on one screen. */}
            <svg
                aria-hidden="true"
                viewBox="0 0 1000 190"
                preserveAspectRatio="xMidYMax meet"
                className="pointer-events-none absolute inset-x-0 bottom-2 w-full select-none"
            >
                <text
                    x="500"
                    y="170"
                    textAnchor="middle"
                    textLength="980"
                    lengthAdjust="spacingAndGlyphs"
                    fontFamily="Outfit, sans-serif"
                    fontWeight="900"
                    fontSize="200"
                    fill="none"
                    stroke="rgba(26,29,36,0.12)"
                    strokeWidth="1.5"
                    vectorEffect="non-scaling-stroke"
                >
                    AUCTION
                </text>
            </svg>

            <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-5 lg:grid-cols-2 lg:gap-6 lg:px-8">
                <div>
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.6, delay: 0.1, ease }}
                        className="inline-flex items-center gap-2.5 rounded-full border border-[#8cc63e]/40 bg-white px-4 py-2 shadow-sm"
                    >
                        <span className="hero-pulse h-2 w-2 rounded-full bg-[#8cc63e]" />
                        <span className="text-xs font-bold uppercase tracking-[0.18em] text-[#1a1d24]">
                            {liveCount} {liveCount === 1 ? "auction" : "auctions"} live right now
                        </span>
                    </motion.div>

                    <h1 className="hero-display mt-6 text-[clamp(2.5rem,6.2vw,5rem)] font-black uppercase leading-[1.04] tracking-tight text-[#0f1218]">
                        <RevealLine delay={0.2}>Bid. Build.</RevealLine>
                        <RevealLine delay={0.35}>
                            <span className="italic text-[#e5215f]">Conquer.</span>
                        </RevealLine>
                    </h1>

                    <motion.p
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.7, delay: 0.6, ease }}
                        className="mt-6 max-w-lg text-base leading-relaxed text-slate-600 sm:text-lg"
                    >
                        SportzMitra turns your local cricket tournament into an
                        IPL-style spectacle — live player bidding, custom point
                        purses, real-time stats and instant squads, all from
                        one screen.
                    </motion.p>

                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.7, delay: 0.75, ease }}
                        className="mt-8 flex flex-wrap items-center gap-4"
                    >
                        <motion.button
                            data-testid="hero-primary-cta"
                            whileHover={{ y: -3 }}
                            whileTap={{ scale: 0.97 }}
                            onClick={() => onNavigate("#auctions")}
                            className="group flex items-center gap-2 rounded-full bg-[#8cc63e] px-7 py-4 text-sm font-extrabold text-[#0f1218] shadow-[0_14px_30px_rgba(140,198,62,0.4)] transition-shadow hover:shadow-[0_18px_36px_rgba(140,198,62,0.55)]"
                        >
                            <Gavel size={18} />
                            Explore live auctions
                            <ArrowRight
                                size={16}
                                className="transition-transform group-hover:translate-x-1"
                            />
                        </motion.button>
                        <motion.button
                            data-testid="hero-secondary-cta"
                            whileHover={{ y: -3 }}
                            whileTap={{ scale: 0.97 }}
                            onClick={() => onNavigate("#contact")}
                            className="rounded-full border-2 border-[#0f1218] px-7 py-4 text-sm font-extrabold text-[#0f1218] transition-colors hover:bg-[#0f1218] hover:text-white"
                        >
                            Host an auction
                        </motion.button>
                    </motion.div>

                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ duration: 0.8, delay: 0.95 }}
                        className="mt-12 flex divide-x divide-slate-200 border-t border-slate-200 pt-8"
                    >
                        {HERO_STATS.map((s) => (
                            <div key={s.label} className="pl-8 pr-8 first:pl-0 sm:pr-12">
                                <p className="hero-display text-2xl font-extrabold text-[#0f1218] sm:text-3xl">
                                    {s.value}
                                </p>
                                <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-[#6b7280]">
                                    {s.label}
                                </p>
                            </div>
                        ))}
                    </motion.div>
                </div>

                <div
                    className="relative flex h-[520px] items-center justify-center sm:h-[560px]"
                    style={{ perspective: "1200px" }}
                >
                    <motion.div
                        style={{ y: imgY }}
                        className="absolute left-0 top-6 w-[62%] rotate-[-4deg]"
                    >
                        <div className="hero-duotone overflow-hidden rounded-3xl shadow-[0_24px_50px_rgba(26,29,36,0.25)]">
                            <img
                                src={IMG.action}
                                alt="Cricket match action"
                                className="h-72 w-full object-cover sm:h-80"
                            />
                        </div>
                    </motion.div>

                    <motion.div
                        style={{ y: badgeY, rotateX: rX, rotateY: rY, transformStyle: "preserve-3d" }}
                        className="absolute bottom-4 right-0 sm:right-6"
                    >
                        <PhoneMockup />
                    </motion.div>

                    <motion.div
                        style={{ y: badgeY }}
                        className="hero-floaty hero-display absolute left-2 top-2 rounded-2xl bg-[#8cc63e] px-4 py-2.5 text-sm font-extrabold text-[#0f1218] shadow-lg sm:left-8"
                    >
                        SOLD! 2,750 pts
                    </motion.div>
                    <motion.div
                        style={{ y: badgeY }}
                        className="hero-floaty absolute bottom-24 left-0 flex items-center gap-2 rounded-full border border-slate-100 bg-white px-4 py-2.5 text-xs font-bold text-[#1a1d24] shadow-lg sm:left-4"
                    >
                        <span className="hero-pulse h-2 w-2 rounded-full bg-[#e5215f]" />
                        Hammer down in 00:12
                    </motion.div>
                </div>
            </div>

            {/* Ongoing / Upcoming auctions strip (target of "Explore live auctions") */}
            <div className="relative mx-auto mt-16 max-w-7xl px-5 lg:px-8">
                <AuctionsPanel onOpen={openAuction} />
            </div>
        </section>
    );
}