import { motion, useMotionTemplate, useMotionValue } from "framer-motion";
import { ArrowRight, Check, Crown, Gavel, Sparkles, Users } from "lucide-react";

/* ---------------------------------------------------------------------- */
/* Only 3 plans are shown. Edit the numbers / taglines to change them.     */
/* price: null     -> shows "Free"                                         */
/* featured: true  -> gets the animated border + stronger glow             */
/* ---------------------------------------------------------------------- */
const PRICING_PLANS = [
    {
        id: 1,
        teams: 2,
        price: null,
        badge: "Starter",
        tagline: "Perfect to try your first live auction.",
    },
    {
        id: 2,
        teams: 6,
        price: 2499,
        featured: true,
        badge: "Most Popular",
        tagline: "Ideal for club and league auctions.",
    },
    {
        id: 3,
        teams: 12,
        price: 3999,
        badge: "Large Events",
        tagline: "Built for big franchise-style tournaments.",
    },
];

/* Edit these to match what each plan really includes */
const FEATURES = [
    "Live player bidding engine",
    "Public live-screen link",
    "YouTube live overlay",
    "Instant roster export",
];

/* Colours
   pink #e5215f (dark #a80f43)   green #8cc63e (dark #5e8f1c)   ink #0f1218 */

function PricingStyles() {
    return (
        <style>{`
      @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800&family=Rokkitt:wght@600;700;800;900&display=swap');

      .pricing-root { font-family: 'Outfit', ui-sans-serif, system-ui, sans-serif; }
      .pricing-slab { font-family: 'Rokkitt', Georgia, serif; }

      .pricing-dots {
        background-image: radial-gradient(rgba(229,33,95,0.16) 1.2px, transparent 1.2px);
        background-size: 26px 26px;
        -webkit-mask-image: radial-gradient(ellipse at center, #000 20%, transparent 78%);
        mask-image: radial-gradient(ellipse at center, #000 20%, transparent 78%);
      }

      @keyframes pricing-spin { to { transform: rotate(360deg); } }
      .pricing-spin-border {
        background: conic-gradient(from 0deg, #e5215f, #8cc63e, #e5215f);
        animation: pricing-spin 6s linear infinite;
      }

      @keyframes pricing-float {
        0%, 100% { transform: translateY(0); }
        50% { transform: translateY(-16px); }
      }
      .pricing-float { animation: pricing-float 8s ease-in-out infinite; }

      @keyframes pricing-shine {
        0% { transform: translateX(-120%) skewX(-20deg); }
        60%, 100% { transform: translateX(260%) skewX(-20deg); }
      }
      .pricing-shine::after {
        content: "";
        position: absolute;
        inset: 0;
        width: 40%;
        background: linear-gradient(90deg, transparent, rgba(255,255,255,0.45), transparent);
        animation: pricing-shine 3.2s ease-in-out infinite;
      }

      @media (prefers-reduced-motion: reduce) {
        .pricing-spin-border, .pricing-float, .pricing-shine::after { animation: none; }
      }
    `}</style>
    );
}

const ease = [0.16, 1, 0.3, 1];

function Badge({ plan, free, featured }) {
    if (featured) {
        return (
            <span className="pricing-shine relative inline-flex items-center gap-1.5 overflow-hidden rounded-full bg-gradient-to-r from-[#e5215f] to-[#ff5c8a] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white shadow-[0_6px_20px_rgba(229,33,95,0.4)]">
                <Crown size={12} />
                {plan.badge}
            </span>
        );
    }
    if (free) {
        return (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#8cc63e]/20 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#5e8f1c] ring-1 ring-[#8cc63e]/50">
                <Sparkles size={12} />
                {plan.badge}
            </span>
        );
    }
    return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e5215f]/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#a80f43] ring-1 ring-[#e5215f]/30">
            <Users size={12} />
            {plan.badge}
        </span>
    );
}

