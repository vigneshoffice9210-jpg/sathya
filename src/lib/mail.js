import nodemailer from "nodemailer";

/** Sends the enquiry notification if SMTP is configured. Never throws: the enquiry is already saved. */
export async function sendEnquiryEmail(enquiry) {
  if (!process.env.SMTP_HOST || !process.env.MAIL_TO) return false;
  try {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    });
    const lines = [
      `Name:    ${enquiry.name}`,
      `Email:   ${enquiry.email}`,
      `Phone:   ${enquiry.phone}`,
      `Service: ${enquiry.service}`,
      `Budget:  ${enquiry.budget || "Not specified"}`,
      "",
      "Project details:",
      enquiry.message,
      "",
      `View in admin: ${process.env.SITE_URL || ""}/admin/enquiries/${enquiry.id}`,
    ];
    await transporter.sendMail({
      from: process.env.MAIL_FROM || process.env.SMTP_USER,
      to: process.env.MAIL_TO,
      replyTo: `${enquiry.name} <${enquiry.email}>`,
      subject: `New enquiry: ${enquiry.service} – ${enquiry.name}`,
      text: lines.join("\n"),
    });
    return true;
  } catch (err) {
    console.error("[mail] Failed to send enquiry notification:", err.message);
    return false;
  }
}

/** Tells the team a visitor started a website chat (if SMTP is configured). Never throws. */
export async function sendLiveChatEmail(chat) {
  if (!process.env.SMTP_HOST || !process.env.MAIL_TO) return false;
  try {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    });
    await transporter.sendMail({
      from: process.env.MAIL_FROM || process.env.SMTP_USER,
      to: process.env.MAIL_TO,
      replyTo: `${chat.name} <${chat.email}>`,
      subject: `New website chat – ${chat.name}`,
      text: [
        `Name:  ${chat.name}`,
        `Email: ${chat.email}`,
        `Phone: ${chat.phone || "–"}`,
        `Page:  ${chat.page || "–"}`,
        "",
        "First message:",
        chat.message,
        "",
        `Reply in admin: ${process.env.SITE_URL || ""}/admin/live-chat?chat=${chat.id}`,
      ].join("\n"),
    });
    return true;
  } catch (err) {
    console.error("[mail] Failed to send live chat notification:", err.message);
    return false;
  }
}
