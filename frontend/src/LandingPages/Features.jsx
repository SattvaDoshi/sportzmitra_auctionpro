import { motion } from "framer-motion";
import {
    Gavel,
    Trophy,
    Users,
    UserRound,
    Zap,
    Globe,
    QrCode,
    PlayCircle,
    MonitorSmartphone,
    SlidersHorizontal,
} from "lucide-react";
import { IMG } from "./data";

const ease = [0.16, 1, 0.3, 1];

const LEFT = [
    {
        num: "01",
        icon: Gavel,
        title: "Live Player Auction",
        desc: "Experience real-time player bidding with dynamic updates and seamless functionality.",
        active: true,
    },
    {
        num: "02",
        icon: Trophy,
        title: "Tournament Management",
        desc: "Create and manage tournaments effortlessly with customizable settings for teams, players and schedules.",
    },
    {
        num: "03",
        icon: Users,
        title: "Team Management",
        desc: "Add, edit and organize teams to ensure a streamlined tournament process.",
    },
    {
        num: "04",
        icon: UserRound,
        title: "Player Management",
        desc: "Manage player profiles, stats and availability for efficient team-building.",
    },
    {
        num: "05",
        icon: Zap,
        title: "Real-Time Updates",
        desc: "Get live updates on bids, players and match progress.",
    },
];

const RIGHT = [
    {
        num: "06",
        icon: Globe,
        title: "Web Integration",
        desc: "Share your tournament link for live auction viewing on any device.",
    },
    {
        num: "07",
        icon: QrCode,
        title: "Join Tournaments by Code",
        desc: "Simple and secure method to join tournaments using a tournament code.",
    },
    {
        num: "08",
        icon: PlayCircle,
        title: "YouTube Live Overlay",
        desc: "Watch live player bids and auction updates with overlays in real time.",
    },
    {
        num: "09",
        icon: MonitorSmartphone,
        title: "Multi-Platform Accessibility",
        desc: "Access SportzMitra on both mobile and web platforms for convenience.",
    },
    {
        num: "10",
        icon: SlidersHorizontal,
        title: "Customizable Bidding Rules",
        desc: "Tailor auction settings like base price, bid increments and limits to match your preferences.",
    },
];

function Card({ num, title, desc, icon: Icon, side = "left", active = false, index = 0 }) {
    const isLeft = side === "left";

    return (
        <motion.article
            initial={{ opacity: 0, x: isLeft ? -36 : 36 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.7, delay: index * 0.07, ease }}
            whileHover={{ y: -4 }}
            data-testid={`feature-card-${num}`}
            className={`group relative overflow-hidden rounded-2xl border border-slate-200 bg-white px-6 py-5 shadow-[0_6px_24px_rgba(26,29,36,0.05)] ${
                active ? "border-b-4 border-b-brand" : ""
            }`}
        >
            {/* faded number */}
            <span
                className={`pointer-events-none absolute top-1/2 -translate-y-1/2 select-none font-display text-[4.5rem] font-black leading-none text-slate-100 transition-colors duration-300 group-hover:text-brand-soft right-4 ${
                    isLeft ? "lg:right-4 lg:left-auto" : "lg:left-4 lg:right-auto"
                }`}
            >
                {num}
            </span>

            {/* text */}
            <div
                className={`relative text-left ${
                    isLeft ? "lg:pr-20 lg:text-right" : "lg:pl-20 lg:text-left"
                } pr-20 lg:pr-0`}
            >
                <div
                    className={`flex items-center gap-3 ${
                        isLeft ? "lg:justify-end" : "lg:justify-start"
                    }`}
                >
                    <h3 className="font-display text-base font-extrabold text-ink sm:text-lg">
                        {title}
                    </h3>
                    <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                            active ? "bg-brand-soft text-brand" : "bg-lime-soft text-lime-dark"
                        }`}
                    >
                        <Icon size={18} />
                    </span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-slate-500">{desc}</p>
            </div>
        </motion.article>
    );
}

export default function Features() {
    return (
        <section id="features" className="relative overflow-hidden py-20 lg:py-28">
            <div className="pointer-events-none absolute left-1/2 top-1/3 h-96 w-96 -translate-x-1/2 rounded-full bg-brand-soft blur-3xl" />

            <div className="relative mx-auto max-w-7xl px-5 lg:px-8">
                {/* heading */}
                <motion.div
                    initial={{ opacity: 0, y: 30 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.3 }}
                    transition={{ duration: 0.7, ease }}
                    className="mx-auto max-w-2xl text-center"
                >
                    <p className="font-display text-xs font-bold uppercase tracking-[0.2em] text-brand">
                        Why SportzMitra
                    </p>
                    <h2 className="mt-3 font-display text-3xl font-extrabold leading-tight text-ink sm:text-4xl lg:text-5xl">
                        Our <span className="italic text-lime-dark">Features</span>
                    </h2>
                    <p className="mt-4 text-base text-slate-600">
                        Every tool a tournament host, team owner and player needs —
                        tuned for match-day speed.
                    </p>
                </motion.div>

                {/* 3-column layout: cards | phone | cards */}
                <div className="mt-14 grid items-center gap-8 lg:grid-cols-[1fr_auto_1fr] lg:gap-6 xl:gap-10">
                    {/* phone (first on mobile, centre on desktop) */}
                    <motion.div
                        initial={{ opacity: 0, y: 40, scale: 0.96 }}
                        whileInView={{ opacity: 1, y: 0, scale: 1 }}
                        viewport={{ once: true, amount: 0.2 }}
                        transition={{ duration: 0.9, ease }}
                        className="order-first flex justify-center lg:order-none"
                        data-testid="feature-phone"
                    >
                        <img
                            src={IMG.phone}
                            alt="SportzMitra live auction app"
                            className="w-[220px] drop-shadow-[0_24px_40px_rgba(26,29,36,0.25)] sm:w-[260px] lg:w-[280px] xl:w-[330px]"
                        />
                    </motion.div>

                    {/* left cards */}
                    <div className="flex flex-col gap-5 lg:order-first">
                        {LEFT.map((f, i) => (
                            <Card key={f.num} {...f} side="left" index={i} />
                        ))}
                    </div>

                    {/* right cards */}
                    <div className="flex flex-col gap-5">
                        {RIGHT.map((f, i) => (
                            <Card key={f.num} {...f} side="right" index={i} />
                        ))}
                    </div>
                </div>
            </div>
        </section>
    );
}