function PlanCard({ plan, index }) {
    const free = plan.price === null;
    const featured = !!plan.featured;
    const accent = free ? "#8cc63e" : "#e5215f";
    const accentDark = free ? "#5e8f1c" : "#a80f43";

    /* mouse-follow spotlight */
    const mx = useMotionValue(-200);
    const my = useMotionValue(-200);
    const spotlight = useMotionTemplate`radial-gradient(320px circle at ${mx}px ${my}px, ${
        free ? "rgba(140,198,62,0.20)" : "rgba(229,33,95,0.12)"
    }, transparent 70%)`;

    const onMove = (e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        mx.set(e.clientX - rect.left);
        my.set(e.clientY - rect.top);
    };
    const onLeave = () => {
        mx.set(-200);
        my.set(-200);
    };

    return (
        <motion.article
            data-testid={`pricing-plan-${plan.id}`}
            initial={{ opacity: 0, y: 50 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.75, delay: index * 0.12, ease }}
            whileHover={{ y: -8 }}
            onMouseMove={onMove}
            onMouseLeave={onLeave}
            className="group relative mx-auto h-full w-full max-w-[380px] lg:max-w-none"
        >
            {/* gradient / animated border */}
            <div
                className="relative h-full overflow-hidden rounded-[32px] p-[2px]"
                style={{ boxShadow: `0 24px 60px ${accent}${featured ? "45" : "28"}` }}
            >
                {featured ? (
                    <div className="pricing-spin-border absolute -inset-[60%]" />
                ) : (
                    <div
                        className="absolute inset-0"
                        style={{
                            background: `linear-gradient(145deg, ${accent}, ${accent}33 45%, ${accent}22 60%, ${accent}aa)`,
                        }}
                    />
                )}

                {/* card body */}
                <div className="relative flex h-full flex-col overflow-hidden rounded-[30px] bg-white px-7 pb-8 pt-8">
                    {/* tinted top wash */}
                    <div
                        className="pointer-events-none absolute inset-x-0 top-0 h-48"
                        style={{ background: `linear-gradient(180deg, ${accent}1f, transparent)` }}
                    />

                    {/* spotlight */}
                    <motion.div
                        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                        style={{ background: spotlight }}
                    />

                    {/* faded plan number */}
                    <span
                        className="pricing-slab pointer-events-none absolute -bottom-6 right-4 select-none text-[9rem] font-black leading-none"
                        style={{ color: `${accent}14` }}
                    >
                        {plan.id}
                    </span>

                    {/* top row */}
                    <div className="relative flex items-center justify-between gap-3">
                        <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#0f1218]/70 shadow-sm ring-1 ring-black/5">
                            <span className="h-1.5 w-1.5 rounded-full" style={{ background: accent }} />
                            Plan {plan.id}
                        </span>
                        <Badge plan={plan} free={free} featured={featured} />
                    </div>

                    {/* title */}
                    <h3 className="pricing-slab relative mt-8 text-5xl font-black leading-none text-[#0f1218]">
                        <span style={{ color: accent }}>{plan.teams}</span> Teams
                    </h3>
                    <p className="relative mt-3 min-h-[2.75rem] text-sm leading-relaxed text-slate-600">
                        {plan.tagline}
                    </p>

                    {/* price (fixed height so every card lines up) */}
                    <div className="relative mt-6 flex h-[92px] flex-col justify-center border-y border-dashed border-slate-200">
                        {free ? (
                            <>
                                <span className="pricing-slab text-5xl font-black leading-none text-[#5e8f1c]">
                                    Free
                                </span>
                                <span className="mt-1.5 text-sm font-medium text-slate-500">
                                    No payment needed
                                </span>
                            </>
                        ) : (
                            <>
                                <div className="flex items-baseline gap-1.5">
                                    <span className="text-2xl font-bold text-[#e5215f]">₹</span>
                                    <span className="text-5xl font-extrabold leading-none tracking-tight text-[#0f1218]">
                                        {plan.price.toLocaleString("en-IN")}
                                    </span>
                                    <span className="ml-1 text-sm font-medium text-slate-500">/ auction</span>
                                </div>
                                <span className="mt-1.5 text-sm font-medium text-slate-500">
                                    One-time per auction
                                </span>
                            </>
                        )}
                    </div>

                    {/* features */}
                    <ul className="relative mb-8 mt-6 space-y-3">
                        {FEATURES.map((f) => (
                            <li key={f} className="flex items-center gap-3 text-sm text-slate-700">
                                <span
                                    className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full"
                                    style={{ background: `${accent}26`, color: accentDark }}
                                >
                                    <Check size={12} strokeWidth={3} />
                                </span>
                                {f}
                            </li>
                        ))}
                    </ul>

                    {/* CTA pinned to the bottom so all cards match */}
                    <a
                        href="#contact"
                        className={`relative mt-auto inline-flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-bold transition-all duration-300 hover:gap-3 ${
                            free
                                ? "bg-[#8cc63e] text-[#0f1218] shadow-[0_10px_30px_rgba(140,198,62,0.45)] hover:bg-[#9ad84a]"
                                : featured
                                ? "bg-gradient-to-r from-[#e5215f] to-[#ff4d83] text-white shadow-[0_10px_30px_rgba(229,33,95,0.4)] hover:brightness-110"
                                : "border-2 border-[#e5215f] bg-white text-[#e5215f] hover:bg-[#e5215f] hover:text-white"
                        }`}
                    >
                        {free ? "Start for free" : "Choose this plan"}
                        <ArrowRight size={16} />
                    </a>
                </div>
            </div>
        </motion.article>
    );
}

