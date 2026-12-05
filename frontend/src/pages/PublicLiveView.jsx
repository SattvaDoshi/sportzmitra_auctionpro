import { useEffect, useMemo, useState, useCallback, useRef } from "react";
import { useParams } from "react-router-dom";
import api from "../api/api";
import socket from "../utils/socket";
import { getImageUrl } from "../utils/imageUrl";
import { getLiveTheme, getThemeStyle, DEFAULT_LIVE_THEME_ID } from "../utils/liveViewThemes";
import LiveViewStage from "../components/live/LiveViewStage";

/**
 * PublicLiveView.jsx
 *
 * Data + socket layer only. The whole UI lives in <LiveViewStage /> and is
 * themed (blue / green / crimson / midnight / gold) from the theme the admin
 * picked on the Dashboard Theme page.
 */

/* ---------------------------------------------------------------------------
   HELPERS
--------------------------------------------------------------------------- */
const DEFAULT_TEAMS = [];

/* Reads the selected theme id from any of the places the API may put it */
function extractThemeId(payload) {
  if (!payload) return null;
  const raw =
    payload.theme ??
    payload.dashboard_theme ??
    payload.dashboardTheme ??
    payload.auction?.dashboard_theme ??
    payload.auction?.theme ??
    payload.state?.dashboard_theme ??
    null;
  const id = raw && typeof raw === "object" ? raw.theme ?? raw.id : raw;
  return id ? String(id) : null;
}

/* Looks for a "Label: value" entry inside the rich-text / stats fields (e.g. "Area: Bhayander") */
function findInStatsField(src, labelRe) {
  for (const key of STAT_SOURCE_KEYS) {
    if (src?.[key] == null || src[key] === "") continue;
    const hit = parseStats(src[key]).find((s) => labelRe.test(String(s.label).trim()));
    if (hit && String(hit.value).trim() && hit.value !== "-") return String(hit.value).trim();
  }
  return "";
}

const AGE_LABEL_RE = /^(age|player age)$/i;
const AREA_LABEL_RE = /^(area|location|city|place|address|locality|town|village|district|region)$/i;
/* Any flat key that looks like an area/location field (team / url / logo keys are skipped) */
const AREA_KEY_RE = /(^|_)(area|location|city|locality|place|town|village|address|district|region)(_|$)/i;
const SKIP_KEY_RE = /team|logo|url|photo|image|link/i;

function getAge(src) {
  let raw = src?.age ?? src?.player_age ?? src?.years ?? src?.player?.age ?? src?.Age ?? "";
  if (!raw && src?.player_info) {
    try {
      const info = typeof src.player_info === "string" ? JSON.parse(src.player_info) : src.player_info;
      raw = info?.age ?? info?.Age ?? info?.player_age ?? "";
    } catch (e) {}
  }
  const text = String(raw || findInStatsField(src, AGE_LABEL_RE)).trim();
  if (!text) return "";
  return /^\d+$/.test(text) ? `${text} Years` : text;
}

/* Searches the whole payload (nested objects and arrays) for the player's area. */
function getArea(src) {
  if (!src) return "";

  const isText = (v) => (typeof v === "string" || typeof v === "number") && String(v).trim() !== "";

  const search = (node, depth) => {
    if (node == null || depth > 4) return "";

    /* arrays: [{label:"Area", value:"Bhayander"}] or [{question:"Area", answer:"..."}] */
    if (Array.isArray(node)) {
      for (const item of node) {
        if (item && typeof item === "object") {
          const label = item.label ?? item.name ?? item.key ?? item.title ?? item.question ?? item.field;
          const value = item.value ?? item.val ?? item.answer ?? item.response;
          if (label != null && isText(value) && AREA_LABEL_RE.test(String(label).trim())) {
            return String(value).trim();
          }
        }
      }
      for (const item of node) {
        const hit = search(item, depth + 1);
        if (hit) return hit;
      }
      return "";
    }

    if (typeof node === "object") {
      /* a. keys that look like an area field at this level */
      for (const [k, v] of Object.entries(node)) {
        if (SKIP_KEY_RE.test(k) || !AREA_KEY_RE.test(k)) continue;
        if (isText(v)) return String(v).trim();
      }
      /* b. go deeper */
      for (const v of Object.values(node)) {
        if (v && typeof v === "object") {
          const hit = search(v, depth + 1);
          if (hit) return hit;
        }
      }
      return "";
    }

    return "";
  };

  const deep = search(src, 0);
  if (deep) return deep;

  /* last resort: "Area: xyz" inside the rich-text / stats field */
  return findInStatsField(src, AREA_LABEL_RE);
}

