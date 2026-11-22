const pool = require("../config/db");

async function up() {
  console.log("Running migration: 022_pricing_and_contact_forms...");

  // 1. Pricing plans table
  await pool.query(`
    CREATE TABLE IF NOT EXISTS pricing_plans (
      id INT AUTO_INCREMENT PRIMARY KEY,
      plan_order INT NOT NULL DEFAULT 1,
      name VARCHAR(100) NOT NULL,
      teams INT NOT NULL DEFAULT 2,
      price INT NULL,
      price_unit VARCHAR(50) DEFAULT '/ auction',
      period VARCHAR(100) DEFAULT 'One-time per auction',
      badge VARCHAR(50) DEFAULT 'Starter',
      tagline VARCHAR(255) DEFAULT '',
      features JSON NULL,
      button_text VARCHAR(100) DEFAULT 'Choose this plan',
      is_featured BOOLEAN DEFAULT FALSE,
      is_active BOOLEAN DEFAULT TRUE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);

  // Seed default 3 plans if table is empty
  const [existingPlans] = await pool.query(`SELECT COUNT(*) as count FROM pricing_plans`);
  if (existingPlans[0].count === 0) {
    const defaultFeatures = JSON.stringify([
      "Live player bidding engine",
      "Public live-screen link",
      "YouTube live overlay",
      "Instant roster export",
    ]);

    await pool.query(
      `INSERT INTO pricing_plans (plan_order, name, teams, price, price_unit, period, badge, tagline, features, button_text, is_featured, is_active)
       VALUES 
       (1, 'Starter', 2, NULL, '/ auction', 'No payment needed', 'STARTER', 'Perfect to try your first live auction.', ?, 'Start for free', 0, 1),
       (2, 'Club & League', 6, 2499, '/ auction', 'One-time per auction', 'MOST POPULAR', 'Ideal for club and league auctions.', ?, 'Choose this plan', 1, 1),
       (3, 'Large Events', 12, 3999, '/ auction', 'One-time per auction', 'LARGE EVENTS', 'Built for big franchise-style tournaments.', ?, 'Choose this plan', 0, 1)`,
      [defaultFeatures, defaultFeatures, defaultFeatures]
    );
    console.log("Seeded default pricing plans.");
  }

  // 2. Contact submissions table
  await pool.query(`
    CREATE TABLE IF NOT EXISTS contact_submissions (
      id INT AUTO_INCREMENT PRIMARY KEY,
      full_name VARCHAR(150) NOT NULL,
      email VARCHAR(150) NOT NULL,
      phone VARCHAR(50) NULL,
      tournament_name VARCHAR(200) NOT NULL,
      selected_plan VARCHAR(100) NULL,
      message TEXT NOT NULL,
      status VARCHAR(50) DEFAULT 'NEW',
      admin_notes TEXT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);

  console.log("Migration 022_pricing_and_contact_forms completed successfully.");
}

async function down() {
  await pool.query(`DROP TABLE IF EXISTS contact_submissions`);
  await pool.query(`DROP TABLE IF EXISTS pricing_plans`);
}

module.exports = { up, down };

if (require.main === module) {
  up()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("Migration failed:", err);
      process.exit(1);
    });
}
