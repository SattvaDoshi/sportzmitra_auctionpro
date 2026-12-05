import { useEffect, useRef, useState } from "react";
import { Gavel, Users, CalendarDays, MapPin, X, Trophy } from "lucide-react";
import { getImageUrl } from "../../utils/imageUrl";
import { getLiveTheme, getThemeStyle } from "../../utils/liveViewThemes";

/**
 * src/components/live/LiveViewStage.jsx
 *
 * The complete public live-view UI (header, stage, sponsors, completed card,
 * SOLD / UNSOLD celebration). It is purely presentational and themed through
 * CSS variables, so the SAME component renders:
 *   - the real public page         (PublicLiveView.jsx)
 *   - the theme previews           (DashboardThemePage.jsx)
 *
 * Props
 *   themeId              "blue" | "green" | "crimson" | "midnight" | "gold"
 *   data                 { auction:{name,logoUrl,code}, player, currentBid, basePrice,
 *                          leadingTeamName, leadingTeamLogo, stats[], sponsorUrls[], summary }
 *   publicSlug           used for the dashboard links
 *   completed            show the "Auction Completed" card
 *   celebration          { type:"SOLD"|"UNSOLD", player, teamName, teamLogo, amount } | null
 *   onCloseCelebration   close handler for the celebration card
 *   embedded             fit inside a fixed-size parent (miniature previews)
 *   preview              disables links (demo mode)
 *   debugJson            optional object printed at the bottom (?debug=1)
 */

/* ---------------------------------------------------------------------------
   HELPERS
--------------------------------------------------------------------------- */
export function formatAmount(value) {
  return Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 });
}

/* data: / blob: are used as-is, everything else (relative, localhost, Drive links) goes through getImageUrl */
function resolveImage(url) {
  if (!url) return "";
  if (/^(data:|blob:)/i.test(String(url))) return String(url);
  return getImageUrl(url);
}

const GOLD_TEXT =
  "bg-gradient-to-b from-[#fff3a8] via-[#ffc928] to-[#f08a00] bg-clip-text text-transparent";

