"use strict";

const express = require("express");
const pool = require("../config/db");
const { mapPublicSnapshot } = require("../utils/spResults");
const { sendError } = require("../utils/errors");
const { getViewerCount } = require("../socket");
const { calculateMaxBids } = require("../utils/maxBid");
const cache = require("../utils/snapshotCache");

const router = express.Router();

/**
 * Resolve a publicSlug / auction_code → auctionId.
 * Result is cached for 30 seconds (auction metadata rarely changes mid-event).
 */
async function resolveAuctionId(publicSlug) {
  const slugKey = `slugmap:${publicSlug}`;
  const cached = cache.get(slugKey);
  if (cached !== undefined) return cached;

  const isNumeric = /^\d+$/.test(publicSlug);

  const [[auctionRef]] = await pool.query(
    `SELECT id FROM auctions WHERE public_slug = ? OR auction_code = ? ${isNumeric ? 'OR id = ?' : ''} LIMIT 1`,
    isNumeric ? [publicSlug, publicSlug, publicSlug] : [publicSlug, publicSlug]
  );
  const id = auctionRef?.id ?? null;
  cache.set(slugKey, id, 30_000); // 30-second TTL for slug → id mapping
  return id;
}

/**
 * Fetch the full snapshot for an auctionId.
 * Result is cached for 2 seconds (DEFAULT_TTL inside snapshotCache).
 * The cache is invalidated by live-route write handlers.
 */
async function getCachedSnapshot(auctionId) {
  const cacheKey = `snapshot:${auctionId}`;
  const cached = cache.get(cacheKey);
  if (cached !== undefined) return cached;

  const [resultSets] = await pool.query("CALL sp_get_public_auction_snapshot(?)", [auctionId]);
  const snapshot = mapPublicSnapshot(resultSets);

  // Augment with max-bids
  try {
    const maxBids = await calculateMaxBids(pool, auctionId, snapshot.state);
    const applyMaxBids = (t) => {
      const mb = maxBids.find((b) => b.team_id === t.id);
      return { ...t, max_bid_allowed: mb ? mb.max_bid : t.remaining_purse };
    };
    if (snapshot.teamsSummary) snapshot.teamsSummary = snapshot.teamsSummary.map(applyMaxBids);
    if (snapshot.teams) snapshot.teams = snapshot.teams.map(applyMaxBids);
  } catch (e) {
    console.error("Failed to augment max bids in public snapshot", e);
  }

  // If all players are cleared from pending and current player is inactive/sold/unsold, ensure completed state
  const isPendingCleared =
    (snapshot.dashboardSummary?.pending_players === 0 || (snapshot.pendingPlayers && snapshot.pendingPlayers.length === 0)) &&
    ((snapshot.dashboardSummary?.total_players || 0) > 0 || (snapshot.soldPlayers?.length || 0) > 0);

  if (isPendingCleared && (!snapshot.state?.current_player_id || ["SOLD", "UNSOLD", "FINAL_UNSOLD", "COMPLETED"].includes(snapshot.state?.state))) {
    if (snapshot.state) {
      snapshot.state.state = "COMPLETED";
      snapshot.state.current_player_id = null;
      snapshot.state.player_name = null;
      snapshot.state.photo_url = null;
      snapshot.state.current_bid = 0;
      snapshot.state.highest_team_id = null;
      snapshot.state.highest_team_name = null;
    }
    if (snapshot.auction) {
      snapshot.auction.status = "COMPLETED";
    }
  }

  cache.set(cacheKey, snapshot); // 2-second default TTL
  return snapshot;
}

// ── GET /api/public/auction/:publicSlug ───────────────────────────────────────
router.get("/auction/:publicSlug", async (req, res) => {
  try {
    const auctionId = await resolveAuctionId(req.params.publicSlug);
    if (!auctionId) return res.status(404).json({ message: "Auction not found" });

    const snapshot = await getCachedSnapshot(auctionId);
    snapshot.viewerCount = getViewerCount(auctionId);

    res.json(snapshot);
  } catch (error) {
    console.error("public auction error", error);
    sendError(res, error);
  }
});

// ── GET /api/public/auction/:publicSlug/dashboard ─────────────────────────────
router.get("/auction/:publicSlug/dashboard", async (req, res) => {
  try {
    const auctionId = await resolveAuctionId(req.params.publicSlug);
    if (!auctionId) return res.status(404).json({ message: "Auction dashboard not found" });

    const snapshot = await getCachedSnapshot(auctionId);
    snapshot.viewerCount = getViewerCount(auctionId);

    // Attach dashboard_theme from settings_json
    try {
      const [[aRow]] = await pool.query(
        `SELECT settings_json FROM auctions WHERE id = ? LIMIT 1`,
        [auctionId]
      );
      let settings = {};
      try { settings = JSON.parse(aRow?.settings_json || "{}"); } catch (_) {}
      snapshot.dashboard_theme = settings.dashboard_theme ?? "blue";
    } catch (_) {
      snapshot.dashboard_theme = "blue";
    }

    res.json(snapshot);
  } catch (error) {
    console.error("public dashboard error", error);
    sendError(res, error);
  }
});

