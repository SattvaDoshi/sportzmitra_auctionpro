import React, { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  Calendar,
  CheckCircle2,
  Clock,
  Edit3,
  ExternalLink,
  Gavel,
  ImagePlus,
  LogOut,
  MapPin,
  Radio,
  Save,
  Shield,
  Sparkles,
  Trophy,
  User,
  Users,
  X,
} from "lucide-react";
import api from "../api/api";

function formatMoney(amount) {
  const num = Number(amount || 0);
  return num.toLocaleString("en-IN");
}

export default function PlayerDashboard() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState({});
  const [liveAuctions, setLiveAuctions] = useState([]);
  const [upcomingAuctions, setUpcomingAuctions] = useState([]);
  const [lastAuctions, setLastAuctions] = useState([]);
  const [availableAuctions, setAvailableAuctions] = useState([]);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Edit profile modal state
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({});
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // RSVP loading state
  const [rsvpingId, setRsvpingId] = useState(null);

  useEffect(() => {
    loadDashboard();
  }, []);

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
      console.error("load player dashboard error", err);
      if (err.response?.status === 401) {
        navigate("/login");
        return;
      }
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
    setEditForm({
      player_name: profile.player_name || "",
      email: profile.email || "",
      player_role: profile.player_role || "",
      category: profile.category || "",
      batting_style: profile.batting_style || "",
      bowling_style: profile.bowling_style || "",
      base_price: profile.base_price || 0,
      tshirt_size: profile.tshirt_size || "",
      age: profile.age || "",
      area: profile.area || "",
      previous_team: profile.previous_team || "",
      photo_url: profile.photo_url || "",
    });
    setEditOpen(true);
  }

  async function handlePhotoUpload(file) {
    setUploadingPhoto(true);
    try {
      const fd = new FormData();
      fd.append("photo", file);
      const res = await api.post("/player/photo", fd);
      setEditForm((prev) => ({
        ...prev,
        photo_url: res.data.photo_url,
        original_photo_url: res.data.original_photo_url,
      }));
      setProfile((prev) => ({
        ...prev,
        photo_url: res.data.photo_url,
      }));
    } catch (err) {
      alert(err.response?.data?.message || "Failed to upload photo");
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
      setSuccessMsg("Profile updated successfully!");
      setTimeout(() => setSuccessMsg(""), 3000);
      loadDashboard();
    } catch (err) {
      alert(err.response?.data?.message || "Failed to update profile");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleRsvp(auctionId, auctionName) {
    setRsvpingId(auctionId);
    setError("");
    try {
      const res = await api.post("/player/rsvp", { auction_id: auctionId });
      setSuccessMsg(res.data.message || `RSVP confirmed for ${auctionName}!`);
      setTimeout(() => setSuccessMsg(""), 4000);
      await loadDashboard();
    } catch (err) {
      alert(err.response?.data?.message || "RSVP failed");
    } finally {
      setRsvpingId(null);
    }
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] font-sans text-slate-800">
      {/* Top Navigation */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link to="/" className="flex items-center gap-2">
              <span className="text-xl font-black tracking-tight text-slate-900 sm:text-2xl">
                Sportz<span className="text-[#8DC63F]">Mitra</span>
              </span>
            </Link>
            <span className="rounded-full bg-pink-100 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-pink-700">
              Player Dashboard
            </span>
          </div>

          <div className="flex items-center gap-3 sm:gap-4">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full border border-slate-200 bg-slate-100">
                {profile.photo_url ? (
                  <img src={profile.photo_url} alt={profile.player_name} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-slate-400">
                    <User size={18} />
                  </div>
                )}
              </div>
              <div className="hidden text-left sm:block">
                <div className="text-xs font-bold text-slate-900">{profile.player_name || "Player"}</div>
                <div className="text-[11px] text-slate-500">{profile.mobile || ""}</div>
              </div>
            </div>

            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-rose-600"
              title="Logout"
            >
              <LogOut size={14} />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {successMsg && (
          <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800 shadow-sm animate-fade-in">
            <CheckCircle2 size={18} className="text-emerald-600" />
            {successMsg}
          </div>
        )}

        {error && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800 shadow-sm">
            {error}
          </div>
        )}

        {/* ── 1. Profile Overview Card ─────────────────────────────────────── */}
        <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="relative bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 p-6 text-white sm:p-8">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-5">
                <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl border-2 border-white/20 bg-white/10 shadow-lg sm:h-28 sm:w-28">
                  {profile.photo_url ? (
                    <img src={profile.photo_url} alt="Profile" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-white/40">
                      <ImagePlus size={36} />
                    </div>
                  )}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-2xl font-black sm:text-3xl">{profile.player_name || "Player Name"}</h1>
                    {profile.player_role && (
                      <span className="rounded-full bg-[#8DC63F]/20 px-3 py-0.5 text-xs font-black uppercase text-[#8DC63F] ring-1 ring-[#8DC63F]/40">
                        {profile.player_role}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-300 sm:text-sm">
                    {profile.mobile} {profile.email ? `• ${profile.email}` : ""}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                    {profile.category && (
                      <span className="rounded-lg bg-white/10 px-2.5 py-1 text-slate-200">
                        Category: <strong className="text-white">{profile.category}</strong>
                      </span>
                    )}
                    {profile.batting_style && (
                      <span className="rounded-lg bg-white/10 px-2.5 py-1 text-slate-200">
                        Bat: <strong className="text-white">{profile.batting_style}</strong>
                      </span>
                    )}
                    {profile.bowling_style && (
                      <span className="rounded-lg bg-white/10 px-2.5 py-1 text-slate-200">
                        Bowl: <strong className="text-white">{profile.bowling_style}</strong>
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex shrink-0">
                <button
                  onClick={openEditModal}
                  className="inline-flex items-center gap-2 rounded-2xl bg-white px-5 py-2.5 text-xs font-bold text-slate-900 shadow-md transition hover:bg-slate-100 sm:text-sm"
                >
                  <Edit3 size={16} /> Edit Profile
                </button>
              </div>
            </div>
          </div>

          {/* Quick stats strip */}
          <div className="grid grid-cols-2 divide-x divide-slate-100 border-t border-slate-100 bg-slate-50/50 sm:grid-cols-4">
            <div className="p-4 text-center">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Age</span>
              <p className="mt-0.5 text-base font-extrabold text-slate-800">{profile.age ? `${profile.age} yrs` : "—"}</p>
            </div>
            <div className="p-4 text-center">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Jersey Size</span>
              <p className="mt-0.5 text-base font-extrabold text-slate-800">{profile.tshirt_size || "—"}</p>
            </div>
            <div className="p-4 text-center">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">City / Area</span>
              <p className="mt-0.5 text-base font-extrabold text-slate-800">{profile.area || "—"}</p>
            </div>
            <div className="p-4 text-center">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Previous Club</span>
              <p className="mt-0.5 text-base font-extrabold text-slate-800">{profile.previous_team || "—"}</p>
            </div>
          </div>
        </section>

        {/* ── 2. LIVE Auction Spotlight (if any auction is LIVE) ─────────── */}
        {liveAuctions.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <span className="relative flex h-3 w-3">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75" />
                <span className="relative inline-flex h-3 w-3 rounded-full bg-rose-500" />
              </span>
              <h2 className="text-lg font-black tracking-tight text-slate-900">Live Auction In Progress</h2>
            </div>

            {liveAuctions.map((auction) => (
              <div
                key={auction.auction_id}
                className="relative overflow-hidden rounded-3xl border border-rose-300 bg-gradient-to-br from-rose-50 via-white to-pink-50 p-6 shadow-md"
              >
                <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-2.5 py-0.5 text-[10px] font-black uppercase text-white shadow-sm">
                        <Radio size={12} className="animate-pulse" /> LIVE NOW
                      </span>
                      <span className="text-xs font-bold text-slate-500">{auction.organization_name}</span>
                    </div>

                    <h3 className="text-xl font-black text-slate-900 sm:text-2xl">{auction.auction_name}</h3>

                    <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-600">
                      {auction.venue && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin size={14} className="text-slate-400" /> {auction.venue}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <Gavel size={14} className="text-slate-400" /> Serial #{auction.serial_number || auction.player_id}
                      </span>
                    </div>

                    {/* Status pill */}
                    <div className="mt-2 inline-flex items-center gap-2 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-slate-200">
                      <span className="text-xs font-bold text-slate-500">Your Status:</span>
                      {auction.player_status === "SOLD" ? (
                        <div className="flex items-center gap-1.5 font-bold text-emerald-600">
                          <Trophy size={16} /> SOLD to {auction.sold_team_name} for ₹{formatMoney(auction.sold_price)}!
                        </div>
                      ) : auction.player_status === "IN_AUCTION" ? (
                        <div className="flex items-center gap-1.5 font-bold text-amber-600 animate-pulse">
                          <Gavel size={16} /> Currently on Bidding Block!
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5 font-bold text-indigo-600">
                          <Clock size={16} /> In Pool (Awaiting bidding)
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Links */}
                  <div className="flex flex-col gap-2.5 sm:flex-row md:flex-col lg:flex-row">
                    <Link
                      to={`/live/${auction.public_slug}/dashboard`}
                      target="_blank"
                      className="inline-flex items-center justify-center gap-2 rounded-2xl bg-slate-950 px-6 py-3 text-xs font-bold text-white shadow-lg transition hover:bg-slate-800"
                    >
                      <ExternalLink size={16} /> Open Live Dashboard
                    </Link>
                    <Link
                      to={`/live/${auction.public_slug}`}
                      target="_blank"
                      className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-3 text-xs font-bold text-slate-700 shadow-sm transition hover:bg-slate-50"
                    >
                      Live View
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </section>
        )}

        {/* ── 3. 1-Click RSVP for Upcoming Open Auctions ──────────────────── */}
        {availableAuctions.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-black tracking-tight text-slate-900">Open for RSVP / Registration</h2>
                <p className="text-xs text-slate-500">Upcoming tournaments ready for you — click RSVP to join instantly!</p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {availableAuctions.map((auction) => (
                <div
                  key={auction.id}
                  className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-black uppercase text-emerald-700 ring-1 ring-emerald-200">
                        Open for RSVP
                      </span>
                      <span className="text-[11px] font-semibold text-slate-400">
                        {auction.organization_name || "Tournament"}
                      </span>
                    </div>

                    <h3 className="text-base font-extrabold text-slate-900">{auction.auction_name}</h3>

                    <div className="space-y-1 text-xs text-slate-500">
                      {auction.auction_date && (
                        <div className="flex items-center gap-1.5">
                          <Calendar size={13} className="text-slate-400" />
                          {new Date(auction.auction_date).toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                        </div>
                      )}
                      {auction.venue && (
                        <div className="flex items-center gap-1.5">
                          <MapPin size={13} className="text-slate-400" />
                          {auction.venue}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-5 pt-4 border-t border-slate-100 flex items-center gap-2">
                    <button
                      onClick={() => handleRsvp(auction.id, auction.auction_name)}
                      disabled={rsvpingId === auction.id}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 py-2.5 text-xs font-extrabold text-white shadow-md shadow-emerald-500/20 transition hover:brightness-105 disabled:opacity-50"
                    >
                      <Sparkles size={14} />
                      {rsvpingId === auction.id ? "Joining..." : "RSVP — I'm Coming! 🏏"}
                    </button>
                    <Link
                      to={`/register/${auction.public_slug}`}
                      className="rounded-xl border border-slate-200 p-2.5 text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                      title="View form"
                    >
                      <ExternalLink size={14} />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ── 4. My Registered / Upcoming Auctions ───────────────────────── */}
        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-black tracking-tight text-slate-900">My Registered Tournaments</h2>
            <p className="text-xs text-slate-500">Auctions where you are confirmed as a registered player.</p>
          </div>

          {upcomingAuctions.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              You are not registered in any upcoming auctions yet. Browse open tournaments above and click RSVP!
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {upcomingAuctions.map((auction) => (
                <div
                  key={auction.auction_id}
                  className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-black uppercase text-emerald-700">
                        <CheckCircle2 size={12} /> Confirmed
                      </span>
                      <span className="text-[11px] font-bold text-slate-400">
                        Serial #{auction.serial_number || auction.player_id}
                      </span>
                    </div>

                    <h3 className="text-base font-extrabold text-slate-900">{auction.auction_name}</h3>

                    <div className="space-y-1 text-xs text-slate-500">
                      {auction.auction_date && (
                        <div className="flex items-center gap-1.5">
                          <Calendar size={13} className="text-slate-400" />
                          {new Date(auction.auction_date).toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                        </div>
                      )}
                      {auction.venue && (
                        <div className="flex items-center gap-1.5">
                          <MapPin size={13} className="text-slate-400" />
                          {auction.venue}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-500">Category: {auction.category || "General"}</span>
                    <Link
                      to={`/live/${auction.public_slug}`}
                      target="_blank"
                      className="font-bold text-pink-600 hover:underline"
                    >
                      View Live →
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* ── 5. Last / Completed Auctions History ───────────────────────── */}
        {lastAuctions.length > 0 && (
          <section className="space-y-4">
            <div>
              <h2 className="text-lg font-black tracking-tight text-slate-900">Auction History & Results</h2>
              <p className="text-xs text-slate-500">Your past tournament results and team purchases.</p>
            </div>

            <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
              <div className="divide-y divide-slate-100">
                {lastAuctions.map((auction) => (
                  <div key={auction.player_id} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-base font-bold text-slate-900">{auction.auction_name}</h4>
                        <span className="text-xs text-slate-400">• {auction.organization_name}</span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {auction.auction_date
                          ? new Date(auction.auction_date).toLocaleDateString("en-IN", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })
                          : "Past Tournament"}{" "}
                        • Role: {auction.player_role || "General"}
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      {auction.player_status === "SOLD" ? (
                        <div className="flex items-center gap-2 rounded-2xl bg-emerald-50 px-4 py-2 text-right">
                          <Trophy size={18} className="text-emerald-600 shrink-0" />
                          <div>
                            <div className="text-xs font-black text-emerald-800">
                              Sold to {auction.sold_team_name}
                            </div>
                            <div className="text-[11px] font-bold text-emerald-600">
                              ₹{formatMoney(auction.sold_price)}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <span className="rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600">
                          {auction.player_status === "UNSOLD" ? "Unsold" : auction.player_status}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}
      </main>

      {/* ── Edit Profile Modal ─────────────────────────────────────────── */}
      {editOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setEditOpen(false)} />
          <div className="relative w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="text-lg font-black text-slate-900">Edit Player Profile</h3>
              <button onClick={() => setEditOpen(false)} className="rounded-full p-1 text-slate-400 hover:bg-slate-100">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
              {/* Photo Upload */}
              <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-slate-50/50 p-4">
                <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-white">
                  {editForm.photo_url ? (
                    <img src={editForm.photo_url} alt="Profile preview" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-slate-300">
                      <ImagePlus size={24} />
                    </div>
                  )}
                </div>
                <div className="space-y-1">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-white px-4 py-2 text-xs font-bold text-slate-700 shadow-sm ring-1 ring-slate-200 hover:bg-slate-50">
                    <ImagePlus size={14} />
                    {uploadingPhoto ? "Uploading…" : "Upload photo"}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      disabled={uploadingPhoto}
                      onChange={(e) => e.target.files?.[0] && handlePhotoUpload(e.target.files[0])}
                    />
                  </label>
                  <p className="text-[11px] text-slate-400">JPG, PNG or WEBP up to 15MB</p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={editForm.player_name || ""}
                    onChange={(e) => setEditForm((p) => ({ ...p, player_name: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-pink-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Email</label>
                  <input
                    type="email"
                    value={editForm.email || ""}
                    onChange={(e) => setEditForm((p) => ({ ...p, email: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-pink-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Primary Role</label>
                  <input
                    type="text"
                    value={editForm.player_role || ""}
                    placeholder="Batsman, Bowler, All-Rounder..."
                    onChange={(e) => setEditForm((p) => ({ ...p, player_role: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-pink-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Category</label>
                  <input
                    type="text"
                    value={editForm.category || ""}
                    placeholder="e.g. Platinum, Gold, Open"
                    onChange={(e) => setEditForm((p) => ({ ...p, category: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-pink-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Batting Style</label>
                  <input
                    type="text"
                    value={editForm.batting_style || ""}
                    placeholder="Right Hand Bat, Left Hand Bat"
                    onChange={(e) => setEditForm((p) => ({ ...p, batting_style: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-pink-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Bowling Style</label>
                  <input
                    type="text"
                    value={editForm.bowling_style || ""}
                    placeholder="Right Arm Fast, Leg Spin..."
                    onChange={(e) => setEditForm((p) => ({ ...p, bowling_style: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-pink-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Age</label>
                  <input
                    type="number"
                    value={editForm.age || ""}
                    onChange={(e) => setEditForm((p) => ({ ...p, age: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-pink-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">T-shirt / Jersey Size</label>
                  <input
                    type="text"
                    value={editForm.tshirt_size || ""}
                    placeholder="e.g. M, L, XL"
                    onChange={(e) => setEditForm((p) => ({ ...p, tshirt_size: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-pink-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">City / Area</label>
                  <input
                    type="text"
                    value={editForm.area || ""}
                    onChange={(e) => setEditForm((p) => ({ ...p, area: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-pink-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Previous Club / Team</label>
                  <input
                    type="text"
                    value={editForm.previous_team || ""}
                    onChange={(e) => setEditForm((p) => ({ ...p, previous_team: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-pink-500"
                  />
                </div>
              </div>

              <div className="mt-6 flex justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-pink-600 px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-pink-500/20 hover:bg-pink-700 disabled:opacity-50"
                >
                  <Save size={14} /> {savingProfile ? "Saving…" : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

