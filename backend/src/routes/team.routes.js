const express = require("express");
const multer = require("multer");
const xlsx = require("xlsx");
const path = require("path");
const fs = require("fs");
const pool = require("../config/db");
const { authMiddleware, requireRole } = require("../middleware/authMiddleware");
const { userHasAuctionAccess } = require("../middleware/accessMiddleware");
const { sendError } = require("../utils/errors");
const { calculateMaxBids } = require("../utils/maxBid");
const cache = require("../utils/snapshotCache");

const router = express.Router();

const upload = multer({ dest: "src/uploads/" });

const logoUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      const dir = "src/uploads/team-logos";
      fs.mkdirSync(dir, { recursive: true });
      cb(null, dir);
    },
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname || ".png") || ".png";
      cb(null, `team-logo-${Date.now()}${ext}`);
    },
  }),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    if (!allowedTypes.includes(file.mimetype)) return cb(new Error("Only image files are allowed"));
    cb(null, true);
  },
});

async function assertAuctionAccess(req, res, auctionId) {
  const hasAccess = await userHasAuctionAccess(req.user, Number(auctionId));
  if (!hasAccess) {
    res.status(403).json({ message: "You do not have access to this auction" });
    return false;
  }
  return true;
}

router.get("/auction/:auctionId", authMiddleware, requireRole("AUCTION_ADMIN", "SUPER_ADMIN"), async (req, res) => {
  try {
    const auctionId = Number(req.params.auctionId);
    if (!(await assertAuctionAccess(req, res, auctionId))) return;

    /*
      SAFE TEAMS QUERY
      Do not join players here because older databases may not have players.team_id.
      This keeps Teams page working across old/new DB schemas.
    */
    const [rows] = await pool.query(
      `SELECT t.*, 
              COALESCE(NULLIF(t.total_purse, 0), NULLIF(a.total_purse_per_team, 0), NULLIF(a.default_purse_per_team, 0), 0) AS base_purse,
              COALESCE(t.top_up_amount, 0) AS top_up_amount,
              COALESCE(t.player_limit, a.players_per_team) AS player_limit
       FROM teams t
       JOIN auctions a ON a.id = t.auction_id
       WHERE t.auction_id = ?
         AND COALESCE(t.is_deleted, 0) = 0
       ORDER BY t.team_name`,
      [auctionId]
    );

    const [soldRows] = await pool.query(
      `SELECT sold_team_id AS team_id, COUNT(*) AS cnt, SUM(sold_price) AS spent
       FROM players
       WHERE auction_id = ? AND status = 'SOLD' AND sold_team_id IS NOT NULL AND COALESCE(is_deleted, 0) = 0
       GROUP BY sold_team_id`,
      [auctionId]
    );

    const soldByTeam = {};
    const spentByTeam = {};
    for (const row of soldRows) {
      soldByTeam[row.team_id] = Number(row.cnt);
      spentByTeam[row.team_id] = Number(row.spent);
    }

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
      console.error("Failed to calculate max bids in team routes", e);
    }

    const teams = rows.map((team) => {
      const basePurse = Number(team.base_purse || 0);
      const topUpAmount = Number(team.top_up_amount || 0);
      const totalPurse = basePurse + topUpAmount;
      const spent = spentByTeam[team.id] || 0;
      const balancePurse = Math.max(0, totalPurse - spent);
      const mb = maxBidMap[team.id];

      return {
        ...team,
        base_purse: basePurse,
        top_up_amount: topUpAmount,
        total_purse: totalPurse,
        balance_purse: balancePurse,
        remaining_purse: balancePurse,
        used_purse: spent,
        players_bought: Number(soldByTeam[team.id] || team.players_bought || 0),
        max_bid: mb ? mb.max_bid : balancePurse,
        max_bid_allowed: mb ? mb.max_bid : balancePurse,
        min_reserve_required: mb ? mb.min_reserve_required : 0,
      };
    });

    res.json(teams);
  } catch (error) {
    console.error("list teams error", error);
    sendError(res, error);
  }
});