/* Normalises a state / payload object into the fields the UI needs. */
function buildPlayer(src) {
  if (!src) return null;
  return {
    id: src.current_player_id ?? src.id,
    serial_number: src.serial_number,
    player_name: src.player_name || "",
    category: src.category || "",
    player_role: src.player_role || src.batting_style || "",
    base_price: src.base_price || 0,
    photo_url: src.photo_url,
    jersey_number: src.jersey_number ?? src.player_number,
    age: getAge(src),
    area: getArea(src),
  };
}

/* ---------------------------------------------------------------------------
   PLAYER STATS (rich-text field)
   ---------------------------------------------------------------------------
   Reads the player's stats field from the live `state`. If your field has a
   different name, add it to STAT_SOURCE_KEYS.

   Accepted formats:
     - HTML table (header row + value row, OR two-column label/value rows)
     - HTML / plain text lines like "Match: 10"
     - JSON string, object { match: 10, sixes: 4 }
     - array [{ label: "Match", value: 10 }]
--------------------------------------------------------------------------- */
const STAT_SOURCE_KEYS = [
  "player_stats",
  "stats",
  "rich_text",
  "richtext",
  "player_details",
  "player_info",
  "additional_info",
  "custom_fields",
  "extra_fields",
];

const DEFAULT_STAT_DEFS = [
  { label: "Match", keys: ["matches", "match", "matches_played", "total_matches"] },
  { label: "Batting Avg", keys: ["batting_avg", "batting_average"] },
  { label: "Bowling Avg", keys: ["bowling_avg", "bowling_average"] },
  { label: "Strike Rate", keys: ["strike_rate"] },
  { label: "Sixes", keys: ["sixes", "total_sixes"] },
  { label: "Fours", keys: ["fours", "total_fours"] },
];