export default function Pricing() {
    return (
        <section
            id="pricing"
            className="pricing-root relative overflow-hidden bg-[#fff7fa] py-24 lg:py-32"
        >
            <PricingStyles />

            {/* background: clean pink + mint colour fields */}
            <div
                className="pointer-events-none absolute inset-0"
                style={{
                    background:
                        "radial-gradient(60% 55% at 100% 0%, rgba(255,128,170,0.32), transparent 70%), radial-gradient(55% 55% at 0% 100%, rgba(176,226,110,0.38), transparent 70%), radial-gradient(45% 40% at 50% 45%, rgba(255,255,255,0.95), transparent 80%)",
                }}
            />
            <div className="pricing-dots pointer-events-none absolute inset-0" />

            {/* decorative rings */}
            <div className="pointer-events-none absolute -left-40 -top-40 h-[28rem] w-[28rem] rounded-full border border-[#8cc63e]/30" />
            <div className="pointer-events-none absolute -left-24 -top-24 h-[22rem] w-[22rem] rounded-full border border-[#8cc63e]/20" />
            <div className="pointer-events-none absolute -bottom-44 -right-44 h-[30rem] w-[30rem] rounded-full border border-[#e5215f]/20" />
            <div className="pointer-events-none absolute -bottom-28 -right-28 h-[22rem] w-[22rem] rounded-full border border-[#e5215f]/15" />

            {/* soft floating glows */}
            <div className="pricing-float pointer-events-none absolute left-[8%] top-[18%] h-48 w-48 rounded-full bg-[#c6ea8f]/40 blur-3xl" />
            <div
                className="pricing-float pointer-events-none absolute bottom-[12%] right-[8%] h-56 w-56 rounded-full bg-[#ff9bbb]/35 blur-3xl"
                style={{ animationDelay: "-4s" }}
            />

            <div className="relative mx-auto max-w-6xl px-5 sm:px-8">
                {/* heading */}
                <motion.div
                    initial={{ opacity: 0, y: 30 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.3 }}
                    transition={{ duration: 0.7, ease }}
                    className="mx-auto flex max-w-2xl flex-col items-center text-center"
                >
                    <span className="inline-flex items-center gap-2 rounded-full bg-white/90 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-[#0f1218]/70 shadow-sm ring-1 ring-[#e5215f]/15 backdrop-blur">
                        <Gavel size={14} className="text-[#e5215f]" />
                        Simple pricing
                    </span>

                    <h2 className="mt-6 text-4xl font-extrabold leading-tight tracking-tight text-[#0f1218] sm:text-5xl lg:text-6xl">
                        Pick your{" "}
                        <span className="bg-gradient-to-r from-[#e5215f] via-[#ff6b97] to-[#5e8f1c] bg-clip-text italic text-transparent">
                            auction size
                        </span>
                    </h2>

                    <p className="mt-5 text-base leading-relaxed text-slate-600 sm:text-lg">
                        Pay once per auction. No subscriptions, no hidden fees. Start free with 2
                        teams and scale up as your tournament grows.
                    </p>
                </motion.div>

                {/* cards: equal height, equal width */}
                <div className="mt-16 grid grid-cols-1 items-stretch gap-10 lg:grid-cols-3 lg:gap-8">
                    {PRICING_PLANS.map((plan, i) => (
                        <PlanCard key={plan.id} plan={plan} index={i} />
                    ))}
                </div>

                {/* footnote */}
                <motion.p
                    initial={{ opacity: 0 }}
                    whileInView={{ opacity: 1 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.8, delay: 0.2 }}
                    className="mt-14 text-center text-sm text-slate-500"
                >
                    Need more teams? Plans for 3, 4, 8 and larger auctions are available on request.
                </motion.p>
            </div>
        </section>
    );
}