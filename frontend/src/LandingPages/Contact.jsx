import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
    ArrowRight,
    Clock,
    Mail,
    MapPin,
    MessageSquareText,
    Phone,
    Send,
    Sparkles,
    Trophy,
    UserRound,
    X,
    Zap,
} from "lucide-react";
import { toast } from "sonner";
import api from "../api/api";

const ease = [0.16, 1, 0.3, 1];

/* Colours
   pink #e5215f (dark #a80f43)   green #8cc63e (dark #5e8f1c)   ink #0f1218 */

function ContactStyles() {
    return (
        <style>{`
      @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800&display=swap');

      .contact-root { font-family: 'Outfit', ui-sans-serif, system-ui, sans-serif; }

      @keyframes contact-spin { to { transform: rotate(360deg); } }
      .contact-spin-border {
        background: conic-gradient(from 0deg, #e5215f, #8cc63e, #e5215f);
        animation: contact-spin 8s linear infinite;
      }

      @media (prefers-reduced-motion: reduce) {
        .contact-spin-border { animation: none; }
      }
    `}</style>
    );
}

function Field({ label, icon: Icon, className = "", multiline = false, ...props }) {
    const base =
        "w-full rounded-2xl border border-slate-200 bg-white/80 py-3.5 pl-12 pr-4 text-sm font-medium text-[#0f1218] outline-none transition-all duration-200 placeholder:text-slate-400 hover:border-[#e5215f]/40 focus:border-[#e5215f] focus:bg-white focus:ring-4 focus:ring-[#e5215f]/10";

    return (
        <label className={`block ${className}`}>
            <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#0f1218]/60">
                {label}
            </span>
            <span className="group relative block">
                <span
                    className={`pointer-events-none absolute left-4 text-slate-400 transition-colors group-focus-within:text-[#e5215f] ${
                        multiline ? "top-4" : "top-1/2 -translate-y-1/2"
                    }`}
                >
                    <Icon size={18} />
                </span>
                {multiline ? (
                    <textarea rows={5} className={`${base} resize-none`} {...props} />
                ) : (
                    <input className={base} {...props} />
                )}
            </span>
        </label>
    );
}

