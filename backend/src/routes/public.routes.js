"use strict";

const express = require("express");
const multer = require("multer");
const path = require("path");
const jwt = require("jsonwebtoken");
const pool = require("../config/db");
const { mapPublicSnapshot } = require("../utils/spResults");
const { sendError } = require("../utils/errors");
const { getViewerCount, emitAuctionSnapshot, emitAuctionUpdate } = require("../socket");
const { calculateMaxBids } = require("../utils/maxBid");
const { processUploadedPlayerPhoto } = require("../utils/playerPhotoProcessor");
const { sendContactNotification, sendContactConfirmation } = require("../utils/mailer");
const cache = require("../utils/snapshotCache");

const router = express.Router();

const allowedImageTypes = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/heic",
  "image/heif",
  "application/octet-stream",
];

const photoUpload = multer({
  storage: multer.memoryStorage(),
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();
    const isAllowedExt = [".jpg", ".jpeg", ".png", ".webp", ".gif", ".heic", ".heif"].includes(ext);
    const isAllowedMime = allowedImageTypes.includes(String(file.mimetype || "").toLowerCase());
    if (isAllowedExt || isAllowedMime) return cb(null, true);
    cb(new Error("Only JPG, PNG, WEBP, HEIC or HEIF images are allowed"));
  },
  limits: { fileSize: 15 * 1024 * 1024 },
});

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

  // Attach dashboard_theme from settings_json
  try {
    const [[aRow]] = await pool.query(
      `SELECT settings_json FROM auctions WHERE id = ? LIMIT 1`,
      [auctionId]
    );
    let settings = {};
    if (typeof aRow?.settings_json === "object" && aRow.settings_json !== null) {
      settings = aRow.settings_json;
    } else {
      try { settings = JSON.parse(aRow?.settings_json || "{}"); } catch (_) {}
    }
    snapshot.dashboard_theme = settings.dashboard_theme ?? "blue";
    if (snapshot.auction) {
      snapshot.auction.dashboard_theme = snapshot.dashboard_theme;
    }
  } catch (_) {
    snapshot.dashboard_theme = "blue";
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

// ── GET /api/public/auction/:publicSlug/dashboard-theme ──────────────────────
router.get("/auction/:publicSlug/dashboard-theme", async (req, res) => {
  try {
    const auctionId = await resolveAuctionId(req.params.publicSlug);
    if (!auctionId) return res.status(404).json({ message: "Auction not found" });

    const [[row]] = await pool.query(
      `SELECT settings_json FROM auctions WHERE id = ? LIMIT 1`,
      [auctionId]
    );
    let settings = {};
    if (typeof row?.settings_json === "object" && row.settings_json !== null) {
      settings = row.settings_json;
    } else {
      try { settings = JSON.parse(row?.settings_json || "{}"); } catch (_) {}
    }

    res.json({ theme: settings.dashboard_theme ?? "blue" });
  } catch (error) {
    console.error("public dashboard theme error", error);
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
      if (typeof aRow?.settings_json === "object" && aRow.settings_json !== null) {
        settings = aRow.settings_json;
      } else {
        try { settings = JSON.parse(aRow?.settings_json || "{}"); } catch (_) {}
      }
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
         COALESCE(t.top_up_amount, 0) AS top_up_amount,
         (COALESCE(NULLIF(t.total_purse, 0), NULLIF(a.total_purse_per_team, 0), NULLIF(a.default_purse_per_team, 0), 0) + COALESCE(t.top_up_amount, 0)) AS total_purse,
         GREATEST(0, (COALESCE(NULLIF(t.total_purse, 0), NULLIF(a.total_purse_per_team, 0), NULLIF(a.default_purse_per_team, 0), 0) + COALESCE(t.top_up_amount, 0)) - COALESCE(SUM(p.sold_price), 0)) AS remaining_purse,
         COALESCE(SUM(p.sold_price), 0) AS used_amount,
         COUNT(p.id) AS players_purchased,
         GREATEST(0, (COALESCE(NULLIF(t.total_purse, 0), NULLIF(a.total_purse_per_team, 0), NULLIF(a.default_purse_per_team, 0), 0) + COALESCE(t.top_up_amount, 0)) - COALESCE(SUM(p.sold_price), 0)) AS max_bid_allowed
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
         o.organization_name AS organization_name,
         COUNT(DISTINCT t.id) AS teams_count,
         COUNT(DISTINCT p.id) AS players_count,
         COUNT(DISTINCT CASE WHEN p.status = 'SOLD' THEN p.id END) AS sold_count
       FROM auctions a
       LEFT JOIN organizations o ON a.organization_id = o.id
       LEFT JOIN teams t ON t.auction_id = a.id AND COALESCE(t.is_deleted, 0) = 0
       LEFT JOIN players p ON p.auction_id = a.id AND COALESCE(p.is_deleted, 0) = 0
       WHERE a.is_active = 1 AND COALESCE(a.is_deleted, 0) = 0
       GROUP BY a.id
       ORDER BY
         CASE
           WHEN a.status IN ('LIVE', 'PAUSED') THEN 0
           WHEN a.status = 'UPCOMING' OR a.status NOT IN ('COMPLETED') THEN 1
           ELSE 2
         END,
         a.auction_date ASC,
         a.id DESC`
    );

    res.json(rows);
  } catch (error) {
    console.error("public auctions error", error);
    sendError(res, error);
  }
});

// ── GET /api/public/pricing-plans ─────────────────────────────────────────────
router.get("/pricing-plans", async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT * FROM pricing_plans WHERE is_active = 1 ORDER BY plan_order ASC, id ASC`
    );
    res.json(rows);
  } catch (error) {
    console.error("public pricing plans error", error);
    sendError(res, error);
  }
});

