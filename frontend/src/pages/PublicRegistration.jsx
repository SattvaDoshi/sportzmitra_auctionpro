import { CalendarDays, CheckCircle2, ChevronRight, Gavel, ImagePlus, MapPin, Send, Sparkles, User, Users } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import api from "../api/api";
import { FieldInput, mergeWithDefaults } from "./registrationShared";

const MOCK_MODE = false;

const MOCK_FORM = {
  auction_name: "BPL Season 9 Auction",
  is_open: true,
  fields: null, // null -> default fields from registrationShared
  theme: "blue",
};

/* Display font used by the live view numbers/titles.
   If PublicLiveView uses a different font, change it here. */
const DISPLAY_FONT = "'Anton', 'Bebas Neue', Impact, 'Arial Narrow', sans-serif";

/* ── Public page themes (ids match the admin theme picker) ─────────────── */
const PUBLIC_THEMES = {
  blue:     { name: "Ocean Blue",      from: "#0a1628", via: "#0d2149", to: "#061020", accent: "#00bfff", tab: "#EC008C", pill: "#1677ff", card: "rgba(13,33,73,0.9)" },
  green:    { name: "Emerald Forest",  from: "#071a0d", via: "#0d2e14", to: "#041008", accent: "#4ade80", tab: "#16a34a", pill: "#16a34a", card: "rgba(13,46,20,0.9)" },
  crimson:  { name: "Crimson Fire",    from: "#1a0505", via: "#2d0a0a", to: "#100202", accent: "#f97316", tab: "#dc2626", pill: "#dc2626", card: "rgba(45,10,10,0.9)" },
  midnight: { name: "Midnight Purple", from: "#0d0520", via: "#1a0a38", to: "#07021a", accent: "#a78bfa", tab: "#7c3aed", pill: "#7c3aed", card: "rgba(26,10,56,0.9)" },
};

/* Fields the public live view does NOT show as extra stat tiles
   (contact details are private; the others have their own spot on the card). */
const NOT_STAT_TILES = new Set([
  "photo_url",
  "serial_number",
  "player_name",
  "player_role",
  "category",
  "age",
  "area",
  "base_price",
  "player_mobile",
  "player_email",
]);

function displayValue(field, v) {
  if (v === undefined || v === null || v === "") return "";
  if (field.type === "checkbox") return v === true || v === "true" ? "Yes" : "No";
  return String(v);
}

function formatMoney(v) {
  const n = Number(v);
  if (v === undefined || v === null || v === "" || Number.isNaN(n)) return "";
  return n.toLocaleString("en-IN");
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/* ───────────────────────────────────────────────────────────────────────
   Scales a fixed-width "design" up/down to whatever width is available,
   so the preview keeps the exact proportions of the live view.
   ─────────────────────────────────────────────────────────────────────── */
function ScaledPreview({ children }) {
  const wrapRef = useRef(null);
  const innerRef = useRef(null);
  const [width, setWidth] = useState(0);
  const [innerH, setInnerH] = useState(0);

  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    const inner = innerRef.current;
    if (!wrap || !inner) return undefined;
    const update = () => {
      setWidth(wrap.clientWidth);
      setInnerH(inner.offsetHeight);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(wrap);
    ro.observe(inner);
    return () => ro.disconnect();
  }, []);

  const compact = width > 0 && width < 640;
  const designWidth = compact ? 460 : 1000;
  const scale = width ? width / designWidth : 1;

  return (
    <div ref={wrapRef} className="w-full overflow-hidden" style={{ height: innerH * scale }}>
      <div
        ref={innerRef}
        style={{ width: designWidth, transform: `scale(${scale})`, transformOrigin: "top left" }}
      >
        {children(compact)}
      </div>
    </div>
  );
}