// ── GET /api/public/auction/:auctionId/reports/team-summary ──────────────────
router.get("/auction/:auctionId/reports/team-summary", async (req, res) => {
  try {
    const { auctionId } = req.params;

    const cacheKey = `team-summary:${auctionId}`;
    const cached = cache.get(cacheKey);
    if (cached) return res.json(cached);

    const [rows] = await pool.query(
      `SELECT
         t.id,
         t.team_name,
         t.owner_name,
         t.logo_url,
         COALESCE(NULLIF(t.total_purse, 0), NULLIF(a.total_purse_per_team, 0), NULLIF(a.default_purse_per_team, 0), 0) AS total_purse,
         GREATEST(0, COALESCE(NULLIF(t.total_purse, 0), NULLIF(a.total_purse_per_team, 0), NULLIF(a.default_purse_per_team, 0), 0) - COALESCE(SUM(p.sold_price), 0)) AS remaining_purse,
         COALESCE(SUM(p.sold_price), 0) AS used_amount,
         COUNT(p.id) AS players_purchased,
         GREATEST(0, COALESCE(NULLIF(t.total_purse, 0), NULLIF(a.total_purse_per_team, 0), NULLIF(a.default_purse_per_team, 0), 0) - COALESCE(SUM(p.sold_price), 0)) AS max_bid_allowed
       FROM teams t
       JOIN auctions a ON a.id = t.auction_id
       LEFT JOIN players p ON p.sold_team_id = t.id AND p.status = 'SOLD' AND COALESCE(p.is_deleted, 0) = 0
       WHERE t.auction_id = ? AND COALESCE(t.is_deleted, 0) = 0
       GROUP BY t.id
       ORDER BY t.team_name`,
      [auctionId]
    );

    let maxBidMap = {};
    try {
      const [[stateRow]] = await pool.query(
        `SELECT s.*, p.player_name, p.base_price, p.category, p.status AS player_status
         FROM auction_state s
         LEFT JOIN players p ON p.id = s.current_player_id
         WHERE s.auction_id = ?`,
        [auctionId]
      );
      const maxBids = await calculateMaxBids(pool, auctionId, stateRow || null);
      for (const mb of maxBids) {
        maxBidMap[mb.team_id] = mb;
      }
    } catch (e) {
      console.error("Failed to calculate max bids in team-summary report", e);
    }

    const result = rows.map((row) => {
      const mb = maxBidMap[row.id];
      return {
        ...row,
        max_bid_allowed: mb ? mb.max_bid : row.remaining_purse,
        min_reserve_required: mb ? mb.min_reserve_required : 0,
      };
    });

    cache.set(cacheKey, result, 5_000); // 5-second TTL for reports
    res.json(result);
  } catch (error) {
    console.error("team summary error", error);
    sendError(res, error);
  }
});

// ── GET /api/public/auctions ─────────────────────────────────────────────────
router.get("/auctions", async (req, res) => {
  try {
    // Auto-complete any non-live auctions whose auction_date has passed.
    // This runs cheaply and means admins never have to manually flip status.
    await pool.query(
      `UPDATE auctions
       SET status = 'COMPLETED', completed_at = NOW()
       WHERE status NOT IN ('LIVE', 'PAUSED', 'COMPLETED')
         AND auction_date IS NOT NULL
         AND auction_date < CURDATE()
         AND COALESCE(is_deleted, 0) = 0`
    );

    const [rows] = await pool.query(
      `SELECT
         a.id,
         a.public_slug,
         a.auction_name,
         a.venue,
         a.auction_date,
         a.total_purse_per_team,
         a.auction_logo_url,
         a.status,
         o.organization_name AS organization_name
       FROM auctions a
       LEFT JOIN organizations o ON a.organization_id = o.id
       WHERE a.is_active = 1 AND COALESCE(a.is_deleted, 0) = 0 AND a.status != 'COMPLETED'
       ORDER BY
         CASE a.status WHEN 'LIVE' THEN 0 WHEN 'PAUSED' THEN 1 ELSE 2 END,
         a.auction_date ASC,
         a.id DESC`
    );

    res.json(rows);
  } catch (error) {
    console.error("public auctions error", error);
    sendError(res, error);
  }
});

module.exports = router;