/* ---------------------------------------------------------------------------
   STYLES (theme classes + display font + animations)
--------------------------------------------------------------------------- */
function LiveViewStyles() {
  return (
    <style>{`
      @import url('https://fonts.googleapis.com/css2?family=Anton&display=swap');
      .aa-display { font-family: 'Anton', 'Archivo Black', ui-sans-serif, system-ui, sans-serif; }

      /* ---- theme classes (colours come from --lv-* variables) ---- */
      .lv-root { background: rgb(var(--lv-bg)); color: #fff; }
      .lv-tint { background: rgb(var(--lv-tint) / 0.5); mix-blend-mode: color; }
      .lv-scrim { background: linear-gradient(to bottom, rgb(var(--lv-bg) / 0.8), rgb(var(--lv-scrim) / 0.4), rgb(var(--lv-bg) / 0.9)); }
      .lv-radial { background: radial-gradient(ellipse at 50% 45%, rgb(var(--lv-glow) / 0.28), transparent 62%); }

      .lv-panel {
        border: 1px solid rgb(var(--lv-accent) / 0.5);
        border-radius: 1rem;
        background: linear-gradient(to bottom right, rgb(var(--lv-panel-a) / 0.9), rgb(var(--lv-panel-b) / 0.95));
        box-shadow: 0 0 44px rgb(var(--lv-glow) / 0.28);
        backdrop-filter: blur(12px);
      }
      .lv-inner {
        border: 1px solid rgb(var(--lv-accent) / 0.4);
        border-radius: 0.75rem;
        background: rgb(var(--lv-inner) / 0.7);
      }
      .lv-photo {
        border: 1px solid rgb(var(--lv-accent) / 0.5);
        background: linear-gradient(to bottom, rgb(var(--lv-photo-a)), rgb(var(--lv-photo-b)), rgb(var(--lv-photo-c)));
        box-shadow: 0 0 40px rgb(var(--lv-glow) / 0.3);
      }
      .lv-photo-tint { background: rgb(var(--lv-photo-c) / 0.4); }
      .lv-pill {
        border: 1px solid rgb(var(--lv-accent) / 0.5);
        background: rgb(var(--lv-inner) / 0.8);
        backdrop-filter: blur(12px);
      }
      .lv-link-pill:hover { border-color: rgb(var(--lv-accent-light)); color: rgb(var(--lv-accent-light)); }
      .lv-chip { background: rgb(var(--lv-strong)); box-shadow: 0 0 16px rgb(var(--lv-strong) / 0.7); }
      .lv-accent-text { color: rgb(var(--lv-accent)); }
      .lv-accent-light-text { color: rgb(var(--lv-accent-light)); }
      .lv-accent-fill { background: rgb(var(--lv-accent) / 0.15); }
      .lv-divider { background: rgb(255 255 255 / 0.25); }
      .lv-border-soft { border-color: rgb(var(--lv-accent) / 0.3); }
      .lv-bid-box {
        border: 1px solid rgb(var(--lv-accent) / 0.4);
        background: rgb(var(--lv-bg) / 0.6);
      }
      .lv-logo-glow { filter: drop-shadow(0 0 18px rgb(var(--lv-accent) / 0.45)); }
      .lv-team-ring {
        border: 2px solid rgb(var(--lv-accent) / 0.7);
        box-shadow: 0 0 20px rgb(var(--lv-accent) / 0.45);
      }
      .lv-spinner { border-color: rgb(var(--lv-accent)); border-top-color: transparent; }
      .lv-btn {
        background: linear-gradient(to right, rgb(var(--lv-btn-a)), rgb(var(--lv-btn-b)));
        box-shadow: 0 10px 15px -3px rgb(var(--lv-btn-a) / 0.3);
      }
      .lv-btn:hover { filter: brightness(1.12); }
      .lv-complete-card {
        border: 1px solid rgb(var(--lv-accent) / 0.4);
        background: linear-gradient(to bottom, rgb(var(--lv-panel-a) / 0.9), rgb(var(--lv-panel-b) / 0.95), rgb(var(--lv-bg) / 0.95));
        box-shadow: 0 0 50px rgb(var(--lv-accent) / 0.25);
        backdrop-filter: blur(24px);
      }
      .lv-complete-glow { background: rgb(var(--lv-accent) / 0.2); }
      .lv-stat-tile {
        border: 1px solid rgb(var(--lv-accent) / 0.3);
        background: rgb(var(--lv-bg) / 0.7);
      }
      .lv-celebrate-bg { background: rgb(var(--lv-bg) / 0.92); }
      .lv-celebrate-card {
        background: linear-gradient(to bottom right, rgb(var(--lv-panel-a)), rgb(var(--lv-bg)));
      }

      /* ---- animations ---- */
      @keyframes aa-pop {
        0%   { transform: scale(0.6); opacity: 0; }
        60%  { transform: scale(1.04); opacity: 1; }
        100% { transform: scale(1); opacity: 1; }
      }
      .aa-pop { animation: aa-pop 0.6s cubic-bezier(0.2, 0.9, 0.3, 1.2) both; }

      @keyframes aa-glow {
        0%, 100% { filter: drop-shadow(0 0 14px rgba(255, 196, 40, 0.45)); }
        50%      { filter: drop-shadow(0 0 34px rgba(255, 196, 40, 0.95)); }
      }
      .aa-glow { animation: aa-glow 1.6s ease-in-out infinite; }

      @media (prefers-reduced-motion: reduce) {
        .aa-pop, .aa-glow { animation: none; }
      }
    `}</style>
  );
}

