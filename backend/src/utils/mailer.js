const nodemailer = require("nodemailer");

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;

  const host = process.env.SMTP_HOST || "smtp.gmail.com";
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!user || !pass) {
    console.warn("[Mailer] SMTP credentials not fully configured.");
    return null;
  }

  transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465, // true for 465, false for 587
    auth: {
      user,
      pass,
    },
    tls: {
      rejectUnauthorized: false,
    },
  });

  return transporter;
}

/**
 * Sends a notification email to the admin about a new contact form submission
 */
async function sendContactNotification({ fullName, email, phone, tournamentName, selectedPlan, message }) {
  const mailer = getTransporter();
  if (!mailer) {
    console.log("[Mailer] Skipping email send — mailer not configured.");
    return false;
  }

  const from = process.env.EMAIL_FROM || `"SportzMitra" <${process.env.SMTP_USER}>`;
  const adminEmail = process.env.ADMIN_NOTIFICATION_EMAIL || process.env.SMTP_USER;

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eee; border-radius: 12px; background-color: #fafafa;">
      <div style="text-align: center; margin-bottom: 24px;">
        <h2 style="color: #e5215f; margin: 0; font-size: 24px;">SportzMitra AuctionPro</h2>
        <p style="color: #666; font-size: 14px; margin-top: 4px;">New Tournament Inquiry Received</p>
      </div>

      <div style="background-color: #fff; padding: 20px; border-radius: 8px; border: 1px solid #e2e8f0;">
        <h3 style="margin-top: 0; color: #0f1218; font-size: 16px; border-bottom: 1px solid #f1f5f9; padding-bottom: 8px;">Inquiry Details</h3>
        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
          <tr>
            <td style="padding: 8px 0; color: #64748b; width: 140px;"><strong>Organizer:</strong></td>
            <td style="padding: 8px 0; color: #0f1218;"><strong>${fullName}</strong></td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #64748b;"><strong>Email:</strong></td>
            <td style="padding: 8px 0; color: #0f1218;"><a href="mailto:${email}" style="color: #e5215f;">${email}</a></td>
          </tr>
          ${phone ? `
          <tr>
            <td style="padding: 8px 0; color: #64748b;"><strong>Phone:</strong></td>
            <td style="padding: 8px 0; color: #0f1218;">${phone}</td>
          </tr>` : ""}
          <tr>
            <td style="padding: 8px 0; color: #64748b;"><strong>Tournament:</strong></td>
            <td style="padding: 8px 0; color: #0f1218;">${tournamentName}</td>
          </tr>
          ${selectedPlan ? `
          <tr>
            <td style="padding: 8px 0; color: #64748b;"><strong>Interested Plan:</strong></td>
            <td style="padding: 8px 0; color: #5e8f1c; font-weight: bold;">${selectedPlan}</td>
          </tr>` : ""}
        </table>

        <div style="margin-top: 16px; padding: 12px; background-color: #f8fafc; border-radius: 6px; border-left: 3px solid #e5215f;">
          <p style="margin: 0 0 6px 0; font-size: 12px; text-transform: uppercase; color: #64748b; font-weight: bold;">Message:</p>
          <p style="margin: 0; font-size: 14px; color: #334155; line-height: 1.5; white-space: pre-wrap;">${message}</p>
        </div>
      </div>

      <div style="text-align: center; margin-top: 20px; font-size: 12px; color: #94a3b8;">
        This email was sent automatically from the SportzMitra landing page.
      </div>
    </div>
  `;

  try {
    const info = await mailer.sendMail({
      from,
      to: adminEmail,
      replyTo: email,
      subject: `🏏 New Tournament Inquiry: ${tournamentName} (${fullName})`,
      html,
    });
    console.log("[Mailer] Admin notification sent:", info.messageId);
    return true;
  } catch (err) {
    console.error("[Mailer] Failed to send admin notification:", err);
    return false;
  }
}

/**
 * Sends a confirmation email to the user
 */
async function sendContactConfirmation({ fullName, email, tournamentName }) {
  const mailer = getTransporter();
  if (!mailer) return false;

  const from = process.env.EMAIL_FROM || `"SportzMitra" <${process.env.SMTP_USER}>`;

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eee; border-radius: 12px; background-color: #ffffff;">
      <div style="text-align: center; margin-bottom: 24px;">
        <h2 style="color: #e5215f; margin: 0; font-size: 24px;">SportzMitra AuctionPro</h2>
        <p style="color: #5e8f1c; font-size: 14px; font-weight: bold; margin-top: 4px;">Thank you for getting in touch!</p>
      </div>

      <p style="font-size: 15px; color: #1e293b; line-height: 1.6;">
        Hi <strong>${fullName}</strong>,
      </p>

      <p style="font-size: 14px; color: #334155; line-height: 1.6;">
        We have received your tournament inquiry for <strong>${tournamentName}</strong>. Our team is reviewing your requirements and will reach out to you within 24 hours.
      </p>

      <div style="margin: 24px 0; padding: 16px; background-color: #fdeaf1; border-radius: 8px; border-left: 4px solid #e5215f;">
        <p style="margin: 0; font-size: 14px; color: #a80f43; font-weight: 600;">
          Need urgent assistance for your upcoming auction?
        </p>
        <p style="margin: 4px 0 0 0; font-size: 13px; color: #475569;">
          You can reply directly to this email or reach us at <a href="mailto:hello@sportzmitra.in" style="color: #e5215f; font-weight: bold;">hello@sportzmitra.in</a>.
        </p>
      </div>

      <p style="font-size: 14px; color: #475569; margin-top: 24px;">
        Best regards,<br>
        <strong>The SportzMitra Team</strong><br>
        <span style="font-size: 12px; color: #94a3b8;">Bid. Back. Belong.</span>
      </p>
    </div>
  `;

  try {
    await mailer.sendMail({
      from,
      to: email,
      subject: `Thank you for contacting SportzMitra! (${tournamentName})`,
      html,
    });
    return true;
  } catch (err) {
    console.error("[Mailer] Failed to send user confirmation:", err);
    return false;
  }
}

module.exports = {
  sendContactNotification,
  sendContactConfirmation,
};
