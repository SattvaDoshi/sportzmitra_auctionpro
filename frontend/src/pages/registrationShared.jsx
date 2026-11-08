import { ImagePlus } from "lucide-react";

/* ---------------------------------------------------------------------- */
/* Built-in fields = the same ones AddPlayerForm / emptyPlayer use.        */
/* Rich text info is intentionally NOT here.                               */
/* ---------------------------------------------------------------------- */
export const BUILT_IN_FIELDS = [
  { key: "photo_url", label: "Photo", type: "photo", enabled: true, required: false },
  { key: "serial_number", label: "Serial Number (ID)", type: "text", enabled: false, required: false },
  { key: "player_name", label: "Player Name", type: "text", enabled: true, required: true, locked: true },
  { key: "player_mobile", label: "Mobile", type: "tel", enabled: true, required: true },
  { key: "player_email", label: "Email", type: "email", enabled: true, required: false },
  { key: "category", label: "Category", type: "text", enabled: true, required: false },
  { key: "player_role", label: "Role", type: "text", enabled: true, required: true },
  { key: "base_price", label: "Base Price", type: "number", enabled: false, required: false },
  { key: "tshirt_size", label: "T-shirt Size", type: "text", enabled: true, required: false },
  { key: "age", label: "Age", type: "number", enabled: true, required: false },
  { key: "area", label: "Area", type: "text", enabled: true, required: false },
  { key: "previous_team", label: "Previous Team", type: "text", enabled: true, required: false },
].map((f) => ({ ...f, builtIn: true }));

export const CUSTOM_FIELD_TYPES = [
  { value: "text", label: "Short text" },
  { value: "textarea", label: "Long text" },
  { value: "number", label: "Number" },
  { value: "date", label: "Date" },
  { value: "select", label: "Dropdown" },
  { value: "checkbox", label: "Yes / No" },
];

export function defaultFields() {
  return BUILT_IN_FIELDS.map((f) => ({ ...f }));
}

// Make sure every built-in field exists even if the saved config is older
export function mergeWithDefaults(saved) {
  if (!Array.isArray(saved) || saved.length === 0) return defaultFields();
  const savedKeys = new Set(saved.map((f) => f.key));
  const missing = BUILT_IN_FIELDS.filter((f) => !savedKeys.has(f.key)).map((f) => ({ ...f, enabled: false }));
  return [...saved, ...missing];
}

export function slugKey(label) {
  const base = String(label || "field")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 30);
  return `custom_${base || "field"}_${Math.random().toString(36).slice(2, 6)}`;
}

const inputCls =
  "w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 placeholder-slate-400 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15";

/* ---------------------------------------------------------------------- */
/* One renderer used by both the admin preview and the public form         */
/* ---------------------------------------------------------------------- */
export function FieldInput({ field, value, onChange, onPhotoUpload, uploadingPhoto, disabled }) {
  const label = (
    <span className="mb-1 block text-xs font-semibold text-slate-600">
      {field.label}
      {field.required && <span className="text-pink-600"> *</span>}
    </span>
  );

  if (field.type === "photo") {
    return (
      <div className="sm:col-span-2">
        {label}
        <div className="flex items-center gap-4 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <div className="flex h-24 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white">
            {value ? (
              <img src={value} alt="Preview" className="h-full w-full object-cover" />
            ) : (
              <ImagePlus size={20} className="text-slate-300" />
            )}
          </div>
          <label className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-white px-4 py-3 text-xs font-semibold text-slate-600 transition hover:border-emerald-400 hover:bg-emerald-50 hover:text-emerald-700">
            <ImagePlus size={16} />
            {uploadingPhoto ? "Uploading..." : value ? "Change photo" : "Upload photo"}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              disabled={disabled || uploadingPhoto || !onPhotoUpload}
              onChange={(e) => e.target.files?.[0] && onPhotoUpload?.(e.target.files[0])}
            />
          </label>
        </div>
      </div>
    );
  }

  if (field.type === "textarea") {
    return (
      <label className="block sm:col-span-2">
        {label}
        <textarea
          rows={3}
          disabled={disabled}
          required={field.required}
          value={value || ""}
          onChange={(e) => onChange(e.target.value)}
          className={inputCls}
        />
      </label>
    );
  }

  if (field.type === "select") {
    return (
      <label className="block">
        {label}
        <select
          disabled={disabled}
          required={field.required}
          value={value || ""}
          onChange={(e) => onChange(e.target.value)}
          className={inputCls}
        >
          <option value="">Select…</option>
          {(field.options || []).map((o) => (
            <option key={o} value={o}>{o}</option>
          ))}
        </select>
      </label>
    );
  }

  if (field.type === "checkbox") {
    return (
      <label className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700">
        <input
          type="checkbox"
          disabled={disabled}
          checked={value === true || value === "true"}
          onChange={(e) => onChange(e.target.checked)}
          className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
        />
        <span>
          {field.label}
          {field.required && <span className="text-pink-600"> *</span>}
        </span>
      </label>
    );
  }

  return (
    <label className="block">
      {label}
      <input
        disabled={disabled}
        required={field.required}
        type={field.type || "text"}
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value)}
        className={inputCls}
      />
    </label>
  );
}