import { FaInstagram, FaTwitter } from "react-icons/fa";

import { Mail, MapPin, ArrowRight } from "lucide-react";
import Logo from "./Logo";
import { NAV_LINKS } from "./data";

/* Colours (solid, no gradients or decorative circles)
   pink #e5215f (dark #a80f43, soft #fdeaf1)   green #8cc63e (dark #5e8f1c, soft #eef7dc)   ink #0f1218 */

const TOURNAMENT_LINKS = ["Ongoing auctions", "Upcoming auctions", "Points & pricing"];

export default function Footer({ onNavigate }) {
    return (
        <footer className="bg-[#fdeaf1]">
            <div className="mx-auto max-w-7xl px-5 pb-8 pt-16 lg:px-8 lg:pt-20">
                {/* CTA banner */}
                <div className="flex flex-col items-start justify-between gap-6 rounded-[32px] bg-[#e5215f] px-7 py-9 shadow-[0_24px_60px_rgba(229,33,95,0.28)] sm:px-10 md:flex-row md:items-center">
                    <div>
                        <h3 className="text-2xl font-extrabold leading-tight text-white sm:text-3xl">
                            Ready to run your next auction?
                        </h3>
                        <p className="mt-2 max-w-md text-sm text-white/90 sm:text-base">
                            Start free with 2 teams and go live in minutes.
                        </p>
                    </div>
                    <button
                        data-testid="footer-cta-button"
                        onClick={() => onNavigate("#contact")}
                        className="group inline-flex shrink-0 items-center gap-2 rounded-full bg-[#8cc63e] px-7 py-3.5 text-sm font-extrabold text-[#0f1218] shadow-[0_12px_28px_rgba(0,0,0,0.18)] transition-all hover:gap-3 hover:bg-[#9ad84a]"
                    >
                        Get started
                        <ArrowRight size={16} />
                    </button>
                </div>

                {/* main grid */}
                <div className="mt-14 grid gap-12 sm:grid-cols-2 lg:grid-cols-12 lg:gap-8">
                    {/* brand */}
                    <div className="lg:col-span-5">
                        <Logo />
                        <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-600">
                            The live cricket player auction platform for local tournaments. Bid,
                            build, conquer.
                        </p>
                        <div className="mt-6 flex gap-3">
                            {[FaInstagram, FaTwitter].map((Icon, i) => (
                                <a
                                    key={i}
                                    href="#top"
                                    data-testid={`footer-social-${i}`}
                                    onClick={(e) => {
                                        e.preventDefault();
                                        onNavigate("#top");
                                    }}
                                    aria-label="Social link"
                                    className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#e5215f] shadow-sm ring-1 ring-[#e5215f]/15 transition-all duration-200 hover:-translate-y-1 hover:bg-[#e5215f] hover:text-white hover:shadow-[0_10px_20px_rgba(229,33,95,0.3)]"
                                >
                                    <Icon size={17} />
                                </a>
                            ))}
                        </div>
                    </div>

                    {/* explore */}
                    <div className="lg:col-span-2">
                        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#e5215f]">
                            Explore
                        </p>
                        <ul className="mt-5 space-y-3">
                            {NAV_LINKS.map((l) => (
                                <li key={l.href}>
                                    <button
                                        data-testid={`footer-link-${l.label.toLowerCase()}`}
                                        onClick={() => onNavigate(l.href)}
                                        className="group inline-flex items-center gap-2 text-sm font-semibold text-[#0f1218] transition-colors hover:text-[#e5215f]"
                                    >
                                        <ArrowRight
                                            size={14}
                                            className="-ml-5 opacity-0 transition-all duration-200 group-hover:ml-0 group-hover:opacity-100"
                                        />
                                        {l.label}
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </div>

                    {/* tournament */}
                    <div className="lg:col-span-2">
                        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#5e8f1c]">
                            Tournament
                        </p>
                        <ul className="mt-5 space-y-3 text-sm font-semibold text-[#0f1218]">
                            {TOURNAMENT_LINKS.map((t) => (
                                <li key={t} className="flex items-center gap-2.5">
                                    <span className="h-1.5 w-1.5 rounded-full bg-[#8cc63e]" />
                                    {t}
                                </li>
                            ))}
                        </ul>
                    </div>

                    {/* contact */}
                    <div className="lg:col-span-3">
                        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#e5215f]">
                            Get in touch
                        </p>
                        <ul className="mt-5 space-y-4">
                            <li className="flex items-center gap-3">
                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#e5215f] ring-1 ring-[#e5215f]/15">
                                    <Mail size={18} />
                                </span>
                                <a
                                    href="mailto:hello@sportzmitra.in"
                                    className="text-sm font-semibold text-[#0f1218] transition-colors hover:text-[#e5215f]"
                                >
                                    hello@sportzmitra.in
                                </a>
                            </li>
                            <li className="flex items-center gap-3">
                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#eef7dc] text-[#5e8f1c] ring-1 ring-[#8cc63e]/40">
                                    <MapPin size={18} />
                                </span>
                                <span className="text-sm font-semibold text-[#0f1218]">
                                    Mumbai, India
                                </span>
                            </li>
                        </ul>
                    </div>
                </div>

                {/* bottom bar */}
                <div className="mt-14 flex flex-col items-center justify-between gap-3 border-t border-[#e5215f]/15 pt-8 text-xs font-semibold text-slate-600 sm:flex-row">
                    <span>© 2026 SportzMitra. All rights reserved.</span>
                    
                </div>
            </div>
        </footer>
    );
}