import { ArrowDown, ArrowUp, Copy, ExternalLink, Lock, Plus, Save, Trash2, X } from "lucide-react";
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

export default function RegistrationFormPage() {
  const { auctionId } = useParams();
  const [auction, setAuction] = useState(null);
  const [fields, setFields] = useState(defaultFields());
  const [isOpen, setIsOpen] = useState(true);
  const [playerLimit, setPlayerLimit] = useState("");
  const [registeredCount, setRegisteredCount] = useState(0);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [previewValues, setPreviewValues] = useState({});

  // new custom field draft
  const [draft, setDraft] = useState({ label: "", type: "text", required: false, optionsText: "" });

  useEffect(() => {
    async function load() {
      setError("");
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
        setPlayerLimit(form.data?.player_limit != null ? String(form.data.player_limit) : "");
        setRegisteredCount(Number(form.data?.registered_count || 0));
      } catch (err) {
        if (err.response?.status !== 404) {
          console.error("load registration form error", err);
          setError(err.response?.data?.message || "Failed to load registration form");
        }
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
      await api.put(`/auctions/${auctionId}/registration-form`, {
        fields,
        is_open: isOpen,
        player_limit: playerLimit === "" ? null : Number(playerLimit),
      });
      setMessage("Registration form saved.");
    } catch (err) {
      console.error("save registration form error", err);
      setError(err.response?.data?.message || "Failed to save registration form");
    } finally {
      setSaving(false);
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
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 sm:text-sm">
                <input
                  type="checkbox"
                  checked={isOpen}
                  onChange={(e) => setIsOpen(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                Accepting registrations
              </label>
              <label className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 sm:text-sm">
                <span>Players limit</span>
                <input
                  type="number"
                  min="1"
                  value={playerLimit}
                  onChange={(e) => setPlayerLimit(e.target.value)}
                  placeholder="Unlimited"
                  className="w-24 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-bold text-slate-900 outline-none focus:border-emerald-500 focus:bg-white"
                />
                <span className="text-[11px] font-medium text-slate-400">
                  ({registeredCount} reg.)
                </span>
              </label>
              <button
                onClick={save}
                disabled={saving}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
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

        </div>
      </div>
    </AdminLayout>
  );
}