export default function Contact({ selectedPlan, onClearSelectedPlan }) {
    const [form, setForm] = useState({
        fullName: "",
        email: "",
        phone: "",
        tournamentName: "",
        message: "",
    });
    const [loading, setLoading] = useState(false);

    // Auto-fill message when plan is selected
    useEffect(() => {
        if (selectedPlan) {
            const planText = `${selectedPlan.teams} Teams (${selectedPlan.price ? "₹" + Number(selectedPlan.price).toLocaleString("en-IN") : "Free"})`;
            setForm((prev) => ({
                ...prev,
                message:
                    prev.message && !prev.message.startsWith("Hi SportzMitra team, I am interested in")
                        ? prev.message
                        : `Hi SportzMitra team, I am interested in the ${planText} plan for our upcoming tournament. Please get in touch with me with next steps.`,
            }));
        }
    }, [selectedPlan]);

    const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

    const submit = async (e) => {
        e.preventDefault();
        if (!form.fullName.trim() || !form.tournamentName.trim()) {
            toast.error("Please fill in your name and tournament");
            return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
            toast.error("Please enter a valid email address");
            return;
        }
        if (!form.message.trim()) {
            toast.error("Tell us a little about your tournament");
            return;
        }

        try {
            setLoading(true);
            const planText = selectedPlan
                ? `${selectedPlan.teams} Teams (${selectedPlan.price ? "₹" + Number(selectedPlan.price).toLocaleString("en-IN") : "Free"})`
                : null;

            await api.post("/public/contact", {
                fullName: form.fullName.trim(),
                email: form.email.trim(),
                phone: form.phone.trim(),
                tournamentName: form.tournamentName.trim(),
                selectedPlan: planText,
                message: form.message.trim(),
            });

            toast.success("Message sent! We'll get back to you within 24 hours.");
            setForm({ fullName: "", email: "", phone: "", tournamentName: "", message: "" });
            if (onClearSelectedPlan) onClearSelectedPlan();
        } catch (err) {
            console.error("Failed to submit contact inquiry:", err);
            toast.error(err.response?.data?.message || "Failed to send message. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    const info = [
        { icon: Mail, label: "Email us", value: "hello@sportzmitra.in", tone: "pink" },
        { icon: MapPin, label: "Based in", value: "Mumbai, India", tone: "green" },
        { icon: Clock, label: "Working hours", value: "Mon–Sat · 10 AM – 8 PM IST", tone: "pink" },
    ];

    const tones = {
        pink: "bg-[#e5215f]/10 text-[#e5215f] group-hover:bg-[#e5215f] group-hover:text-white",
        green: "bg-[#8cc63e]/20 text-[#5e8f1c] group-hover:bg-[#8cc63e] group-hover:text-[#0f1218]",
    };

    return (
        <section
            id="contact"
            className="contact-root relative overflow-hidden bg-[#eef7dc] py-24 lg:py-32"
        >
            <ContactStyles />

            <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-5 lg:grid-cols-2 lg:gap-20 lg:px-8">
                {/* left: copy + info */}
                <motion.div
                    initial={{ opacity: 0, y: 30 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.3 }}
                    transition={{ duration: 0.7, ease }}
                >
                    <span className="inline-flex items-center gap-2 rounded-full bg-white/90 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-[#0f1218]/70 shadow-sm ring-1 ring-[#e5215f]/15 backdrop-blur">
                        <Zap size={14} className="text-[#e5215f]" />
                        Contact us
                    </span>

                    <h2 className="mt-6 text-4xl font-extrabold leading-tight tracking-tight text-[#0f1218] sm:text-5xl">
                        Let's make your next auction{" "}
                        <span className="bg-gradient-to-r from-[#e5215f] via-[#ff6b97] to-[#5e8f1c] bg-clip-text italic text-transparent">
                            unforgettable
                        </span>
                    </h2>

                    <p className="mt-5 max-w-md text-base leading-relaxed text-slate-600">
                        Running a league, corporate cup or college fest? Tell us about it and
                        we'll set up a demo with your own player pool.
                    </p>

                    <div className="mt-10 space-y-4">
                        {info.map(({ icon: Icon, label, value, tone }, i) => (
                            <motion.div
                                key={value}
                                initial={{ opacity: 0, x: -24 }}
                                whileInView={{ opacity: 1, x: 0 }}
                                viewport={{ once: true }}
                                transition={{ duration: 0.6, delay: 0.1 + i * 0.1, ease }}
                                whileHover={{ x: 6 }}
                                className="group flex items-center gap-4 rounded-2xl border border-white bg-white/80 px-5 py-4 shadow-[0_8px_24px_rgba(229,33,95,0.08)] backdrop-blur transition-shadow hover:shadow-[0_12px_30px_rgba(229,33,95,0.16)]"
                            >
                                <span
                                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors duration-300 ${tones[tone]}`}
                                >
                                    <Icon size={20} />
                                </span>
                                <span className="min-w-0">
                                    <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                        {label}
                                    </span>
                                    <span className="block truncate text-sm font-bold text-[#0f1218] sm:text-base">
                                        {value}
                                    </span>
                                </span>
                            </motion.div>
                        ))}
                    </div>
                </motion.div>

                {/* right: form */}
                <motion.div
                    initial={{ opacity: 0, y: 40 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{ duration: 0.8, delay: 0.1, ease }}
                    className="relative"
                >
                    <div className="relative overflow-hidden rounded-[32px] p-[2px] shadow-[0_30px_70px_rgba(229,33,95,0.22)]">
                        <div className="contact-spin-border absolute -inset-[60%]" />

                        <form
                            onSubmit={submit}
                            noValidate
                            className="relative overflow-hidden rounded-[30px] bg-white p-7 sm:p-9"
                        >
                            {/* tinted top wash */}
                            <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-[#fde3ec] via-[#f6fbe9]/60 to-transparent" />

                            <div className="relative">
                                <div className="flex items-center justify-between gap-3">
                                    <div className="flex items-center gap-3">
                                        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#e5215f] to-[#ff5c8a] text-white shadow-[0_8px_20px_rgba(229,33,95,0.35)]">
                                            <Send size={20} />
                                        </span>
                                        <div>
                                            <h3 className="text-xl font-extrabold text-[#0f1218]">
                                                Send us a message
                                            </h3>
                                            <p className="text-sm text-slate-500">
                                                We reply within 24 hours.
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                {/* Selected Plan Pill */}
                                {selectedPlan && (
                                    <div className="mt-4 flex items-center justify-between rounded-xl bg-[#eef7dc] px-4 py-2 text-xs font-bold text-[#5e8f1c] ring-1 ring-[#8cc63e]/40">
                                        <div className="flex items-center gap-2">
                                            <Sparkles size={14} className="text-[#8cc63e]" />
                                            <span>
                                                Selected Plan: <strong>{selectedPlan.teams} Teams ({selectedPlan.price ? "₹" + Number(selectedPlan.price).toLocaleString("en-IN") : "Free"})</strong>
                                            </span>
                                        </div>
                                        {onClearSelectedPlan && (
                                            <button
                                                type="button"
                                                onClick={onClearSelectedPlan}
                                                className="rounded-full p-1 text-slate-400 hover:bg-white hover:text-slate-700"
                                                title="Clear plan"
                                            >
                                                <X size={14} />
                                            </button>
                                        )}
                                    </div>
                                )}

                                <div className="mt-6 grid gap-5 sm:grid-cols-2">
                                    <Field
                                        label="Full name"
                                        icon={UserRound}
                                        data-testid="contact-input-name"
                                        value={form.fullName}
                                        onChange={set("fullName")}
                                        placeholder="Your name"
                                        required
                                    />
                                    <Field
                                        label="Email address"
                                        icon={Mail}
                                        data-testid="contact-input-email"
                                        value={form.email}
                                        onChange={set("email")}
                                        type="email"
                                        placeholder="you@example.com"
                                        required
                                    />
                                    <Field
                                        label="Mobile / WhatsApp"
                                        icon={Phone}
                                        data-testid="contact-input-phone"
                                        value={form.phone}
                                        onChange={set("phone")}
                                        type="tel"
                                        placeholder="+91 98765 43210"
                                    />
                                    <Field
                                        label="Tournament / club name"
                                        icon={Trophy}
                                        data-testid="contact-input-tournament"
                                        value={form.tournamentName}
                                        onChange={set("tournamentName")}
                                        placeholder="e.g. Karnataka Premier League"
                                        required
                                    />
                                    <Field
                                        className="sm:col-span-2"
                                        label="Your message"
                                        icon={MessageSquareText}
                                        multiline
                                        data-testid="contact-input-message"
                                        value={form.message}
                                        onChange={set("message")}
                                        placeholder="Tell us about your tournament, teams and timeline"
                                        required
                                    />
                                </div>

                                <motion.button
                                    data-testid="contact-submit-button"
                                    whileTap={{ scale: 0.97 }}
                                    whileHover={{ y: -2 }}
                                    type="submit"
                                    disabled={loading}
                                    className="group mt-7 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#e5215f] to-[#ff4d83] py-4 text-sm font-extrabold text-white shadow-[0_14px_30px_rgba(229,33,95,0.4)] transition-shadow hover:shadow-[0_18px_40px_rgba(229,33,95,0.55)] disabled:opacity-60"
                                >
                                    {loading ? "Sending..." : "Send message"}
                                    <ArrowRight
                                        size={16}
                                        className="transition-transform group-hover:translate-x-1"
                                    />
                                </motion.button>

                                <p className="mt-4 flex items-center justify-center gap-2 text-xs text-slate-500">
                                    <span className="h-1.5 w-1.5 rounded-full bg-[#8cc63e]" />
                                    Your details stay private and are only used to contact you.
                                </p>
                            </div>
                        </form>
                    </div>
                </motion.div>
            </div>
        </section>
    );
}
