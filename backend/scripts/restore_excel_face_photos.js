"use strict";

/**
 * One-time restore script to undo migration 025_use_original_photo_for_excel_players.js.
 *
 * Usage:
 *   node backend/scripts/restore_excel_face_photos.js --dry-run   # preview only
 *   node backend/scripts/restore_excel_face_photos.js             # create backups & restore
 */

const fs = require("fs");
const path = require("path");
const pool = require("../src/config/db");

const DRY_RUN = process.argv.includes("--dry-run");
const PROCESSED_DIR = path.join(__dirname, "..", "src", "uploads", "players", "processed");

function deriveFaceInfo(originalUrl) {
  if (!originalUrl || typeof originalUrl !== "string") return null;
  const match = originalUrl.match(/^(.*)\/players\/original\/([^/]+)-original\.jpg(\?.*)?$/i);
  if (!match) return null;

  const [, prefix, baseName, query = ""] = match;
  const faceFilename = `${baseName}-face.jpg`;
  const faceFilePath = path.join(PROCESSED_DIR, faceFilename);
  const faceUrl = `${prefix}/players/processed/${faceFilename}${query}`;

  return { faceFilename, faceFilePath, faceUrl };
}

async function run() {
  console.log(`Restore Excel Face Photos (${DRY_RUN ? "DRY RUN" : "LIVE MODE"})`);
  console.log(`Processed uploads dir: ${PROCESSED_DIR}`);

  if (!DRY_RUN) {
    console.log("Creating backup tables (players_backup_025, org_players_backup_025) if not present...");
    await pool.query("CREATE TABLE IF NOT EXISTS players_backup_025 AS SELECT * FROM players");
    await pool.query("CREATE TABLE IF NOT EXISTS org_players_backup_025 AS SELECT * FROM org_players");
    console.log("Backup tables ready.");
  }

  // 1. Restore players table
  const [playerRows] = await pool.query(
    `SELECT id, player_name, photo_url, original_photo_url
     FROM players
     WHERE registration_source = 'EXCEL'
       AND original_photo_url IS NOT NULL
       AND original_photo_url != ''
       AND photo_url = original_photo_url`
  );

  let playersRestored = 0;
  let playersSkipped = 0;

  for (const row of playerRows) {
    const info = deriveFaceInfo(row.original_photo_url);
    if (!info || !fs.existsSync(info.faceFilePath)) {
      playersSkipped++;
      console.log(`[players] SKIP id=${row.id} (${row.player_name}) — face file not found: ${info?.faceFilename || row.original_photo_url}`);
      continue;
    }

    if (DRY_RUN) {
      console.log(`[players] WOULD RESTORE id=${row.id} (${row.player_name}) -> ${info.faceUrl}`);
    } else {
      await pool.query(`UPDATE players SET photo_url = ? WHERE id = ?`, [info.faceUrl, row.id]);
    }
    playersRestored++;
  }

  // 2. Restore org_players table
  const [orgPlayerRows] = await pool.query(
    `SELECT id, player_name, photo_url, original_photo_url, photo_processing_mode
     FROM org_players
     WHERE photo_source = 'EXCEL_URL_PROCESSED'
       AND original_photo_url IS NOT NULL
       AND original_photo_url != ''
       AND photo_url = original_photo_url`
  );

  let orgRestored = 0;
  let orgSkipped = 0;

  for (const row of orgPlayerRows) {
    const info = deriveFaceInfo(row.original_photo_url);
    if (!info || !fs.existsSync(info.faceFilePath)) {
      orgSkipped++;
      console.log(`[org_players] SKIP id=${row.id} (${row.player_name}) — face file not found: ${info?.faceFilename || row.original_photo_url}`);
      continue;
    }

    if (DRY_RUN) {
      console.log(`[org_players] WOULD RESTORE id=${row.id} (${row.player_name}) -> ${info.faceUrl}`);
    } else {
      await pool.query(
        `UPDATE org_players SET photo_url = ?, photo_processing_mode = 'heuristic_crop' WHERE id = ?`,
        [info.faceUrl, row.id]
      );
    }
    orgRestored++;
  }

  console.log("\nSummary:");
  console.log(`  players:     ${playersRestored} ${DRY_RUN ? "would be restored" : "restored"}, ${playersSkipped} skipped`);
  console.log(`  org_players: ${orgRestored} ${DRY_RUN ? "would be restored" : "restored"}, ${orgSkipped} skipped`);
}

run()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Restore failed:", err);
    process.exit(1);
  });
