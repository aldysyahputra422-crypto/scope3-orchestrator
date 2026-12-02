import nodemailer from "nodemailer";

export async function kirimEmail(m: {
  to: string; subject: string; text: string; attachment?: { filename: string; content: Uint8Array };
}): Promise<boolean> {
  if (!process.env.SMTP_HOST) return false;
  try {
    const t = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    });
    await t.sendMail({
      from: process.env.SMTP_FROM || "ESG Procurement <esg@example.com>",
      to: m.to,
      subject: m.subject,
      text: m.text,
      attachments: m.attachment
        ? [{ filename: m.attachment.filename, content: Buffer.from(m.attachment.content), contentType: "application/pdf" }]
        : undefined,
    });
    return true;
  } catch (e) {
    console.error("Email gagal:", e);
    return false;
  }
}
