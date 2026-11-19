/**
 * src/utils/liveViewThemes.js
 *
 * Single source of truth for the 5 public-view themes.
 * Every colour is an "R G B" triplet so the stage CSS can do rgb(var(--lv-x) / alpha).
 */

const svg = (s) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(s)}`;

export const LIVE_THEMES = [
  {
    id: "blue",
    name: "Ocean Blue",
    description: "Classic deep blue with cyan accents and bright neon energy",
    hex: { accent: "#38bdf8", strong: "#1e7bff", bg: "#030b1f" },
    fireworks: ["#ffd54a", "#ff4d6d", "#38bdf8", "#7c5cff", "#34d399", "#ffffff", "#ff9f1c"],
    vars: {
      bg: "3 11 31",
      "panel-a": "6 25 61",
      "panel-b": "3 11 31",
      inner: "4 21 51",
      accent: "56 189 248",
      "accent-light": "125 211 252",
      strong: "30 123 255",
      glow: "30 144 255",
      tint: "10 58 156",
      scrim: "5 32 77",
      "photo-a": "11 58 143",
      "photo-b": "7 35 90",
      "photo-c": "4 19 51",
      "btn-a": "14 165 233",
      "btn-b": "37 99 235",
    },
  },
  {
    id: "green",
    name: "Emerald Forest",
    description: "Rich dark stadium green with vibrant lime neon accents",
    hex: { accent: "#4ade80", strong: "#16a34a", bg: "#030f08" },
    fireworks: ["#ffd54a", "#4ade80", "#bef264", "#38bdf8", "#34d399", "#ffffff", "#ff9f1c"],
    vars: {
      bg: "3 15 8",
      "panel-a": "10 46 22",
      "panel-b": "4 16 9",
      inner: "5 28 14",
      accent: "74 222 128",
      "accent-light": "134 239 172",
      strong: "22 163 74",
      glow: "34 197 94",
      tint: "10 120 50",
      scrim: "7 46 22",
      "photo-a": "20 100 50",
      "photo-b": "10 56 28",
      "photo-c": "4 22 12",
      "btn-a": "34 197 94",
      "btn-b": "21 128 61",
    },
  },
  {
    id: "crimson",
    name: "Crimson Fire",
    description: "Bold dark stadium red with orange flame accents",
    hex: { accent: "#f97316", strong: "#dc2626", bg: "#140303" },
    fireworks: ["#ffd54a", "#ff4d6d", "#f97316", "#ef4444", "#fde68a", "#ffffff", "#ff9f1c"],
    vars: {
      bg: "20 3 3",
      "panel-a": "61 10 10",
      "panel-b": "22 4 4",
      inner: "46 8 8",
      accent: "249 115 22",
      "accent-light": "253 186 116",
      strong: "220 38 38",
      glow: "239 68 68",
      tint: "156 20 20",
      scrim: "77 12 12",
      "photo-a": "143 26 26",
      "photo-b": "90 14 14",
      "photo-c": "40 6 6",
      "btn-a": "249 115 22",
      "btn-b": "185 28 28",
    },
  },
  {
    id: "midnight",
    name: "Midnight Purple",
    description: "Deep tournament purple with glowing violet neon accents",
    hex: { accent: "#a78bfa", strong: "#7c3aed", bg: "#090418" },
    fireworks: ["#ffd54a", "#a78bfa", "#f472b6", "#38bdf8", "#c4b5fd", "#ffffff", "#ff9f1c"],
    vars: {
      bg: "9 4 24",
      "panel-a": "38 16 84",
      "panel-b": "12 5 32",
      inner: "26 10 56",
      accent: "167 139 250",
      "accent-light": "196 181 253",
      strong: "124 58 237",
      glow: "139 92 246",
      tint: "70 30 160",
      scrim: "36 14 80",
      "photo-a": "76 36 160",
      "photo-b": "44 20 100",
      "photo-c": "18 8 48",
      "btn-a": "139 92 246",
      "btn-b": "91 33 182",
    },
  },
  {
    id: "gold",
    name: "Royal Gold",
    description: "Premium charcoal black with warm amber and gold highlights",
    hex: { accent: "#fbbf24", strong: "#d97706", bg: "#0c0a06" },
    fireworks: ["#ffd54a", "#fbbf24", "#fde68a", "#fb923c", "#ffffff", "#f472b6", "#ff9f1c"],
    vars: {
      bg: "12 10 6",
      "panel-a": "40 32 14",
      "panel-b": "15 12 6",
      inner: "30 24 10",
      accent: "251 191 36",
      "accent-light": "252 211 77",
      strong: "217 119 6",
      glow: "245 158 11",
      tint: "140 90 10",
      scrim: "50 38 10",
      "photo-a": "110 80 20",
      "photo-b": "64 46 12",
      "photo-c": "26 20 8",
      "btn-a": "245 158 11",
      "btn-b": "180 83 9",
    },
  },
];

export const DEFAULT_LIVE_THEME_ID = "blue";

export function getLiveTheme(id) {
  return LIVE_THEMES.find((t) => t.id === id) || LIVE_THEMES[0];
}

/** Inline style object that sets every --lv-* CSS variable for a theme. */
export function getThemeStyle(id) {
  const theme = getLiveTheme(id);
  const style = {};
  Object.entries(theme.vars).forEach(([k, v]) => {
    style[`--lv-${k}`] = v;
  });
  return style;
}

/* ---------------------------------------------------------------------------
   DEMO DATA (used by the theme page preview) — all images are inline SVG
--------------------------------------------------------------------------- */
function demoPlayerPhoto(hex) {
  return svg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500">
    <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${hex}" stop-opacity="0.45"/><stop offset="1" stop-color="#000" stop-opacity="0.6"/>
    </linearGradient></defs>
    <rect width="400" height="500" fill="url(#g)"/>
    <circle cx="200" cy="165" r="72" fill="#ffffff" fill-opacity="0.92"/>
    <path d="M52 500c0-115 66-185 148-185s148 70 148 185z" fill="#ffffff" fill-opacity="0.92"/>
    <text x="200" y="470" text-anchor="middle" font-family="Arial,sans-serif" font-size="22" font-weight="700" fill="${hex}" letter-spacing="6">DEMO PLAYER</text>
  </svg>`);
}

