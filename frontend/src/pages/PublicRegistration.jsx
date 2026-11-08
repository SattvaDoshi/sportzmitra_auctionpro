import { CheckCircle2, Send } from "lucide-react";
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import api from "../api/api";
import { FieldInput } from "./registrationShared";

export default function PublicRegistration() {
  const { publicSlug } = useParams();
  const [form, setForm] = useState(null); // { auction_name, is_open, fields }
  const [values, setValues] = useState({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      try {
        const res = await api.get(`/public/registration/${publicSlug}`);
        setForm(res.data);
      } catch (err) {
        setError(err.response?.data?.message || "This registration form is not available.");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [publicSlug]);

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
      await api.post(`/public/registration/${publicSlug}`, { values });
      setDone(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(err.response?.data?.message || "Failed to submit registration");
    } finally {
      setSubmitting(false);
    }
  }

  const fields = (form?.fields || []).filter((f) => f.enabled);

  return (
    <div className="min-h-screen bg-[#f5f4f0] px-4 py-8 font-sans text-slate-900 sm:py-12">
      <div className="mx-auto w-full max-w-2xl">
        <div className="mb-6 text-center">
          <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-pink-600">Player Registration</div>
          <h1 className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">
            {form?.auction_name || "Auction"}
          </h1>
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {loading ? (
            <div className="p-10 text-center text-sm font-medium text-slate-400">Loading…</div>
          ) : done ? (
            <div className="flex flex-col items-center gap-3 p-10 text-center">
              <CheckCircle2 size={44} className="text-emerald-500" />
              <h2 className="text-xl font-black">You're registered!</h2>
              <p className="text-sm text-slate-500">The organizers have received your details.</p>
              <button
                onClick={() => { setValues({}); setDone(false); }}
                className="mt-2 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Register another player
              </button>
            </div>
          ) : !form || form.is_open === false ? (
            <div className="p-10 text-center text-sm font-medium text-slate-500">
              {error || "Registrations are currently closed."}
            </div>
          ) : (
            <form onSubmit={submit} className="p-5 sm:p-7">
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
                className="mt-6 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
              >
                <Send size={16} /> {submitting ? "Submitting…" : "Submit registration"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}