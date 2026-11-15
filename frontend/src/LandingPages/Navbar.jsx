import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { LogIn, Menu, X } from "lucide-react";
import Logo from "./Logo";

import { NAV_LINKS } from "./data";

/* Colours
   pink #e5215f (dark #a80f43)   green #8cc63e (dark #5e8f1c)   ink #0f1218 */

export default function Navbar({ onNavigate, onLoginClick }) {
    const navigate = useNavigate();
    const [scrolled, setScrolled] = useState(false);
    const [open, setOpen] = useState(false);

    useEffect(() => {
        const onScroll = () => setScrolled(window.scrollY > 24);
        onScroll();
        window.addEventListener("scroll", onScroll, { passive: true });
        return () => window.removeEventListener("scroll", onScroll);
    }, []);

    const go = (href) => {
        setOpen(false);
        if (onNavigate) {
            onNavigate(href);
        } else {
            const el = document.querySelector(href);
            if (el) el.scrollIntoView({ behavior: "smooth" });
        }
    };

    const handleLogin = () => {
        setOpen(false);
        if (onLoginClick) {
            onLoginClick();
        } else {
            navigate("/login");
        }
    };

    return (
        <>
            <motion.header
                initial={{ y: -80, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                className="fixed left-0 right-0 top-0 z-50 px-3 pt-3 sm:px-5"
            >
                {/* floating pill bar */}
                <nav
                    data-testid="nav-container"
                    className={`mx-auto flex max-w-7xl items-center justify-between rounded-full px-4 py-2.5 transition-all duration-300 sm:px-6 ${
                        scrolled || open
                            ? "bg-white/90 shadow-[0_12px_40px_rgba(229,33,95,0.16)] ring-1 ring-[#e5215f]/10 backdrop-blur-xl"
                            : "bg-transparent ring-1 ring-transparent"
                    }`}
                >
                    <button
                        data-testid="nav-logo"
                        onClick={() => go("#top")}
                        className="cursor-pointer"
                        aria-label="SportzMitra home"
                    >
                        <Logo />
                    </button>

                    {/* desktop links */}
                    <div className="hidden items-center gap-1 rounded-full bg-[#fdeaf1]/70 p-1 md:flex">
                        {NAV_LINKS.map((l) => (
                            <button
                                key={l.href}
                                data-testid={`nav-link-${l.label.toLowerCase()}`}
                                onClick={() => go(l.href)}
                                className="group relative rounded-full px-4 py-2 text-sm font-semibold text-[#0f1218]/80 transition-all duration-200 hover:bg-white hover:text-[#e5215f] hover:shadow-[0_4px_14px_rgba(229,33,95,0.14)]"
                            >
                                {l.label}
                                <span className="absolute -bottom-0.5 left-1/2 h-1 w-1 -translate-x-1/2 scale-0 rounded-full bg-[#8cc63e] transition-transform duration-300 group-hover:scale-100" />
                            </button>
                        ))}
                    </div>

                    <div className="flex items-center gap-3">
                        <motion.button
                            data-testid="nav-login-button"
                            whileHover={{ y: -2 }}
                            whileTap={{ scale: 0.96 }}
                            onClick={handleLogin}
                            className="group hidden items-center gap-2 rounded-full bg-gradient-to-r from-[#e5215f] to-[#ff4d83] px-6 py-2.5 text-sm font-bold text-white shadow-[0_10px_24px_rgba(229,33,95,0.35)] transition-shadow hover:shadow-[0_14px_30px_rgba(229,33,95,0.5)] sm:inline-flex"
                        >
                            <LogIn
                                size={16}
                                className="transition-transform group-hover:translate-x-0.5"
                            />
                            Login
                        </motion.button>
                        <button
                            data-testid="nav-mobile-toggle"
                            className="rounded-full bg-[#fdeaf1] p-2.5 text-[#e5215f] ring-1 ring-[#e5215f]/15 transition-colors hover:bg-[#e5215f] hover:text-white md:hidden"
                            onClick={() => setOpen((v) => !v)}
                            aria-label="Toggle menu"
                            aria-expanded={open}
                        >
                            {open ? <X size={18} /> : <Menu size={18} />}
                        </button>
                    </div>
                </nav>

                {/* mobile menu */}
                <AnimatePresence>
                    {open && (
                        <motion.div
                            data-testid="nav-mobile-menu"
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                            className="mx-auto mt-2 max-w-7xl overflow-hidden rounded-3xl bg-white/95 shadow-[0_20px_50px_rgba(229,33,95,0.18)] ring-1 ring-[#e5215f]/10 backdrop-blur-xl md:hidden"
                        >
                            <div className="flex flex-col gap-1 p-3">
                                {NAV_LINKS.map((l) => (
                                    <button
                                        key={l.href}
                                        onClick={() => go(l.href)}
                                        className="flex items-center gap-3 rounded-2xl px-4 py-3 text-left font-semibold text-[#0f1218] transition-colors hover:bg-[#eef7dc] hover:text-[#5e8f1c]"
                                    >
                                        <span className="h-1.5 w-1.5 rounded-full bg-[#e5215f]" />
                                        {l.label}
                                    </button>
                                ))}
                                <button
                                    onClick={handleLogin}
                                    className="mt-2 inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#e5215f] to-[#ff4d83] px-6 py-3 font-bold text-white shadow-[0_10px_24px_rgba(229,33,95,0.35)] sm:hidden"
                                >
                                    <LogIn size={16} />
                                    Login
                                </button>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </motion.header>
        </>
    );
}