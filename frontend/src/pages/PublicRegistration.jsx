import { CheckCircle2, ChevronRight, Send, Sparkles, User } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import api from "../api/api";
import { FieldInput, mergeWithDefaults } from "./registrationShared";
import LiveViewStage from "../components/live/LiveViewStage";
import { getLiveTheme } from "../utils/liveViewThemes";
import PhotoCropModal from "../components/PhotoCropModal";

/* The live preview renders the REAL public live view (LiveViewStage) at this
   design size on desktop, scaled down to fit its column. */
const DESIGN_W = 1440;
const DESIGN_H = 920;

function useMediaQuery(query) {
  const [matches, setMatches] = useState(
    () => typeof window !== "undefined" && window.matchMedia(query).matches
  );
  useEffect(() => {
    const mq = window.matchMedia(query);
    const update = () => setMatches(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, [query]);
  return matches;
}

/* Normalises sponsor logos (comma string / array) the same way the live view does */
function toSponsorUrls(raw) {
  if (!raw) return [];
  return (Array.isArray(raw)
    ? raw.map((s) => (typeof s === "string" ? s : s?.logo_url || s?.url || ""))
    : String(raw).split(",")
  )
    .map((s) => String(s).trim())
    .filter(Boolean);
}

/* ───────────────────────────────────────────────────────────────────────
   Live preview = the actual public live view, filled only with the fields
   the live view shows (photo, serial, name, role, category, age, area,
   base price). Extra / custom form fields are ignored.
   ─────────────────────────────────────────────────────────────────────── */
function LivePreview({ themeId, data, publicSlug }) {
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const wrapRef = useRef(null);
  const [scale, setScale] = useState(0.5);

  useEffect(() => {
    if (!isDesktop) return undefined;
    const el = wrapRef.current;
    if (!el) return undefined;
    const update = () => setScale(el.clientWidth / DESIGN_W);
    update();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", update);
      return () => window.removeEventListener("resize", update);
    }
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [isDesktop]);

  /* Phones / tablets: show the live view at natural, responsive size */
  if (!isDesktop) {
    return (
      <div className="overflow-hidden rounded-2xl border border-white/10">
        <LiveViewStage themeId={themeId} data={data} publicSlug={publicSlug} preview />
      </div>
    );
  }

  return (
    <div
      ref={wrapRef}
      className="relative w-full overflow-hidden rounded-2xl border border-white/10 bg-black"
      style={{ height: DESIGN_H * scale }}
    >
      <div
        className="pointer-events-none absolute left-0 top-0 origin-top-left"
        style={{ width: DESIGN_W, height: DESIGN_H, transform: `scale(${scale})` }}
      >
        <LiveViewStage themeId={themeId} data={data} publicSlug={publicSlug} embedded preview />
      </div>
    </div>
  );
}

export default function PublicRegistration() {
  const { publicSlug } = useParams();
  const [searchParams] = useSearchParams();
  const [form, setForm] = useState(null); // { auction_name, is_open, fields, theme }
  const [themeOverride] = useState(searchParams.get("theme") || "");
  const [values, setValues] = useState({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [done, setDone] = useState(false);
  const [cropFile, setCropFile] = useState(null); // photo waiting in the crop editor
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");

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

  /* Same 5 themes as the public live view */
  const liveTheme = getLiveTheme(themeOverride || form?.theme);
  const activeThemeId = liveTheme.id;
  const theme = useMemo(() => {
    const v = liveTheme.vars;
    return {
      accent: liveTheme.hex.accent,
      from: `rgb(${v.bg})`,
      via: `rgb(${v["panel-a"]})`,
      to: `rgb(${v.bg})`,
      card: `rgb(${v["panel-a"]} / 0.9)`,
    };
  }, [liveTheme]);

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

  /* Data for the live view: ONLY the fields the public live view displays */
  const previewData = useMemo(() => {
    const has = (key) => fields.some((f) => f.key === key);
    const basePrice = has("base_price") ? Number(values.base_price) || 0 : 0;

    return {
      auction: {
        name: form?.auction_name || "Auction",
        logoUrl: form?.auction_logo_url || "",
        code: form?.auction_code || publicSlug,
      },
      player: {
        id: 1,
        serial_number: has("serial_number") ? values.serial_number || "1" : "",
        player_name: values.player_name || "Player Name",
        category: has("category") ? values.category || "" : "",
        player_role: has("player_role") ? values.player_role || "" : "",
        base_price: basePrice,
        photo_url: has("photo_url") ? values.photo_url || "" : "",
        age: has("age") && values.age ? `${values.age} Years` : "",
        area: has("area") ? values.area || "" : "",
      },
      currentBid: basePrice,
      basePrice,
      leadingTeamName: "",
      leadingTeamLogo: "",
      stats: [], // custom / extra form fields are intentionally not shown
      sponsorUrls: toSponsorUrls(form?.sponsor_logo_urls ?? form?.sponsor_logo_url ?? form?.sponsors),
      summary: {},
    };
  }, [form, fields, values, publicSlug]);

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
      {cropFile && (
        <PhotoCropModal
          file={cropFile}
          accent={theme.accent}
          onCancel={() => setCropFile(null)}
          onConfirm={(edited) => {
            setCropFile(null);
            uploadPhoto(edited);
          }}
        />
      )}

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
          <div className="mx-auto mb-6 flex max-w-3xl items-center gap-3 rounded-2xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-sm">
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
                  <p className="mt-2 max-w-md text-sm text-white/70">
                    Your registration for <span className="font-bold text-white">{form?.auction_name}</span> is confirmed and your profile is saved.
                  </p>
                </div>
                <div className="mt-4 flex w-full max-w-sm flex-col gap-3">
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
                    onPhotoUpload={(file) => setCropFile(file)}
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

            {/* Live preview: the real public live view */}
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

              <LivePreview themeId={activeThemeId} data={previewData} publicSlug={publicSlug} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}