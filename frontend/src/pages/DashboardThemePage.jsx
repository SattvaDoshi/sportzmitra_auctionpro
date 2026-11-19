import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { Check, ExternalLink, Eye, Palette, Sparkles, X } from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import api from "../api/api";
import LiveViewStage from "../components/live/LiveViewStage";
import {
  LIVE_THEMES,
  getLiveTheme,
  getDemoLiveData,
  getDemoCelebration,
} from "../utils/liveViewThemes";

/* Miniature cards render the real stage at this size, then scale it down */
const DESIGN_W = 1440;
const DESIGN_H = 900;

const PREVIEW_VIEWS = [
  { id: "bidding", label: "Live Bidding" },
  { id: "sold", label: "Sold" },
  { id: "unsold", label: "Unsold" },
  { id: "completed", label: "Completed" },
];

/* ---------------------------------------------------------------------------
   Miniature of the real public view (card thumbnail)
--------------------------------------------------------------------------- */
function ScaledPreview({ themeId }) {
  const wrapRef = useRef(null);
  const [scale, setScale] = useState(0.25);
  const data = useMemo(() => getDemoLiveData(themeId), [themeId]);

  useEffect(() => {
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
  }, []);

  return (
    <div
      ref={wrapRef}
      className="relative w-full overflow-hidden bg-black"
      style={{ aspectRatio: `${DESIGN_W} / ${DESIGN_H}` }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-0 origin-top-left"
        style={{ width: DESIGN_W, height: DESIGN_H, transform: `scale(${scale})` }}
      >
        <LiveViewStage themeId={themeId} data={data} publicSlug="demo" embedded preview />
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------------------
   Full-screen preview (the real public view with demo text + images)
--------------------------------------------------------------------------- */
function ThemePreviewModal({ themeId, isActive, saving, onApply, onClose }) {
  const theme = getLiveTheme(themeId);
  const [view, setView] = useState("bidding");
  const data = useMemo(() => getDemoLiveData(themeId), [themeId]);

  const celebration = useMemo(() => {
    if (view === "sold") return getDemoCelebration(themeId, "SOLD");
    if (view === "unsold") return getDemoCelebration(themeId, "UNSOLD");
    return null;
  }, [view, themeId]);

  /* lock page scroll while open */
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  /* Esc: close the celebration first, then the modal */
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      if (view !== "bidding") setView("bidding");
      else onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [view, onClose]);

  return (
    <div className="fixed inset-0 z-[10000] overflow-y-auto bg-black">
      <LiveViewStage
        themeId={themeId}
        data={data}
        publicSlug="demo"
        completed={view === "completed"}
        celebration={celebration}
        onCloseCelebration={() => setView("bidding")}
        preview
      />

      {/* Floating control bar */}
      <div className="pointer-events-none fixed inset-x-0 bottom-3 z-[10001] flex justify-center px-3 sm:bottom-5">
        <div className="pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-2 rounded-2xl border border-white/15 bg-slate-950/90 p-2 shadow-2xl backdrop-blur-xl sm:gap-3 sm:p-3">
          <div className="flex items-center gap-2 px-2">
            <span
              className="h-3.5 w-3.5 rounded-full ring-2 ring-white/30"
              style={{ background: theme.hex.accent }}
            />
            <span className="text-xs font-black uppercase tracking-wider text-white sm:text-sm">
              {theme.name}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-white/5 p-1">
            {PREVIEW_VIEWS.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setView(v.id)}
                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition sm:px-3 sm:text-xs ${
                  view === v.id ? "bg-white text-slate-900" : "text-white/70 hover:bg-white/10 hover:text-white"
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={saving || isActive}
            onClick={() => onApply(themeId)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-black transition sm:px-4 ${
              isActive
                ? "cursor-default bg-emerald-500/20 text-emerald-300"
                : "bg-violet-600 text-white hover:bg-violet-500 disabled:opacity-60"
            }`}
          >
            <Check size={14} strokeWidth={3} />
            {isActive ? "Applied" : saving ? "Applying..." : "Apply Theme"}
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 text-white/80 transition hover:bg-white/10 hover:text-white"
          >
            <X size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------------------
   PAGE
--------------------------------------------------------------------------- */
export default function DashboardThemePage() {
  const { auctionId } = useParams();
  const [auction, setAuction] = useState(null);
  const [selectedTheme, setSelectedTheme] = useState("blue");
  const [previewTheme, setPreviewTheme] = useState(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      try {
        const [dashRes, themeRes] = await Promise.all([
          api.get(`/auctions/${auctionId}/dashboard`),
          api.get(`/auctions/${auctionId}/dashboard-theme`).catch(() => ({ data: { theme: "blue" } })),
        ]);
        setAuction(dashRes.data.auction);
        setSelectedTheme(getLiveTheme(themeRes.data?.theme ?? "blue").id);
      } catch (err) {
        console.error("load theme page error", err);
        setError(err.response?.data?.message || "Failed to load dashboard theme");
      }
    }
    load();
  }, [auctionId]);

  const handleApplyTheme = useCallback(
    async (themeId) => {
      setSaving(true);
      setMessage("");
      setError("");
      try {
        await api.put(`/auctions/${auctionId}/dashboard-theme`, { theme: themeId });
        setSelectedTheme(themeId);
        setMessage("Theme applied to the public live view and dashboard!");
        setTimeout(() => setMessage(""), 3000);
      } catch (err) {
        console.error("save theme error", err);
        setError(err.response?.data?.message || "Failed to save theme");
      } finally {
        setSaving(false);
      }
    },
    [auctionId]
  );

  const publicLiveUrl = auction?.public_slug ? `/live/${auction.public_slug}` : "";
  const publicDashboardUrl = auction?.public_slug ? `/live/${auction.public_slug}/dashboard` : "";

  return (
    <AdminLayout
      title="Dashboard Theme"
      subtitle={auction?.auction_name || "Public Live Dashboard Theme"}
      active="Dashboard Theme"
      auctionId={auctionId}
      organizationId={auction?.organization_id}
      publicSlug={auction?.public_slug}
    >
      <div className="min-h-screen bg-slate-50/50 p-4 font-sans text-slate-900 sm:p-6 lg:p-8">
        <div className="mx-auto max-w-7xl space-y-6">
          {/* Header Card */}
          <div className="flex flex-col gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:flex-row md:items-center md:justify-between">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-indigo-600 text-white shadow-md shadow-violet-500/20">
                <Palette size={24} />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-black tracking-tight text-slate-900">Public View Theme</h1>
                  <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-violet-700">
                    <Sparkles size={11} /> Live Styling
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                  Each card below is the real public live view in that theme. Click one to open a full preview with
                  demo player, bid, team and sponsors, then apply it.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {publicLiveUrl && (
                <a
                  href={publicLiveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 shadow-sm transition hover:bg-slate-50 hover:text-slate-900 sm:text-sm"
                >
                  <ExternalLink size={16} /> Open Live View
                </a>
              )}
              {publicDashboardUrl && (
                <a
                  href={publicDashboardUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 shadow-sm transition hover:bg-slate-50 hover:text-slate-900 sm:text-sm"
                >
                  <ExternalLink size={16} /> Open Dashboard
                </a>
              )}
            </div>
          </div>

          {message && (
            <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800 shadow-sm">
              <Check size={16} className="text-emerald-600" />
              {message}
            </div>
          )}

          {error && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800 shadow-sm">
              {error}
            </div>
          )}

          {/* Theme Grid */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 2xl:grid-cols-3">
            {LIVE_THEMES.map((theme) => {
              const isSelected = selectedTheme === theme.id;
              return (
                <div
                  key={theme.id}
                  onClick={() => setPreviewTheme(theme.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setPreviewTheme(theme.id);
                    }
                  }}
                  role="button"
                  tabIndex={0}
                  aria-label={`Preview ${theme.name} theme`}
                  className={`group relative flex cursor-pointer flex-col overflow-hidden rounded-3xl border-2 bg-white transition-all duration-200 hover:-translate-y-1 hover:shadow-xl ${
                    isSelected
                      ? "border-violet-600 shadow-xl shadow-violet-500/15 ring-4 ring-violet-500/10"
                      : "border-slate-200 hover:border-violet-300"
                  }`}
                >
                  {/* Real public view, scaled down */}
                  <div className="relative">
                    <ScaledPreview themeId={theme.id} />

                    <div className="absolute inset-0 flex items-center justify-center bg-black/0 opacity-0 transition group-hover:bg-black/40 group-hover:opacity-100">
                      <span className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-black text-slate-900 shadow-lg">
                        <Eye size={14} /> Click to preview
                      </span>
                    </div>

                    {isSelected && (
                      <div className="absolute right-3 top-3 flex items-center gap-1 rounded-full bg-violet-600 px-2.5 py-1 text-[10px] font-bold text-white shadow-lg">
                        <Check size={12} strokeWidth={3} /> Active
                      </div>
                    )}
                  </div>

                  {/* Theme info */}
                  <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className={`text-base font-black ${isSelected ? "text-violet-600" : "text-slate-900"}`}>
                          {theme.name}
                        </h3>
                        <div className="flex items-center gap-1.5">
                          {[theme.hex.accent, theme.hex.strong, theme.hex.bg].map((c) => (
                            <span
                              key={c}
                              className="h-4 w-4 rounded-full ring-1 ring-slate-300"
                              style={{ background: c }}
                            />
                          ))}
                        </div>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-500">{theme.description}</p>
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                      <span className="font-mono text-[11px] font-bold text-slate-400">{theme.hex.accent}</span>
                      <button
                        type="button"
                        disabled={saving || isSelected}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleApplyTheme(theme.id);
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-black transition ${
                          isSelected
                            ? "cursor-default bg-violet-100 text-violet-700"
                            : "bg-slate-900 text-white hover:bg-violet-600 disabled:opacity-60"
                        }`}
                      >
                        <Check size={13} strokeWidth={3} />
                        {isSelected ? "Selected" : "Apply"}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {previewTheme && (
        <ThemePreviewModal
          key={previewTheme}
          themeId={previewTheme}
          isActive={selectedTheme === previewTheme}
          saving={saving}
          onApply={handleApplyTheme}
          onClose={() => setPreviewTheme(null)}
        />
      )}
    </AdminLayout>
  );
}