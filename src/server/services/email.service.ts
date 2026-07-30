interface OrderEmailItem {
  productName: string;
  variantName: string;
  sku: string;
  quantity: number;
  lineTotal: number;
}

export interface PaidOrderEmailInput {
  orderId: string;
  customerEmail: string;
  customerName: string;
  subtotalMinor: number;
  shippingMinor: number;
  taxMinor: number;
  totalMinor: number;
  currency: string;
  shippingAddress: {
    line1: string;
    line2?: string | null;
    city: string;
    region?: string | null;
    postalCode: string;
    countryCode: string;
  };
  items: OrderEmailItem[];
}

const BREVO_ENDPOINT = "https://api.brevo.com/v3/smtp/email";
const SUPPORT_SENDER = "support@jasnguyquaventa.com";

function requiredEnvironment(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`MISSING_${name}`);
  }
  return value;
}

function money(amountMinor: number, currency: string): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
  }).format(amountMinor / 100);
}

function orderLines(input: PaidOrderEmailInput): string[] {
  return input.items.map(
    (item) =>
      `${item.productName} — ${item.variantName} (${item.sku}) × ${item.quantity}: ${money(item.lineTotal, input.currency)}`,
  );
}

function totals(input: PaidOrderEmailInput): string[] {
  return [
    `Subtotal: ${money(input.subtotalMinor, input.currency)}`,
    `Shipping: ${money(input.shippingMinor, input.currency)}`,
    `Tax: ${money(input.taxMinor, input.currency)}`,
    `Total: ${money(input.totalMinor, input.currency)}`,
  ];
}

async function sendTransactionalEmail(
  apiKey: string,
  recipient: string,
  recipientName: string,
  subject: string,
  textContent: string,
): Promise<void> {
  const response = await fetch(BREVO_ENDPOINT, {
    method: "POST",
    headers: {
      accept: "application/json",
      "api-key": apiKey,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      sender: {
        email: SUPPORT_SENDER,
        name: "JASNGUY QUAVENTA",
      },
      to: [{ email: recipient, name: recipientName }],
      subject,
      textContent,
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    throw new Error("EMAIL_DELIVERY_FAILED");
  }
}

export async function sendPaidOrderEmails(
  input: PaidOrderEmailInput,
): Promise<void> {
  const apiKey = requiredEnvironment("BREVO_API_KEY");
  const notificationEmail = requiredEnvironment(
    "ORDER_NOTIFICATION_EMAIL",
  );
  const itemLines = orderLines(input);
  const totalLines = totals(input);
  const customerText = [
    `Thank you for your order ${input.orderId}.`,
    "",
    ...itemLines,
    "",
    ...totalLines,
    "",
    `Questions? Contact ${SUPPORT_SENDER}.`,
  ].join("\n");
  const supportText = [
    `Paid order: ${input.orderId}`,
    `Customer: ${input.customerName}`,
    `Email: ${input.customerEmail}`,
    "",
    ...itemLines,
    "",
    ...totalLines,
    "",
    "Ship to:",
    input.shippingAddress.line1,
    ...(input.shippingAddress.line2
      ? [input.shippingAddress.line2]
      : []),
    `${input.shippingAddress.city}, ${input.shippingAddress.region ?? ""} ${input.shippingAddress.postalCode}`.trim(),
    input.shippingAddress.countryCode,
  ].join("\n");

  await Promise.all([
    sendTransactionalEmail(
      apiKey,
      input.customerEmail,
      input.customerName,
      `Order ${input.orderId} confirmed`,
      customerText,
    ),
    sendTransactionalEmail(
      apiKey,
      notificationEmail,
      "Store Support",
      `Paid order ${input.orderId}`,
      supportText,
    ),
  ]);
}
