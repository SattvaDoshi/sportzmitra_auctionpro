import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Check, ExternalLink, Palette, Sparkles } from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import api from "../api/api";

const THEMES = [
  {
    id: "blue",
    name: "Ocean Blue",
    description: "Classic deep blue with cyan accents and bright neon energy",
    preview: {
      bg: "from-[#0a1628] via-[#0d2149] to-[#061020]",
      accent: "#00bfff",
      card: "bg-[#0d2149]/90 border-[#00bfff]/30",
      pill: "bg-[#00bfff]",
      tab: "bg-[#EC008C]",
      badge: "bg-cyan-400",
    },
  },
  {
    id: "green",
    name: "Emerald Forest",
    description: "Rich dark stadium green with vibrant lime neon accents",
    preview: {
      bg: "from-[#071a0d] via-[#0d2e14] to-[#041008]",
      accent: "#4ade80",
      card: "bg-[#0d2e14]/90 border-[#4ade80]/30",
      pill: "bg-[#4ade80]",
      tab: "bg-[#16a34a]",
      badge: "bg-green-400",
    },
  },
  {
    id: "crimson",
    name: "Crimson Fire",
    description: "Bold dark stadium red with orange flame accents",
    preview: {
      bg: "from-[#1a0505] via-[#2d0a0a] to-[#100202]",
      accent: "#f97316",
      card: "bg-[#2d0a0a]/90 border-[#f97316]/30",
      pill: "bg-[#f97316]",
      tab: "bg-[#dc2626]",
      badge: "bg-orange-400",
    },
  },
  {
    id: "midnight",
    name: "Midnight Purple",
    description: "Deep tournament purple with glowing violet neon accents",
    preview: {
      bg: "from-[#0d0520] via-[#1a0a38] to-[#07021a]",
      accent: "#a78bfa",
      card: "bg-[#1a0a38]/90 border-[#a78bfa]/30",
      pill: "bg-[#a78bfa]",
      tab: "bg-[#7c3aed]",
      badge: "bg-violet-400",
    },
  },
];

export default function DashboardThemePage() {
  const { auctionId } = useParams();
  const [auction, setAuction] = useState(null);
  const [selectedTheme, setSelectedTheme] = useState("blue");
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
        setSelectedTheme(themeRes.data?.theme ?? "blue");
      } catch (err) {
        console.error("load theme page error", err);
        setError(err.response?.data?.message || "Failed to load dashboard theme");
      }
    }
    load();
  }, [auctionId]);

  async function handleSelectTheme(themeId) {
    setSelectedTheme(themeId);
    setSaving(true);
    setMessage("");
    setError("");
    try {
      await api.put(`/auctions/${auctionId}/dashboard-theme`, { theme: themeId });
      setMessage("Dashboard theme applied successfully!");
      setTimeout(() => setMessage(""), 3000);
    } catch (err) {
      console.error("save theme error", err);
      setError(err.response?.data?.message || "Failed to save theme");
    } finally {
      setSaving(false);
    }
  }

  const publicDashboardUrl = auction?.public_slug
    ? `/live/${auction.public_slug}/dashboard`
    : "";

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
        <div className="mx-auto max-w-6xl space-y-6">
          {/* Header Card */}
          <div className="flex flex-col gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:flex-row md:items-center md:justify-between">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-indigo-600 text-white shadow-md shadow-violet-500/20">
                <Palette size={24} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-2xl font-black tracking-tight text-slate-900">Public Dashboard Theme</h1>
                  <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-violet-700">
                    <Sparkles size={11} /> Live Styling
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                  Select the visual theme and atmosphere that audience members and viewers see when watching the live auction dashboard.
                </p>
              </div>
            </div>

            {publicDashboardUrl && (
              <a
                href={publicDashboardUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 shadow-sm transition hover:bg-slate-50 hover:text-slate-900 sm:text-sm"
              >
                <ExternalLink size={16} /> Open Public Dashboard
              </a>
            )}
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
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-4">
            {THEMES.map((theme) => {
              const isSelected = selectedTheme === theme.id;
              return (
                <div
                  key={theme.id}
                  onClick={() => !saving && handleSelectTheme(theme.id)}
                  role="button"
                  tabIndex={0}
                  className={`group relative flex cursor-pointer flex-col overflow-hidden rounded-3xl border-2 bg-white transition-all duration-200 hover:-translate-y-1 hover:shadow-xl ${
                    isSelected
                      ? "border-violet-600 shadow-xl shadow-violet-500/15 ring-4 ring-violet-500/10"
                      : "border-slate-200 hover:border-violet-300"
                  }`}
                >
                  {/* Theme mini live preview card */}
                  <div className={`relative h-48 bg-gradient-to-br ${theme.preview.bg} p-5`}>
                    {/* Fake header bar */}
                    <div className="mb-4 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className={`h-6 w-6 rounded-full ${theme.preview.badge} opacity-90`} />
                        <div className="h-3 w-20 rounded-full bg-white/25" />
                      </div>
                      <span className={`rounded-full ${theme.preview.pill} px-2.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-white shadow-sm`}>
                        LIVE
                      </span>
                    </div>

                    {/* Fake player bid card */}
                    <div className={`rounded-2xl border p-3 backdrop-blur-md ${theme.preview.card}`}>
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-9 rounded-xl bg-white/15" />
                        <div className="flex-1 space-y-1.5">
                          <div className="h-2.5 w-20 rounded bg-white/40" />
                          <div className="h-2 w-12 rounded bg-white/20" />
                        </div>
                        <div
                          className="flex h-7 w-14 items-center justify-center rounded-xl text-center shadow-sm"
                          style={{ background: theme.preview.accent }}
                        >
                          <span className="text-[9px] font-black text-slate-950">BID</span>
                        </div>
                      </div>
                    </div>

                    {/* Fake tab strip */}
                    <div className="mt-4 flex gap-1.5">
                      <div className={`rounded-lg px-2.5 py-1 text-[8px] font-black text-white ${theme.preview.tab}`}>
                        Teams
                      </div>
                      <div className="rounded-lg bg-white/10 px-2.5 py-1 text-[8px] font-bold text-white/50">
                        Sold
                      </div>
                      <div className="rounded-lg bg-white/10 px-2.5 py-1 text-[8px] font-bold text-white/50">
                        Unsold
                      </div>
                    </div>

                    {/* Active check pill */}
                    {isSelected && (
                      <div className="absolute right-3 top-3 flex items-center gap-1 rounded-full bg-violet-600 px-2.5 py-1 text-[10px] font-bold text-white shadow-lg">
                        <Check size={12} strokeWidth={3} /> Active
                      </div>
                    )}
                  </div>

                  {/* Theme Info */}
                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <div className="flex items-center justify-between">
                        <h3 className={`text-base font-black ${isSelected ? "text-violet-600" : "text-slate-900"}`}>
                          {theme.name}
                        </h3>
                        {isSelected ? (
                          <span className="text-xs font-bold text-violet-600">Selected</span>
                        ) : (
                          <span className="text-xs font-semibold text-slate-400 group-hover:text-violet-500">
                            Click to apply
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-500">{theme.description}</p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-[11px] font-bold text-slate-400">Accent:</span>
                      <div className="flex items-center gap-1.5">
                        <span
                          className="h-3.5 w-3.5 rounded-full ring-1 ring-slate-300"
                          style={{ background: theme.preview.accent }}
                        />
                        <span className="font-mono text-[11px] font-bold text-slate-600">
                          {theme.preview.accent}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}

