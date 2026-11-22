const express = require("express");
const pool = require("../config/db");
const { authMiddleware, requireRole } = require("../middleware/authMiddleware");
const { sendError } = require("../utils/errors");

const router = express.Router();

router.post("/auction-admin", authMiddleware, requireRole("SUPER_ADMIN"), async (req, res) => {
  const conn = await pool.getConnection();

  try {
    const { name, mobile, email, organization_id } = req.body;

    if (!name || !mobile || !organization_id) {
      return res.status(400).json({ message: "Name, mobile and organization_id are required" });
    }

    await conn.beginTransaction();

    let userId;
    const [existingUsers] = await conn.query(`SELECT id FROM users WHERE mobile = ?`, [mobile]);

    if (existingUsers.length > 0) {
      userId = existingUsers[0].id;
      await conn.query(`UPDATE users SET name = ?, email = COALESCE(?, email), status = 'ACTIVE' WHERE id = ?`, [
        name,
        email || null,
        userId,
      ]);
    } else {
      const [userResult] = await conn.query(
        `INSERT INTO users (name, mobile, email, status, is_mobile_verified) VALUES (?, ?, ?, 'ACTIVE', TRUE)`,
        [name, mobile, email || null]
      );
      userId = userResult.insertId;
    }

    await conn.query(`INSERT IGNORE INTO user_roles (user_id, role) VALUES (?, 'AUCTION_ADMIN')`, [userId]);
    await conn.query(
      `INSERT IGNORE INTO organization_admins (organization_id, user_id, status) VALUES (?, ?, 'ACTIVE')`,
      [organization_id, userId]
    );

    await conn.commit();
    res.json({ message: "Auction admin assigned successfully", user_id: userId });
  } catch (error) {
    await conn.rollback();
    console.error("create auction admin error", error);
    sendError(res, error);
  } finally {
    conn.release();
  }
});

router.get("/organization/:id/admins", authMiddleware, requireRole("SUPER_ADMIN"), async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT u.id, u.name, u.mobile, u.email, oa.status 
       FROM organization_admins oa
       JOIN users u ON oa.user_id = u.id
       WHERE oa.organization_id = ? AND oa.status = 'ACTIVE'`,
      [req.params.id]
    );
    res.json(rows);
  } catch (error) {
    console.error("list organization admins error", error);
    sendError(res, error);
  }
});

router.delete("/auction-admin/:organization_id/:user_id", authMiddleware, requireRole("SUPER_ADMIN"), async (req, res) => {
  try {
    const [result] = await pool.query(
      `UPDATE organization_admins SET status = 'INACTIVE' 
       WHERE organization_id = ? AND user_id = ?`,
      [req.params.organization_id, req.params.user_id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Admin mapping not found" });
    }

    res.json({ message: "Admin removed from organization" });
  } catch (error) {
    console.error("remove auction admin error", error);
    sendError(res, error);
  }
});

// ── Contact Submissions (Inquiries) ──────────────────────────────────────────
router.get("/contact-submissions", authMiddleware, requireRole("SUPER_ADMIN"), async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT * FROM contact_submissions ORDER BY id DESC`
    );
    res.json(rows);
  } catch (error) {
    console.error("get contact submissions error", error);
    sendError(res, error);
  }
});

router.patch("/contact-submissions/:id", authMiddleware, requireRole("SUPER_ADMIN"), async (req, res) => {
  try {
    const { id } = req.params;
    const { status, admin_notes } = req.body;

    const updates = [];
    const values = [];

    if (status !== undefined) {
      updates.push("status = ?");
      values.push(status);
    }
    if (admin_notes !== undefined) {
      updates.push("admin_notes = ?");
      values.push(admin_notes);
    }

    if (updates.length === 0) {
      return res.status(400).json({ message: "No fields to update" });
    }

    values.push(id);
    await pool.query(
      `UPDATE contact_submissions SET ${updates.join(", ")}, updated_at = NOW() WHERE id = ?`,
      values
    );

    res.json({ message: "Inquiry updated successfully" });
  } catch (error) {
    console.error("update contact submission error", error);
    sendError(res, error);
  }
});

