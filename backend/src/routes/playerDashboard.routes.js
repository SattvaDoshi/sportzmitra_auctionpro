"use strict";

const express = require("express");
const multer = require("multer");
const path = require("path");
const pool = require("../config/db");
const { authMiddleware } = require("../middleware/authMiddleware");
const { sendError } = require("../utils/errors");
const { processUploadedPlayerPhoto } = require("../utils/playerPhotoProcessor");
const { emitAuctionSnapshot, emitAuctionUpdate } = require("../socket");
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

// All routes here require authentication
router.use(authMiddleware);

// ── GET /api/player/dashboard ────────────────────────────────────────────────
router.get("/dashboard", async (req, res) => {
  try {
    const userId = req.user.userId;
    const userMobile = req.user.mobile || "";
    const cleanMobile = String(userMobile).replace(/\D/g, "").slice(-10);

    // 1. Get player profile
    let [[profile]] = await pool.query(
      `SELECT * FROM player_profiles 
       WHERE user_id = ? OR (normalized_mobile IS NOT NULL AND RIGHT(normalized_mobile, 10) = ?)
       LIMIT 1`,
      [userId, cleanMobile]
    );

    if (!profile) {
      // Create empty profile from users record
      const [[u]] = await pool.query(`SELECT id, name, mobile, email FROM users WHERE id = ?`, [userId]);
      if (u) {
        await pool.query(
          `INSERT INTO player_profiles (user_id, player_name, mobile, normalized_mobile, email)
           VALUES (?, ?, ?, ?, ?)`,
          [u.id, u.name, u.mobile, cleanMobile, u.email]
        );
        const [[newProf]] = await pool.query(`SELECT * FROM player_profiles WHERE user_id = ?`, [u.id]);
        profile = newProf;
      }
    }

    // 2. Fetch all registered player instances in auctions
    const [participations] = await pool.query(
      `SELECT 
         p.id AS player_id,
         p.auction_id,
         p.status AS player_status,
         p.sold_price,
         p.sold_at,
         p.category,
         p.player_role,
         p.base_price,
         p.serial_number,
         p.photo_url AS player_photo,
         t.id AS team_id,
         t.team_name AS sold_team_name,
         t.logo_url AS sold_team_logo,
         a.auction_name,
         a.public_slug,
         a.venue,
         a.auction_date,
         a.status AS auction_status,
         a.auction_logo_url,
         o.organization_name
       FROM players p
       JOIN auctions a ON a.id = p.auction_id
       LEFT JOIN teams t ON t.id = p.sold_team_id
       LEFT JOIN organizations o ON o.id = a.organization_id
       WHERE (p.user_id = ? OR (p.normalized_mobile IS NOT NULL AND RIGHT(p.normalized_mobile, 10) = ?))
         AND COALESCE(p.is_deleted, 0) = 0
         AND COALESCE(a.is_deleted, 0) = 0
       ORDER BY 
         CASE WHEN a.status IN ('LIVE', 'PAUSED') THEN 0 ELSE 1 END,
         a.auction_date DESC,
         p.id DESC`,
      [userId, cleanMobile]
    );

    const liveAuctions = [];
    const upcomingAuctions = [];
    const lastAuctions = [];
    const registeredAuctionIds = new Set();

    for (const item of participations) {
      registeredAuctionIds.add(item.auction_id);
      if (item.auction_status === "LIVE" || item.auction_status === "PAUSED") {
        liveAuctions.push(item);
      } else if (item.auction_status === "COMPLETED" || ["SOLD", "UNSOLD", "FINAL_UNSOLD"].includes(item.player_status)) {
        lastAuctions.push(item);
      } else {
        upcomingAuctions.push(item);
      }
    }

    // 3. Fetch available open auctions for 1-click RSVP
    const [allActiveAuctions] = await pool.query(
      `SELECT 
         a.id,
         a.auction_name,
         a.public_slug,
         a.venue,
         a.auction_date,
         a.auction_logo_url,
         a.status AS auction_status,
         a.settings_json,
         o.organization_name
       FROM auctions a
       LEFT JOIN organizations o ON o.id = a.organization_id
       WHERE a.is_active = 1 
         AND COALESCE(a.is_deleted, 0) = 0 
         AND a.status != 'COMPLETED'
       ORDER BY a.auction_date ASC, a.id DESC`
    );

    const availableAuctions = [];
    for (const a of allActiveAuctions) {
      let s = {};
      if (typeof a.settings_json === "object" && a.settings_json !== null) {
        s = a.settings_json;
      } else {
        try { s = JSON.parse(a.settings_json || "{}"); } catch (_) {}
      }
      const isOpen = s.registration_form_open !== false;
      const isRegistered = registeredAuctionIds.has(a.id);
      const playerLimit = s.registration_player_limit ? Number(s.registration_player_limit) : null;

      if (isOpen && !isRegistered) {
        if (playerLimit !== null && playerLimit > 0) {
          const [[cntRow]] = await pool.query(
            `SELECT COUNT(*) AS count FROM players WHERE auction_id = ? AND COALESCE(is_deleted, 0) = 0`,
            [a.id]
          );
          if (Number(cntRow?.count || 0) >= playerLimit) continue;
        }
        availableAuctions.push({
          id: a.id,
          auction_name: a.auction_name,
          public_slug: a.public_slug,
          venue: a.venue,
          auction_date: a.auction_date,
          auction_logo_url: a.auction_logo_url,
          status: a.auction_status,
          organization_name: a.organization_name,
        });
      }
    }

    res.json({
      profile: profile || {},
      liveAuctions,
      upcomingAuctions,
      lastAuctions,
      availableAuctions,
    });
  } catch (error) {
    console.error("player dashboard error", error);
    sendError(res, error);
  }
});