// ── POST /api/public/contact ──────────────────────────────────────────────────
router.post("/contact", async (req, res) => {
  try {
    const { fullName, email, phone, tournamentName, selectedPlan, message } = req.body;

    if (!fullName || !email || !tournamentName || !message) {
      return res.status(400).json({ message: "Name, email, tournament name, and message are required." });
    }

    const [result] = await pool.query(
      `INSERT INTO contact_submissions (full_name, email, phone, tournament_name, selected_plan, message)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        String(fullName).trim(),
        String(email).trim(),
        phone ? String(phone).trim() : null,
        String(tournamentName).trim(),
        selectedPlan ? String(selectedPlan).trim() : null,
        String(message).trim(),
      ]
    );

    // Asynchronously send emails (don't block the HTTP response)
    sendContactNotification({
      fullName: String(fullName).trim(),
      email: String(email).trim(),
      phone: phone ? String(phone).trim() : null,
      tournamentName: String(tournamentName).trim(),
      selectedPlan: selectedPlan ? String(selectedPlan).trim() : null,
      message: String(message).trim(),
    }).catch((err) => console.error("Contact admin email failed:", err));

    sendContactConfirmation({
      fullName: String(fullName).trim(),
      email: String(email).trim(),
      tournamentName: String(tournamentName).trim(),
    }).catch((err) => console.error("Contact user confirmation email failed:", err));

    res.status(201).json({
      message: "Thank you! Your inquiry has been submitted. We'll get back to you shortly.",
      id: result.insertId,
    });
  } catch (error) {
    console.error("public contact form submission error", error);
    sendError(res, error);
  }
});

// ── GET /api/public/registration/:publicSlug ──────────────────────────────────
router.get("/registration/:publicSlug", async (req, res) => {
  try {
    const { publicSlug } = req.params;
    const auctionId = await resolveAuctionId(publicSlug);
    if (!auctionId) return res.status(404).json({ message: "Auction not found" });

    const [[auction]] = await pool.query(
      `SELECT a.id, a.auction_name, a.public_slug, a.auction_code, a.auction_logo_url,
              a.venue, a.auction_date, a.status, a.settings_json, a.organization_id,
              o.organization_name
       FROM auctions a
       LEFT JOIN organizations o ON o.id = a.organization_id
       WHERE a.id = ? AND COALESCE(a.is_deleted, 0) = 0 LIMIT 1`,
      [auctionId]
    );

    if (!auction) return res.status(404).json({ message: "Auction not found" });

    let settings = {};
    if (typeof auction.settings_json === "object" && auction.settings_json !== null) {
      settings = auction.settings_json;
    } else {
      try { settings = JSON.parse(auction.settings_json || "{}"); } catch (_) {}
    }

    // Check optional authenticated user
    let userProfile = null;
    let existingRegistration = null;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith("Bearer ")) {
      try {
        const decoded = jwt.verify(authHeader.split(" ")[1], process.env.JWT_SECRET);
        if (decoded?.userId) {
          const [[prof]] = await pool.query(
            `SELECT * FROM player_profiles WHERE user_id = ? OR mobile = ? LIMIT 1`,
            [decoded.userId, decoded.mobile || ""]
          );
          userProfile = prof || null;

          const cleanMob = String(decoded.mobile || "").replace(/\D/g, "").slice(-10);
          const [[regPlayer]] = await pool.query(
            `SELECT id, player_name, status, category, player_role, sold_price, sold_team_id
             FROM players 
             WHERE auction_id = ? 
               AND (user_id = ? OR (normalized_mobile IS NOT NULL AND RIGHT(normalized_mobile, 10) = ?))
               AND COALESCE(is_deleted, 0) = 0
             LIMIT 1`,
            [auctionId, decoded.userId, cleanMob]
          );
          if (regPlayer) {
            existingRegistration = {
              is_registered: true,
              player_id: regPlayer.id,
              status: regPlayer.status,
              category: regPlayer.category,
              role: regPlayer.player_role,
            };
          }
        }
      } catch (_) {}
    }

    // Categories
    let categoryList = [];
    try {
      const [categories] = await pool.query(
        `SELECT id, category_name FROM auction_categories WHERE auction_id = ? AND COALESCE(status, 'ACTIVE') = 'ACTIVE' ORDER BY display_order ASC, id ASC`,
        [auctionId]
      );
      categoryList = categories.map((c) => c.category_name).filter(Boolean);
    } catch (e) {
      console.warn("Could not fetch auction_categories:", e.message);
    }

    const [[countRow]] = await pool.query(
      `SELECT COUNT(*) AS count FROM players WHERE auction_id = ? AND COALESCE(is_deleted, 0) = 0`,
      [auctionId]
    );
    const registeredCount = Number(countRow?.count || 0);
    const playerLimit = settings.registration_player_limit ? Number(settings.registration_player_limit) : null;
    const limitReached = playerLimit !== null && playerLimit > 0 && registeredCount >= playerLimit;

    res.json({
      auction_id: auction.id,
      auction_name: auction.auction_name,
      organization_name: auction.organization_name,
      auction_logo_url: auction.auction_logo_url,
      venue: auction.venue,
      auction_date: auction.auction_date,
      status: auction.status,
      is_open: settings.registration_form_open ?? true,
      player_limit: playerLimit,
      registered_count: registeredCount,
      limit_reached: limitReached,
      fields: settings.registration_form_fields ?? null,
      theme: settings.dashboard_theme ?? "blue",
      categories: categoryList,
      user_profile: userProfile,
      existing_registration: existingRegistration,
    });
  } catch (error) {
    console.error("get public registration error", error);
    sendError(res, error);
  }
});

// ── POST /api/public/registration/:publicSlug/photo ───────────────────────────
router.post(
  "/registration/:publicSlug/photo",
  photoUpload.single("photo"),
  async (req, res) => {
    try {
      if (!req.file) return res.status(400).json({ message: "Photo file is required" });
      const processed = await processUploadedPlayerPhoto(req, req.file);
      res.json({
        message: "Photo uploaded and processed successfully",
        ...processed,
      });
    } catch (error) {
      console.error("public photo upload error", error);
      sendError(res, error);
    }
  }
);

// ── POST /api/public/registration/:publicSlug ─────────────────────────────────
router.post("/registration/:publicSlug", async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const { publicSlug } = req.params;
    const auctionId = await resolveAuctionId(publicSlug);
    if (!auctionId) return res.status(404).json({ message: "Auction not found" });

    const [[auction]] = await conn.query(
      `SELECT id, organization_id, auction_name, status, settings_json, default_base_price 
       FROM auctions WHERE id = ? AND COALESCE(is_deleted,0) = 0 LIMIT 1`,
      [auctionId]
    );
    if (!auction) return res.status(404).json({ message: "Auction not found" });

    let settings = {};
    if (typeof auction.settings_json === "object" && auction.settings_json !== null) {
      settings = auction.settings_json;
    } else {
      try { settings = JSON.parse(auction.settings_json || "{}"); } catch (_) {}
    }
    if (settings.registration_form_open === false) {
      return res.status(400).json({ message: "Registrations for this auction are currently closed." });
    }

    const { values } = req.body;
    if (!values || typeof values !== "object") {
      return res.status(400).json({ message: "Form values are required" });
    }

    const playerName = String(values.player_name || "").trim();
    const playerMobile = String(values.player_mobile || "").trim();
    if (!playerName) return res.status(400).json({ message: "Player name is required" });
    if (!playerMobile) return res.status(400).json({ message: "Mobile number is required" });

    const cleanMobile = playerMobile.replace(/\D/g, "").slice(-10);
    if (cleanMobile.length < 10) {
      return res.status(400).json({ message: "Please enter a valid 10-digit mobile number" });
    }

    const playerLimit = settings.registration_player_limit ? Number(settings.registration_player_limit) : null;
    if (playerLimit !== null && playerLimit > 0) {
      const [[alreadyReg]] = await conn.query(
        `SELECT id FROM players WHERE auction_id = ? AND normalized_mobile IS NOT NULL AND RIGHT(normalized_mobile, 10) = ? AND COALESCE(is_deleted, 0) = 0 LIMIT 1`,
        [auctionId, cleanMobile]
      );
      if (!alreadyReg) {
        const [[countRow]] = await conn.query(
          `SELECT COUNT(*) AS count FROM players WHERE auction_id = ? AND COALESCE(is_deleted, 0) = 0`,
          [auctionId]
        );
        if (Number(countRow?.count || 0) >= playerLimit) {
          return res.status(400).json({ message: "Registration limit reached. No more players can register for this auction." });
        }
      }
    }

    const playerEmail = values.player_email ? String(values.player_email).trim() : null;
    const playerRole = values.player_role ? String(values.player_role).trim() : "All-Rounder";

    // 1. Resolve category & base price from auction configuration
    const [auctionCats] = await conn.query(
      `SELECT id, category_name, base_price, bid_increment 
       FROM auction_categories 
       WHERE auction_id = ? AND COALESCE(status, 'ACTIVE') = 'ACTIVE' 
       ORDER BY display_order ASC, id ASC`,
      [auctionId]
    );

    let rawCategory = values.category ? String(values.category).trim() : "";
    let matchedCat = null;
    if (rawCategory && auctionCats.length > 0) {
      matchedCat = auctionCats.find(
        (c) => c.category_name.trim().toLowerCase() === rawCategory.toLowerCase()
      );
    }
    if (!matchedCat && auctionCats.length > 0) {
      matchedCat = auctionCats[0];
    }

    const category = matchedCat ? matchedCat.category_name : (rawCategory || "A");

    // Base price hierarchy:
    // User input (>0) -> Category base_price -> Auction default_base_price -> other players in auction
    let basePrice = Number(values.base_price || 0);
    if (!basePrice || basePrice <= 0) {
      if (matchedCat && Number(matchedCat.base_price) > 0) {
        basePrice = Number(matchedCat.base_price);
      } else if (Number(auction.default_base_price) > 0) {
        basePrice = Number(auction.default_base_price);
      } else {
        const [[catPriceRow]] = await conn.query(
          `SELECT base_price FROM players 
           WHERE auction_id = ? AND category = ? AND base_price > 0 LIMIT 1`,
          [auctionId, category]
        );
        if (catPriceRow?.base_price > 0) {
          basePrice = Number(catPriceRow.base_price);
        } else {
          const [[anyPriceRow]] = await conn.query(
            `SELECT base_price FROM players WHERE auction_id = ? AND base_price > 0 LIMIT 1`,
            [auctionId]
          );
          basePrice = Number(anyPriceRow?.base_price || 0);
        }
      }
    }

    const tshirtSize = values.tshirt_size ? String(values.tshirt_size).trim() : null;
    const age = values.age ? Number(values.age) : null;
    const area = values.area ? String(values.area).trim() : null;
    const previousTeam = values.previous_team ? String(values.previous_team).trim() : "NA";
    const battingStyle = values.batting_style ? String(values.batting_style).trim() : null;
    const bowlingStyle = values.bowling_style ? String(values.bowling_style).trim() : null;
    const photoUrl = values.photo_url || null;
    const originalPhotoUrl = values.original_photo_url || null;
    const serialNumber = values.serial_number ? String(values.serial_number).trim() : null;

    // Collect custom fields into extra_data
    const standardKeys = new Set([
      "player_name", "player_mobile", "player_email", "player_role", "category",
      "base_price", "tshirt_size", "age", "area", "previous_team",
      "batting_style", "bowling_style", "photo_url", "original_photo_url",
      "serial_number", "photo_processing_status", "photo_processing_mode"
    ]);
    const extraData = {};
    for (const [k, v] of Object.entries(values)) {
      if (!standardKeys.has(k) && v !== undefined && v !== null && v !== "") {
        extraData[k] = v;
      }
    }

    await conn.beginTransaction();

    // 1. Ensure user account exists
    let userId = null;
    const [existingUsers] = await conn.query(
      `SELECT u.id, u.name, u.mobile, u.email, ur.role 
       FROM users u
       LEFT JOIN user_roles ur ON ur.user_id = u.id
       WHERE u.mobile = ? OR RIGHT(u.mobile, 10) = ? LIMIT 1`,
      [playerMobile, cleanMobile]
    );

    if (existingUsers.length > 0) {
      userId = existingUsers[0].id;
      await conn.query(
        `UPDATE users SET name = COALESCE(?, name), email = COALESCE(?, email), updated_at = NOW() WHERE id = ?`,
        [playerName, playerEmail, userId]
      );
      if (!existingUsers[0].role) {
        await conn.query(`INSERT INTO user_roles (user_id, role) VALUES (?, 'PLAYER')`, [userId]);
      }
    } else {
      const [uRes] = await conn.query(
        `INSERT INTO users (name, mobile, email, status, is_mobile_verified, created_at, updated_at)
         VALUES (?, ?, ?, 'ACTIVE', 1, NOW(), NOW())`,
        [playerName, playerMobile, playerEmail]
      );
      userId = uRes.insertId;
      await conn.query(`INSERT INTO user_roles (user_id, role) VALUES (?, 'PLAYER')`, [userId]);
    }

    // 2. Upsert player_profiles
    const [existingProf] = await conn.query(
      `SELECT id FROM player_profiles WHERE user_id = ? OR RIGHT(normalized_mobile, 10) = ? LIMIT 1`,
      [userId, cleanMobile]
    );

    if (existingProf.length > 0) {
      await conn.query(
        `UPDATE player_profiles SET
           user_id = ?,
           player_name = ?,
           mobile = ?,
           normalized_mobile = ?,
           email = COALESCE(?, email),
           photo_url = COALESCE(?, photo_url),
           original_photo_url = COALESCE(?, original_photo_url),
           category = COALESCE(?, category),
           player_role = COALESCE(?, player_role),
           batting_style = COALESCE(?, batting_style),
           bowling_style = COALESCE(?, bowling_style),
           base_price = GREATEST(base_price, ?),
           tshirt_size = COALESCE(?, tshirt_size),
           age = COALESCE(?, age),
           area = COALESCE(?, area),
           previous_team = COALESCE(?, previous_team),
           extra_data = ?,
           updated_at = NOW()
         WHERE id = ?`,
        [
          userId, playerName, playerMobile, cleanMobile, playerEmail,
          photoUrl, originalPhotoUrl, category, playerRole, battingStyle, bowlingStyle,
          basePrice, tshirtSize, age, area, previousTeam,
          Object.keys(extraData).length > 0 ? JSON.stringify(extraData) : null,
          existingProf[0].id
        ]
      );
    } else {
      await conn.query(
        `INSERT INTO player_profiles
         (user_id, player_name, mobile, normalized_mobile, email, photo_url, original_photo_url,
          category, player_role, batting_style, bowling_style, base_price, tshirt_size, age, area, previous_team, extra_data)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          userId, playerName, playerMobile, cleanMobile, playerEmail, photoUrl, originalPhotoUrl,
          category, playerRole, battingStyle, bowlingStyle, basePrice, tshirtSize, age, area, previousTeam,
          Object.keys(extraData).length > 0 ? JSON.stringify(extraData) : null
        ]
      );
    }

    // 3. Upsert into org_players for the organization
    const orgId = auction.organization_id;
    if (orgId) {
      const [existingOrg] = await conn.query(
        `SELECT id FROM org_players WHERE organization_id = ? AND (normalized_mobile = ? OR mobile = ?) LIMIT 1`,
        [orgId, cleanMobile, playerMobile]
      );
      if (existingOrg.length > 0) {
        await conn.query(
          `UPDATE org_players SET
             player_name = ?,
             email = COALESCE(?, email),
             photo_url = COALESCE(?, photo_url),
             area = COALESCE(?, area),
             default_role = COALESCE(?, default_role),
             default_tshirt_size = COALESCE(?, default_tshirt_size),
             updated_at = NOW()
           WHERE id = ?`,
          [playerName, playerEmail, photoUrl, area, playerRole, tshirtSize, existingOrg[0].id]
        );
      } else {
        await conn.query(
          `INSERT INTO org_players
           (organization_id, player_name, mobile, normalized_mobile, email, photo_url, area, default_role, default_tshirt_size, created_source)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'FORM')`,
          [orgId, playerName, playerMobile, cleanMobile, playerEmail, photoUrl, area, playerRole, tshirtSize]
        );
      }
    }

    // 4. Insert or update in players table for this auction
    let playerId = null;
    const [existingAuctionPlayer] = await conn.query(
      `SELECT id, status FROM players 
       WHERE auction_id = ? 
         AND (user_id = ? OR (normalized_mobile IS NOT NULL AND RIGHT(normalized_mobile, 10) = ?))
         AND COALESCE(is_deleted, 0) = 0
       LIMIT 1`,
      [auctionId, userId, cleanMobile]
    );

    if (existingAuctionPlayer.length > 0) {
      playerId = existingAuctionPlayer[0].id;
      await conn.query(
        `UPDATE players SET
           user_id = ?,
           player_name = ?,
           player_mobile = ?,
           normalized_mobile = ?,
           player_email = COALESCE(?, player_email),
           photo_url = COALESCE(?, photo_url),
           category = COALESCE(?, category),
           player_role = COALESCE(?, player_role),
           base_price = CASE WHEN status = 'SOLD' THEN base_price ELSE ? END,
           tshirt_size = COALESCE(?, tshirt_size),
           age = COALESCE(?, age),
           area = COALESCE(?, area),
           previous_team = COALESCE(?, previous_team),
           batting_style = COALESCE(?, batting_style),
           bowling_style = COALESCE(?, bowling_style),
           serial_number = COALESCE(?, serial_number),
           extra_data = COALESCE(?, extra_data),
           updated_at = NOW()
         WHERE id = ?`,
        [
          userId, playerName, playerMobile, cleanMobile, playerEmail, photoUrl,
          category, playerRole, basePrice, tshirtSize, age, area, previousTeam,
          battingStyle, bowlingStyle, serialNumber,
          Object.keys(extraData).length > 0 ? JSON.stringify(extraData) : null,
          playerId
        ]
      );
    } else {
      let finalSerial = serialNumber;
      if (!finalSerial) {
        const [[maxSerialRow]] = await conn.query(
          `SELECT MAX(CAST(serial_number AS UNSIGNED)) AS max_s FROM players WHERE auction_id = ?`,
          [auctionId]
        );
        finalSerial = String((maxSerialRow?.max_s || 0) + 1);
      }

      const [pRes] = await conn.query(
        `INSERT INTO players
         (auction_id, organization_id, user_id, serial_number, player_name, player_mobile, normalized_mobile,
          player_email, photo_url, original_photo_url, category, player_role, base_price,
          tshirt_size, age, area, previous_team, batting_style, bowling_style,
          registration_source, status, extra_data)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'REGISTRATION_FORM', 'AVAILABLE', ?)`,
        [
          auctionId, orgId, userId, finalSerial, playerName, playerMobile, cleanMobile,
          playerEmail, photoUrl, originalPhotoUrl, category, playerRole, basePrice,
          tshirtSize, age, area, previousTeam, battingStyle, bowlingStyle,
          Object.keys(extraData).length > 0 ? JSON.stringify(extraData) : null
        ]
      );
      playerId = pRes.insertId;
    }

    await conn.commit();

    cache.invalidate(auctionId);
    if (typeof cache.del === "function") cache.del(`snapshot:${auctionId}`);
    try {
      emitAuctionSnapshot(auctionId);
      emitAuctionUpdate(auctionId, { type: "PLAYER_REGISTERED", auctionId, playerId, playerName });
    } catch (_) {}

    const token = jwt.sign(
      { userId, mobile: playerMobile, role: "PLAYER", name: playerName },
      process.env.JWT_SECRET,
      { expiresIn: "30d" }
    );

    const userObj = {
      id: userId,
      name: playerName,
      mobile: playerMobile,
      email: playerEmail,
      role: "PLAYER",
    };

    res.json({
      message: "Player registered successfully!",
      player_id: playerId,
      token,
      user: userObj,
    });
  } catch (error) {
    await conn.rollback();
    console.error("public registration submit error", error);
    sendError(res, error);
  } finally {
    conn.release();
  }
});

module.exports = router;