/* ---------------------------------------------------------------------------
   FIREWORKS + CONFETTI (canvas, sized to its parent)
--------------------------------------------------------------------------- */
function Fireworks({ colors }) {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return undefined;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return undefined;

    const ctx = canvas.getContext("2d");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const palette = colors?.length ? colors : ["#ffd54a", "#ff4d6d", "#38bdf8", "#ffffff"];
    const pick = () => palette[Math.floor(Math.random() * palette.length)];

    let w = 0;
    let h = 0;
    let raf = 0;
    let last = performance.now();
    let nextBurst = 0;
    let sparks = [];
    let bits = [];

    const resize = () => {
      w = canvas.clientWidth || window.innerWidth;
      h = canvas.clientHeight || window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const burst = (x, y) => {
      const color = pick();
      const count = 80;
      for (let i = 0; i < count; i += 1) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.2;
        const speed = 1.5 + Math.random() * 5.5;
        sparks.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 1,
          decay: 0.011 + Math.random() * 0.012,
          size: 2 + Math.random() * 2.2,
          color,
        });
      }
    };

    for (let i = 0; i < 150; i += 1) {
      bits.push({
        x: Math.random() * w,
        y: -Math.random() * h,
        vx: (Math.random() - 0.5) * 2,
        vy: 2 + Math.random() * 3.5,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.3,
        bw: 6 + Math.random() * 7,
        bh: 4 + Math.random() * 7,
        color: pick(),
      });
    }

    const tick = (now) => {
      const dt = Math.min((now - last) / 16.67, 3);
      last = now;
      ctx.clearRect(0, 0, w, h);

      if (now >= nextBurst) {
        burst(w * (0.12 + Math.random() * 0.76), h * (0.1 + Math.random() * 0.45));
        nextBurst = now + 260 + Math.random() * 340;
      }

      /* sparks */
      ctx.globalCompositeOperation = "lighter";
      sparks = sparks.filter((s) => s.life > 0);
      sparks.forEach((s) => {
        s.vy += 0.06 * dt;
        s.vx *= 0.99;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.life -= s.decay * dt;
        ctx.globalAlpha = Math.max(s.life, 0);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fill();
      });

      /* confetti */
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      bits.forEach((b) => {
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.rot += b.vr * dt;
        if (b.y > h + 20) {
          b.y = -20;
          b.x = Math.random() * w;
        }
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.rot);
        ctx.fillStyle = b.color;
        ctx.fillRect(-b.bw / 2, -b.bh / 2, b.bw, b.bh);
        ctx.restore();
      });

      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, [colors]);

  return <canvas ref={ref} className="pointer-events-none absolute inset-0 h-full w-full" />;
}

/* ---------------------------------------------------------------------------
   SMALL COMPONENTS
--------------------------------------------------------------------------- */
function AuctionLogoBox({ url }) {
  const [failed, setFailed] = useState(false);
  const src = resolveImage(url);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const showImg = src && !failed;

  return (
    <div className="flex h-16 min-w-[64px] max-w-[150px] shrink-0 items-center justify-center sm:h-20 sm:max-w-[220px] lg:h-28 lg:max-w-[300px]">
      {showImg ? (
        <img
          src={src}
          alt="Auction Logo"
          draggable="false"
          onError={() => setFailed(true)}
          className="lv-logo-glow max-h-full w-auto max-w-full object-contain"
        />
      ) : (
        <span className="lv-inner flex h-full items-center gap-2 px-3">
          <Gavel className="lv-accent-text h-6 w-6 shrink-0 -rotate-45 lg:h-8 lg:w-8" />
          <span className="whitespace-nowrap text-sm font-semibold text-white sm:text-base lg:text-lg">
            Auction Logo
          </span>
        </span>
      )}
    </div>
  );
}

/* SportzMitra brand logo (frontend/public/sportzmitra-logo.png). Hidden if missing. */
function SportzMitraLogo() {
  const [failed, setFailed] = useState(false);
  if (failed) return null;

  return (
    <img
      src="/sportzmitra-logo.png"
      alt="SportzMitra"
      draggable="false"
      onError={() => setFailed(true)}
      className="lv-logo-glow h-10 w-auto max-w-[200px] object-contain sm:h-12 lg:h-16 lg:max-w-[260px]"
    />
  );
}

/* Player photo: shown exactly as uploaded. Nothing is cropped and there is no empty space:
   the outer frame adjusts automatically to match the photo's own aspect ratio (portrait,
   square, or landscape). Small photos scale up cleanly (up to 2.5x) and huge photos scale
   down to fit maxHeight and column width without cutting any edge. */
