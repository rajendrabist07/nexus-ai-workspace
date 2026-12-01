import { logger } from "@/lib/logger";

interface SendEmailParams {
  to: string;
  subject: string;
  html: string;
}

export async function sendSecurityEmail({ to, subject, html }: SendEmailParams) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM ?? "Nexus AI Security <onboarding@resend.dev>";

  if (!apiKey) {
    logger.info("Email skipped (RESEND_API_KEY not configured)", "lib/email", {
      to,
      subject,
    });
    return { sent: false };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from, to, subject, html }),
    });

    if (!res.ok) {
      const errText = await res.text();
      logger.warn("Resend email delivery failed", "lib/email", {
        status: res.status,
        errText,
      });
      return { sent: false };
    }

    return { sent: true };
  } catch (error) {
    logger.warn("Email send error", "lib/email", { error: String(error) });
    return { sent: false };
  }
}
