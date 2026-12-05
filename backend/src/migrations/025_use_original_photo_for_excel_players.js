"use strict";

/**
 * Migration 025: Use full uncropped original photo for Excel-uploaded players
 *
 * Previously, background photo processing saved a 768x768 square face-crop
 * (`-face.jpg`) to `photo_url` while keeping the uncropped photo in
 * `original_photo_url`. Restore `photo_url = original_photo_url` for Excel
 * players whose photo was previously square-cropped so nothing is cut in
 * Public Live View.
 */
module.exports = {
  up: async (pool) => {
    console.log("Running migration 025: Restore uncropped photos for Excel-uploaded players...");

    await pool.query(`
      UPDATE players
      SET photo_url = original_photo_url
      WHERE registration_source = 'EXCEL'
        AND original_photo_url IS NOT NULL
        AND original_photo_url != ''
        AND photo_url LIKE '%-face.jpg'
    `);

    await pool.query(`
      UPDATE org_players
      SET photo_url = original_photo_url,
          photo_processing_mode = 'full_preserved'
      WHERE photo_source = 'EXCEL_URL_PROCESSED'
        AND original_photo_url IS NOT NULL
        AND original_photo_url != ''
        AND photo_url LIKE '%-face.jpg'
    `);

    console.log("Successfully restored uncropped photos for Excel-uploaded players.");
  },
};