function PlayerPhoto({ url, name, maxHeight = "min(72vh, 760px)" }) {
  const photo = resolveImage(url);
  const [failed, setFailed] = useState(false);
  const [naturalSize, setNaturalSize] = useState(null);

  useEffect(() => {
    setFailed(false);
    setNaturalSize(null);
  }, [photo]);

  const showImg = photo && !failed;
  const frameStyle =
    naturalSize && naturalSize.w > 0 && naturalSize.h > 0
      ? {
          width: `min(100%, ${Math.round(naturalSize.w * 2.5)}px, calc(${maxHeight} * ${
            naturalSize.w / naturalSize.h
          }))`,
        }
      : undefined;

  return (
    <div className="flex w-full items-center justify-center">
      {showImg ? (
        <div className="lv-photo max-w-full overflow-hidden rounded-2xl" style={frameStyle}>
          <img
            src={photo}
            alt={name || "Player"}
            draggable="false"
            onLoad={(e) => {
              const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
              if (w > 0 && h > 0) setNaturalSize({ w, h });
            }}
            onError={() => setFailed(true)}
            className={frameStyle ? "block h-auto w-full" : "block h-auto w-auto max-w-full"}
            style={{ maxHeight }}
          />
        </div>
      ) : (
        <div className="lv-photo relative aspect-[4/5] w-full max-w-[380px] overflow-hidden rounded-2xl">
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="aa-display lv-accent-light-text text-8xl opacity-60">
              {String(name || "P").charAt(0).toUpperCase()}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

function TeamLogoCircle({ logoUrl, name, sizeClass = "h-16 w-16 lg:h-20 lg:w-20" }) {
  const [failed, setFailed] = useState(false);
  const src = resolveImage(logoUrl);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  return src && !failed ? (
    <img
      src={src}
      alt={name || "Team"}
      draggable="false"
      onError={() => setFailed(true)}
      className={`lv-team-ring ${sizeClass} shrink-0 rounded-full bg-white object-cover`}
    />
  ) : (
    <span
      className={`lv-team-ring lv-accent-fill ${sizeClass} flex shrink-0 items-center justify-center rounded-full`}
    >
      <Users className="lv-accent-light-text h-1/2 w-1/2" />
    </span>
  );
}

function LeadingTeamBadge({ name, logoUrl }) {
  return (
    <div className="flex w-full min-w-0 flex-col items-center justify-center gap-2 text-center">
      <TeamLogoCircle logoUrl={logoUrl} name={name} />
      <span className="aa-display max-w-full break-words text-2xl uppercase leading-none text-white sm:text-3xl">
        {name || "Awaiting Bids"}
      </span>
    </div>
  );
}

/* Player name: serial prefix, then the name, then jersey number. */
function PlayerName({ name, serial, jersey, className = "", as: Tag = "div" }) {
  const words = String(name || "Waiting for player...").split(" ").filter(Boolean);
  const first = words[0];
  const rest = words.slice(1).join(" ");
  const hasSerial = serial !== undefined && serial !== null && serial !== "";

  return (
    <Tag
      className={`aa-display max-w-full break-words uppercase leading-[0.95] tracking-tight text-white ${className}`}
    >
      {hasSerial ? <span className="lv-accent-text mr-[0.25em]">{serial} -</span> : null}
      {first}
      {rest ? <span className="ml-[0.25em] text-white">{rest}</span> : null}
      {jersey ? <span className="lv-accent-text ml-3">{jersey}</span> : null}
    </Tag>
  );
}

function RoleLine({ role, category, roleClass = "text-xl sm:text-3xl" }) {
  if (!role && !category) return null;
  return (
    <div className="mt-2 flex flex-wrap items-center justify-center gap-3 md:justify-start">
      {role && <span className={`aa-display uppercase tracking-wide text-white ${roleClass}`}>{role}</span>}
      {category && (
        <span className="lv-chip inline-flex min-h-[2rem] min-w-[2rem] items-center justify-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-black uppercase leading-none text-white sm:text-sm">
          {category}
        </span>
      )}
    </div>
  );
}

function InfoBox({ icon: Icon, label, value, className = "" }) {
  return (
    <div className={`lv-inner flex min-w-0 items-center gap-2 px-2.5 py-2 sm:gap-3 sm:px-4 sm:py-2.5 ${className}`}>
      <Icon className="lv-accent-text h-5 w-5 shrink-0 sm:h-8 sm:w-8" />
      <div className="min-w-0 text-left">
        <div className="text-[9px] font-bold uppercase leading-none tracking-[0.2em] text-white/70 sm:text-xs">
          {label}
        </div>
        <div className="aa-display mt-1 truncate text-base uppercase leading-tight text-white sm:text-2xl">
          {value}
        </div>
      </div>
    </div>
  );
}

function StatBox({ label, value }) {
  const text = String(value ?? "-");
  const isLong = text.length > 5;

  return (
    <div className="lv-inner flex min-w-0 flex-col items-center justify-center gap-1.5 px-1.5 py-3 sm:py-4">
      <span className="text-center text-[10px] font-black uppercase leading-tight tracking-wider text-white/85 sm:text-xs">
        {label}
      </span>
      <span
        className={`aa-display max-w-full break-words text-center leading-none text-white ${
          isLong ? "text-xl sm:text-2xl" : "text-3xl sm:text-4xl"
        }`}
      >
        {text}
      </span>
    </div>
  );
}

function SponsorLogo({ url }) {
  const [failed, setFailed] = useState(false);
  const src = url ? resolveImage(url) : "";

  return (
    <div className="flex items-center justify-center">
      {src && !failed ? (
        <img
          src={src}
          alt="Sponsor"
          draggable="false"
          onError={() => setFailed(true)}
          className="h-12 w-auto max-w-[200px] object-contain drop-shadow-[0_0_10px_rgba(255,255,255,0.25)] sm:h-16 sm:max-w-[260px] lg:h-20 lg:max-w-[320px]"
        />
      ) : (
        <div className="flex items-center gap-2">
          <span
            className="h-8 w-8 shrink-0 rounded-full border-[6px] sm:h-10 sm:w-10"
            style={{ borderColor: "rgb(var(--lv-accent))" }}
          />
          <span className="text-base font-extrabold uppercase tracking-wide text-white sm:text-xl">
            Brand Logo
          </span>
        </div>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------------------
   SOLD / UNSOLD CELEBRATION
--------------------------------------------------------------------------- */
export function CelebrationOverlay({ celebration, onClose, embedded = false, fireworkColors }) {
  if (!celebration) return null;

  const isSold = celebration.type === "SOLD";
  const p = celebration.player || {};

  return (
    <div
      onClick={() => {
        if (onClose) onClose();
      }}
      className={`lv-celebrate-bg flex items-start justify-center overflow-y-auto p-3 backdrop-blur-md sm:p-6 md:items-center ${
        embedded ? "absolute inset-0 z-[60]" : "fixed inset-0 z-[9999]"
      }`}
    >
      {isSold && <Fireworks colors={fireworkColors} />}

      <div
        onClick={(e) => e.stopPropagation()}
        className={`aa-pop lv-celebrate-card relative z-10 my-auto grid w-full max-w-6xl overflow-hidden rounded-3xl border-2 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] ${
          isSold
            ? "border-amber-300/70 shadow-[0_0_80px_rgba(255,196,40,0.35)]"
            : "border-rose-400/60 shadow-[0_0_80px_rgba(244,63,94,0.3)]"
        }`}
      >
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close popup"
            className="absolute right-3 top-3 z-30 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-black/60 text-white/85 shadow-2xl backdrop-blur-md transition-all hover:scale-110 hover:border-white/70 hover:bg-black/90 hover:text-white active:scale-95 sm:right-5 sm:top-5 sm:h-12 sm:w-12"
          >
            <X className="h-5 w-5 sm:h-6 sm:w-6" />
          </button>
        )}

        {/* Photo */}
        <div className="flex items-center justify-center p-3 md:p-5">
          <PlayerPhoto
            url={p.photo_url}
            name={p.player_name}
            maxHeight={embedded ? "520px" : "min(70vh, 640px)"}
          />
        </div>

        {/* Details */}
        <div className="flex min-w-0 flex-col items-center justify-center gap-3 px-4 pb-6 pt-1 text-center sm:gap-4 md:items-start md:p-8 md:pl-2 md:text-left">
          <div
            className={`aa-display aa-glow text-[clamp(56px,11vw,132px)] uppercase leading-none ${
              isSold ? GOLD_TEXT : "bg-gradient-to-b from-[#ffb3c1] to-[#f43f5e] bg-clip-text text-transparent"
            }`}
          >
            {isSold ? "Sold!" : "Unsold"}
          </div>

          <div className="flex flex-col items-center md:items-start">
            <PlayerName
              name={p?.player_name}
              serial={p?.serial_number}
              jersey={p?.jersey_number}
              className="text-[clamp(34px,5vw,80px)]"
            />
            <RoleLine role={p?.player_role} category={p?.category} roleClass="text-xl sm:text-3xl" />
          </div>

          <div className="grid w-full grid-cols-2 gap-2 sm:gap-3">
            <InfoBox icon={CalendarDays} label="Age" value={p.age || "-"} />
            <InfoBox icon={MapPin} label="Area" value={p.area || "-"} />
          </div>

          {isSold && (
            <div className="lv-inner w-full !border-amber-300/50 p-4">
              <div className="text-xs font-black uppercase tracking-[0.25em] text-white/80 sm:text-sm">
                Sold Price
              </div>
              <div
                className={`aa-display mt-1 text-[clamp(44px,8vw,96px)] leading-none [filter:drop-shadow(0_0_20px_rgba(255,190,40,0.5))] ${GOLD_TEXT}`}
              >
                {formatAmount(celebration.amount)}
              </div>

              <div className="lv-border-soft mt-4 flex items-center justify-center gap-4 border-t pt-4 md:justify-start">
                <TeamLogoCircle
                  logoUrl={celebration.teamLogo}
                  name={celebration.teamName}
                  sizeClass="h-14 w-14 sm:h-20 sm:w-20"
                />
                <div className="min-w-0 text-left">
                  <div className="text-[10px] font-bold uppercase tracking-[0.25em] text-white/70 sm:text-xs">
                    Sold To
                  </div>
                  <div className="aa-display break-words text-2xl uppercase leading-tight text-white sm:text-4xl">
                    {celebration.teamName || "Team"}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------------------
   THE STAGE
--------------------------------------------------------------------------- */
export default function LiveViewStage({
  themeId = "blue",
  data,
  publicSlug = "",
  completed = false,
  celebration = null,
  onCloseCelebration,
  embedded = false,
  preview = false,
  debugJson = null,
}) {
  const theme = getLiveTheme(themeId);
  const {
    auction = {},
    player = {},
    currentBid = 0,
    basePrice = 0,
    leadingTeamName = "",
    leadingTeamLogo = "",
    stats = [],
    sponsorUrls = [],
    summary = {},
  } = data || {};

  const auctionName = String(auction.name || "Auction").trim();
  const statCols = Math.max(1, Math.min(stats.length, 6));

  const linkProps = (href) => ({
    href: preview ? "#" : href,
    target: preview ? undefined : "_blank",
    rel: preview ? undefined : "noopener noreferrer",
    onClick: preview ? (e) => e.preventDefault() : undefined,
  });

  return (
    <div
      className={`lv-root relative flex w-full flex-col font-sans text-white ${
        embedded ? "h-full overflow-hidden" : "min-h-[100svh] overflow-x-hidden"
      }`}
      style={getThemeStyle(theme.id)}
    >
      <LiveViewStyles />

      {celebration && (
        <CelebrationOverlay
          celebration={celebration}
          onClose={onCloseCelebration}
          embedded={embedded}
          fireworkColors={theme.fireworks}
        />
      )}

      <section
        className={`relative isolate flex w-full flex-1 flex-col overflow-hidden ${
          embedded ? "h-full" : "min-h-[100svh]"
        }`}
        style={{ background: "rgb(var(--lv-bg))" }}
      >
        {/* Background: stadium image + theme tint + scrims */}
        <div className="pointer-events-none absolute inset-0 -z-20 bg-[url('/publicView-bg.png')] bg-cover bg-center bg-no-repeat opacity-60" />
        <div className="lv-tint pointer-events-none absolute inset-0 -z-10" />
        <div className="lv-scrim pointer-events-none absolute inset-0 -z-10" />
        <div className="lv-radial pointer-events-none absolute inset-0 -z-10" />

        <div className="relative mx-auto flex w-full max-w-[1700px] flex-1 flex-col gap-4 px-4 py-4 md:gap-5 md:px-8 md:py-6">
          {/* =================== HEADER =================== */}
          <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-5">
              <AuctionLogoBox url={auction.logoUrl} />
              <span className="lv-divider h-12 w-px shrink-0 lg:h-16" />
              <h1 className="aa-display min-w-0 break-words text-[clamp(24px,5.2vw,64px)] uppercase leading-[1] tracking-tight text-white">
                {auctionName}
              </h1>
            </div>

            <div className="flex w-full flex-col items-start gap-2 sm:w-auto sm:items-end">
              <SportzMitraLogo />
              <div className="hidden text-xs font-bold uppercase tracking-[0.35em] text-white/75 md:block">
                Players &middot; Passion &middot; Bigger Dreams
              </div>
              <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                <a
                  {...linkProps(`/live/${publicSlug}/dashboard`)}
                  className="lv-pill lv-link-pill inline-flex items-center rounded-full px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-white transition-colors sm:px-4 sm:text-xs"
                >
                  Dashboard
                </a>
                <span className="lv-pill inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-white sm:px-4 sm:text-xs">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-red-500" />
                  </span>
                  Live View
                </span>
                <span className="lv-pill inline-flex max-w-[180px] items-center rounded-full px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-white/90 sm:max-w-none sm:px-4 sm:text-xs">
                  <span className="truncate">#{auction.code || publicSlug}</span>
                </span>
              </div>
            </div>
          </header>

          {/* =================== MAIN STAGE =================== */}
          <main className="flex flex-1 flex-col justify-center">
            {completed ? (
              <div className="lv-complete-card relative mx-auto flex w-full max-w-4xl flex-col items-center justify-center rounded-3xl p-6 text-center sm:p-10 md:p-12">
                <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-3xl">
                  <div className="lv-complete-glow absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full blur-3xl" />
                  <div className="absolute -bottom-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-amber-500/15 blur-3xl" />
                </div>

                <div className="relative flex flex-col items-center">
                  <div className="mb-4 inline-flex items-center justify-center rounded-2xl border border-amber-400/40 bg-amber-400/10 p-4 text-amber-400 shadow-[0_0_30px_rgba(251,191,36,0.3)]">
                    <Trophy className="h-12 w-12 animate-pulse sm:h-16 sm:w-16" />
                  </div>

                  <div className="lv-pill lv-accent-text inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-black uppercase tracking-[0.25em]">
                    Official Announcement
                  </div>

                  <h2 className="aa-display mt-4 text-[clamp(44px,7vw,92px)] uppercase leading-none tracking-tight text-white drop-shadow-[0_0_24px_rgba(255,255,255,0.25)]">
                    <span className="bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-400 bg-clip-text text-transparent">
                      Auction Completed
                    </span>
                  </h2>

                  <p className="mt-3 max-w-xl text-sm font-semibold uppercase tracking-widest text-white/80 sm:text-base">
                    All players have been auctioned &bull; Pending queue cleared
                  </p>

                  <div className="mt-8 grid w-full max-w-2xl grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
                    <div className="lv-stat-tile rounded-2xl p-3.5 sm:p-4">
                      <div className="lv-accent-light-text text-[10px] font-black uppercase tracking-widest sm:text-xs">
                        Total Players
                      </div>
                      <div className="aa-display mt-1 text-2xl text-white sm:text-3xl">{summary.total ?? 0}</div>
                    </div>

                    <div className="rounded-2xl border border-emerald-400/30 bg-black/40 p-3.5 sm:p-4">
                      <div className="text-[10px] font-black uppercase tracking-widest text-emerald-400 sm:text-xs">
                        Players Sold
                      </div>
                      <div className="aa-display mt-1 text-2xl text-emerald-400 sm:text-3xl">{summary.sold ?? 0}</div>
                    </div>

                    <div className="rounded-2xl border border-rose-400/30 bg-black/40 p-3.5 sm:p-4">
                      <div className="text-[10px] font-black uppercase tracking-widest text-rose-400 sm:text-xs">
                        Unsold
                      </div>
                      <div className="aa-display mt-1 text-2xl text-rose-400 sm:text-3xl">{summary.unsold ?? 0}</div>
                    </div>

                    <div className="rounded-2xl border border-amber-400/30 bg-black/40 p-3.5 sm:p-4">
                      <div className="text-[10px] font-black uppercase tracking-widest text-amber-300 sm:text-xs">
                        Teams
                      </div>
                      <div className="aa-display mt-1 text-2xl text-amber-300 sm:text-3xl">{summary.teams ?? 0}</div>
                    </div>
                  </div>

                  <div className="mt-8">
                    <a
                      {...linkProps(`/live/${publicSlug}/dashboard`)}
                      className="lv-btn inline-flex items-center gap-2 rounded-xl px-6 py-3 text-xs font-black uppercase tracking-widest text-white transition sm:text-sm"
                    >
                      View Full Rosters &amp; Results
                    </a>
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] md:gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
                {/* PHOTO */}
                <div className="relative flex w-full min-w-0 items-center justify-center">
                  <PlayerPhoto
                    url={player.photo_url}
                    name={player.player_name}
                    maxHeight={embedded ? "560px" : "min(72vh, 760px)"}
                  />
                </div>

                {/* DETAILS PANEL */}
                <div className="lv-panel flex min-w-0 flex-col justify-center gap-3 p-3 sm:gap-4 sm:p-5">
                  <div className="flex flex-col items-center text-center md:items-start md:text-left">
                    <PlayerName
                      as="h2"
                      name={player.player_name}
                      serial={player.serial_number}
                      jersey={player.jersey_number}
                      className="text-[clamp(40px,5.4vw,96px)]"
                    />
                    <RoleLine role={player.player_role} category={player.category} />
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:gap-3">
                    <InfoBox icon={CalendarDays} label="Age" value={player.age || "-"} />
                    <InfoBox icon={MapPin} label="Area" value={player.area || "-"} />
                  </div>

                  {/* Current bid + leading team */}
                  <div className="lv-inner grid gap-4 p-3 sm:p-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:items-center">
                    <div className="flex min-w-0 flex-col items-center text-center">
                      <div className="text-xs font-black uppercase tracking-[0.2em] text-white sm:text-sm">
                        Current Bid
                      </div>
                      <div
                        className={`aa-display mt-1 max-w-full text-[clamp(44px,12vw,76px)] leading-none [filter:drop-shadow(0_0_18px_rgba(255,190,40,0.45))] lg:text-[clamp(40px,4.6vw,80px)] ${GOLD_TEXT}`}
                      >
                        {formatAmount(currentBid)}
                      </div>
                      <div className="lv-bid-box mt-3 flex w-full max-w-[420px] items-center justify-center gap-3 rounded-lg px-3 py-1.5">
                        <span className="text-[10px] font-black uppercase tracking-[0.2em] text-white/80 sm:text-xs">
                          Base Price
                        </span>
                        <span className="aa-display text-xl leading-tight text-white sm:text-2xl">
                          {formatAmount(basePrice)}
                        </span>
                      </div>
                    </div>

                    <div className="lv-border-soft flex min-w-0 items-center justify-center border-t pt-4 lg:border-l lg:border-t-0 lg:pl-4 lg:pt-0">
                      <LeadingTeamBadge name={leadingTeamName} logoUrl={leadingTeamLogo} />
                    </div>
                  </div>

                  {/* Player stats */}
                  {stats.length > 0 && (
                    <div
                      className="grid grid-cols-3 gap-2 sm:gap-3 lg:[grid-template-columns:repeat(var(--cols),minmax(0,1fr))]"
                      style={{ "--cols": statCols }}
                    >
                      {stats.map((stat, i) => (
                        <StatBox key={`${stat.label}-${i}`} label={stat.label} value={stat.value} />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </main>

          {debugJson && (
            <pre className="max-h-64 overflow-auto rounded-xl border border-amber-300/50 bg-black/80 p-3 text-[11px] leading-snug text-amber-200">
              {JSON.stringify(debugJson, null, 2)}
            </pre>
          )}

          {/* =================== SPONSORS =================== */}
          <div className="relative z-10 flex flex-col items-center gap-2 pb-1">
            <div className="flex w-full max-w-md items-center gap-3 text-[10px] font-bold uppercase tracking-[0.3em] text-white/70">
              <span className="lv-divider h-px flex-1" />
              Sponsored by
              <span className="lv-divider h-px flex-1" />
            </div>
            <div className="flex max-w-full flex-wrap items-center justify-center gap-x-8 gap-y-4 sm:gap-x-12">
              {sponsorUrls.length > 0 ? (
                sponsorUrls.map((url, i) => <SponsorLogo key={i} url={url} />)
              ) : (
                <SponsorLogo url="" />
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}