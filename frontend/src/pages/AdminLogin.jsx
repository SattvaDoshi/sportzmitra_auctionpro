import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ShieldCheck, Lock, ArrowRight, UserCheck, AlertCircle, CheckCircle2 } from "lucide-react";
import api from "../api/api";

export default function AdminLogin() {
  const navigate = useNavigate();
  const [mobile, setMobile] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [rememberMe, setRememberMe] = useState(false);

  async function sendOtp() {
    try {
      setLoading(true);
      setError("");
      setMessage("");
      const cleanMobile = mobile.trim();
      if (!cleanMobile) return setError("Please enter a valid mobile number");

      const res = await api.post("/auth/send-otp", {
        mobile: cleanMobile,
        portal: "ADMIN",
      });

      setMobile(cleanMobile);
      setOtpSent(true);
      if (rememberMe) localStorage.setItem("rememberedAdminMobile", cleanMobile);
      setMessage(
        res.data?.devOtp
          ? `OTP sent. Dev Code: ${res.data.devOtp}`
          : "OTP sent successfully to your registered admin mobile."
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Failed to send OTP. Ensure your mobile number is registered as an Admin."
      );
    } finally {
      setLoading(false);
    }
  }

  async function verifyOtp() {
    try {
      setLoading(true);
      setError("");
      setMessage("");
      const cleanMobile = mobile.trim();
      const cleanOtp = otp.trim();
      if (!cleanMobile) return setError("Please enter mobile number");
      if (!cleanOtp) return setError("Please enter the received OTP");

      const res = await api.post("/auth/verify-otp", {
        mobile: cleanMobile,
        otp: cleanOtp,
        portal: "ADMIN",
      });

      localStorage.setItem("token", res.data.token);
      localStorage.setItem("user", JSON.stringify(res.data.user));

      if (res.data.user.role === "SUPER_ADMIN") {
        navigate("/super-admin");
      } else {
        navigate("/select-organization");
      }
    } catch (err) {
      setError(err.response?.data?.message || "Admin login verification failed");
    } finally {
      setLoading(false);
    }
  }

  function submit(e) {
    e.preventDefault();
    verifyOtp();
  }

  return (
    <div className="relative min-h-screen w-full bg-[#0d1520] font-sans text-slate-100 antialiased flex flex-col justify-between">
      {/* Background Glows */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div className="absolute -left-40 -top-40 h-96 w-96 rounded-full bg-[#EC008C]/15 blur-[120px]" />
        <div className="absolute -right-40 top-1/3 h-96 w-96 rounded-full bg-[#8DC63F]/15 blur-[120px]" />
        <div className="absolute bottom-0 left-1/3 h-80 w-80 rounded-full bg-blue-600/10 blur-[100px]" />
      </div>

      {/* Header */}
      <header className="relative z-10 flex items-center justify-between px-6 py-5 sm:px-12">
        <div
          onClick={() => navigate("/")}
          className="flex cursor-pointer items-center gap-2.5"
        >
          <div className="rounded-xl bg-white px-3 py-1.5 shadow-md">
            <img
              src="/sportzmitra-logo.png"
              alt="SportzMitra"
              draggable="false"
              className="h-7 w-auto object-contain sm:h-8"
            />
          </div>
          <span className="rounded-md bg-slate-800/80 px-2 py-0.5 text-[11px] font-bold text-slate-400 ring-1 ring-slate-700">
            ADMIN
          </span>
        </div>

        <button
          onClick={() => navigate("/login")}
          className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-800/60 px-4 py-1.5 text-xs font-semibold text-slate-300 transition hover:border-slate-500 hover:text-white"
        >
          <UserCheck size={14} className="text-[#EC008C]" />
          Player Login
        </button>
      </header>

      {/* Main Container */}
      <main className="relative z-10 mx-auto w-full max-w-md px-4 py-8">
        <div className="rounded-3xl border border-slate-800 bg-slate-900/90 p-8 shadow-2xl backdrop-blur-xl sm:p-10">
          {/* Card Header */}
          <div className="mb-6 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-tr from-[#EC008C]/20 to-[#8DC63F]/20 text-[#8DC63F] ring-1 ring-white/10">
              <ShieldCheck size={26} />
            </div>
            <h1 className="text-2xl font-extrabold text-white">Admin Portal</h1>
            <p className="mt-1 text-xs text-slate-400">
              Auction Administrators & Super Admins
            </p>
          </div>

          {/* Form */}
          <form onSubmit={submit} className="space-y-4">
            {/* Mobile Number */}
            <div>
              <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Registered Mobile Number
              </label>
              <div className="flex items-center rounded-xl border border-slate-700 bg-slate-800/80 px-3.5 py-3 transition focus-within:border-[#EC008C] focus-within:bg-slate-800">
                <span className="border-r border-slate-700 pr-2.5 text-xs font-bold text-slate-400">
                  🇮🇳 +91
                </span>
                <input
                  type="tel"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  disabled={loading || otpSent}
                  placeholder="Enter 10-digit mobile"
                  className="w-full bg-transparent px-3 text-xs font-semibold text-white placeholder-slate-500 outline-none disabled:opacity-60"
                />
              </div>
            </div>

            {/* OTP Input with Send / Resend button */}
            <div>
              <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                One-Time Password (OTP)
              </label>
              <div className="flex items-center rounded-xl border border-slate-700 bg-slate-800/80 px-3.5 py-3 transition focus-within:border-[#EC008C] focus-within:bg-slate-800">
                <Lock size={16} className="mr-2 text-slate-500" />
                <input
                  type="text"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  disabled={loading}
                  placeholder="Enter 6-digit OTP"
                  className="w-full bg-transparent text-xs font-semibold text-white placeholder-slate-500 outline-none disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={sendOtp}
                  disabled={loading}
                  className="whitespace-nowrap text-xs font-bold text-[#EC008C] hover:text-[#ff36a2] hover:underline disabled:opacity-50"
                >
                  {otpSent ? "Resend OTP" : "Send OTP"}
                </button>
              </div>
            </div>

            {/* Remember Me */}
            <div className="flex items-center justify-between text-xs text-slate-400">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-700 bg-slate-800 text-[#EC008C] focus:ring-[#EC008C]"
                />
                Remember my number
              </label>
            </div>

            {/* Alerts */}
            {message && (
              <div className="flex items-start gap-2 rounded-xl bg-emerald-500/10 p-3 text-xs font-medium text-emerald-400 ring-1 ring-emerald-500/20">
                <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
                <span>{message}</span>
              </div>
            )}

            {error && (
              <div className="flex flex-col gap-2 rounded-xl bg-red-500/10 p-3 text-xs font-medium text-red-400 ring-1 ring-red-500/20">
                <div className="flex items-start gap-2">
                  <AlertCircle size={16} className="shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
                {error.includes("player") || error.includes("Player") ? (
                  <button
                    type="button"
                    onClick={() => navigate("/login")}
                    className="self-start text-[11px] font-bold text-[#EC008C] underline hover:text-[#ff36a2]"
                  >
                    Click here to open Player Login →
                  </button>
                ) : null}
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#EC008C] to-[#d4007d] py-3 text-xs font-bold text-white shadow-lg shadow-[#EC008C]/20 transition hover:from-[#d4007d] hover:to-[#b00068] active:scale-[0.99] disabled:opacity-50"
            >
              {loading ? (
                "Authenticating..."
              ) : (
                <>
                  Verify & Enter Admin Console <ArrowRight size={14} />
                </>
              )}
            </button>
          </form>

          {/* Cross Link to Player Login */}
          <div className="mt-6 border-t border-slate-800 pt-5 text-center">
            <p className="text-xs text-slate-400">
              Not an auction organizer or admin?
            </p>
            <button
              type="button"
              onClick={() => navigate("/login")}
              className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-bold text-[#8DC63F] hover:underline"
            >
              Go to Player / User Login <ArrowRight size={13} />
            </button>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 py-4 text-center text-[11px] text-slate-500">
        &copy; {new Date().getFullYear()} SportzMitra AuctionPro • Admin Authentication Gateway
      </footer>
    </div>
  );
}

