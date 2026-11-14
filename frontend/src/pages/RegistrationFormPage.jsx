import { ArrowDown, ArrowUp, Check, Copy, ExternalLink, Lock, Palette, Plus, Save, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import AdminLayout from "../components/layout/AdminLayout";
import api from "../api/api";
import {
  CUSTOM_FIELD_TYPES,
  FieldInput,
  defaultFields,
  mergeWithDefaults,
  slugKey,
} from "./registrationShared";

/* ── Theme Definitions ───────────────────────────────────────────────────── */
const THEMES = [
  {
    id: "blue",
    name: "Ocean Blue",
    description: "Classic deep blue with cyan accents",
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
    description: "Rich dark green with lime accents",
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
    description: "Bold dark red with orange flame accents",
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
    description: "Deep purple with violet neon accents",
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

export default function RegistrationFormPage() {
  const { auctionId } = useParams();
  const [auction, setAuction] = useState(null);
  const [fields, setFields] = useState(defaultFields());
  const [isOpen, setIsOpen] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [previewValues, setPreviewValues] = useState({});

  // theme state
  const [selectedTheme, setSelectedTheme] = useState("blue");
  const [themeSaving, setThemeSaving] = useState(false);
  const [themeMessage, setThemeMessage] = useState("");

  // new custom field draft
  const [draft, setDraft] = useState({ label: "", type: "text", required: false, optionsText: "" });

  useEffect(() => {
    async function load() {
      setError("");
      // Load separately so a missing registration-form endpoint
      // doesn't stop the auction (and its public slug) from loading.
      try {
        const dash = await api.get(`/auctions/${auctionId}/dashboard`);
        setAuction(dash.data.auction);
      } catch (err) {
        console.error("load auction error", err);
        setError(err.response?.data?.message || "Failed to load auction");
      }
      try {
        const form = await api.get(`/auctions/${auctionId}/registration-form`);
        setFields(mergeWithDefaults(form.data?.fields));
        setIsOpen(form.data?.is_open ?? true);
      } catch (err) {
        // 404 just means nothing saved yet (or backend not added): keep defaults
        if (err.response?.status !== 404) {
          console.error("load registration form error", err);
          setError(err.response?.data?.message || "Failed to load registration form");
        }
      }
      try {
        const themeRes = await api.get(`/auctions/${auctionId}/dashboard-theme`);
        setSelectedTheme(themeRes.data?.theme ?? "blue");
      } catch (_) {
        // ignore — keep default "blue"
      }
    }
    load();
  }, [auctionId]);

  const publicUrl = auction?.public_slug ? `${window.location.origin}/register/${auction.public_slug}` : "";
  const enabledFields = useMemo(() => fields.filter((f) => f.enabled), [fields]);

  function updateField(key, patch) {
    setFields((cur) => cur.map((f) => (f.key === key ? { ...f, ...patch } : f)));
  }

  function moveField(index, dir) {
    setFields((cur) => {
      const next = [...cur];
      const target = index + dir;
      if (target < 0 || target >= next.length) return next;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  function removeCustom(key) {
    setFields((cur) => cur.filter((f) => f.key !== key));
  }

  function addCustomField(e) {
    e.preventDefault();
    const label = draft.label.trim();
    if (!label) return;
    const options =
      draft.type === "select"
        ? draft.optionsText.split(",").map((s) => s.trim()).filter(Boolean)
        : undefined;
    if (draft.type === "select" && (!options || options.length < 2)) {
      setError("Dropdown fields need at least two comma-separated options.");
      return;
    }
    setError("");
    setFields((cur) => [
      ...cur,
      { key: slugKey(label), label, type: draft.type, required: draft.required, enabled: true, builtIn: false, options },
    ]);
    setDraft({ label: "", type: "text", required: false, optionsText: "" });
  }

  async function save() {
    setSaving(true);
    setMessage("");
    setError("");
    try {
      await api.put(`/auctions/${auctionId}/registration-form`, { fields, is_open: isOpen });
      setMessage("Registration form saved.");
    } catch (err) {
      console.error("save registration form error", err);
      setError(err.response?.data?.message || "Failed to save registration form");
    } finally {
      setSaving(false);
    }
  }

  async function saveTheme(themeId) {
    setSelectedTheme(themeId);
    setThemeSaving(true);
    setThemeMessage("");
    try {
      await api.put(`/auctions/${auctionId}/dashboard-theme`, { theme: themeId });
      setThemeMessage("Theme saved!");
      setTimeout(() => setThemeMessage(""), 2500);
    } catch (err) {
      console.error("save theme error", err);
    } finally {
      setThemeSaving(false);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch (_) {}
  }

  return (
    <AdminLayout
      title="Registration Form"
      subtitle={auction?.auction_name || "Player registration form"}
      active="Registration Form"
      auctionId={auctionId}
      organizationId={auction?.organization_id}
      publicSlug={auction?.public_slug}
    >
      <div className="min-h-screen bg-white p-4 font-sans text-slate-900 sm:p-6 lg:p-8">
        <div className="mx-auto max-w-7xl space-y-6">
          {/* Header */}
          <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 md:flex-row md:items-end md:justify-between">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-pink-600">Registration</div>
              <h1 className="mt-1 text-3xl font-black tracking-tight text-slate-900">Player Registration Form</h1>
              <p className="mt-1 text-sm text-slate-500">
                Choose which player fields to collect, add your own, and share the link.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
              <label className="col-span-2 inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 sm:col-span-1 sm:text-sm">
                <input
                  type="checkbox"
                  checked={isOpen}
                  onChange={(e) => setIsOpen(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                Accepting registrations
              </label>
              <button
                onClick={save}
                disabled={saving}
                className="col-span-2 inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50 sm:col-span-1"
              >
                <Save size={16} /> {saving ? "Saving..." : "Save form"}
              </button>
            </div>
          </div>

          {message && (
            <div className="rounded-xl border-l-4 border-emerald-500 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">{message}</div>
          )}
          {error && (
            <div className="rounded-xl border-l-4 border-pink-500 bg-pink-50 px-4 py-3 text-sm font-medium text-pink-800">{error}</div>
          )}

          {/* Share link */}
          <div className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1 truncate font-mono text-xs text-slate-600 sm:text-sm">
              {publicUrl || "Public link appears once the auction has a public slug"}
            </div>
            <div className="flex gap-2">
              <button
                onClick={copyLink}
                disabled={!publicUrl}
                className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 sm:flex-none"
              >
                <Copy size={14} /> {copied ? "Copied" : "Copy link"}
              </button>
              <a
                href={publicUrl || "#"}
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:flex-none ${publicUrl ? "" : "pointer-events-none opacity-50"}`}
              >
                <ExternalLink size={14} /> Open
              </a>
            </div>
          </div>

          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
            {/* Builder */}
            <div className="space-y-6 lg:col-span-7">
              <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <div className="border-b border-slate-100 px-5 py-4">
                  <h2 className="text-sm font-bold text-slate-900">Form fields</h2>
                  <p className="text-xs text-slate-500">Toggle fields on or off, mark them required, and reorder.</p>
                </div>
                <ul className="divide-y divide-slate-100">
                  {fields.map((f, i) => (
                    <li key={f.key} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 sm:px-5">
                      <input
                        type="checkbox"
                        checked={f.enabled}
                        disabled={f.locked}
                        onChange={(e) => updateField(f.key, { enabled: e.target.checked })}
                        className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                        title="Show on form"
                      />
                      <div className="min-w-0 flex-1 basis-40">
                        <input
                          value={f.label}
                          onChange={(e) => updateField(f.key, { label: e.target.value })}
                          className="w-full rounded-md border border-transparent bg-transparent px-1.5 py-1 text-sm font-semibold text-slate-900 outline-none hover:border-slate-200 focus:border-emerald-500 focus:bg-white"
                        />
                        <div className="px-1.5 text-[11px] text-slate-400">
                          {f.builtIn ? "Player field" : `Custom · ${CUSTOM_FIELD_TYPES.find((t) => t.value === f.type)?.label || f.type}`}
                          {f.type === "select" && f.options?.length ? ` · ${f.options.join(", ")}` : ""}
                        </div>
                      </div>

                      <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
                        <input
                          type="checkbox"
                          checked={f.required}
                          disabled={f.locked || !f.enabled}
                          onChange={(e) => updateField(f.key, { required: e.target.checked })}
                          className="h-3.5 w-3.5 rounded border-slate-300 text-pink-600 focus:ring-pink-500"
                        />
                        Required
                      </label>

                      <div className="flex items-center gap-1">
                        {f.locked && <Lock size={14} className="text-slate-300" />}
                        <button type="button" onClick={() => moveField(i, -1)} disabled={i === 0} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30">
                          <ArrowUp size={14} />
                        </button>
                        <button type="button" onClick={() => moveField(i, 1)} disabled={i === fields.length - 1} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30">
                          <ArrowDown size={14} />
                        </button>
                        {!f.builtIn && (
                          <button type="button" onClick={() => removeCustom(f.key)} className="rounded-md p-1.5 text-pink-500 hover:bg-pink-50">
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </section>

              {/* Add additional field */}
              <form onSubmit={addCustomField} className="rounded-2xl border border-slate-200 bg-white p-5">
                <h2 className="text-sm font-bold text-slate-900">Add additional field</h2>
                <p className="mb-4 text-xs text-slate-500">Anything you want to ask that isn't a standard player field.</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-slate-600">Field label</span>
                    <input
                      value={draft.label}
                      onChange={(e) => setDraft({ ...draft, label: e.target.value })}
                      placeholder="e.g. Batting hand"
                      className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-medium outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-slate-600">Type</span>
                    <select
                      value={draft.type}
                      onChange={(e) => setDraft({ ...draft, type: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
                    >
                      {CUSTOM_FIELD_TYPES.map((t) => (
                        <option key={t.value} value={t.value}>{t.label}</option>
                      ))}
                    </select>
                  </label>
                  {draft.type === "select" && (
                    <label className="block sm:col-span-2">
                      <span className="mb-1 block text-xs font-semibold text-slate-600">Options (comma separated)</span>
                      <input
                        value={draft.optionsText}
                        onChange={(e) => setDraft({ ...draft, optionsText: e.target.value })}
                        placeholder="Left, Right"
                        className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-medium outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
                      />
                    </label>
                  )}
                </div>
                <div className="mt-4 flex items-center justify-between gap-3">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600">
                    <input
                      type="checkbox"
                      checked={draft.required}
                      onChange={(e) => setDraft({ ...draft, required: e.target.checked })}
                      className="h-4 w-4 rounded border-slate-300 text-pink-600 focus:ring-pink-500"
                    />
                    Required
                  </label>
                  <button
                    type="submit"
                    className="inline-flex h-10 items-center gap-2 rounded-xl bg-pink-600 px-4 text-sm font-semibold text-white transition hover:bg-pink-700"
                  >
                    <Plus size={16} /> Add field
                  </button>
                </div>
              </form>
            </div>

            {/* Live preview */}
            <div className="lg:sticky lg:top-24 lg:col-span-5">
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">Live preview</h2>
                    <p className="text-xs text-slate-500">{enabledFields.length} fields shown to players</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPreviewValues({})}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-500 hover:bg-slate-50"
                  >
                    <X size={12} /> Clear
                  </button>
                </div>
                <div className="grid gap-4 p-5 sm:grid-cols-2">
                  {enabledFields.map((f) => (
                    <FieldInput
                      key={f.key}
                      field={f}
                      value={previewValues[f.key]}
                      onChange={(v) => setPreviewValues((cur) => ({ ...cur, [f.key]: v }))}
                      disabled={f.type === "photo"}
                    />
                  ))}
                </div>
                <div className="border-t border-slate-100 bg-slate-50 px-5 py-3 text-center text-[11px] font-medium text-slate-400">
                  Preview only — nothing here is submitted
                </div>
              </div>
            </div>
          </div>

          {/* ── Themes Section ─────────────────────────────────────────── */}
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div className="border-b border-slate-100 px-5 py-4 flex items-center gap-3">
              <Palette size={18} className="text-violet-500 shrink-0" />
              <div>
                <h2 className="text-sm font-bold text-slate-900">Public Dashboard Theme</h2>
                <p className="text-xs text-slate-500">Choose the visual style viewers see on the public dashboard.</p>
              </div>
              {themeMessage && (
                <span className="ml-auto flex items-center gap-1 text-xs font-semibold text-emerald-600">
                  <Check size={13} /> {themeMessage}
                </span>
              )}
              {themeSaving && (
                <span className="ml-auto text-xs font-semibold text-slate-400">Saving…</span>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 xl:grid-cols-4">
              {THEMES.map((theme) => {
                const isSelected = selectedTheme === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => saveTheme(theme.id)}
                    className={`group relative overflow-hidden rounded-2xl border-2 text-left transition-all ${
                      isSelected
                        ? "border-violet-500 shadow-lg shadow-violet-500/20 scale-[1.02]"
                        : "border-slate-200 hover:border-violet-300 hover:shadow-md"
                    }`}
                  >
                    {/* Theme mini-preview */}
                    <div className={`bg-gradient-to-br ${theme.preview.bg} p-4 h-36 relative`}>
                      {/* Fake header bar */}
                      <div className="flex items-center gap-2 mb-3">
                        <div className={`h-5 w-5 rounded-full ${theme.preview.badge} opacity-80`} />
                        <div className="h-2.5 w-20 rounded bg-white/20" />
                        <div className="ml-auto">
                          <span className={`${theme.preview.pill} rounded-full px-2 py-0.5 text-[8px] font-black text-white opacity-90`}>
                            LIVE
                          </span>
                        </div>
                      </div>
                      {/* Fake player card */}
                      <div className={`${theme.preview.card} rounded-xl border p-2.5 backdrop-blur-sm`}>
                        <div className="flex items-center gap-2">
                          <div className="h-8 w-7 rounded-lg bg-white/10" />
                          <div className="flex-1 space-y-1">
                            <div className="h-2 w-16 rounded bg-white/30" />
                            <div className="h-1.5 w-10 rounded bg-white/15" />
                          </div>
                          <div
                            className="h-6 w-14 rounded-lg text-center flex items-center justify-center"
                            style={{ background: theme.preview.accent, opacity: 0.85 }}
                          >
                            <span className="text-[8px] font-black text-white">BID</span>
                          </div>
                        </div>
                      </div>
                      {/* Fake tab strip */}
                      <div className="flex gap-1.5 mt-2.5">
                        <div className={`${theme.preview.tab} rounded-lg px-2 py-0.5 text-[7px] font-black text-white opacity-90`}>Teams</div>
                        <div className="rounded-lg px-2 py-0.5 text-[7px] font-black text-white/40">Sold</div>
                        <div className="rounded-lg px-2 py-0.5 text-[7px] font-black text-white/40">Unsold</div>
                      </div>

                      {/* Selected check */}
                      {isSelected && (
                        <div className="absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded-full bg-violet-500 text-white shadow-md">
                          <Check size={11} strokeWidth={3} />
                        </div>
                      )}
                    </div>

                    {/* Label */}
                    <div className="bg-white px-3 py-2.5">
                      <div className={`text-xs font-bold ${isSelected ? "text-violet-600" : "text-slate-800"}`}>
                        {theme.name}
                      </div>
                      <div className="text-[10px] text-slate-500 mt-0.5">{theme.description}</div>
                      {isSelected && (
                        <div className="mt-1.5 text-[9px] font-black uppercase tracking-wider text-violet-500">
                          ✓ Active
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

        </div>
      </div>
    </AdminLayout>
  );
}