router.patch("/:teamId/top-up", authMiddleware, requireRole("AUCTION_ADMIN", "SUPER_ADMIN"), async (req, res) => {
  try {
    const { teamId } = req.params;
    const { top_up_amount } = req.body;

    if (top_up_amount === undefined || isNaN(Number(top_up_amount))) {
      return res.status(400).json({ message: "Valid top_up_amount is required" });
    }

    const [existingRows] = await pool.query(
      `SELECT * FROM teams WHERE id = ? AND COALESCE(is_deleted, 0) = 0`,
      [teamId]
    );
    if (existingRows.length === 0) return res.status(404).json({ message: "Team not found" });

    const existingTeam = existingRows[0];
    if (!(await assertAuctionAccess(req, res, Number(existingTeam.auction_id)))) return;

    const finalTopUp = Number(top_up_amount);
    await pool.query(
      `UPDATE teams SET top_up_amount = ? WHERE id = ?`,
      [finalTopUp, teamId]
    );

    // Invalidate snapshot cache for real-time updates
    cache.del(`snapshot:${existingTeam.auction_id}`);

    // Compute updated team metrics for response
    const [[aRow]] = await pool.query(
      `SELECT total_purse_per_team, default_purse_per_team FROM auctions WHERE id = ?`,
      [existingTeam.auction_id]
    );
    const basePurse = Number(existingTeam.total_purse || aRow?.total_purse_per_team || aRow?.default_purse_per_team || 0);
    const totalPurse = basePurse + finalTopUp;
    const [[spentRow]] = await pool.query(
      `SELECT COALESCE(SUM(sold_price), 0) AS spent FROM players
       WHERE auction_id = ? AND sold_team_id = ? AND status = 'SOLD' AND COALESCE(is_deleted, 0) = 0`,
      [existingTeam.auction_id, teamId]
    );
    const spent = Number(spentRow?.spent || 0);
    const balancePurse = Math.max(0, totalPurse - spent);

    // Recalculate max bid
    const maxBids = await calculateMaxBids(pool, existingTeam.auction_id, null);
    const mb = maxBids.find((t) => t.team_id === Number(teamId));

    res.json({
      message: "Top up updated successfully",
      team_id: Number(teamId),
      base_purse: basePurse,
      top_up_amount: finalTopUp,
      total_purse: totalPurse,
      remaining_purse: balancePurse,
      balance_purse: balancePurse,
      used_purse: spent,
      max_bid: mb ? mb.max_bid : balancePurse,
      max_bid_allowed: mb ? mb.max_bid : balancePurse,
    });
  } catch (error) {
    console.error("top-up team error", error);
    sendError(res, error);
  }
});

