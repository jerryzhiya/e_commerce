import nodemailer, { type Transporter } from "nodemailer";

export interface SendPasswordResetEmailInput {
  to: string;
  fullName?: string | null;
  resetUrl: string;
  expiresInMinutes?: number;
}

export interface OrderConfirmationItem {
  title: string;
  size: string;
  colorName: string;
  quantity: number;
  unitPrice: number;
}

export interface SendOrderConfirmationEmailInput {
  to: string;
  fullName?: string | null;
  orderNumber: string;
  items: OrderConfirmationItem[];
  subtotalNgn: number;
  deliveryFeeNgn: number;
  totalNgn: number;
  paymentMethod: string;
  deliveryAddress: {
    street: string;
    city: string;
    state: string;
    country?: string;
    zone: string;
  };
  conciergeNotes?: string | null;
}

let cachedTransporter: Transporter | null = null;

function getTransporter(): Transporter | null {
  const host = process.env.SMTP_HOST?.trim();
  if (!host) {
    return null;
  }

  if (cachedTransporter) {
    return cachedTransporter;
  }

  const port = Number(process.env.SMTP_PORT || 587);
  const secure =
    process.env.SMTP_SECURE === "true" || port === 465;
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS;

  cachedTransporter = nodemailer.createTransport({
    host,
    port,
    secure,
    ...(user && pass ? { auth: { user, pass } } : {}),
  });

  return cachedTransporter;
}

function getDefaultFromAddress(): string {
  return (
    process.env.MAIL_FROM?.trim() ||
    '"D & N — Home of Luxury Collections" <concierge@dncollections.ng>'
  );
}

function formatNaira(amount: number): string {
  return `₦${Number(amount || 0).toLocaleString("en-NG")}`;
}

function formatPaymentMethodLabel(method: string): string {
  switch (method) {
    case "PAYSTACK_CARD":
      return "Card (Paystack)";
    case "BANK_TRANSFER":
      return "Bank Transfer";
    case "PRIVATE_CONCIERGE":
      return "Private Concierge";
    default:
      return method;
  }
}

export async function sendPasswordResetEmail({
  to,
  fullName,
  resetUrl,
  expiresInMinutes = 60,
}: SendPasswordResetEmailInput): Promise<void> {
  const from = getDefaultFromAddress();
  const greetingName = fullName?.trim() || "Client";
  const subject = "Reset Your D & N Client Account Password";

  const text = [
    `Dear ${greetingName},`,
    "",
    "We received a request to reset the password for your D & N client account.",
    `Open this link within ${expiresInMinutes} minutes to set a new password:`,
    resetUrl,
    "",
    "If you did not request a password reset, you can safely ignore this email.",
    "",
    "— D & N Client Concierge",
  ].join("\n");

  const html = `
    <div style="background:#F8F7F4;padding:32px;font-family:Georgia,serif;color:#0D0D0D;">
      <div style="max-width:520px;margin:0 auto;background:#FFFFFF;border:1px solid #E2DDD5;padding:32px;">
        <p style="margin:0 0 8px;font-size:10px;letter-spacing:0.22em;text-transform:uppercase;color:#B4975A;font-family:Arial,sans-serif;">
          D &amp; N — Home of Luxury Collections
        </p>
        <h1 style="margin:0 0 16px;font-size:24px;font-weight:400;color:#0D0D0D;">
          Password Reset Request
        </h1>
        <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#33312E;font-family:Arial,sans-serif;">
          Dear ${greetingName}, we received a request to reset the password for your D &amp; N account.
        </p>
        <p style="margin:24px 0;">
          <a
            href="${resetUrl}"
            style="display:inline-block;background:#0D0D0D;color:#F8F7F4;text-decoration:none;padding:12px 24px;font-size:11px;letter-spacing:0.18em;text-transform:uppercase;font-family:Arial,sans-serif;"
          >
            Reset Password
          </a>
        </p>
        <p style="margin:0 0 12px;font-size:12px;line-height:1.6;color:#6E6A63;font-family:Arial,sans-serif;">
          This link expires in ${expiresInMinutes} minutes. If the button does not open, copy and paste this URL into your browser:
        </p>
        <p style="margin:0 0 20px;word-break:break-all;font-size:11px;color:#0D0D0D;font-family:Arial,sans-serif;">
          ${resetUrl}
        </p>
        <p style="margin:0;font-size:11px;line-height:1.6;color:#6E6A63;font-family:Arial,sans-serif;">
          If you did not request this change, no action is needed.
        </p>
      </div>
    </div>
  `;

  const transporter = getTransporter();
  if (!transporter) {
    console.info(
      `[Mailer] SMTP_HOST not set. Password reset email for ${to}: ${resetUrl}`
    );
    return;
  }

  await transporter.sendMail({
    from,
    to,
    subject,
    text,
    html,
  });
}

