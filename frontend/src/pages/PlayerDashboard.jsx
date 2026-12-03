import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  AlertCircle, ArrowRight, Bell, Calendar, CheckCircle2, ChevronDown, ChevronRight, Edit3,
  ExternalLink, Gavel, Home, Info, ImagePlus, Layers, Loader2, LogOut, Mail, MapPin, Pencil, Phone,
  Radio, Save, Shirt, Sparkles, Trophy, User, UserPlus, Users, X, Ban,
} from "lucide-react";
import api from "../api/api";

const LIME = "#b4f03c";
const PINK = "#ec1c63";

const formatMoney = (n) => Number(n || 0).toLocaleString("en-IN");
const fmtDate = (d) =>
  d ? new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—";
const dateParts = (d) => {
  if (!d) return null;
  const x = new Date(d);
  return {
    day: x.toLocaleDateString("en-IN", { day: "2-digit" }),
    month: x.toLocaleDateString("en-IN", { month: "short" }),
  };
};

const PROFILE_FIELDS = [
  "player_name", "email", "player_role", "category", "batting_style",
  "bowling_style", "tshirt_size", "age", "area", "previous_team", "photo_url",
];

const inputCls =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-800 placeholder:text-slate-300 outline-none transition focus:border-lime-500 focus:ring-4 focus:ring-lime-400/20";

const NAV = [
  { label: "Dashboard", to: "/player/dashboard", icon: Home, active: true },
  { label: "Tournaments", to: "/tournaments", icon: Trophy },
  { label: "My Auctions", to: "/player/auctions", icon: Gavel },
  { label: "Profile", to: "/player/profile", icon: User },
];

/* ───────── small pieces ───────── */

function Card({ className = "", children, ...rest }) {
  return (
    <div {...rest} className={`rounded-3xl border border-slate-100 bg-white shadow-[0_6px_24px_-8px_rgba(15,23,42,0.12)] ${className}`}>
      {children}
    </div>
  );
}

function CardHeader({ icon: Icon, iconCls, title, subtitle, right }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="flex min-w-0 items-start gap-3">
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${iconCls}`}>
          <Icon size={20} />
        </div>
        <div className="min-w-0">
          <h2 className="text-lg font-black leading-tight text-slate-900 sm:text-xl">{title}</h2>
          {subtitle && <p className="mt-0.5 text-xs text-slate-500 sm:text-[13px]">{subtitle}</p>}
        </div>
      </div>
      {right}
    </div>
  );
}

function StatCard({ icon: Icon, label, value, bg, iconBg, iconCls, href }) {
  return (
    <a
      href={href}
      className={`flex items-center gap-3 rounded-2xl border border-white p-3 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] transition hover:-translate-y-0.5 sm:p-4 ${bg}`}
    >
      <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl sm:h-14 sm:w-14 ${iconBg} ${iconCls}`}>
        <Icon size={22} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-2xl font-black leading-none text-slate-900 sm:text-3xl">{value}</div>
        <div className="mt-1 truncate text-[11px] font-bold uppercase tracking-wide text-slate-500 sm:text-sm">{label}</div>
      </div>
      <ChevronRight size={18} className="shrink-0 text-slate-400" />
    </a>
  );
}

function DateBadge({ date }) {
  const p = dateParts(date);
  return (
    <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-lime-50 text-slate-800 sm:h-16 sm:w-16">
      {p ? (
        <>
          <span className="text-xl font-black leading-none sm:text-2xl">{p.day}</span>
          <span className="mt-0.5 text-xs font-extrabold uppercase text-lime-700">{p.month}</span>
        </>
      ) : (
        <Calendar size={20} className="text-slate-400" />
      )}
    </div>
  );
}