function demoTeamLogo(hex, letters) {
  return svg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
    <circle cx="60" cy="60" r="58" fill="#ffffff"/>
    <circle cx="60" cy="60" r="46" fill="${hex}"/>
    <text x="60" y="73" text-anchor="middle" font-family="Arial,sans-serif" font-size="38" font-weight="900" fill="#ffffff">${letters}</text>
  </svg>`);
}

function demoWordmark(text) {
  return svg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 70">
    <text x="130" y="46" text-anchor="middle" font-family="Arial Black,Arial,sans-serif" font-size="32" font-weight="900" fill="#ffffff" letter-spacing="3">${text}</text>
  </svg>`);
}

function demoAuctionLogo(hex) {
  return svg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 140">
    <circle cx="70" cy="70" r="64" fill="none" stroke="${hex}" stroke-width="6"/>
    <circle cx="70" cy="70" r="50" fill="${hex}" fill-opacity="0.18"/>
    <text x="70" y="86" text-anchor="middle" font-family="Arial Black,Arial,sans-serif" font-size="46" font-weight="900" fill="#ffffff">BPL</text>
  </svg>`);
}

export function getDemoLiveData(themeId) {
  const theme = getLiveTheme(themeId);
  const hex = theme.hex.accent;
  return {
    auction: {
      name: "BPL Auction",
      code: "BPL9",
      logoUrl: demoAuctionLogo(hex),
    },
    player: {
      id: 12,
      serial_number: 12,
      player_name: "Rohan Sharma",
      category: "A+",
      player_role: "All Rounder",
      base_price: 5000,
      jersey_number: 18,
      age: "24 Years",
      area: "Bhayander",
      photo_url: demoPlayerPhoto(hex),
    },
    currentBid: 18500,
    basePrice: 5000,
    leadingTeamName: "Mumbai Warriors",
    leadingTeamLogo: demoTeamLogo(hex, "MW"),
    stats: [
      { label: "Match", value: "48" },
      { label: "Batting Avg", value: "36.4" },
      { label: "Bowling Avg", value: "22.1" },
      { label: "Strike Rate", value: "142" },
      { label: "Sixes", value: "61" },
      { label: "Fours", value: "134" },
    ],
    sponsorUrls: [demoWordmark("BRAND ONE"), demoWordmark("SPORTZ CO"), demoWordmark("NEXTGEN")],
    summary: { total: 120, sold: 96, unsold: 24, teams: 8 },
  };
}

export function getDemoCelebration(themeId, type) {
  const data = getDemoLiveData(themeId);
  return {
    type,
    player: data.player,
    teamName: data.leadingTeamName,
    teamLogo: data.leadingTeamLogo,
    amount: data.currentBid,
  };
}