router.delete("/contact-submissions/:id", authMiddleware, requireRole("SUPER_ADMIN"), async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query(`DELETE FROM contact_submissions WHERE id = ?`, [id]);
    res.json({ message: "Inquiry deleted successfully" });
  } catch (error) {
    console.error("delete contact submission error", error);
    sendError(res, error);
  }
});

// ── Pricing Plans ────────────────────────────────────────────────────────────
router.get("/pricing-plans", authMiddleware, requireRole("SUPER_ADMIN"), async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT * FROM pricing_plans ORDER BY plan_order ASC, id ASC`
    );
    res.json(rows);
  } catch (error) {
    console.error("get super-admin pricing plans error", error);
    sendError(res, error);
  }
});

router.post("/pricing-plans", authMiddleware, requireRole("SUPER_ADMIN"), async (req, res) => {
  try {
    const {
      name,
      teams,
      price,
      price_unit = "/ auction",
      period = "One-time per auction",
      badge = "",
      tagline = "",
      features = [],
      button_text = "Choose this plan",
      is_featured = false,
      is_active = true,
      plan_order = 1,
    } = req.body;

    if (!name || teams === undefined) {
      return res.status(400).json({ message: "Plan name and number of teams are required" });
    }

    const [result] = await pool.query(
      `INSERT INTO pricing_plans 
       (name, teams, price, price_unit, period, badge, tagline, features, button_text, is_featured, is_active, plan_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        name,
        Number(teams),
        price === "" || price === null || price === undefined ? null : Number(price),
        price_unit,
        period,
        badge,
        tagline,
        JSON.stringify(Array.isArray(features) ? features : []),
        button_text,
        is_featured ? 1 : 0,
        is_active ? 1 : 0,
        Number(plan_order || 1),
      ]
    );

    res.status(201).json({ message: "Pricing plan created successfully", id: result.insertId });
  } catch (error) {
    console.error("create pricing plan error", error);
    sendError(res, error);
  }
});

router.put("/pricing-plans/:id", authMiddleware, requireRole("SUPER_ADMIN"), async (req, res) => {
  try {
    const { id } = req.params;
    const {
      name,
      teams,
      price,
      price_unit,
      period,
      badge,
      tagline,
      features,
      button_text,
      is_featured,
      is_active,
      plan_order,
    } = req.body;

    const [existing] = await pool.query(`SELECT id FROM pricing_plans WHERE id = ?`, [id]);
    if (existing.length === 0) {
      return res.status(404).json({ message: "Pricing plan not found" });
    }

    await pool.query(
      `UPDATE pricing_plans SET
         name = COALESCE(?, name),
         teams = COALESCE(?, teams),
         price = ?,
         price_unit = COALESCE(?, price_unit),
         period = COALESCE(?, period),
         badge = COALESCE(?, badge),
         tagline = COALESCE(?, tagline),
         features = COALESCE(?, features),
         button_text = COALESCE(?, button_text),
         is_featured = COALESCE(?, is_featured),
         is_active = COALESCE(?, is_active),
         plan_order = COALESCE(?, plan_order),
         updated_at = NOW()
       WHERE id = ?`,
      [
        name,
        teams !== undefined ? Number(teams) : null,
        price === "" || price === null || price === undefined ? null : Number(price),
        price_unit,
        period,
        badge,
        tagline,
        features !== undefined ? JSON.stringify(Array.isArray(features) ? features : []) : null,
        button_text,
        is_featured !== undefined ? (is_featured ? 1 : 0) : null,
        is_active !== undefined ? (is_active ? 1 : 0) : null,
        plan_order !== undefined ? Number(plan_order) : null,
        id,
      ]
    );

    res.json({ message: "Pricing plan updated successfully" });
  } catch (error) {
    console.error("update pricing plan error", error);
    sendError(res, error);
  }
});

router.delete("/pricing-plans/:id", authMiddleware, requireRole("SUPER_ADMIN"), async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query(`DELETE FROM pricing_plans WHERE id = ?`, [id]);
    res.json({ message: "Pricing plan deleted successfully" });
  } catch (error) {
    console.error("delete pricing plan error", error);
    sendError(res, error);
  }
});

module.exports = router;
