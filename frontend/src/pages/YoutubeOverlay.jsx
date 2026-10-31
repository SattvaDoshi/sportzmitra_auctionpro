import React, { useEffect, useMemo, useState, useCallback, useRef } from "react";
import { useParams } from "react-router-dom";
import api from "../api/api";
import socket from "../utils/socket";
import { Shield, Gavel } from "lucide-react";
import { getImageUrl } from "../utils/imageUrl";
import { computeTeamMetrics } from "../components/TeamOverviewCard";

const TEAM_ROTATE_MS = 5000; // how long each team stays on screen when nobody is leading

const DEFAULT_PHOTO =
  "https://images.unsplash.com/photo-1607627000458-210e8d2bdb1d?w=200&h=200&fit=crop&crop=faces";

function formatAmount(value) {
  return Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 });
}

function buildPlayer(src) {
  if (!src) return null;
  return {
    id: src.current_player_id ?? src.id,
    serial_number: src.serial_number,
    name: src.player_name || src.name || "Player",
    category: src.category || "Uncategorized",
    role: src.player_role || src.role || src.batting_style || "N/A",
    basePrice: src.base_price || src.basePrice || 0,
    currentBid: src.current_bid || src.currentBid || src.base_price || 0,
    photo: getImageUrl(src.photo_url || src.photo) || DEFAULT_PHOTO,
  };
}

/* The desktop bar is designed on a 2140 x 300 canvas.
   `u(n)` converts a canvas unit into cqw (1% of the bar width) so everything
   (shape, photo, text) scales together at any size. */
const W = 2140;
const H = 300;
const u = (n) => `${((n / W) * 100).toFixed(4)}cqw`;

/* Largest font (canvas units) at which the bid still fits the 360-unit wide bid area. */
function bidFontSize(value) {
  const text = formatAmount(value);
  let em = 0;
  for (const ch of text) em += /\d/.test(ch) ? 0.62 : 0.3;
  return Math.max(60, Math.min(130, 360 / em));
}

function playerNameFontSize(name) {
  const len = Math.max(String(name || "").length, 1);
  return Math.max(26, Math.min(58, 700 / (len * 0.66)));
}

function teamNameFontSize(name) {
  const len = Math.max(String(name || "").length, 1);
  return Math.max(22, Math.min(40, 380 / (len * 0.68)));
}

function statFontSize(value, maxWidth, max = 46, min = 24) {
  const text = formatAmount(value);
  let em = 0;
  for (const ch of text) em += /\d/.test(ch) ? 0.62 : 0.3;
  return Math.max(min, Math.min(max, maxWidth / em));
}

const C = {
  pink: "#ec008c",
  pinkLine: "#f0387f",
  green: "#15a34a",
  greenText: "#15803d",
  amber: "#e97f0c",
  navy: "#0f1f3d",
};

/* ---------- Small building blocks ---------- */

function SafeImg({ src, fallback = DEFAULT_PHOTO, alt = "", className = "", style }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  return (
    <img
      src={failed ? fallback : src || fallback}
      alt={alt}
      onError={() => setFailed(true)}
      className={className}
      style={style}
    />
  );
}

