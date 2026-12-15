import { Resend } from "resend";

export interface DeadlineReminderEmailInput {
  to: string;
  productName: string;
  storeName: string;
  recordType: "return" | "warranty";
  deadlineDate: string;
  daysRemaining: number;
  isEstimate: boolean;
}

export function isResendConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY?.trim());
}

export async function sendDeadlineReminderEmail(
  input: DeadlineReminderEmailInput
): Promise<{ id: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("RESEND_API_KEY is not configured.");
  }

  const from =
    process.env.RESEND_FROM_EMAIL?.trim() ||
    "ReceiptRadar AI <onboarding@resend.dev>";

  const resend = new Resend(apiKey);
  const typeLabel = input.recordType === "return" ? "Return Window" : "Warranty";
  const urgency =
    input.daysRemaining <= 0
      ? "expires today"
      : `expires in ${input.daysRemaining} day${input.daysRemaining === 1 ? "" : "s"}`;

  const subject = `[ReceiptRadar AI] ${typeLabel} for ${input.productName} ${urgency}`;

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background:#101827; color:#F4F7FF; padding:32px; border-radius:16px; max-width:560px; margin:0 auto;">
      <h2 style="margin:0 0 8px; color:#35D9F5;">ReceiptRadar AI — Purchase Protection Alert</h2>
      <p style="margin:0 0 20px; color:#A9B8CE; font-size:14px;">Your Personal Purchase Protection Agent detected an upcoming deadline.</p>
      <div style="background:#19263B; border:1px solid rgba(53,217,245,0.25); border-radius:12px; padding:20px;">
        <p style="margin:0 0 8px;"><strong>Product:</strong> ${escapeHtml(input.productName)}</p>
        <p style="margin:0 0 8px;"><strong>Store:</strong> ${escapeHtml(input.storeName)}</p>
        <p style="margin:0 0 8px;"><strong>Tracked Deadline:</strong> ${typeLabel} (${escapeHtml(input.deadlineDate)}${input.isEstimate ? " — Estimated" : ""})</p>
        <p style="margin:0; color:#FFC66B;"><strong>Status:</strong> ${urgency}</p>
      </div>
      <p style="margin:20px 0 0; color:#A9B8CE; font-size:12px;">
        Sign in to ReceiptRadar AI to review your receipt or generate a policy-grounded claim/return email.
      </p>
    </div>
  `;

  const { data, error } = await resend.emails.send({
    from,
    to: [input.to],
    subject,
    html,
  });

  if (error || !data?.id) {
    throw new Error(error?.message || "Resend failed to send reminder email.");
  }

  return { id: data.id };
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