// ── PUT /api/player/profile ──────────────────────────────────────────────────
router.put("/profile", async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const userId = req.user.userId;
    const {
      player_name,
      email,
      photo_url,
      original_photo_url,
      category,
      player_role,
      batting_style,
      bowling_style,
      base_price,
      tshirt_size,
      age,
      area,
      previous_team,
      extra_data,
    } = req.body;

    if (!player_name || !player_name.trim()) {
      return res.status(400).json({ message: "Player name is required" });
    }

    await conn.beginTransaction();

    // 1. Update user record
    await conn.query(
      `UPDATE users SET name = ?, email = COALESCE(?, email), updated_at = NOW() WHERE id = ?`,
      [player_name.trim(), email ? email.trim() : null, userId]
    );

    // 2. Update player_profiles
    await conn.query(
      `UPDATE player_profiles SET
         player_name = ?,
         email = COALESCE(?, email),
         photo_url = COALESCE(?, photo_url),
         original_photo_url = COALESCE(?, original_photo_url),
         category = COALESCE(?, category),
         player_role = COALESCE(?, player_role),
         batting_style = COALESCE(?, batting_style),
         bowling_style = COALESCE(?, bowling_style),
         base_price = COALESCE(?, base_price),
         tshirt_size = COALESCE(?, tshirt_size),
         age = COALESCE(?, age),
         area = COALESCE(?, area),
         previous_team = COALESCE(?, previous_team),
         extra_data = COALESCE(?, extra_data),
         updated_at = NOW()
       WHERE user_id = ?`,
      [
        player_name.trim(),
        email ? email.trim() : null,
        photo_url || null,
        original_photo_url || null,
        category || null,
        player_role || null,
        batting_style || null,
        bowling_style || null,
        base_price !== undefined ? Number(base_price) : null,
        tshirt_size || null,
        age ? Number(age) : null,
        area || null,
        previous_team || null,
        extra_data ? JSON.stringify(extra_data) : null,
        userId,
      ]
    );

    // 3. Sync to any available/pending player records for upcoming auctions
    await conn.query(
      `UPDATE players SET
         player_name = ?,
         player_email = COALESCE(?, player_email),
         photo_url = COALESCE(?, photo_url),
         category = COALESCE(?, category),
         player_role = COALESCE(?, player_role),
         tshirt_size = COALESCE(?, tshirt_size),
         age = COALESCE(?, age),
         area = COALESCE(?, area),
         previous_team = COALESCE(?, previous_team),
         batting_style = COALESCE(?, batting_style),
         bowling_style = COALESCE(?, bowling_style),
         updated_at = NOW()
       WHERE user_id = ? AND status = 'AVAILABLE'`,
      [
        player_name.trim(),
        email ? email.trim() : null,
        photo_url || null,
        category || null,
        player_role || null,
        tshirt_size || null,
        age ? Number(age) : null,
        area || null,
        previous_team || null,
        batting_style || null,
        bowling_style || null,
        userId,
      ]
    );

    await conn.commit();

    const [[updatedProf]] = await pool.query(
      `SELECT * FROM player_profiles WHERE user_id = ? LIMIT 1`,
      [userId]
    );

    res.json({
      message: "Profile updated successfully!",
      profile: updatedProf,
    });
  } catch (error) {
    await conn.rollback();
    console.error("player profile update error", error);
    sendError(res, error);
  } finally {
    conn.release();
  }
});