router.get("/recent", authMiddleware, requireRole("AUCTION_ADMIN", "SUPER_ADMIN"), async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT t.*
       FROM teams t
       JOIN (
           SELECT MAX(t2.id) as max_id
           FROM teams t2
           JOIN auctions a ON t2.auction_id = a.id
           JOIN organization_admins oa ON a.organization_id = oa.organization_id
           WHERE oa.user_id = ? AND COALESCE(t2.is_deleted, 0) = 0
           GROUP BY t2.team_name, t2.short_name, t2.owner_name, t2.logo_url
       ) latest_teams ON t.id = latest_teams.max_id
       ORDER BY t.created_at DESC
       LIMIT 6`,
      [req.user.userId]
    );
    res.json(rows);
  } catch (error) {
    console.error("recent teams error", error);
    sendError(res, error);
  }
});

router.post("/", authMiddleware, requireRole("AUCTION_ADMIN", "SUPER_ADMIN"), async (req, res) => {
  try {
    const { auction_id, team_name, short_name, owner_name, owner_mobile, total_purse, player_limit, logo_url, team_whatsapp_group_link } = req.body;

    if (!auction_id || !team_name) {
      return res.status(400).json({ message: "auction_id and team_name are required" });
    }

    if (!(await assertAuctionAccess(req, res, Number(auction_id)))) return;

    const purse = Number(total_purse || 0);

    if (purse < 0) {
      return res.status(400).json({ message: "Total purse cannot be negative" });
    }

    const trimmedTeamName = String(team_name).trim();

    // Check if team already exists for this auction (active or soft-deleted)
    const [existing] = await pool.query(
      `SELECT id, is_deleted, remaining_purse, total_purse FROM teams
       WHERE auction_id = ? AND LOWER(TRIM(team_name)) = LOWER(?)
       ORDER BY id DESC LIMIT 1`,
      [auction_id, trimmedTeamName]
    );

    if (existing.length > 0) {
      const existingTeam = existing[0];
      const [[spentRow]] = await pool.query(
        `SELECT COALESCE(SUM(sold_price), 0) AS spent FROM players
         WHERE auction_id = ? AND sold_team_id = ? AND status = 'SOLD' AND COALESCE(is_deleted, 0) = 0`,
        [auction_id, existingTeam.id]
      );
      const spent = Number(spentRow?.spent || 0);
      const newRemainingPurse = Math.max(0, purse - spent);

      // Override / update existing record and revive if soft-deleted
      await pool.query(
        `UPDATE teams
         SET team_name = ?,
             short_name = COALESCE(?, short_name),
             owner_name = COALESCE(?, owner_name),
             owner_mobile = COALESCE(?, owner_mobile),
             total_purse = ?,
             remaining_purse = ?,
             player_limit = COALESCE(?, player_limit),
             logo_url = COALESCE(?, logo_url),
             team_whatsapp_group_link = COALESCE(?, team_whatsapp_group_link),
             is_deleted = 0,
             status = 'ACTIVE'
         WHERE id = ?`,
        [
          trimmedTeamName,
          short_name ? String(short_name).trim() : null,
          owner_name ? String(owner_name).trim() : null,
          owner_mobile ? String(owner_mobile).trim() : null,
          purse,
          newRemainingPurse,
          player_limit ? Number(player_limit) : null,
          logo_url || null,
          team_whatsapp_group_link || null,
          existingTeam.id,
        ]
      );

      return res.json({ message: "Team updated and saved", team_id: existingTeam.id });
    }

    const [result] = await pool.query(
      `INSERT INTO teams
       (auction_id, team_name, short_name, owner_name, owner_mobile, total_purse, remaining_purse, player_limit, logo_url, team_whatsapp_group_link, is_deleted, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'ACTIVE')`,
      [
        auction_id,
        trimmedTeamName,
        short_name ? String(short_name).trim() : null,
        owner_name ? String(owner_name).trim() : null,
        owner_mobile ? String(owner_mobile).trim() : null,
        purse,
        purse,
        player_limit ? Number(player_limit) : null,
        logo_url || null,
        team_whatsapp_group_link || null,
      ]
    );

    res.json({ message: "Team created", team_id: result.insertId });
  } catch (error) {
    console.error("create team error", error);
    sendError(res, error);
  }
});

router.put("/:teamId", authMiddleware, requireRole("AUCTION_ADMIN", "SUPER_ADMIN"), async (req, res) => {
  try {
    const { teamId } = req.params;
    const { team_name, short_name, owner_name, owner_mobile, total_purse, remaining_purse, player_limit, logo_url, team_whatsapp_group_link, status } = req.body;

    if (!team_name) {
      return res.status(400).json({ message: "team_name is required" });
    }

    const [existingRows] = await pool.query(`SELECT * FROM teams WHERE id = ? AND COALESCE(is_deleted, 0) = 0`, [teamId]);
    if (existingRows.length === 0) return res.status(404).json({ message: "Team not found" });

    const existingTeam = existingRows[0];
    if (!(await assertAuctionAccess(req, res, Number(existingTeam.auction_id)))) return;

    const finalTotalPurse = total_purse !== undefined && total_purse !== null ? Number(total_purse) : Number(existingTeam.total_purse || 0);
    const [[spentRow]] = await pool.query(
      `SELECT COALESCE(SUM(sold_price), 0) AS spent FROM players
       WHERE auction_id = ? AND sold_team_id = ? AND status = 'SOLD' AND COALESCE(is_deleted, 0) = 0`,
      [existingTeam.auction_id, teamId]
    );
    const spent = Number(spentRow?.spent || 0);
    const finalRemainingPurse = Math.max(0, finalTotalPurse - spent);

    await pool.query(
      `UPDATE teams
       SET team_name = ?, short_name = ?, owner_name = ?, owner_mobile = ?, total_purse = ?, remaining_purse = ?, balance_purse = ?,
           player_limit = ?, logo_url = ?, team_whatsapp_group_link = ?, status = ?
       WHERE id = ?`,
      [
        team_name,
        short_name || null,
        owner_name || null,
        owner_mobile || null,
        finalTotalPurse,
        finalRemainingPurse,
        finalRemainingPurse,
        player_limit ? Number(player_limit) : null,
        logo_url || null,
        team_whatsapp_group_link || null,
        status || existingTeam.status || "ACTIVE",
        teamId,
      ]
    );

    res.json({ message: "Team updated successfully" });
  } catch (error) {
    console.error("update team error", error);
    sendError(res, error);
  }
});

router.post("/upload-logo", authMiddleware, requireRole("AUCTION_ADMIN", "SUPER_ADMIN"), logoUpload.single("logo"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: "Logo file is required" });

    const baseUrl = process.env.APP_BASE_URL || "http://localhost:5000";
    const logoUrl = `${baseUrl}/uploads/team-logos/${req.file.filename}`;

    res.json({ message: "Logo uploaded successfully", logo_url: logoUrl });
  } catch (error) {
    console.error("upload logo error", error);
    sendError(res, error);
  }
});

router.post("/upload/:auctionId", authMiddleware, requireRole("AUCTION_ADMIN", "SUPER_ADMIN"), upload.single("file"), async (req, res) => {
  try {
    const auctionId = Number(req.params.auctionId);
    if (!(await assertAuctionAccess(req, res, auctionId))) return;
    if (!req.file) return res.status(400).json({ message: "Excel file is required" });

    const workbook = xlsx.readFile(req.file.path);
    const sheetName = workbook.SheetNames[0];
    const rows = xlsx.utils.sheet_to_json(workbook.Sheets[sheetName]);

    let inserted = 0;

    for (const row of rows) {
      const teamName = row["Team Name"] || row.team_name;
      if (!teamName) continue;

      const trimmedName = String(teamName).trim();
      const ownerName = row["Owner Name"] || row.owner_name ? String(row["Owner Name"] || row.owner_name).trim() : null;
      const ownerMobile = row["Owner Mobile"] || row.owner_mobile ? String(row["Owner Mobile"] || row.owner_mobile).trim() : null;
      const totalPurse = Number(row["Total Purse"] || row.total_purse || 0);
      const logoUrl = row["Logo URL"] || row.logo_url || null;
      const groupLink = row["WhatsApp Group Link"] || row.team_whatsapp_group_link || null;

      // Check if team exists in this auction
      const [existing] = await pool.query(
        `SELECT id, total_purse, remaining_purse FROM teams
         WHERE auction_id = ? AND LOWER(TRIM(team_name)) = LOWER(?)
         ORDER BY id DESC LIMIT 1`,
        [auctionId, trimmedName]
      );

      if (existing.length > 0) {
        const existingTeam = existing[0];
        const spent = Math.max(0, Number(existingTeam.total_purse || 0) - Number(existingTeam.remaining_purse || 0));
        const newRemaining = Math.max(0, totalPurse - spent);

        await pool.query(
          `UPDATE teams
           SET team_name = ?,
               owner_name = COALESCE(?, owner_name),
               owner_mobile = COALESCE(?, owner_mobile),
               total_purse = ?,
               remaining_purse = ?,
               logo_url = COALESCE(?, logo_url),
               team_whatsapp_group_link = COALESCE(?, team_whatsapp_group_link),
               is_deleted = 0,
               status = 'ACTIVE'
           WHERE id = ?`,
          [trimmedName, ownerName, ownerMobile, totalPurse, newRemaining, logoUrl, groupLink, existingTeam.id]
        );
      } else {
        await pool.query(
          `INSERT INTO teams
           (auction_id, team_name, owner_name, owner_mobile, total_purse, remaining_purse, logo_url, team_whatsapp_group_link, is_deleted, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 'ACTIVE')`,
          [auctionId, trimmedName, ownerName, ownerMobile, totalPurse, totalPurse, logoUrl, groupLink]
        );
      }

      inserted++;
    }

    res.json({ message: "Teams uploaded successfully", count: inserted });
  } catch (error) {
    console.error("upload teams error", error);
    sendError(res, error);
  }
});

router.post("/bulk-delete", authMiddleware, requireRole("AUCTION_ADMIN", "SUPER_ADMIN"), async (req, res) => {
  const connection = await pool.getConnection();

  try {
    const teamIds = Array.isArray(req.body.teamIds)
      ? req.body.teamIds.map((id) => Number(id)).filter(Boolean)
      : [];

    if (teamIds.length === 0) {
      return res.status(400).json({ message: "Please select at least one team" });
    }

    await connection.beginTransaction();

    const placeholders = teamIds.map(() => "?").join(",");
    const [teams] = await connection.query(
      `SELECT id, auction_id, team_name
       FROM teams
       WHERE id IN (${placeholders})
         AND COALESCE(is_deleted, 0) = 0`,
      teamIds
    );

    if (teams.length === 0) {
      await connection.rollback();
      return res.status(404).json({ message: "Selected teams were not found" });
    }

    const auctionIds = [...new Set(teams.map((team) => Number(team.auction_id)))];
    for (const auctionId of auctionIds) {
      if (!(await assertAuctionAccess(req, res, auctionId))) {
        await connection.rollback();
        return;
      }
    }

    const validIds = teams.map((team) => Number(team.id));
    const validPlaceholders = validIds.map(() => "?").join(",");

    await connection.query(
      `UPDATE teams
       SET is_deleted = 1
       WHERE id IN (${validPlaceholders})`,
      validIds
    );

    await connection.commit();

    res.json({
      message: `${validIds.length} team${validIds.length === 1 ? "" : "s"} deleted successfully`,
      deletedCount: validIds.length,
    });
  } catch (error) {
    await connection.rollback();
    console.error("bulk delete teams error", error);
    sendError(res, error);
  } finally {
    connection.release();
  }
});

router.delete("/:teamId", authMiddleware, requireRole("AUCTION_ADMIN", "SUPER_ADMIN"), async (req, res) => {
  const connection = await pool.getConnection();

  try {
    const teamId = Number(req.params.teamId);
    if (!teamId) return res.status(400).json({ message: "Valid teamId is required" });

    await connection.beginTransaction();

    const [teams] = await connection.query(
      `SELECT * FROM teams WHERE id = ? AND COALESCE(is_deleted, 0) = 0`,
      [teamId]
    );

    if (teams.length === 0) {
      await connection.rollback();
      return res.status(404).json({ message: "Team not found" });
    }

    const team = teams[0];
    if (!(await assertAuctionAccess(req, res, Number(team.auction_id)))) {
      await connection.rollback();
      return;
    }

    /*
      SAFE DELETE FOR CURRENT DB
      Older player table has no team_id, so do not query players.team_id here.
      Team is soft-deleted only. After final DB schema is normalized, sold-player validation can be re-enabled.
    */

    await connection.query(
      `UPDATE teams
       SET is_deleted = 1
       WHERE id = ?`,
      [teamId]
    );

    await connection.commit();
    res.json({ message: "Team deleted successfully" });
  } catch (error) {
    await connection.rollback();
    console.error("delete team error", error);
    sendError(res, error);
  } finally {
    connection.release();
  }
});

module.exports = router;