export async function sendOrderConfirmationEmail({
  to,
  fullName,
  orderNumber,
  items,
  subtotalNgn,
  deliveryFeeNgn,
  totalNgn,
  paymentMethod,
  deliveryAddress,
  conciergeNotes,
}: SendOrderConfirmationEmailInput): Promise<void> {
  const from = getDefaultFromAddress();
  const greetingName = fullName?.trim() || "Client";
  const subject = `Order Confirmed — ${orderNumber} | D & N`;

  const addressLines = [
    deliveryAddress.street,
    `${deliveryAddress.city}, ${deliveryAddress.state}`,
    deliveryAddress.country || "Nigeria",
    `Zone: ${deliveryAddress.zone}`,
  ]
    .filter(Boolean)
    .join(" · ");

  const itemLinesText = items
    .map(
      (item) =>
        `- ${item.title} (${item.size} · ${item.colorName}) × ${item.quantity} — ${formatNaira(item.unitPrice * item.quantity)}`
    )
    .join("\n");

  const text = [
    `Dear ${greetingName},`,
    "",
    `Thank you for your order with D & N. Your order (${orderNumber}) is now being prepared by our atelier.`,
    "",
    "ITEMS:",
    itemLinesText,
    "",
    `Subtotal: ${formatNaira(subtotalNgn)}`,
    `Delivery (${deliveryAddress.zone}): ${deliveryFeeNgn === 0 ? "Complimentary" : formatNaira(deliveryFeeNgn)}`,
    `Total: ${formatNaira(totalNgn)}`,
    `Payment Method: ${formatPaymentMethodLabel(paymentMethod)}`,
    `Delivery Address: ${addressLines}`,
    ...(conciergeNotes ? ["", `Concierge Notes: ${conciergeNotes}`] : []),
    "",
    "— D & N Client Concierge",
  ].join("\n");

  const rowsHtml = items
    .map(
      (item) => `
        <tr>
          <td style="padding:10px 0;border-bottom:1px solid #EFECE6;font-size:13px;color:#0D0D0D;font-family:Arial,sans-serif;">
            <strong>${item.title}</strong><br />
            <span style="font-size:11px;color:#6E6A63;">${item.size} · ${item.colorName} · Qty ${item.quantity}</span>
          </td>
          <td style="padding:10px 0;border-bottom:1px solid #EFECE6;text-align:right;font-size:13px;color:#0D0D0D;font-family:Arial,sans-serif;white-space:nowrap;">
            ${formatNaira(item.unitPrice * item.quantity)}
          </td>
        </tr>
      `
    )
    .join("");

  const html = `
    <div style="background:#F8F7F4;padding:32px;font-family:Georgia,serif;color:#0D0D0D;">
      <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #E2DDD5;padding:32px;">
        <p style="margin:0 0 8px;font-size:10px;letter-spacing:0.22em;text-transform:uppercase;color:#B4975A;font-family:Arial,sans-serif;">
          D &amp; N — Home of Luxury Collections
        </p>
        <h1 style="margin:0 0 8px;font-size:24px;font-weight:400;color:#0D0D0D;">
          Order Confirmation
        </h1>
        <p style="margin:0 0 20px;font-size:12px;letter-spacing:0.12em;text-transform:uppercase;color:#6E6A63;font-family:Arial,sans-serif;">
          Order Reference: <strong style="color:#0D0D0D;">${orderNumber}</strong>
        </p>
        <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#33312E;font-family:Arial,sans-serif;">
          Dear ${greetingName}, thank you for your order. Your pieces have been reserved and are now in processing.
        </p>

        <table style="width:100%;border-collapse:collapse;margin-bottom:20px;">
          ${rowsHtml}
          <tr>
            <td style="padding:10px 0 4px;font-size:12px;color:#6E6A63;font-family:Arial,sans-serif;">Subtotal</td>
            <td style="padding:10px 0 4px;text-align:right;font-size:12px;color:#0D0D0D;font-family:Arial,sans-serif;">${formatNaira(subtotalNgn)}</td>
          </tr>
          <tr>
            <td style="padding:4px 0;font-size:12px;color:#6E6A63;font-family:Arial,sans-serif;">Delivery (${deliveryAddress.zone})</td>
            <td style="padding:4px 0;text-align:right;font-size:12px;color:#0D0D0D;font-family:Arial,sans-serif;">${deliveryFeeNgn === 0 ? "Complimentary" : formatNaira(deliveryFeeNgn)}</td>
          </tr>
          <tr>
            <td style="padding:10px 0 0;border-top:1px solid #E2DDD5;font-size:14px;font-weight:700;color:#0D0D0D;font-family:Arial,sans-serif;">Total</td>
            <td style="padding:10px 0 0;border-top:1px solid #E2DDD5;text-align:right;font-size:14px;font-weight:700;color:#0D0D0D;font-family:Arial,sans-serif;">${formatNaira(totalNgn)}</td>
          </tr>
        </table>

        <div style="background:#F8F7F4;border:1px solid #E2DDD5;padding:14px 16px;font-size:12px;line-height:1.6;color:#33312E;font-family:Arial,sans-serif;">
          <p style="margin:0 0 6px;"><strong>Payment Method:</strong> ${formatPaymentMethodLabel(paymentMethod)}</p>
          <p style="margin:0;"><strong>Delivery Address:</strong> ${addressLines}</p>
          ${conciergeNotes ? `<p style="margin:8px 0 0;"><strong>Concierge Notes:</strong> ${conciergeNotes}</p>` : ""}
        </div>
      </div>
    </div>
  `;

  const transporter = getTransporter();
  if (!transporter) {
    console.info(
      `[Mailer] SMTP_HOST not set. Order confirmation for ${to} (${orderNumber}) — Total ${formatNaira(totalNgn)}`
    );
    return;
  }

  await transporter.sendMail({
    from,
    to,
    subject,
    text,
    html,
  });
}