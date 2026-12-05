import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { LogoMark } from "./Logo";

export default function LoginModal({ open, onClose }) {
    const [email, setEmail] = useState("");

    const submit = () => {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            toast.error("Please enter a valid email address");
            return;
        }
        toast.success("You're on the waitlist — logins open soon!");
        setEmail("");
        onClose();
    };

    return (
        <AnimatePresence>
            {open && (
                <motion.div
                    className="fixed inset-0 z-[80] flex items-center justify-center px-5"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                >
                    <div
                        className="absolute inset-0 bg-charcoal/40 backdrop-blur-sm"
                        onClick={onClose}
                    />
                    <motion.div
                        data-testid="login-modal"
                        initial={{ scale: 0.9, y: 24, opacity: 0 }}
                        animate={{ scale: 1, y: 0, opacity: 1 }}
                        exit={{ scale: 0.95, y: 12, opacity: 0 }}
                        transition={{ type: "spring", stiffness: 300, damping: 26 }}
                        className="relative w-full max-w-md overflow-hidden rounded-3xl bg-white p-8 shadow-2xl"
                    >
                        <div className="absolute -right-10 -top-10 h-36 w-36 rounded-full bg-lime-soft" />
                        <div className="absolute -left-8 bottom-0 h-24 w-24 rounded-full bg-brand-soft" />
                        <button
                            data-testid="login-modal-close"
                            onClick={onClose}
                            aria-label="Close"
                            className="absolute right-4 top-4 z-10 rounded-full p-2 text-charcoal transition-colors hover:bg-slate-100"
                        >
                            <X size={18} />
                        </button>

                        <div className="relative">
                            <LogoMark className="h-10 w-auto" />
                            <h3 className="mt-5 font-display text-2xl font-extrabold text-ink">
                                Logins are rolling
                                <span className="text-brand"> out soon</span>
                            </h3>
                            <p className="mt-2 text-sm leading-relaxed text-muted">
                                Leave your email and we'll send your host
                                invite the moment public logins go live.
                            </p>
                            <div className="mt-6 space-y-3">
                                <input
                                    data-testid="login-waitlist-email"
                                    type="email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    onKeyDown={(e) =>
                                        e.key === "Enter" && submit()
                                    }
                                    placeholder="you@tournamentclub.in"
                                    className="w-full rounded-2xl border border-slate-200 bg-paper px-4 py-3.5 text-sm font-medium text-ink placeholder:text-slate-400 focus:border-brand"
                                />
                                <motion.button
                                    data-testid="login-waitlist-submit"
                                    whileTap={{ scale: 0.97 }}
                                    onClick={submit}
                                    className="group flex w-full items-center justify-center gap-2 rounded-2xl bg-ink py-3.5 text-sm font-bold text-white transition-colors hover:bg-brand"
                                >
                                    Join the waitlist
                                    <ArrowRight
                                        size={16}
                                        className="transition-transform group-hover:translate-x-1"
                                    />
                                </motion.button>
                            </div>
                            <div className="mt-4 pt-3 border-t border-slate-100 flex flex-col items-center gap-2 text-center">
                                <a
                                    href="/admin/login"
                                    className="text-xs font-semibold text-[#e5215f] hover:underline inline-flex items-center gap-1"
                                >
                                    Already have a host or admin account? Admin Login &rarr;
                                </a>
                                <a
                                    href="/login"
                                    className="text-xs font-semibold text-slate-500 hover:text-slate-800 hover:underline inline-flex items-center gap-1"
                                >
                                    Player / Participant? Player Login &rarr;
                                </a>
                            </div>
                        </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