/* Small bordered stat tile (Age / Area / custom fields) */
function Tile({ label, value, icon, theme, compact }) {
  return (
    <div
      className="flex items-center gap-3 rounded-2xl border px-4 py-3"
      style={{ borderColor: `${theme.accent}55`, background: "rgba(0,0,0,0.25)" }}
    >
      {icon && <span style={{ color: theme.accent }}>{icon}</span>}
      <div className={`min-w-0 ${icon ? "" : "w-full text-center"}`}>
        <div className="font-sans text-[10px] font-bold uppercase tracking-[0.25em] text-white/70">{label}</div>
        <div
          className="truncate uppercase leading-tight text-white"
          style={{ fontFamily: DISPLAY_FONT, fontSize: compact ? 22 : 28 }}
        >
          {value || "—"}
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────────────────────────────────────────────────────
   The player card, laid out like PublicLiveView
   ─────────────────────────────────────────────────────────────────────── */
function PlayerLiveCard({ compact, theme, values, fields, auctionName }) {
  const serial = values.serial_number || "1";
  const name = values.player_name || "Player Name";
  const role = values.player_role || "Role";
  const category = values.category || "Player";
  const baseText = formatMoney(values.base_price);
  const ageText = values.age ? `${values.age} years` : "";

  const statTiles = fields
    .filter((f) => !NOT_STAT_TILES.has(f.key))
    .slice(0, 6)
    .map((f) => ({ key: f.key, label: f.label, value: displayValue(f, values[f.key]) }));

  const showField = (key) => fields.some((f) => f.key === key);

  return (
    <div
      className="rounded-2xl border p-5 text-white"
      style={{
        background: `linear-gradient(135deg, ${theme.from}, ${theme.via} 50%, ${theme.to})`,
        borderColor: `${theme.accent}40`,
        fontFamily: DISPLAY_FONT,
      }}
    >
      {/* Header */}
      <div className="mb-5 flex items-center gap-4">
        <div
          className="flex shrink-0 items-center gap-2 rounded-2xl border px-4 py-3 font-sans"
          style={{ borderColor: `${theme.accent}40`, background: "rgba(0,0,0,0.25)" }}
        >
          <Gavel size={compact ? 18 : 22} style={{ color: theme.accent }} />
          <span className="text-sm font-semibold">Auction Logo</span>
        </div>
        {!compact && <div className="h-12 w-px bg-white/15" />}
        <h2
          className="min-w-0 flex-1 uppercase leading-none"
          style={{ fontSize: compact ? 24 : 46, letterSpacing: "0.01em" }}
        >
          {auctionName || "Auction"}
        </h2>
        {!compact && (
          <div className="flex shrink-0 gap-2 font-sans">
            <span className="rounded-full border border-white/25 px-3 py-1 text-[11px] font-bold uppercase tracking-widest">
              Dashboard
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 px-3 py-1 text-[11px] font-bold uppercase tracking-widest">
              <span className="h-1.5 w-1.5 rounded-full bg-red-500" /> Live view
            </span>
          </div>
        )}
      </div>

      {/* Body */}
      <div className={compact ? "space-y-4" : "grid gap-5"} style={compact ? undefined : { gridTemplateColumns: "370px 1fr" }}>
        {/* Photo panel */}
        <div
          className="relative overflow-hidden rounded-2xl border"
          style={{
            borderColor: `${theme.accent}55`,
            background: "rgba(255,255,255,0.06)",
            minHeight: compact ? 340 : 440,
          }}
        >
          {values.photo_url ? (
            <img src={values.photo_url} alt="Player" className="absolute inset-0 h-full w-full object-contain" />
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white/25">
              <ImagePlus size={48} />
              <span className="font-sans text-xs font-semibold uppercase tracking-widest">Photo</span>
            </div>
          )}
        </div>

        {/* Details panel */}
        <div
          className="space-y-4 rounded-2xl border p-5"
          style={{ borderColor: `${theme.accent}55`, background: "rgba(0,0,0,0.25)" }}
        >
          {/* Serial - Name */}
          <div
            className="break-words uppercase leading-[0.95]"
            style={{ fontSize: compact ? 38 : 56 }}
          >
            <span style={{ color: theme.accent }}>{serial}</span>
            <span style={{ color: theme.accent }}> - </span>
            <span>{name}</span>
          </div>

          {/* Category + role pill */}
          <div className="flex flex-wrap items-center gap-3">
            <span className="uppercase leading-none" style={{ fontSize: compact ? 22 : 30 }}>
              {category}
            </span>
            <span
              className="rounded-full px-3 py-1 font-sans text-xs font-extrabold uppercase tracking-wide text-white"
              style={{ background: theme.pill }}
            >
              {role}
            </span>
          </div>

          {/* Age + Area */}
          <div className="grid grid-cols-2 gap-3">
            {showField("age") && (
              <Tile
                label="Age"
                value={ageText}
                theme={theme}
                compact={compact}
                icon={<CalendarDays size={compact ? 22 : 28} />}
              />
            )}
            {showField("area") && (
              <Tile
                label="Area"
                value={values.area}
                theme={theme}
                compact={compact}
                icon={<MapPin size={compact ? 22 : 28} />}
              />
            )}
          </div>

          {/* Current bid */}
          <div
            className={`rounded-2xl border p-4 ${compact ? "space-y-4" : "grid items-center gap-4"}`}
            style={{
              borderColor: `${theme.accent}55`,
              background: "rgba(0,0,0,0.25)",
              ...(compact ? {} : { gridTemplateColumns: "1fr 1px 0.8fr" }),
            }}
          >
            <div className="text-center">
              <div className="font-sans text-xs font-bold uppercase tracking-[0.3em] text-white/80">Current bid</div>
              <div
                className="leading-none"
                style={{
                  fontSize: compact ? 54 : 78,
                  background: "linear-gradient(180deg, #fff1a8 0%, #f5a50b 100%)",
                  WebkitBackgroundClip: "text",
                  backgroundClip: "text",
                  color: "transparent",
                  filter: "drop-shadow(0 0 14px rgba(245,165,11,0.35))",
                }}
              >
                {baseText || "—"}
              </div>
              <div
                className="mt-2 flex items-center justify-center gap-3 rounded-xl border px-3 py-1.5"
                style={{ borderColor: `${theme.accent}40`, background: "rgba(0,0,0,0.3)" }}
              >
                <span className="font-sans text-[10px] font-bold uppercase tracking-[0.3em] text-white/70">Base price</span>
                <span style={{ fontSize: 22 }}>{baseText || "—"}</span>
              </div>
            </div>

            {!compact && <div className="h-full w-px bg-white/10" />}

            <div className="flex flex-col items-center gap-2">
              <div
                className="flex h-16 w-16 items-center justify-center rounded-full border-2"
                style={{ borderColor: theme.accent, color: theme.accent, background: `${theme.accent}15` }}
              >
                <Users size={28} />
              </div>
              <div className="uppercase leading-none" style={{ fontSize: compact ? 24 : 30 }}>
                Awaiting bids
              </div>
            </div>
          </div>

          {/* Extra stat tiles (custom fields etc.) */}
          {statTiles.length > 0 && (
            <div className="grid grid-cols-2 gap-3">
              {statTiles.map((t) => (
                <Tile key={t.key} label={t.label} value={t.value} theme={theme} compact={compact} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function PublicRegistration() {
  const { publicSlug } = useParams();
  const [searchParams] = useSearchParams();
  const [form, setForm] = useState(null); // { auction_name, is_open, fields, theme }
  const [themeOverride, setThemeOverride] = useState(searchParams.get("theme") || "");
  const [values, setValues] = useState({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");

  // Load the display font used by the preview
  useEffect(() => {
    const id = "reg-display-font";
    if (document.getElementById(id)) return;
    const link = document.createElement("link");
    link.id = id;
    link.rel = "stylesheet";
    link.href = "https://fonts.googleapis.com/css2?family=Anton&display=swap";
    document.head.appendChild(link);
  }, []);

  const navigate = useNavigate();

  useEffect(() => {
    async function load() {
      try {
        const token = localStorage.getItem("token");
        const headers = token ? { Authorization: `Bearer ${token}` } : {};
        const res = await api.get(`/public/registration/${publicSlug}`, { headers });
        setForm(res.data);

        // Prepopulate values if authenticated user profile exists
        if (res.data?.user_profile) {
          const prof = res.data.user_profile;
          setValues((prev) => ({
            ...prev,
            player_name: prev.player_name || prof.player_name || "",
            player_mobile: prev.player_mobile || prof.mobile || "",
            player_email: prev.player_email || prof.email || "",
            photo_url: prev.photo_url || prof.photo_url || "",
            original_photo_url: prev.original_photo_url || prof.original_photo_url || "",
            category: prev.category || prof.category || "",
            player_role: prev.player_role || prof.player_role || "",
            tshirt_size: prev.tshirt_size || prof.tshirt_size || "",
            age: prev.age || prof.age || "",
            area: prev.area || prof.area || "",
            previous_team: prev.previous_team || prof.previous_team || "",
            batting_style: prev.batting_style || prof.batting_style || "",
            bowling_style: prev.bowling_style || prof.bowling_style || "",
            ...(prof.extra_data || {}),
          }));
        }
      } catch (err) {
        console.error("public registration load error", err);
        const status = err.response?.status;
        setLoadError(
          err.response?.data?.message ||
            (status
              ? `This registration form is not available. (HTTP ${status})`
              : "This registration form is not available. (Could not reach the server)")
        );
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [publicSlug]);

  const themeId = themeOverride || form?.theme;
  const theme = PUBLIC_THEMES[themeId] || PUBLIC_THEMES.blue;
  const activeThemeId = PUBLIC_THEMES[themeId] ? themeId : "blue";

  const fields = useMemo(() => {
    const raw = mergeWithDefaults(form?.fields).filter((f) => f.enabled);
    if (form?.categories && form.categories.length > 0) {
      return raw.map((f) => {
        if (f.key === "category" && (!f.options || f.options.length === 0)) {
          return { ...f, type: "select", options: form.categories };
        }
        return f;
      });
    }
    return raw;
  }, [form]);

  function setValue(key, v) {
    setValues((cur) => ({ ...cur, [key]: v }));
  }

  async function uploadPhoto(file) {
    setUploadingPhoto(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("photo", file);
      const res = await api.post(`/public/registration/${publicSlug}/photo`, fd);
      setValue("photo_url", res.data.photo_url);
      setValue("original_photo_url", res.data.original_photo_url);
      setValue("photo_processing_status", res.data.photo_processing_status);
      setValue("photo_processing_mode", res.data.photo_processing_mode);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to upload photo");
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function submit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await api.post(`/public/registration/${publicSlug}`, { values });
      if (res.data?.token) {
        localStorage.setItem("token", res.data.token);
        localStorage.setItem("user", JSON.stringify(res.data.user));
      }
      setDone(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(err.response?.data?.message || "Failed to submit registration");
    } finally {
      setSubmitting(false);
    }
  }

  const pageStyle = {
    background: `linear-gradient(135deg, ${theme.from}, ${theme.via} 50%, ${theme.to})`,
  };

  const isClosed = !loading && (!form || form.is_open === false);

  return (
    <div className="min-h-screen px-4 py-8 font-sans text-white sm:py-12" style={pageStyle}>
      <div className="mx-auto w-full max-w-7xl">
        {/* Header */}
        <div className="mb-6 text-center">
          <div className="text-[11px] font-bold uppercase tracking-[0.14em]" style={{ color: theme.accent }}>
            Player Registration
          </div>
          <h1 className="mt-1 text-2xl font-black tracking-tight sm:text-4xl">
            {form?.auction_name || "Auction"}
          </h1>
          {form?.organization_name && (
            <p className="mt-1 text-xs text-white/60">Organized by {form.organization_name}</p>
          )}
        </div>

        {/* Existing registration or profile banner */}
        {!done && !isClosed && form?.existing_registration?.is_registered && (
          <div
            className="mx-auto mb-6 flex max-w-3xl flex-col gap-2 rounded-2xl border p-4 backdrop-blur-sm sm:flex-row sm:items-center sm:justify-between"
            style={{ background: `${theme.accent}15`, borderColor: `${theme.accent}50` }}
          >
            <div className="flex items-center gap-3">
              <CheckCircle2 size={20} style={{ color: theme.accent }} />
              <div>
                <p className="text-xs font-bold text-white sm:text-sm">
                  You are already registered for this auction!
                </p>
                <p className="text-[11px] text-white/70">
                  Current Status: <span className="font-bold text-white">{form.existing_registration.status}</span>. You can update your details below.
                </p>
              </div>
            </div>
            <Link
              to="/player/dashboard"
              className="inline-flex shrink-0 items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold shadow-sm"
              style={{ background: theme.accent, color: "#04121f" }}
            >
              My Dashboard <ChevronRight size={14} />
            </Link>
          </div>
        )}

        {!done && !isClosed && form?.user_profile && !form?.existing_registration?.is_registered && (
          <div
            className="mx-auto mb-6 flex max-w-3xl items-center gap-3 rounded-2xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-sm"
          >
            <Sparkles size={18} style={{ color: theme.accent }} />
            <p className="text-xs text-white/80">
              Welcome back, <span className="font-bold text-white">{form.user_profile.player_name}</span>! We pre-filled your details from your profile. Review and submit to RSVP!
            </p>
          </div>
        )}

        {/* Loading / closed / success states */}
        {(loading || done || isClosed) && (
          <div
            className="mx-auto max-w-2xl overflow-hidden rounded-2xl border backdrop-blur-sm"
            style={{ background: theme.card, borderColor: `${theme.accent}4D` }}
          >
            {loading ? (
              <div className="p-10 text-center text-sm font-medium text-white/60">Loading…</div>
            ) : done ? (
              <div className="flex flex-col items-center gap-4 p-8 text-center sm:p-10">
                <div
                  className="flex h-16 w-16 items-center justify-center rounded-full shadow-lg"
                  style={{ background: theme.accent, color: "#04121f" }}
                >
                  <CheckCircle2 size={36} strokeWidth={2.5} />
                </div>
                <div>
                  <h2 className="text-2xl font-black sm:text-3xl">You're in the Auction! 🎉</h2>
                  <p className="mt-2 text-sm text-white/70 max-w-md">
                    Your registration for <span className="font-bold text-white">{form?.auction_name}</span> is confirmed and your profile is saved.
                  </p>
                </div>
                <div className="mt-4 flex flex-col gap-3 w-full max-w-sm">
                  <Link
                    to="/player/dashboard"
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-xl text-sm font-bold shadow-md transition hover:brightness-110"
                    style={{ background: theme.accent, color: "#04121f" }}
                  >
                    <User size={16} /> Go to My Player Dashboard
                  </Link>
                  <Link
                    to={`/live/${publicSlug}`}
                    target="_blank"
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-white/20 text-xs font-semibold text-white/80 transition hover:bg-white/10 hover:text-white"
                  >
                    View Public Live Auction <ChevronRight size={14} />
                  </Link>
                </div>
              </div>
            ) : (
              <div className="p-10 text-center text-sm font-medium text-white/70">
                {loadError || "Registrations are currently closed."}
              </div>
            )}
          </div>
        )}

        {/* Form + live preview */}
        {!loading && !done && !isClosed && (
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
            {/* Form (light card so inputs stay readable) */}
            <form
              onSubmit={submit}
              className="overflow-hidden rounded-2xl bg-white p-5 text-slate-900 shadow-xl sm:p-7 lg:col-span-5"
              style={{ borderTop: `4px solid ${theme.accent}` }}
            >
              {error && (
                <div className="mb-5 rounded-xl border-l-4 border-pink-500 bg-pink-50 px-4 py-3 text-sm font-medium text-pink-800">
                  {error}
                </div>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                {fields.map((f) => (
                  <FieldInput
                    key={f.key}
                    field={f}
                    value={values[f.key]}
                    onChange={(v) => setValue(f.key, v)}
                    onPhotoUpload={uploadPhoto}
                    uploadingPhoto={uploadingPhoto}
                  />
                ))}
              </div>
              <button
                type="submit"
                disabled={submitting || uploadingPhoto}
                className="mt-6 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-bold transition hover:brightness-110 disabled:opacity-50"
                style={{ background: theme.accent, color: "#04121f" }}
              >
                <Send size={16} /> {submitting ? "Submitting…" : "Submit registration"}
              </button>
            </form>

            {/* Live preview: same layout as the public live view */}
            <div className="lg:sticky lg:top-6 lg:col-span-7">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span
                  className="rounded-full px-2 py-0.5 text-[9px] font-black text-[#04121f]"
                  style={{ background: theme.accent }}
                >
                  LIVE PREVIEW
                </span>
                <span className="text-xs text-white/50">This is how viewers will see you on the live auction screen</span>
              </div>

              <ScaledPreview>
                {(compact) => (
                  <PlayerLiveCard
                    compact={compact}
                    theme={theme}
                    values={values}
                    fields={fields}
                    auctionName={form.auction_name}
                  />
                )}
              </ScaledPreview>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}