// ── POST /api/player/photo ───────────────────────────────────────────────────
router.post("/photo", photoUpload.single("photo"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: "Photo file is required" });
    const processed = await processUploadedPlayerPhoto(req, req.file);

    // Update profile with photo
    if (processed.photo_url) {
      await pool.query(
        `UPDATE player_profiles SET 
           photo_url = ?, 
           original_photo_url = ?, 
           updated_at = NOW() 
         WHERE user_id = ?`,
        [processed.photo_url, processed.original_photo_url || null, req.user.userId]
      );
    }

    res.json({
      message: "Photo uploaded successfully",
      ...processed,
    });
  } catch (error) {
    console.error("player photo upload error", error);
    sendError(res, error);
  }
});

// ── POST /api/player/rsvp ────────────────────────────────────────────────────
router.post("/rsvp", async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const userId = req.user.userId;
    const { auction_id, public_slug } = req.body;

    // Resolve auction
    let targetAuctionId = auction_id ? Number(auction_id) : null;
    if (!targetAuctionId && public_slug) {
      const [[aRow]] = await conn.query(
        `SELECT id FROM auctions WHERE public_slug = ? OR auction_code = ? LIMIT 1`,
        [public_slug, public_slug]
      );
      targetAuctionId = aRow?.id;
    }

    if (!targetAuctionId) {
      return res.status(400).json({ message: "Valid auction ID or public slug is required" });
    }

    const [[auction]] = await conn.query(
      `SELECT id, organization_id, auction_name, status, settings_json, default_base_price 
       FROM auctions 
       WHERE id = ? AND COALESCE(is_deleted,0) = 0 LIMIT 1`,
      [targetAuctionId]
    );

    if (!auction) return res.status(404).json({ message: "Auction not found" });

    let settings = {};
    if (typeof auction.settings_json === "object" && auction.settings_json !== null) {
      settings = auction.settings_json;
    } else {
      try { settings = JSON.parse(auction.settings_json || "{}"); } catch (_) {}
    }
    if (settings.registration_form_open === false) {
      return res.status(400).json({ message: "Registrations for this auction are closed." });
    }
    const regLimit = settings.registration_player_limit ? Number(settings.registration_player_limit) : null;
    if (regLimit !== null && regLimit > 0) {
      const [[cntRow]] = await conn.query(
        `SELECT COUNT(*) AS count FROM players WHERE auction_id = ? AND COALESCE(is_deleted, 0) = 0`,
        [targetAuctionId]
      );
      if (Number(cntRow?.count || 0) >= regLimit) {
        return res.status(400).json({ message: "Registration limit reached for this auction." });
      }
    }

    // Get user profile
    const [[profile]] = await conn.query(
      `SELECT * FROM player_profiles WHERE user_id = ? LIMIT 1`,
      [userId]
    );

    if (!profile) {
      return res.status(400).json({ message: "Please complete your player profile before RSVPing." });
    }

    const cleanMobile = String(profile.normalized_mobile || profile.mobile || "").replace(/\D/g, "").slice(-10);

    // Resolve category and base price from auction categories
    const [auctionCats] = await conn.query(
      `SELECT id, category_name, base_price, bid_increment 
       FROM auction_categories 
       WHERE auction_id = ? AND COALESCE(status, 'ACTIVE') = 'ACTIVE' 
       ORDER BY display_order ASC, id ASC`,
      [targetAuctionId]
    );

    let rawCategory = profile.category ? String(profile.category).trim() : "";
    let matchedCat = null;
    if (rawCategory && auctionCats.length > 0) {
      matchedCat = auctionCats.find(
        (c) => c.category_name.trim().toLowerCase() === rawCategory.toLowerCase()
      );
    }
    if (!matchedCat && auctionCats.length > 0) {
      matchedCat = auctionCats[0];
    }

    const finalCategory = matchedCat ? matchedCat.category_name : (rawCategory || "A");
    let finalBasePrice = Number(profile.base_price || 0);
    if (!finalBasePrice || finalBasePrice <= 0) {
      if (matchedCat && Number(matchedCat.base_price) > 0) {
        finalBasePrice = Number(matchedCat.base_price);
      } else if (Number(auction.default_base_price) > 0) {
        finalBasePrice = Number(auction.default_base_price);
      } else {
        const [[catPriceRow]] = await conn.query(
          `SELECT base_price FROM players 
           WHERE auction_id = ? AND category = ? AND base_price > 0 LIMIT 1`,
          [targetAuctionId, finalCategory]
        );
        if (catPriceRow?.base_price > 0) {
          finalBasePrice = Number(catPriceRow.base_price);
        } else {
          const [[anyPriceRow]] = await conn.query(
            `SELECT base_price FROM players WHERE auction_id = ? AND base_price > 0 LIMIT 1`,
            [targetAuctionId]
          );
          finalBasePrice = Number(anyPriceRow?.base_price || 0);
        }
      }
    }

    // Check if player is already in this auction
    const [existing] = await conn.query(
      `SELECT id, status FROM players 
       WHERE auction_id = ? 
         AND (user_id = ? OR (normalized_mobile IS NOT NULL AND RIGHT(normalized_mobile, 10) = ?))
         AND COALESCE(is_deleted, 0) = 0
       LIMIT 1`,
      [targetAuctionId, userId, cleanMobile]
    );

    if (existing.length > 0) {
      return res.json({
        message: "You are already registered for this auction!",
        player_id: existing[0].id,
        already_registered: true,
      });
    }

    await conn.beginTransaction();

    // Determine serial number
    const [[maxSerialRow]] = await conn.query(
      `SELECT MAX(CAST(serial_number AS UNSIGNED)) AS max_s FROM players WHERE auction_id = ?`,
      [targetAuctionId]
    );
    const finalSerial = String((maxSerialRow?.max_s || 0) + 1);

    const [pRes] = await conn.query(
      `INSERT INTO players
       (auction_id, organization_id, user_id, serial_number, player_name, player_mobile, normalized_mobile,
        player_email, photo_url, original_photo_url, category, player_role, base_price,
        tshirt_size, age, area, previous_team, batting_style, bowling_style,
        registration_source, status, extra_data)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'RSVP', 'AVAILABLE', ?)`,
      [
        targetAuctionId,
        auction.organization_id,
        userId,
        finalSerial,
        profile.player_name,
        profile.mobile,
        cleanMobile,
        profile.email,
        profile.photo_url,
        profile.original_photo_url,
        finalCategory,
        profile.player_role || "All-Rounder",
        finalBasePrice,
        profile.tshirt_size,
        profile.age,
        profile.area,
        profile.previous_team || "NA",
        profile.batting_style,
        profile.bowling_style,
        profile.extra_data ? JSON.stringify(profile.extra_data) : null,
      ]
    );

    // Also ensure org_players entry
    if (auction.organization_id) {
      const [existingOrg] = await conn.query(
        `SELECT id FROM org_players WHERE organization_id = ? AND (normalized_mobile = ? OR mobile = ?) LIMIT 1`,
        [auction.organization_id, cleanMobile, profile.mobile]
      );
      if (existingOrg.length === 0) {
        await conn.query(
          `INSERT INTO org_players
           (organization_id, player_name, mobile, normalized_mobile, email, photo_url, area, default_role, default_tshirt_size, created_source)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'RSVP')`,
          [
            auction.organization_id,
            profile.player_name,
            profile.mobile,
            cleanMobile,
            profile.email,
            profile.photo_url,
            profile.area,
            profile.player_role,
            profile.tshirt_size,
          ]
        );
      }
    }

    await conn.commit();

    cache.invalidate(targetAuctionId);
    if (typeof cache.del === "function") cache.del(`snapshot:${targetAuctionId}`);
    try {
      emitAuctionSnapshot(targetAuctionId);
      emitAuctionUpdate(targetAuctionId, {
        type: "PLAYER_REGISTERED",
        auctionId: targetAuctionId,
        playerId: pRes.insertId,
        playerName: profile.player_name,
      });
    } catch (_) {}

    res.json({
      message: `RSVP confirmed! You are now registered for ${auction.auction_name}.`,
      player_id: pRes.insertId,
      auction_name: auction.auction_name,
    });
  } catch (error) {
    await conn.rollback();
    console.error("player RSVP error", error);
    sendError(res, error);
  } finally {
    conn.release();
  }
});

module.exports = router;