function humanizeKey(key) {
  return String(key)
    .replace(/[_-]+/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .trim();
}

function cleanCell(text) {
  return String(text ?? "").replace(/\s+/g, " ").trim();
}

function parseTextLines(text) {
  return String(text)
    .split(/\n|;/)
    .map((line) => {
      const idx = line.indexOf(":");
      if (idx <= 0) return null;
      const label = cleanCell(line.slice(0, idx));
      const value = cleanCell(line.slice(idx + 1));
      if (!label || !value || label.length > 30) return null;
      return { label, value };
    })
    .filter(Boolean);
}

function parseHtmlStats(html) {
  if (typeof DOMParser === "undefined") return [];

  const doc = new DOMParser().parseFromString(html, "text/html");
  const rows = Array.from(doc.querySelectorAll("tr"))
    .map((tr) => {
      const cells = Array.from(tr.children).filter((c) => c.tagName === "TD" || c.tagName === "TH");
      return {
        cells: cells.map((c) => cleanCell(c.textContent)),
        isHeader: cells.length > 0 && cells.every((c) => c.tagName === "TH"),
      };
    })
    .filter((r) => r.cells.some(Boolean));

  if (rows.length) {
    /* Horizontal table: header row of labels + one row of values */
    if ((rows[0].isHeader || rows.length === 2) && rows[0].cells.length > 2 && rows[1]) {
      return rows[0].cells
        .map((label, i) => ({ label, value: rows[1].cells[i] || "-" }))
        .filter((s) => s.label);
    }
    /* Vertical table: label | value per row */
    return rows
      .filter((r) => !r.isHeader && r.cells.length >= 2)
      .map((r) => ({ label: r.cells[0], value: r.cells[1] }))
      .filter((s) => s.label && s.value !== "");
  }

  /* No table: treat block elements / <br> as line breaks, read "Label: value" */
  const withBreaks = html.replace(/<\/(p|div|li|tr|h[1-6])>|<br\s*\/?>/gi, "\n");
  const text = new DOMParser().parseFromString(withBreaks, "text/html").body.textContent || "";
  return parseTextLines(text);
}

function parseStats(raw) {
  if (raw == null || raw === "") return [];

  if (Array.isArray(raw)) {
    return raw.flatMap((item) => {
      if (item && typeof item === "object") {
        const label = item.label ?? item.name ?? item.key ?? item.title;
        const value = item.value ?? item.val ?? item.stat;
        if (label != null && value != null) {
          return [{ label: cleanCell(label), value: cleanCell(value) || "-" }];
        }
        return parseStats(item);
      }
      return parseStats(item);
    });
  }

  if (typeof raw === "object") {
    return Object.entries(raw)
      .filter(([, v]) => v != null && typeof v !== "object")
      .map(([k, v]) => ({ label: humanizeKey(k), value: cleanCell(v) || "-" }));
  }

  if (typeof raw === "string") {
    const str = raw.trim();
    if (!str) return [];
    if (str.startsWith("[") || str.startsWith("{")) {
      try {
        return parseStats(JSON.parse(str));
      } catch {
        /* not JSON, fall through */
      }
    }
    if (/<[a-z][\s\S]*>/i.test(str)) return parseHtmlStats(str);
    return parseTextLines(str);
  }

  return [];
}

function resolveStats(state) {
  if (state) {
    for (const key of STAT_SOURCE_KEYS) {
      const parsed = parseStats(state[key]);
      if (parsed.length) return parsed;
    }
  }
  return DEFAULT_STAT_DEFS.map((def) => {
    const found = state ? def.keys.find((k) => state[k] != null && state[k] !== "") : null;
    return { label: def.label, value: found ? cleanCell(state[found]) : "-" };
  });
}

/* Resolves the logo of a team from whichever field the API provides. */
function getTeamLogo(team, state) {
  return getImageUrl(
    state?.highest_team_logo_url ||
      state?.leading_team_logo_url ||
      team?.logo_url ||
      team?.team_logo_url ||
      team?.team_logo ||
      team?.logo ||
      ""
  );
}

/* ---------------------------------------------------------------------------
   PAGE
--------------------------------------------------------------------------- */
export default function PublicLiveView() {
  const { publicSlug } = useParams();
  const [auction, setAuction] = useState(null);
  const [state, setState] = useState(null);
  const [snapshot, setSnapshot] = useState(null);
  const [loading, setLoading] = useState(true);
  const [celebration, setCelebration] = useState(null);
  const [themeId, setThemeId] = useState(DEFAULT_LIVE_THEME_ID);

  /* Latest state for socket handlers (so the SOLD card can show the player who was just sold) */
  const stateRef = useRef(null);
  stateRef.current = state;
  const celebrationTimer = useRef(null);

  const closeCelebration = useCallback(() => {
    clearTimeout(celebrationTimer.current);
    setCelebration(null);
  }, []);

  const showCelebration = useCallback((data, durationMs) => {
    clearTimeout(celebrationTimer.current);
    setCelebration(data);
    celebrationTimer.current = setTimeout(() => setCelebration(null), durationMs);
  }, []);

  useEffect(() => () => clearTimeout(celebrationTimer.current), []);

  useEffect(() => {
    if (!celebration) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") closeCelebration();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [celebration, closeCelebration]);

  const currentPlayer = useMemo(() => buildPlayer(state), [state]);

  /* Debug helper: open the browser console to see which fields the server sends */
  useEffect(() => {
    if (state) console.debug("[PublicLiveView] state fields:", Object.keys(state), state);
  }, [state]);

  const filledStats = useMemo(
    () =>
      resolveStats(state).filter((st) => {
        const v = String(st.value ?? "").trim();
        const label = String(st.label ?? "").trim();
        if (AGE_LABEL_RE.test(label) || AREA_LABEL_RE.test(label)) return false;
        return v !== "" && v !== "-" && v !== "\u2014";
      }),
    [state]
  );

  const loadAuction = useCallback(async () => {
    try {
      setLoading(true);
      const response = await api.get(`/public/auction/${publicSlug}`);
      setSnapshot(response.data);
      setAuction(response.data.auction || null);
      setState(response.data.state || null);

      /* Theme: from the snapshot if the API includes it, otherwise from the public theme endpoint */
      const inlineTheme = extractThemeId(response.data);
      if (inlineTheme) {
        setThemeId(inlineTheme);
      } else {
        api
          .get(`/public/auction/${publicSlug}/dashboard-theme`)
          .then((res) => {
            const t = extractThemeId(res.data) || (typeof res.data === "string" ? res.data : null);
            if (t) setThemeId(t);
          })
          .catch(() => {
            /* keep the default theme */
          });
      }

      if (response.data?.state?.state === "SOLD" && response.data?.state?.current_player_id) {
        const soldPlayer = buildPlayer(response.data.state);
        showCelebration(
          {
            type: "SOLD",
            player: soldPlayer,
            teamName:
              response.data.state?.highest_team_name ||
              response.data.state?.leading_team_name ||
              "",
            teamLogo: getTeamLogo(null, response.data.state),
            amount: response.data.state?.current_bid || 0,
          },
          2500
        );
      }
    } catch (error) {
      console.error("Public auction load error:", error);
    } finally {
      setLoading(false);
    }
  }, [publicSlug, showCelebration]);

  useEffect(() => {
    loadAuction();
  }, [loadAuction]);

  useEffect(() => {
    if (!auction?.id) return undefined;

    const joinRoom = () => {
      socket.emit("joinPublicAuction", { auctionId: Number(auction.id), publicSlug });
      socket.emit("joinAuction", Number(auction.id));
    };

    joinRoom(); // Initial join
    socket.on("connect", joinRoom); // Re-join on reconnect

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

      const t = extractThemeId(payload);
      if (t) setThemeId(t);

      if (payload.state?.state === "SOLD" && payload.state?.current_player_id) {
        const soldPlayer = buildPlayer(payload.state);
        showCelebration(
          {
            type: "SOLD",
            player: soldPlayer,
            teamName:
              payload?.state?.highest_team_name ||
              payload?.state?.leading_team_name ||
              payload?.team_name ||
              "",
            teamLogo: getTeamLogo(null, payload.state),
            amount: payload?.state?.current_bid || 0,
          },
          2500
        );
      }
    };

    const handlePlayerSold = (payload) => {
      if (!isThisAuction(payload)) return;

      const prev = stateRef.current || {};
      /* Prefer player data from the event itself, fall back to the live state */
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

    const handlePlayerUnsold = (payload) => {
      if (!isThisAuction(payload)) return;

      const prev = stateRef.current || {};
      showCelebration(
        { type: "UNSOLD", player: buildPlayer({ ...prev, ...(payload?.player || {}) }) },
        1500
      );

      setSnapshot(payload);
      if (payload.auction) setAuction(payload.auction);
      if (payload.state) setState(payload.state);
    };

    /* Admin changed the theme: switch instantly, no refresh needed */
    const handleThemeUpdated = (payload) => {
      if (!isThisAuction(payload)) return;
      const t = extractThemeId(payload) || (typeof payload === "string" ? payload : null);
      if (t) setThemeId(t);
    };

    /* Background Excel photo processing finished for a player */
    const handlePhotoReady = ({ playerId, photo_url }) => {
      if (!playerId || !photo_url) return;
      setState((prev) =>
        prev && String(prev.current_player_id) === String(playerId)
          ? { ...prev, photo_url }
          : prev
      );
    };

    socket.on("auctionSnapshotUpdated", handleSnapshotUpdated);
    socket.on("playerSold", handlePlayerSold);
    socket.on("playerUnsold", handlePlayerUnsold);
    socket.on("playerFinalUnsold", handlePlayerUnsold);
    socket.on("dashboardThemeUpdated", handleThemeUpdated);
    socket.on("playerPhotoReady", handlePhotoReady);

    return () => {
      socket.off("connect", joinRoom);
      socket.off("auctionSnapshotUpdated", handleSnapshotUpdated);
      socket.off("playerSold", handlePlayerSold);
      socket.off("playerUnsold", handlePlayerUnsold);
      socket.off("playerFinalUnsold", handlePlayerUnsold);
      socket.off("dashboardThemeUpdated", handleThemeUpdated);
      socket.off("playerPhotoReady", handlePhotoReady);
    };
  }, [auction?.id, publicSlug, showCelebration]);

  /* Unknown ids fall back to blue */
  const activeThemeId = getLiveTheme(themeId).id;

  if (loading) {
    return (
      <div
        className="lv-root flex min-h-screen w-full items-center justify-center"
        style={{ ...getThemeStyle(activeThemeId), background: "rgb(var(--lv-bg))" }}
      >
        <style>{`.lv-spinner { border-color: rgb(var(--lv-accent)); border-top-color: transparent; }`}</style>
        <div className="lv-spinner h-10 w-10 animate-spin rounded-full border-4" />
      </div>
    );
  }

  const basePrice = Number(currentPlayer?.base_price || 0);
  const currentBid = Number(state?.current_bid || basePrice || 0);

  /* Teams are only used to look up the leading team's name/logo. */
  const teams = snapshot?.teamsSummary?.length
    ? snapshot.teamsSummary
    : auction?.teams?.length
    ? auction.teams
    : DEFAULT_TEAMS;

  const auctionName = String(auction?.auction_name || auction?.name || "Auction").trim();

  /* Sponsors: accepts a comma-separated string, an array, or a single URL field. */
  const rawSponsors =
    auction?.sponsor_logo_urls ?? auction?.sponsor_logo_url ?? auction?.sponsors ?? "";
  const sponsorUrls = (
    Array.isArray(rawSponsors)
      ? rawSponsors.map((s) => (typeof s === "string" ? s : s?.logo_url || s?.url || ""))
      : String(rawSponsors).split(",")
  )
    .map((s) => String(s).trim())
    .filter(Boolean);

  /* Leading team: match by id or name, and accept a few common field names. */
  const leadingTeamId =
    state?.highest_team_id ?? state?.highest_bidder_team_id ?? state?.leading_team_id ?? null;
  const leadingNameFromState =
    state?.highest_team_name || state?.leading_team_name || state?.highest_bidder_name || "";
  const leadingTeam =
    teams.find(
      (t) =>
        (leadingTeamId != null && String(t.id) === String(leadingTeamId)) ||
        (leadingNameFromState && (t.team_name || t.name) === leadingNameFromState)
    ) || null;
  const leadingTeamName = leadingNameFromState || leadingTeam?.team_name || leadingTeam?.name || "";
  const leadingTeamLogo = getTeamLogo(leadingTeam, state);

  const pendingCount =
    snapshot?.dashboardSummary?.pending_players ?? snapshot?.pendingPlayers?.length ?? 0;
  const totalCount =
    snapshot?.dashboardSummary?.total_players ??
    (snapshot?.soldPlayers?.length || 0) + (snapshot?.unsoldPlayers?.length || 0) + pendingCount;
  const isAuctionCompleted =
    state?.state === "COMPLETED" ||
    auction?.status === "COMPLETED" ||
    (totalCount > 0 &&
      pendingCount === 0 &&
      (!currentPlayer?.id ||
        ["SOLD", "UNSOLD", "FINAL_UNSOLD", "COMPLETED"].includes(state?.state)));

  const stageData = {
    auction: {
      name: auctionName,
      logoUrl: auction?.auction_logo_url,
      code: auction?.auction_code,
    },
    player: currentPlayer || {},
    currentBid,
    basePrice,
    leadingTeamName,
    leadingTeamLogo,
    stats: filledStats,
    sponsorUrls,
    summary: {
      total: snapshot?.dashboardSummary?.total_players ?? totalCount,
      sold: snapshot?.dashboardSummary?.sold_players ?? snapshot?.soldPlayers?.length ?? 0,
      unsold: snapshot?.dashboardSummary?.unsold_players ?? snapshot?.unsoldPlayers?.length ?? 0,
      teams: snapshot?.dashboardSummary?.total_teams ?? teams?.length ?? 0,
    },
  };

  const showDebug =
    typeof window !== "undefined" && new URLSearchParams(window.location.search).has("debug");

  return (
    <LiveViewStage
      themeId={activeThemeId}
      data={stageData}
      publicSlug={publicSlug}
      completed={isAuctionCompleted}
      celebration={celebration}
      onCloseCelebration={closeCelebration}
      debugJson={showDebug ? state : null}
    />
  );
}