function TeamBadge({ team, size, className = "" }) {
  const [failed, setFailed] = useState(false);
  const url = team?.logo_url ? getImageUrl(team.logo_url) : null;
  useEffect(() => setFailed(false), [url]);
  const showImg = url && !failed;
  return (
    <span
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-white ${className}`}
      style={size ? { width: size, height: size } : undefined}
    >
      {showImg ? (
        <img src={url} alt="" onError={() => setFailed(true)} className="h-full w-full object-cover" />
      ) : (
        <Shield className="h-1/2 w-1/2 text-[#16a34a]" strokeWidth={2.2} />
      )}
    </span>
  );
}

function Abs({ x, y, children, style, className = "" }) {
  return (
    <div className={`absolute leading-none ${className}`} style={{ left: u(x), top: u(y), ...style }}>
      {children}
    </div>
  );
}

function TeamStat({ x, y, label, value, color, icon, maxWidth = 225 }) {
  return (
    <Abs x={x} y={y}>
      <p
        className="flex items-center font-extrabold uppercase text-slate-500"
        style={{ fontSize: u(23), letterSpacing: "0.02em", gap: u(8) }}
      >
        {icon}
        {label}
      </p>
      <p
        className="whitespace-nowrap font-black tabular-nums"
        style={{ fontSize: u(statFontSize(value, maxWidth)), marginTop: u(8), color }}
      >
        {formatAmount(value)}
      </p>
    </Abs>
  );
}

function Dots({ count, active }) {
  if (count < 2) return null;
  return (
    <div className="flex items-center" style={{ gap: u(7) }}>
      {Array.from({ length: Math.min(count, 8) }).map((_, i) => (
        <span
          key={i}
          className="rounded-full transition-all duration-300"
          style={{
            height: u(8),
            width: i === active % 8 ? u(24) : u(8),
            backgroundColor: i === active % 8 ? "#15803d" : "rgba(21,128,61,0.3)",
          }}
        />
      ))}
    </div>
  );
}

/* ---------- Background shapes (pink + green segments) ---------- */

const PINK_PATH =
  "M110 3 L1455 3 Q1472 3 1478 16 L1588 281 Q1595 297 1575 297 L110 297 C40 297 3 245 3 190 C3 105 50 3 110 3 Z";
const GREEN_PATH =
  "M1468 4 L2040 3 C2090 3 2115 36 2125 78 L2137 215 C2140 270 2110 297 2055 297 L1590 297 Z";

function BarBackground() {
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="absolute inset-0 h-full w-full"
      style={{ overflow: "visible" }}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="yo-pink" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fde4ee" />
          <stop offset="0.5" stopColor="#fff2f7" />
          <stop offset="1" stopColor="#fbc9de" />
        </linearGradient>
        <linearGradient id="yo-green" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e6fbef" />
          <stop offset="0.55" stopColor="#f4fff8" />
          <stop offset="1" stopColor="#c9f2da" />
        </linearGradient>
        <clipPath id="yo-clip-pink">
          <path d={PINK_PATH} />
        </clipPath>
        <clipPath id="yo-clip-green">
          <path d={GREEN_PATH} />
        </clipPath>
      </defs>

      {/* Pink segment */}
      <path d={PINK_PATH} fill="url(#yo-pink)" />
      <g clipPath="url(#yo-clip-pink)">
        <path d="M0 210 C300 100 560 100 900 190 S1400 275 1600 160 L1600 300 L0 300 Z" fill="#ffffff" opacity="0.28" />
        <path d="M600 288 C900 240 1200 243 1500 288 L1500 300 L600 300 Z" fill="#ec008c" opacity="0.12" />
        <path d="M0 50 C250 17 450 33 700 12 L700 0 L0 0 Z" fill="#ffffff" opacity="0.5" />
      </g>
      <path d={PINK_PATH} fill="none" stroke={C.pinkLine} strokeWidth="6" strokeLinejoin="round" />

      {/* Green segment */}
      <path d={GREEN_PATH} fill="url(#yo-green)" />
      <g clipPath="url(#yo-clip-green)">
        <path d="M1500 275 C1750 215 1950 275 2140 210 L2140 300 L1500 300 Z" fill="#22c55e" opacity="0.18" />
      </g>
      <path d={GREEN_PATH} fill="none" stroke={C.green} strokeWidth="6" strokeLinejoin="round" />
    </svg>
  );
}

/* ---------- Cracker / Fireworks Particle Canvas (Small subtle celebration) ---------- */
function OverlayCrackers() {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return undefined;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return undefined;

    const ctx = canvas.getContext("2d");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const colors = ["#ffd54a", "#ff4d6d", "#38bdf8", "#34d399", "#ffffff", "#ff9f1c"];
    const pick = () => colors[Math.floor(Math.random() * colors.length)];

    let w = 0;
    let h = 0;
    let raf = 0;
    let last = performance.now();
    let sparks = [];
    let bits = [];

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      w = rect.width || canvas.parentElement?.clientWidth || 2140;
      h = rect.height || canvas.parentElement?.clientHeight || 300;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const burst = (x, y, count = 35) => {
      const color = pick();
      for (let i = 0; i < count; i += 1) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.2;
        const speed = 1.0 + Math.random() * 4.0;
        sparks.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 1,
          decay: 0.02 + Math.random() * 0.02,
          size: 2.0 + Math.random() * 2.0,
          color,
        });
      }
    };

    // 2 small gentle bursts (one over middle, one near team)
    burst(w * 0.58, h * 0.45, 36);
    burst(w * 0.82, h * 0.38, 32);

    // 25 small confetti bits
    for (let i = 0; i < 25; i += 1) {
      bits.push({
        x: Math.random() * w,
        y: -Math.random() * (h * 0.5),
        vx: (Math.random() - 0.5) * 1.5,
        vy: 1.2 + Math.random() * 2.2,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.2,
        bw: 4 + Math.random() * 5,
        bh: 3 + Math.random() * 4,
        color: pick(),
      });
    }

    const tick = (now) => {
      const dt = Math.min((now - last) / 16.67, 3);
      last = now;
      ctx.clearRect(0, 0, w, h);

      /* sparks */
      ctx.globalCompositeOperation = "lighter";
      sparks = sparks.filter((s) => s.life > 0);
      sparks.forEach((s) => {
        s.vy += 0.05 * dt;
        s.vx *= 0.98;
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
      ctx.globalAlpha = 0.9;
      bits.forEach((b) => {
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.rot += b.vr * dt;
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
  }, []);

  return <canvas ref={ref} className="pointer-events-none absolute inset-0 z-30 h-full w-full rounded-[42px] overflow-hidden" />;
}

/* ---------- Desktop / tablet bar (Normal Bidding Display) ---------- */

function DesktopBar({ player, displayTeam, count, index, showDots }) {
  const teamName = displayTeam?.team?.team_name || displayTeam?.team?.name || "Team";
  const m = displayTeam?.metrics;

  return (
    <div
      className="relative hidden w-full md:block"
      style={{ containerType: "inline-size", aspectRatio: `${W} / ${H}`, filter: "drop-shadow(0 14px 18px rgba(236,0,140,0.18))" }}
    >
      <BarBackground />

      <div className="absolute inset-0">
        {/* Brand logo */}
        <Abs x={985} y={252} style={{ width: u(170), display: "flex", justifyContent: "center" }}>
          <img
            src="/sportzmitra-logo-transparent.png"
            alt="SportzMitra"
            className="object-contain"
            style={{ width: u(170) }}
          />
        </Abs>

        {/* Player photo */}
        <div
          className="absolute overflow-hidden bg-white"
          style={{
            left: u(55),
            top: u(25),
            width: u(250),
            height: u(250),
            borderRadius: u(36),
            border: `${u(6)} solid #fff`,
            boxShadow: "0 6px 18px rgba(0,0,0,0.18)",
          }}
        >
          <SafeImg src={player.photo} alt={player.name} className="h-full w-full object-cover object-top" />
        </div>

        {/* Name + pills + base price */}
        <Abs x={340} y={28} className="flex items-center" style={{ width: u(720), height: u(80) }}>
          <p
            className="font-black uppercase"
            style={{
              fontSize: u(playerNameFontSize(player.name)),
              color: C.navy,
              lineHeight: 1.05,
              wordBreak: "break-word",
            }}
            title={player.name}
          >
            {player.name}
          </p>
        </Abs>
        <Abs x={340} y={116} className="flex items-center" style={{ gap: u(16) }}>
          <span
            className="rounded-full font-extrabold"
            style={{ fontSize: u(25), padding: `${u(10)} ${u(24)}`, background: "#ffc4da", color: "#e0006c", lineHeight: 1 }}
          >
            {player.category}
          </span>
          <span
            className="rounded-full font-extrabold"
            style={{ fontSize: u(25), padding: `${u(10)} ${u(24)}`, background: "#ccf3dc", color: C.greenText, lineHeight: 1 }}
          >
            {player.role}
          </span>
        </Abs>
        <Abs x={340} y={188}>
          <p className="font-extrabold uppercase text-slate-500" style={{ fontSize: u(22), letterSpacing: "0.02em" }}>
            Base Price
          </p>
          <p className="font-black tabular-nums text-slate-600" style={{ fontSize: u(44), marginTop: u(8) }}>
            {formatAmount(player.basePrice)}
          </p>
        </Abs>

        {/* Middle divider */}
        <div
          className="absolute"
          style={{ left: u(1086), top: u(55), width: 1.5, height: u(190), background: "rgba(100,116,139,0.35)" }}
        />

        {/* Current bid (Normal auction view) */}
        <Abs x={1104} y={0} className="flex flex-col items-center justify-center" style={{ width: u(366), height: u(H) }}>
          <p className="font-black uppercase" style={{ fontSize: u(30), letterSpacing: "0.02em", color: C.green }}>
            Current Bid
          </p>
          <p
            className="whitespace-nowrap font-black tabular-nums"
            style={{ fontSize: u(bidFontSize(player.currentBid)), marginTop: u(6), color: C.green, lineHeight: 1 }}
          >
            {formatAmount(player.currentBid)}
          </p>
        </Abs>

        {/* Team segment */}
        {displayTeam && (
          <div key={displayTeam.team.id ?? index} className="overlay-slide absolute inset-0">
            <Abs x={1577} y={16}>
              <TeamBadge team={displayTeam.team} size={u(76)} className="shadow-md" />
            </Abs>
            <Abs x={1670} y={16} className="flex items-center" style={{ width: u(390), height: u(76) }}>
              <p
                className="font-black italic uppercase"
                style={{ fontSize: u(teamNameFontSize(teamName)), color: C.navy, lineHeight: 1.05 }}
              >
                {teamName}
              </p>
            </Abs>

            <TeamStat x={1605} y={104} label="Purse" value={m?.totalPurse ?? 0} color={C.pink} maxWidth={235} />
            <TeamStat x={1890} y={104} label="Spent" value={m?.spent ?? 0} color={C.amber} maxWidth={220} />
            <TeamStat x={1605} y={190} label="Balance" value={m?.balance ?? 0} color={C.green} maxWidth={235} />
            <TeamStat
              x={1890}
              y={190}
              label="Max Bid"
              value={m?.maxBid ?? 0}
              color={C.pink}
              maxWidth={220}
              icon={<Gavel style={{ width: u(26), height: u(26) }} className="shrink-0" />}
            />
            {/* vertical green divider */}
            <div
              className="absolute"
              style={{ left: u(1862), top: u(112), width: 1.5, height: u(140), background: "rgba(22,163,74,0.35)" }}
            />
            {showDots && (
              <Abs x={1800} y={283}>
                <Dots count={count} active={index} />
              </Abs>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- Desktop Celebration Card (Shown briefly for ~2.5s on SOLD) ---------- */
function DesktopCelebrationCard({ celebration }) {
  if (!celebration) return null;
  const p = celebration.player || {};
  const teamName = celebration.teamName || "Team";

  return (
    <div
      className="overlay-slide pointer-events-none absolute inset-0 z-40"
      style={{
        containerType: "inline-size",
        aspectRatio: `${W} / ${H}`,
        filter: "drop-shadow(0 14px 22px rgba(236,0,140,0.25))",
      }}
    >
      <BarBackground />
      <OverlayCrackers />

      <div className="absolute inset-0">
        {/* Brand logo at bottom center */}
        <Abs x={985} y={252} style={{ width: u(170), display: "flex", justifyContent: "center" }}>
          <img
            src="/sportzmitra-logo-transparent.png"
            alt="SportzMitra"
            className="object-contain"
            style={{ width: u(170) }}
          />
        </Abs>

        {/* Big Player Photo */}
        <div
          className="absolute overflow-hidden bg-white"
          style={{
            left: u(55),
            top: u(25),
            width: u(250),
            height: u(250),
            borderRadius: u(36),
            border: `${u(6)} solid #fff`,
            boxShadow: "0 8px 24px rgba(236,0,140,0.22), 0 4px 10px rgba(0,0,0,0.12)",
          }}
        >
          <SafeImg src={p.photo} alt={p.name} className="h-full w-full object-cover object-top" />
        </div>

        {/* Big Player Name + Category / Role Pills + Base Price */}
        <Abs x={340} y={28} className="flex items-center" style={{ width: u(720), height: u(80) }}>
          <p
            className="font-black uppercase"
            style={{
              fontSize: u(playerNameFontSize(p.name)),
              color: C.navy,
              lineHeight: 1.05,
              wordBreak: "break-word",
            }}
            title={p.name}
          >
            {p.name}
          </p>
        </Abs>
        <Abs x={340} y={116} className="flex items-center" style={{ gap: u(16) }}>
          {p.category && (
            <span
              className="rounded-full font-extrabold"
              style={{ fontSize: u(25), padding: `${u(10)} ${u(24)}`, background: "#ffc4da", color: "#e0006c", lineHeight: 1 }}
            >
              {p.category}
            </span>
          )}
          {p.role && p.role !== "N/A" && (
            <span
              className="rounded-full font-extrabold"
              style={{ fontSize: u(25), padding: `${u(10)} ${u(24)}`, background: "#ccf3dc", color: C.greenText, lineHeight: 1 }}
            >
              {p.role}
            </span>
          )}
        </Abs>
        <Abs x={340} y={188}>
          <p className="font-extrabold uppercase text-slate-500" style={{ fontSize: u(22), letterSpacing: "0.02em" }}>
            Base Price
          </p>
          <p className="font-black tabular-nums text-slate-600" style={{ fontSize: u(44), marginTop: u(8) }}>
            {formatAmount(p.basePrice)}
          </p>
        </Abs>

        {/* Middle divider */}
        <div
          className="absolute"
          style={{ left: u(1086), top: u(55), width: 1.5, height: u(190), background: "rgba(100,116,139,0.35)" }}
        />

        {/* Center: BIG SOLD! + BIG VALUE (AMOUNT) */}
        <Abs x={1104} y={0} className="flex flex-col items-center justify-center" style={{ width: u(366), height: u(H) }}>
          <div className="flex items-center gap-1.5 font-black uppercase tracking-wider" style={{ fontSize: u(36), color: "#e0006c" }}>
            <span>🎉</span>
            <span>SOLD!</span>
            <span>🎉</span>
          </div>
          <p
            className="whitespace-nowrap font-black tabular-nums"
            style={{ fontSize: u(bidFontSize(celebration.amount)), marginTop: u(6), color: C.green, lineHeight: 1 }}
          >
            {formatAmount(celebration.amount)}
          </p>
        </Abs>

        {/* Right segment: BIG WINNING TEAM & BIG LOGO (Centered) */}
        <div
          className="absolute flex items-center justify-center"
          style={{
            left: u(1480),
            top: 0,
            width: u(640),
            height: u(H),
            gap: u(26),
          }}
        >
          {/* Team Logo */}
          <div
            className="rounded-full p-1 bg-white shrink-0"
            style={{
              boxShadow: "0 8px 24px rgba(0,166,81,0.25)",
              border: `${u(5)} solid #00a651`,
            }}
          >
            <TeamBadge
              team={{ logo_url: celebration.teamLogo, team_name: celebration.teamName }}
              size={u(118)}
            />
          </div>

          {/* Team Name Block - Centered */}
          <div className="flex flex-col items-center justify-center text-center min-w-0" style={{ maxWidth: u(460) }}>
            <span
              className="rounded-full font-black uppercase tracking-widest inline-flex items-center"
              style={{
                fontSize: u(22),
                padding: `${u(6)} ${u(22)}`,
                background: "#00a651",
                color: "#ffffff",
                boxShadow: "0 4px 12px rgba(0,166,81,0.25)",
              }}
            >
              ★ SOLD TO ★
            </span>
            <p
              className="font-black italic uppercase truncate text-center"
              style={{
                fontSize: u(Math.min(50, Math.max(34, teamNameFontSize(teamName) * 1.3))),
                color: C.navy,
                lineHeight: 1.15,
                marginTop: u(12),
                maxWidth: u(460),
              }}
              title={teamName}
            >
              {teamName}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- Mobile fallback (same look, stacked) ---------- */

function MobileStat({ label, value, color }) {
  return (
    <div className="min-w-0 px-1 text-center">
      <p className="text-[7px] font-extrabold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="whitespace-nowrap text-[11px] font-black tabular-nums" style={{ color }}>
        {formatAmount(value)}
      </p>
    </div>
  );
}

function MobileBar({ player, displayTeam, count, index, showDots }) {
  const teamName = displayTeam?.team?.team_name || displayTeam?.team?.name || "Team";
  return (
    <div className="space-y-1.5 md:hidden" style={{ filter: "drop-shadow(0 8px 12px rgba(236,0,140,0.18))" }}>
      <div
        className="flex items-center gap-2.5 rounded-2xl p-2.5"
        style={{ border: `2px solid ${C.pinkLine}`, background: "linear-gradient(120deg,#fde4ee,#fff2f7 55%,#fbc9de)" }}
      >
        <img src="/sportzmitra-logo-transparent.png" alt="SportzMitra" className="h-5 w-auto shrink-0 object-contain" />
        <SafeImg
          src={player.photo}
          alt={player.name}
          className="h-14 w-14 shrink-0 rounded-xl border-2 border-white object-cover object-top shadow"
        />
        <div className="min-w-0 flex-1">
          <p className="break-words text-sm font-black uppercase leading-tight text-[#0f1f3d]">{player.name}</p>
          <div className="mt-1 flex flex-wrap gap-1">
            <span className="rounded-full bg-[#ffc4da] px-2 py-0.5 text-[8px] font-extrabold text-[#e0006c]">
              {player.category}
            </span>
            <span className="rounded-full bg-[#ccf3dc] px-2 py-0.5 text-[8px] font-extrabold text-[#15803d]">
              {player.role}
            </span>
          </div>
        </div>
        <div className="shrink-0 text-right leading-none">
          <p className="text-[7px] font-extrabold uppercase text-slate-500">Base</p>
          <p className="text-xs font-black tabular-nums text-slate-600">{formatAmount(player.basePrice)}</p>
          <p className="mt-1 text-[7px] font-black uppercase text-[#15a34a]">Current Bid</p>
          <p className="text-xl font-black tabular-nums text-[#15a34a]">{formatAmount(player.currentBid)}</p>
        </div>
      </div>

      {displayTeam && (
        <div
          key={displayTeam.team.id ?? index}
          className="overlay-slide rounded-2xl p-2.5"
          style={{ border: `2px solid ${C.green}`, background: "linear-gradient(120deg,#e6fbef,#f4fff8 55%,#c9f2da)" }}
        >
          <div className="mb-1.5 flex items-center gap-2">
            <TeamBadge team={displayTeam.team} size="24px" className="shadow" />
            <p className="min-w-0 flex-1 text-xs font-black italic uppercase leading-tight text-[#0f1f3d]">{teamName}</p>
            {showDots && count > 1 && (
              <span className="shrink-0 text-[8px] font-bold text-emerald-700">
                {(index % count) + 1}/{count}
              </span>
            )}
          </div>
          <div className="grid grid-cols-4 divide-x divide-emerald-600/20">
            <MobileStat label="Purse" value={displayTeam.metrics.totalPurse} color={C.pink} />
            <MobileStat label="Spent" value={displayTeam.metrics.spent} color={C.amber} />
            <MobileStat label="Balance" value={displayTeam.metrics.balance} color={C.green} />
            <MobileStat label="Max Bid" value={displayTeam.metrics.maxBid} color={C.pink} />
          </div>
        </div>
      )}
    </div>
  );
}

function MobileCelebrationCard({ celebration }) {
  if (!celebration) return null;
  const p = celebration.player || {};
  const teamName = celebration.teamName || "Team";
  return (
    <div
      className="overlay-slide pointer-events-none absolute inset-0 z-40 flex items-center justify-between rounded-2xl p-2.5 shadow-xl"
      style={{
        border: `2px solid ${C.pinkLine}`,
        background: "linear-gradient(120deg, #fde4ee 0%, #fff2f7 50%, #e6fbef 100%)",
        boxShadow: "0 8px 20px rgba(236,0,140,0.22)",
      }}
    >
      <OverlayCrackers />
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        <SafeImg
          src={p.photo}
          alt={p.name}
          className="h-16 w-16 shrink-0 rounded-2xl border-2 border-white object-cover object-top shadow-md"
        />
        <div className="min-w-0">
          <p className="truncate text-sm font-black uppercase text-[#0f1f3d] leading-tight">{p.name}</p>
          <div className="flex items-center gap-1.5 mt-0.5">
            <span className="text-[10px] font-black uppercase text-[#e0006c]">🎉 SOLD!</span>
            <span className="text-base font-black tabular-nums text-[#00a651]">{formatAmount(celebration.amount)}</span>
          </div>
          {p.category && (
            <span className="inline-block rounded-full bg-[#ffc4da] px-2 py-0.5 text-[8px] font-extrabold text-[#e0006c] mt-0.5">
              {p.category}
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0 pl-2">
        <div className="text-right">
          <span className="inline-block rounded-full bg-[#00a651] px-2 py-0.5 text-[8px] font-black uppercase text-white">
            ★ SOLD TO
          </span>
          <p className="truncate text-xs font-black italic uppercase text-[#0f1f3d] max-w-[120px] mt-0.5">
            {teamName}
          </p>
        </div>
        <div className="rounded-full border-2 border-[#00a651] bg-white p-0.5 shadow">
          <TeamBadge
            team={{ logo_url: celebration.teamLogo, team_name: celebration.teamName }}
            size="36px"
          />
        </div>
      </div>
    </div>
  );
}

/* ---------- Main component ---------- */

export default function YoutubeOverlay() {
  const { publicSlug } = useParams();
  const [auction, setAuction] = useState(null);
  const [state, setState] = useState(null);
  const [snapshot, setSnapshot] = useState(null);
  const [teamIndex, setTeamIndex] = useState(0);
  const [celebration, setCelebration] = useState(null);
  const celebrationTimer = useRef(null);
  const stateRef = useRef(null);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const closeCelebration = useCallback(() => {
    clearTimeout(celebrationTimer.current);
    setCelebration(null);
  }, []);

  const showCelebration = useCallback((payload, durationMs = 2500) => {
    clearTimeout(celebrationTimer.current);
    setCelebration(payload);
    celebrationTimer.current = setTimeout(() => setCelebration(null), durationMs);
  }, []);

  useEffect(() => () => clearTimeout(celebrationTimer.current), []);

  const currentPlayer = useMemo(() => {
    if (!state || !state.current_player_id) return null;
    return buildPlayer(state);
  }, [state]);

  /* Teams + their normalized metrics (same helper the team overview card uses) */
  const teams = useMemo(() => {
    const list = snapshot?.teams || snapshot?.auction?.teams || [];
    const sold = snapshot?.soldPlayers || [];
    return list.map((t) => ({ team: t, metrics: computeTeamMetrics(t, snapshot?.auction || auction, sold) }));
  }, [snapshot, auction]);

  /* Team currently leading the bid */
  const leaderTeam = useMemo(() => {
    if (!state) return null;
    const id =
      state.current_bid_team_id ??
      state.current_bidder_team_id ??
      state.highest_bidder_team_id ??
      state.leading_team_id ??
      state.highest_team_id ??
      state.sold_team_id ??
      null;
    const name =
      state.current_bid_team_name ??
      state.current_bidder_team_name ??
      state.highest_bidder_team_name ??
      state.leading_team_name ??
      state.highest_team_name ??
      state.sold_team_name ??
      "";
    if (id == null && !name) return null;
    return (
      teams.find((t) => id != null && String(t.team.id) === String(id)) ||
      teams.find((t) => name && (t.team.team_name || t.team.name) === name) ||
      null
    );
  }, [state, teams]);

  /* Auto-rotate through teams (shown only while nobody is leading) */
  useEffect(() => {
    if (teams.length < 2 || leaderTeam) {
      setTeamIndex(0);
      return;
    }
    const id = setInterval(() => setTeamIndex((i) => (i + 1) % teams.length), TEAM_ROTATE_MS);
    return () => clearInterval(id);
  }, [teams.length, leaderTeam]);

  const rotatingTeam = teams.length ? teams[teamIndex % teams.length] : null;
  const displayTeam = leaderTeam || rotatingTeam;
  const showDots = !leaderTeam;

  const loadAuction = useCallback(async () => {
    try {
      const response = await api.get(`/public/auction/${publicSlug}`);
      setSnapshot(response.data);
      setAuction(response.data.auction || null);
      setState(response.data.state || null);
    } catch (error) {
      console.error("Overlay load error:", error);
    }
  }, [publicSlug]);

  useEffect(() => {
    loadAuction();
  }, [loadAuction]);

  useEffect(() => {
    if (!auction?.id) return;

    const joinRoom = () => {
      socket.emit("joinPublicAuction", { auctionId: Number(auction.id), publicSlug });
      socket.emit("joinAuction", Number(auction.id));
    };

    joinRoom();
    socket.on("connect", joinRoom);

    const isThisAuction = (payload) => {
      const pId = payload?.auction?.id || payload?.auctionId || payload?.auction_id;
      const myId = auction?.id;
      if (!pId || !myId) return true;
      return String(pId) === String(myId);
    };

    const handleSnapshotUpdated = (payload) => {
      if (!isThisAuction(payload)) return;
      setSnapshot(payload);
      if (payload.auction) setAuction(payload.auction);
      if (payload.state) setState(payload.state);
    };

    const handlePlayerSold = (payload) => {
      if (!isThisAuction(payload)) return;

      const prev = stateRef.current || {};
      const soldPlayer = buildPlayer({ ...prev, ...(payload?.player || payload?.sold_player || {}) });

      showCelebration(
        {
          type: "SOLD",
          player: soldPlayer,
          teamName:
            payload?.team_name ||
            payload?.sold_team_name ||
            payload?.team?.team_name ||
            prev?.highest_team_name ||
            prev?.leading_team_name ||
            "",
          teamLogo: getImageUrl(
            payload?.team_logo_url ||
              payload?.sold_team_logo_url ||
              payload?.team?.logo_url ||
              prev?.highest_team_logo_url ||
              prev?.leading_team_logo_url ||
              ""
          ),
          amount: payload?.sold_amount || payload?.bid_amount || prev?.current_bid || 0,
        },
        2500
      );

      if (payload.state) setState(payload.state);
      setSnapshot(payload);
      if (payload.auction) setAuction(payload.auction);
    };

    const handlePlayerSelected = (payload) => {
      closeCelebration();
      handleSnapshotUpdated(payload);
    };

    const handlePlayerUnsold = (payload) => {
      if (!isThisAuction(payload)) return;
      closeCelebration();
      handleSnapshotUpdated(payload);
    };

    socket.on("auction_snapshot", handleSnapshotUpdated);
    socket.on("auctionSnapshotUpdated", handleSnapshotUpdated);
    socket.on("playerSold", handlePlayerSold);
    socket.on("playerUnsold", handlePlayerUnsold);
    socket.on("playerFinalUnsold", handlePlayerUnsold);
    socket.on("bidPlaced", handleSnapshotUpdated);
    socket.on("bidPreviewUpdated", handleSnapshotUpdated);
    socket.on("auctionPaused", handleSnapshotUpdated);
    socket.on("auctionResumed", handleSnapshotUpdated);
    socket.on("playerSelected", handlePlayerSelected);

    return () => {
      clearTimeout(celebrationTimer.current);
      socket.off("connect", joinRoom);
      socket.off("auction_snapshot", handleSnapshotUpdated);
      socket.off("auctionSnapshotUpdated", handleSnapshotUpdated);
      socket.off("playerSold", handlePlayerSold);
      socket.off("playerUnsold", handlePlayerUnsold);
      socket.off("playerFinalUnsold", handlePlayerUnsold);
      socket.off("bidPlaced", handleSnapshotUpdated);
      socket.off("bidPreviewUpdated", handleSnapshotUpdated);
      socket.off("auctionPaused", handleSnapshotUpdated);
      socket.off("auctionResumed", handleSnapshotUpdated);
      socket.off("playerSelected", handlePlayerSelected);
      socket.emit("leaveAuction", Number(auction.id));
      socket.emit("leavePublicAuction", { auctionId: Number(auction.id), publicSlug });
    };
  }, [auction?.id, publicSlug, showCelebration, closeCelebration]);

  /* Ensure overlay transparency styles and classes on body/html */
  useEffect(() => {
    document.documentElement.classList.add("youtube-overlay-active");
    document.body.classList.add("youtube-overlay-active");
    return () => {
      document.documentElement.classList.remove("youtube-overlay-active");
      document.body.classList.remove("youtube-overlay-active");
    };
  }, []);

  const player = currentPlayer;

  return (
    <div className="relative h-full w-full bg-transparent overflow-hidden">
      <style>{`
        /* SPORTZMITRA - YOUTUBE LIVE OVERLAY */

        html,
        body,
        #root {
          margin: 0 !important;
          padding: 0 !important;
          width: 100% !important;
          height: 100% !important;
          background: transparent !important;
          background-image: none !important;
          overflow: hidden !important;
        }

        body > #root > div:first-child {
          background: transparent !important;
          background-image: none !important;
        }

        body > #root {
          position: relative !important;
        }

        body {
          -webkit-font-smoothing: antialiased;
          text-rendering: optimizeLegibility;
        }

        ::-webkit-scrollbar {
          display: none !important;
        }

        @keyframes overlaySlideIn {
          from { opacity: 0; transform: translateY(6px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .overlay-slide { animation: overlaySlideIn 300ms ease-out both; }
        @media (prefers-reduced-motion: reduce) { .overlay-slide { animation: none; } }
      `}</style>

      {player && (
        <div className="fixed inset-x-0 bottom-6 z-50 bg-transparent px-4 md:px-8">
          <div className="relative mx-auto w-full max-w-[1500px]">
            {/* Desktop Bar */}
            <div className="relative hidden w-full md:block">
              <DesktopBar
                player={player}
                displayTeam={displayTeam}
                count={teams.length}
                index={teamIndex}
                showDots={showDots}
              />
              <DesktopCelebrationCard celebration={celebration} />
            </div>

            {/* Mobile Bar */}
            <div className="relative md:hidden">
              <MobileBar
                player={player}
                displayTeam={displayTeam}
                count={teams.length}
                index={teamIndex}
                showDots={showDots}
              />
              <MobileCelebrationCard celebration={celebration} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