function Pill({ children, className = "" }) {
  return (
    <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-black uppercase ${className}`}>
      {children}
    </span>
  );
}

function Field({ label, children, wide }) {
  return (
    <div className={wide ? "sm:col-span-2" : ""}>
      <label className="mb-1.5 block text-xs font-bold text-slate-600">{label}</label>
      {children}
    </div>
  );
}

function DataTable({ columns, rows, empty }) {
  return (
    <div className="mt-4 overflow-x-auto rounded-2xl">
      <div className="min-w-[560px]">
        <div
          className="grid items-center gap-3 rounded-xl bg-slate-100/80 px-4 py-3 text-xs font-extrabold text-slate-700"
          style={{ gridTemplateColumns: columns.map((c) => c.w || "1fr").join(" ") }}
        >
          {columns.map((c) => <span key={c.label}>{c.label}</span>)}
        </div>
        {rows.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-slate-500">{empty}</p>
        ) : (
          rows.map((r, i) => (
            <div
              key={i}
              className="grid items-center gap-3 border-b border-slate-100 px-4 py-4 text-sm text-slate-700 last:border-0"
              style={{ gridTemplateColumns: columns.map((c) => c.w || "1fr").join(" ") }}
            >
              {columns.map((c) => <div key={c.label} className="min-w-0 truncate">{r[c.label]}</div>)}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function Skeleton() {
  return (
    <div className="mx-auto max-w-[1400px] space-y-4 px-3 py-4 sm:px-6">
      <div className="h-72 animate-pulse rounded-3xl bg-slate-200/70" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[...Array(4)].map((_, i) => <div key={i} className="h-20 animate-pulse rounded-2xl bg-slate-200/70" />)}
      </div>
      <div className="h-64 animate-pulse rounded-3xl bg-slate-200/70" />
    </div>
  );
}

/* ───────── page ───────── */

export default function PlayerDashboard() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState({});
  const [liveAuctions, setLiveAuctions] = useState([]);
  const [upcomingAuctions, setUpcomingAuctions] = useState([]);
  const [lastAuctions, setLastAuctions] = useState([]);
  const [availableAuctions, setAvailableAuctions] = useState([]);
  const [error, setError] = useState("");
  const [toast, setToast] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);

  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({});
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [rsvpingId, setRsvpingId] = useState(null);

  useEffect(() => { loadDashboard(); }, []);

  useEffect(() => {
    if (!editOpen) return;
    const onKey = (e) => e.key === "Escape" && setEditOpen(false);
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [editOpen]);

  function showToast(type, msg, ms = 3500) {
    setToast({ type, msg });
    setTimeout(() => setToast(null), ms);
  }

  async function loadDashboard() {
    setLoading(true);
    setError("");
    try {
      const res = await api.get("/player/dashboard");
      setProfile(res.data.profile || {});
      setLiveAuctions(res.data.liveAuctions || []);
      setUpcomingAuctions(res.data.upcomingAuctions || []);
      setLastAuctions(res.data.lastAuctions || []);
      setAvailableAuctions(res.data.availableAuctions || []);
    } catch (err) {
      if (err.response?.status === 401) { navigate("/login"); return; }
      setError(err.response?.data?.message || "Failed to load player dashboard");
    } finally {
      setLoading(false);
    }
  }

  function handleLogout() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/login");
  }

  function openEditModal() {
    const f = {};
    [...PROFILE_FIELDS, "base_price"].forEach((k) => (f[k] = profile[k] || (k === "base_price" ? 0 : "")));
    setEditForm(f);
    setEditOpen(true);
  }

  async function handlePhotoUpload(file) {
    setUploadingPhoto(true);
    try {
      const fd = new FormData();
      fd.append("photo", file);
      const res = await api.post("/player/photo", fd);
      setEditForm((p) => ({ ...p, photo_url: res.data.photo_url, original_photo_url: res.data.original_photo_url }));
      setProfile((p) => ({ ...p, photo_url: res.data.photo_url }));
    } catch (err) {
      showToast("error", err.response?.data?.message || "Failed to upload photo");
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleSaveProfile(e) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await api.put("/player/profile", editForm);
      setProfile(res.data.profile);
      setEditOpen(false);
      showToast("success", "Profile updated successfully!");
      loadDashboard();
    } catch (err) {
      showToast("error", err.response?.data?.message || "Failed to update profile");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleRsvp(auctionId, auctionName) {
    setRsvpingId(auctionId);
    try {
      const res = await api.post("/player/rsvp", { auction_id: auctionId });
      showToast("success", res.data.message || `RSVP confirmed for ${auctionName}!`, 4000);
      await loadDashboard();
    } catch (err) {
      showToast("error", err.response?.data?.message || "RSVP failed");
    } finally {
      setRsvpingId(null);
    }
  }

  const completeness = useMemo(() => {
    const filled = PROFILE_FIELDS.filter((k) => {
      const v = profile[k];
      return v !== undefined && v !== null && String(v).trim() !== "";
    }).length;
    return Math.round((filled / PROFILE_FIELDS.length) * 100);
  }, [profile]);

  const soldCount = lastAuctions.filter((a) => a.player_status === "SOLD").length;

  const details = [
    { icon: Calendar, label: "Age", value: profile.age ? `${profile.age} yrs` : "—" },
    { icon: Shirt, label: "Jersey Size", value: profile.tshirt_size || "—" },
    { icon: MapPin, label: "City / Area", value: profile.area || "—" },
    { icon: Users, label: "Previous Club", value: profile.previous_team || "NA" },
  ];

  const regRows = upcomingAuctions.map((a) => ({
    Date: (
      <span className="inline-flex items-center gap-2"><Calendar size={15} className="text-slate-400" />{fmtDate(a.auction_date)}</span>
    ),
    Tournament: <b className="text-slate-900">{a.auction_name}</b>,
    Venue: (
      <span className="inline-flex items-center gap-1.5"><MapPin size={14} className="text-slate-400" />{a.venue || "—"}</span>
    ),
    Category: <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold">{a.category || "A"}</span>,
    Status: (
      <span className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-black text-emerald-700 ring-1 ring-emerald-200">
          <CheckCircle2 size={13} /> CONFIRMED
        </span>
        <Link to={`/live/${a.public_slug}`} target="_blank" className="whitespace-nowrap text-xs font-bold" style={{ color: PINK }}>
          View Live <ArrowRight size={12} className="inline" />
        </Link>
      </span>
    ),
  }));

  const histRows = lastAuctions.map((a) => ({
    Date: (
      <span className="inline-flex items-center gap-2"><Calendar size={15} className="text-slate-400" />{fmtDate(a.auction_date)}</span>
    ),
    Tournament: <b className="text-slate-900">{a.auction_name}</b>,
    Organization: a.organization_name || "—",
    Role: <span className="rounded-full bg-lime-100 px-3 py-1 text-xs font-bold text-lime-800">{a.player_role || "General"}</span>,
    "Sold To": a.player_status === "SOLD" ? a.sold_team_name : a.player_status === "UNSOLD" ? "Unsold" : "—",
    "Sold Price":
      a.player_status === "SOLD" ? (
        <span className="rounded-full bg-lime-100 px-3 py-1 text-xs font-black text-lime-800">₹ {formatMoney(a.sold_price)}</span>
      ) : "—",
  }));

  return (
    <div className="min-h-screen bg-[#f6f8fb] pb-24 font-sans text-slate-800 antialiased lg:pb-8">
      <style>{`
        @keyframes pd-in { from { opacity:0; transform: translateY(-10px);} to { opacity:1; transform:none; } }
        @keyframes pd-up { from { opacity:0; transform: translateY(40px);} to { opacity:1; transform:none; } }
        .pd-toast { animation: pd-in .3s ease-out both; }
        .pd-sheet { animation: pd-up .3s cubic-bezier(.2,.8,.2,1) both; }
        @media (prefers-reduced-motion: reduce) { .pd-toast, .pd-sheet { animation: none !important; } }
      `}</style>

      {toast && (
        <div className="pointer-events-none fixed inset-x-0 top-4 z-[60] flex justify-center px-4">
          <div
            role="status"
            className={`pd-toast pointer-events-auto flex max-w-md items-center gap-2.5 rounded-2xl px-4 py-3 text-sm font-bold text-white shadow-xl ${
              toast.type === "success" ? "bg-emerald-600" : "bg-rose-600"
            }`}
          >
            {toast.type === "success" ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
            <span>{toast.msg}</span>
            <button onClick={() => setToast(null)} className="rounded-full p-0.5 hover:bg-white/20" aria-label="Dismiss"><X size={14} /></button>
          </div>
        </div>
      )}

      {/* ── Header ── */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-3 px-3 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            <Link to="/" className="flex shrink-0 items-center" aria-label="SportzMitra home">
              <img
                src="/sportzmitra-logo.png"
                alt="SportzMitra"
                draggable="false"
                className="h-9 w-auto object-contain mix-blend-multiply sm:h-10"
              />
            </Link>
            <span className="hidden h-8 w-px bg-slate-300 min-[480px]:block" />
            <span
              className="hidden items-center gap-1.5 rounded-full px-3.5 py-2 text-[11px] font-black uppercase tracking-wide text-white shadow-md min-[480px]:inline-flex"
              style={{ background: PINK }}
            >
              <Users size={14} /> Player<span className="hidden sm:inline">&nbsp;Dashboard</span>
            </span>
          </div>

          <nav className="hidden items-center gap-1 lg:flex">
            {NAV.map(({ label, to, icon: Icon, active }) => (
              <Link
                key={label}
                to={to}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
                  active ? "bg-lime-100 text-slate-900" : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                <Icon size={18} className={active ? "text-lime-700" : ""} /> {label}
              </Link>
            ))}
          </nav>

          <div className="relative flex items-center gap-2 sm:gap-3">
            <button className="relative flex h-11 w-11 items-center justify-center rounded-2xl bg-white shadow-md ring-1 ring-slate-100" aria-label="Notifications">
              <Bell size={19} />
              <span className="absolute right-2.5 top-2.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-red-500" />
            </button>
            <button
              onClick={() => setMenuOpen((o) => !o)}
              className="flex items-center gap-2 rounded-2xl bg-white py-1.5 pl-1.5 pr-2 shadow-md ring-1 ring-slate-100 sm:pr-3"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
            >
              <span className="h-9 w-9 overflow-hidden rounded-full bg-slate-100">
                {profile.photo_url ? (
                  <img src={profile.photo_url} alt="" className="h-full w-full object-cover" />
                ) : (
                  <User size={18} className="m-auto mt-[9px] text-slate-400" />
                )}
              </span>
              <span className="hidden text-sm font-bold sm:inline">{profile.player_name || "Player"}</span>
              <ChevronDown size={16} className="hidden sm:block" />
            </button>
            {menuOpen && (
              <div className="absolute right-0 top-14 z-50 w-44 overflow-hidden rounded-2xl bg-white p-1.5 shadow-xl ring-1 ring-slate-200" role="menu">
                <button onClick={() => { setMenuOpen(false); openEditModal(); }} className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-slate-50">
                  <Edit3 size={15} /> Edit profile
                </button>
                <button onClick={handleLogout} className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-rose-600 hover:bg-rose-50">
                  <LogOut size={15} /> Logout
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* ── Mobile / tablet bottom nav ── */}
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-slate-200 bg-white/95 backdrop-blur lg:hidden">
        {NAV.map(({ label, to, icon: Icon, active }) => (
          <Link key={label} to={to} className={`flex flex-col items-center gap-1 py-2.5 text-[11px] font-bold ${active ? "text-lime-700" : "text-slate-500"}`}>
            <Icon size={20} /> {label}
          </Link>
        ))}
      </nav>

      {loading ? (
        <Skeleton />
      ) : (
        <main className="mx-auto max-w-[1400px] space-y-4 px-3 py-2 sm:space-y-5 sm:px-6">
          {error && (
            <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
              <AlertCircle size={18} className="mt-0.5 shrink-0" />
              <div className="flex-1">{error}</div>
              <button onClick={loadDashboard} className="rounded-lg bg-rose-600 px-3 py-1 text-xs font-bold text-white">Retry</button>
            </div>
          )}

          {/* ── Hero ── */}
          <section className="relative isolate overflow-hidden rounded-[28px] bg-[#04101c] p-5 text-white shadow-xl sm:p-7 lg:p-8">
            <div className="pointer-events-none absolute -left-10 top-0 -z-10 h-full w-40 -skew-x-[28deg] opacity-90" style={{ background: `linear-gradient(180deg, transparent, ${LIME}55)` }} />
            <div className="pointer-events-none absolute -left-24 bottom-0 -z-10 h-24 w-80 -rotate-[35deg] rounded-full" style={{ background: LIME }} />
            <div className="pointer-events-none absolute -right-20 -top-20 -z-10 h-80 w-80 rounded-full bg-sky-500/20 blur-3xl" />
            <div className="pointer-events-none absolute left-1/3 top-0 -z-10 h-48 w-96 rounded-full bg-emerald-400/10 blur-3xl" />

            <div className="flex flex-col gap-6 lg:flex-row lg:items-center">
              <div className="flex flex-1 flex-col items-center gap-5 text-center sm:flex-row sm:items-center sm:text-left">
                <div className="h-32 w-32 shrink-0 overflow-hidden rounded-[26px] bg-slate-800 shadow-2xl sm:h-40 sm:w-40 lg:h-48 lg:w-48" style={{ border: `4px solid ${LIME}`, boxShadow: `0 0 24px ${LIME}66` }}>
                  {profile.photo_url ? (
                    <img src={profile.photo_url} alt="Profile" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-white/40"><ImagePlus size={36} /></div>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-center gap-3 sm:justify-start">
                    <h1 className="break-words text-4xl font-black tracking-tight sm:text-5xl">{profile.player_name || "Player"}</h1>
                    {profile.player_role && (
                      <span className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-black uppercase text-lime-300 ring-1 ring-lime-400" style={{ background: `${LIME}22` }}>
                        <Pencil size={14} /> {profile.player_role}
                      </span>
                    )}
                  </div>

                  <div className="mt-3 flex flex-col items-center gap-x-5 gap-y-1.5 text-sm text-slate-200 sm:flex-row sm:flex-wrap sm:text-base">
                    {profile.mobile && <span className="inline-flex items-center gap-2"><Phone size={16} className="text-slate-400" />{profile.mobile}</span>}
                    {profile.email && <span className="inline-flex max-w-full items-center gap-2"><Mail size={16} className="shrink-0 text-slate-400" /><span className="truncate">{profile.email}</span></span>}
                  </div>

                  <div className="mt-4 flex flex-wrap justify-center gap-2.5 sm:justify-start">
                    {profile.category && <span className="inline-flex items-center gap-2 rounded-full bg-white/5 px-4 py-2 text-sm font-bold ring-1 ring-white/25"><Layers size={15} />Category {profile.category}</span>}
                    {profile.batting_style && <span className="inline-flex items-center gap-2 rounded-full bg-white/5 px-4 py-2 text-sm font-bold ring-1 ring-white/25"><Pencil size={15} />Batting: {profile.batting_style}</span>}
                    {profile.bowling_style && <span className="inline-flex items-center gap-2 rounded-full bg-white/5 px-4 py-2 text-sm font-bold ring-1 ring-white/25"><Ban size={15} />Bowling: {profile.bowling_style}</span>}
                  </div>

                  <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-4 text-left sm:grid-cols-4">
                    {details.map((d) => (
                      <div key={d.label} className="flex items-center gap-2.5">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/5 ring-1 ring-white/15"><d.icon size={18} /></div>
                        <div className="min-w-0">
                          <div className="text-xs text-slate-300">{d.label}</div>
                          <div className="truncate text-base font-extrabold">{d.value}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="lg:w-80 lg:shrink-0 lg:border-l lg:border-white/15 lg:pl-8">
                <div className="flex items-center gap-2 text-base font-extrabold">Profile Strength <Info size={15} className="text-slate-300" /></div>
                <div className="mt-1 text-5xl font-black">{completeness}%</div>
                <div className="mt-2 h-3 overflow-hidden rounded-full bg-white/15">
                  <div className="h-full rounded-full transition-all duration-700" style={{ width: `${completeness}%`, background: LIME }} />
                </div>
                <p className="mt-3 text-xs text-slate-200">
                  {completeness === 100 ? "Your profile is auction-ready!" : "A complete profile gets you noticed by team owners."}
                </p>
                <button
                  onClick={openEditModal}
                  className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl px-6 py-3.5 text-base font-black text-slate-950 shadow-lg transition hover:brightness-95 active:scale-[0.98] sm:w-auto"
                  style={{ background: LIME }}
                >
                  <Edit3 size={18} /> Edit Profile
                </button>
              </div>
            </div>
          </section>

          {/* ── Stats ── */}
          <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
            <StatCard href="#live" icon={Radio} label="Live Now" value={liveAuctions.length} bg="bg-rose-50" iconBg="bg-rose-100" iconCls="text-rose-500" />
            <StatCard href="#registered" icon={Calendar} label="Registered" value={upcomingAuctions.length} bg="bg-lime-50" iconBg="bg-lime-100" iconCls="text-lime-700" />
            <StatCard href="#rsvp" icon={UserPlus} label="Open to Join" value={availableAuctions.length} bg="bg-indigo-50" iconBg="bg-indigo-100" iconCls="text-indigo-600" />
            <StatCard href="#history" icon={Trophy} label="Times Sold" value={soldCount} bg="bg-orange-50" iconBg="bg-orange-100" iconCls="text-orange-500" />
          </section>

          {/* ── Live + RSVP ── */}
          {(liveAuctions.length > 0 || availableAuctions.length > 0) && (
            <section className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-5">
              {liveAuctions.length > 0 && (
                <div id="live" className="scroll-mt-24 space-y-3">
                  <div className="flex items-center gap-2.5">
                    <Radio size={24} className="text-rose-500" />
                    <h2 className="text-xl font-black text-slate-900">Live Auction In Progress</h2>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-3 py-1 text-xs font-black text-white">
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" /> LIVE
                    </span>
                  </div>
                  {liveAuctions.map((a) => (
                    <div key={a.auction_id} className="rounded-3xl border-2 border-pink-400 bg-gradient-to-br from-white to-pink-50 p-3 shadow-[0_8px_30px_-10px_rgba(236,28,99,0.35)] sm:p-4">
                      <div className="flex flex-col gap-4 sm:flex-row">
                        <div className="aspect-[16/10] w-full shrink-0 overflow-hidden rounded-2xl bg-slate-900 sm:aspect-square sm:w-52">
                          {a.logo_url || a.banner_url ? (
                            <img src={a.logo_url || a.banner_url} alt={a.auction_name} className="h-full w-full object-cover" />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-lime-300"><Gavel size={44} /></div>
                          )}
                        </div>
                        <div className="flex min-w-0 flex-1 flex-col gap-2.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-rose-600 px-2.5 py-1 text-[11px] font-black text-white">● LIVE NOW</span>
                            <span className="text-sm font-bold text-slate-500">{a.organization_name}</span>
                          </div>
                          <h3 className="text-2xl font-black leading-tight text-slate-950 sm:text-3xl">{a.auction_name}</h3>
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-semibold text-slate-600">
                            {a.venue && <span className="inline-flex items-center gap-1.5"><MapPin size={15} />{a.venue}</span>}
                            <span className="inline-flex items-center gap-1.5"><Gavel size={15} />Serial #{a.serial_number || a.player_id}</span>
                          </div>
                          {a.player_status === "SOLD" ? (
                            <div className="inline-flex w-fit items-center gap-2 rounded-xl bg-emerald-50 px-3.5 py-2 text-sm font-bold text-emerald-700 ring-1 ring-emerald-200">
                              <Trophy size={16} /> SOLD to {a.sold_team_name} for ₹{formatMoney(a.sold_price)}
                            </div>
                          ) : a.player_status === "IN_AUCTION" ? (
                            <div className="inline-flex w-fit animate-pulse items-center gap-2 rounded-xl bg-amber-50 px-3.5 py-2 text-sm font-bold text-amber-700 ring-1 ring-amber-200">
                              <Gavel size={16} /> Currently on Bidding Block!
                            </div>
                          ) : (
                            <div className="inline-flex w-fit items-center gap-2 rounded-xl bg-indigo-50 px-3.5 py-2 text-sm font-bold text-indigo-700 ring-1 ring-indigo-200">
                              <Radio size={16} /> In Pool (Awaiting bidding)
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                        <Link to={`/live/${a.public_slug}/dashboard`} target="_blank" className="inline-flex flex-[1.3] items-center justify-center gap-2 rounded-xl bg-slate-950 px-5 py-3.5 text-sm font-bold text-white transition hover:bg-slate-800">
                          <ExternalLink size={16} /> Open Live Dashboard
                        </Link>
                        <Link to={`/live/${a.public_slug}`} target="_blank" className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3.5 text-sm font-bold text-slate-900 transition hover:bg-slate-50">
                          Live View <ArrowRight size={16} />
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {availableAuctions.length > 0 && (
                <div id="rsvp" className="scroll-mt-24 space-y-3">
                  <div className="flex items-start gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-lime-50 text-lime-700"><Sparkles size={22} /></div>
                    <div>
                      <h2 className="text-xl font-black text-slate-900">Open for RSVP / Registration</h2>
                      <p className="text-xs text-slate-500 sm:text-sm">Upcoming tournaments ready for you — click RSVP to join instantly!</p>
                    </div>
                  </div>
                  {availableAuctions.map((a) => (
                    <Card key={a.id} className="flex flex-wrap items-center gap-3 p-3 sm:flex-nowrap sm:p-4">
                      <DateBadge date={a.auction_date} />
                      <div className="min-w-0 flex-1 basis-40">
                        <h3 className="text-base font-extrabold leading-snug text-slate-900">{a.auction_name}</h3>
                        <p className="truncate text-xs font-semibold uppercase text-slate-400">{a.organization_name || "Tournament"}</p>
                        {a.venue && <p className="mt-1 flex items-center gap-1.5 truncate text-sm text-slate-600"><MapPin size={14} className="text-slate-400" />{a.venue}</p>}
                      </div>
                      <div className="flex w-full items-center gap-2 sm:w-auto">
                        <button
                          onClick={() => handleRsvp(a.id, a.auction_name)}
                          disabled={rsvpingId === a.id}
                          className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-extrabold text-slate-950 transition hover:brightness-95 active:scale-[0.98] disabled:opacity-60 sm:flex-none"
                          style={{ background: LIME }}
                        >
                          {rsvpingId === a.id ? <><Loader2 size={16} className="animate-spin" /> Joining…</> : <><UserPlus size={16} /> RSVP — I'm Coming!</>}
                        </button>
                        <Link to={`/register/${a.public_slug}`} title="View form" className="rounded-xl border border-slate-200 p-3 text-slate-600 transition hover:bg-slate-50">
                          <ExternalLink size={17} />
                        </Link>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* ── Registered + History ── */}
          <section className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-5">
            <Card id="registered" className="scroll-mt-24 p-4 sm:p-5">
              <CardHeader
                icon={CheckCircle2}
                iconCls="bg-lime-50 text-lime-700"
                title="My Registered Tournaments"
                subtitle="Auctions where you are confirmed as a registered player."
                right={<Link to="/player/auctions" className="hidden shrink-0 text-sm font-extrabold sm:inline" style={{ color: "#2f8f3a" }}>View All <ArrowRight size={14} className="inline" /></Link>}
              />
              <DataTable
                columns={[{ label: "Date", w: "1.2fr" }, { label: "Tournament", w: "1fr" }, { label: "Venue", w: "1.1fr" }, { label: "Category", w: "0.8fr" }, { label: "Status", w: "1.8fr" }]}
                rows={regRows}
                empty="You are not registered in any upcoming auctions. Click RSVP above to join one."
              />
            </Card>

            <Card id="history" className="scroll-mt-24 p-4 sm:p-5">
              <CardHeader
                icon={Gavel}
                iconCls="bg-lime-50 text-lime-700"
                title="Auction History & Results"
                subtitle="Your past auctions, sold details and results."
                right={<Link to="/player/auctions" className="hidden shrink-0 text-sm font-extrabold sm:inline" style={{ color: "#2f8f3a" }}>View All <ArrowRight size={14} className="inline" /></Link>}
              />
              <DataTable
                columns={[{ label: "Date", w: "1.2fr" }, { label: "Tournament", w: "1.1fr" }, { label: "Organization", w: "1.3fr" }, { label: "Role", w: "0.9fr" }, { label: "Sold To", w: "1fr" }, { label: "Sold Price", w: "1fr" }]}
                rows={histRows}
                empty="No past auctions yet."
              />
            </Card>
          </section>
        </main>
      )}

      {/* ── Edit Profile (bottom sheet on mobile) ── */}
      {editOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={() => setEditOpen(false)} />
          <div className="pd-sheet relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:max-h-[90vh] sm:max-w-2xl sm:rounded-3xl">
            <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-8">
              <div>
                <h3 className="text-lg font-black text-slate-900">Edit Player Profile</h3>
                <p className="text-xs text-slate-500">Keep your details fresh for team owners.</p>
              </div>
              <button onClick={() => setEditOpen(false)} className="rounded-full p-2 text-slate-400 hover:bg-slate-100" aria-label="Close"><X size={18} /></button>
            </div>

            <form onSubmit={handleSaveProfile} className="flex min-h-0 flex-1 flex-col">
              <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-8">
                <div className="flex flex-col items-center gap-4 rounded-2xl border border-slate-200 bg-slate-50/60 p-4 sm:flex-row">
                  <div className="h-24 w-24 shrink-0 overflow-hidden rounded-2xl border border-slate-200 bg-white">
                    {editForm.photo_url ? <img src={editForm.photo_url} alt="Profile preview" className="h-full w-full object-cover" /> : <div className="flex h-full w-full items-center justify-center text-slate-300"><ImagePlus size={26} /></div>}
                  </div>
                  <div className="space-y-1.5 text-center sm:text-left">
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50">
                      {uploadingPhoto ? <Loader2 size={14} className="animate-spin" /> : <ImagePlus size={14} />}
                      {uploadingPhoto ? "Uploading…" : "Upload photo"}
                      <input type="file" accept="image/*" className="hidden" disabled={uploadingPhoto} onChange={(e) => e.target.files?.[0] && handlePhotoUpload(e.target.files[0])} />
                    </label>
                    <p className="text-[11px] text-slate-400">JPG, PNG or WEBP up to 15MB</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {[
                    ["player_name", "Full Name *", "text", "", true, true],
                    ["email", "Email", "email", "", true],
                    ["player_role", "Primary Role", "text", "Batsman, Bowler, All-Rounder..."],
                    ["category", "Category", "text", "e.g. A, Platinum, Gold"],
                    ["batting_style", "Batting Style", "text", "Right Hand Bat, Left Hand Bat"],
                    ["bowling_style", "Bowling Style", "text", "Right Arm Fast, Leg Spin..."],
                    ["age", "Age", "number"],
                    ["tshirt_size", "T-shirt / Jersey Size", "text", "e.g. M, L, XL"],
                    ["area", "City / Area", "text"],
                    ["previous_team", "Previous Club / Team", "text"],
                  ].map(([key, label, type, ph, wide, req]) => (
                    <Field key={key} label={label} wide={wide}>
                      <input
                        type={type}
                        required={!!req}
                        inputMode={type === "number" ? "numeric" : undefined}
                        placeholder={ph}
                        value={editForm[key] || ""}
                        onChange={(e) => setEditForm((p) => ({ ...p, [key]: e.target.value }))}
                        className={inputCls}
                      />
                    </Field>
                  ))}
                </div>
              </div>

              <div className="flex shrink-0 flex-col-reverse gap-3 border-t border-slate-100 bg-white px-5 py-4 sm:flex-row sm:justify-end sm:px-8">
                <button type="button" onClick={() => setEditOpen(false)} className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-slate-600 hover:bg-slate-50">Cancel</button>
                <button
                  type="submit"
                  disabled={savingProfile || uploadingPhoto}
                  className="inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-black text-slate-950 shadow-lg transition hover:brightness-95 active:scale-[0.98] disabled:opacity-50"
                  style={{ background: LIME }}
                >
                  {savingProfile ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
                  {savingProfile ? "Saving…" : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}