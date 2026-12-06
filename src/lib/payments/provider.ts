import crypto from "crypto";
import { isFeatureEnabled } from "@/lib/feature-flags";

export interface PaymentPlan {
  key: "FREE" | "PRO" | "ORGANIZER_PRO";
  name: string;
  priceInrMinor: number;
  interval: "MONTHLY" | "LIFETIME";
  features: string[];
}

export const NIMBLUX_PLANS: PaymentPlan[] = [
  {
    key: "FREE",
    name: "Student Free",
    priceInrMinor: 0,
    interval: "MONTHLY",
    features: [
      "Unlimited public opportunity & hackathon discovery",
      "Native applications & external tracking",
      "Public verified certificates & passport",
      "Daily AI tools baseline quota",
    ],
  },
  {
    key: "PRO",
    name: "NIMBLUX Student Plus (Preview)",
    priceInrMinor: 19900,
    interval: "MONTHLY",
    features: [
      "Higher daily AI resume & mock interview runs",
      "Saved search instant digests & priority calendar alerts",
      "Multiple tailored resume profiles",
    ],
  },
  {
    key: "ORGANIZER_PRO",
    name: "Organizer Studio (Preview)",
    priceInrMinor: 149900,
    interval: "MONTHLY",
    features: [
      "Multi-member organization team workflows",
      "Custom form templates & CSV/bulk outcome workflows",
      "Hackathon judging & certificate batch tooling",
    ],
  },
];

export interface CreateOrderInput {
  amountMinor: number;
  currency: "INR";
  receipt: string;
  notes?: Record<string, string>;
}

export interface CreateOrderResult {
  provider: string;
  providerOrderId: string;
  amountMinor: number;
  currency: string;
}

export interface PaymentProvider {
  readonly name: string;
  isConfigured(): boolean;
  createOrder(input: CreateOrderInput): Promise<CreateOrderResult>;
  verifySignature(orderId: string, paymentId: string, signature: string): boolean;
}

export class RazorpayAdapter implements PaymentProvider {
  readonly name = "RAZORPAY";

  private getKeyId(): string | undefined {
    return process.env.RAZORPAY_KEY_ID?.trim() || undefined;
  }

  private getKeySecret(): string | undefined {
    return process.env.RAZORPAY_KEY_SECRET?.trim() || undefined;
  }

  isConfigured(): boolean {
    return Boolean(this.getKeyId() && this.getKeySecret());
  }

  async createOrder(input: CreateOrderInput): Promise<CreateOrderResult> {
    const keyId = this.getKeyId();
    const keySecret = this.getKeySecret();
    if (!keyId || !keySecret) {
      throw new Error("PAYMENTS_UNCONFIGURED: Razorpay API credentials are not configured.");
    }

    const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
    const response = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${authHeader}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: input.amountMinor,
        currency: input.currency,
        receipt: input.receipt.slice(0, 40),
        notes: input.notes ?? {},
      }),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "Unknown gateway error");
      throw new Error(`Razorpay order creation failed (${response.status}): ${detail}`);
    }

    const data = await response.json();
    return {
      provider: this.name,
      providerOrderId: String(data.id),
      amountMinor: Number(data.amount),
      currency: String(data.currency || "INR"),
    };
  }

  verifySignature(orderId: string, paymentId: string, signature: string): boolean {
    const secret = this.getKeySecret();
    if (!secret || !orderId || !paymentId || !signature) return false;
    const expected = crypto.createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest("hex");
    if (signature.length !== expected.length) return false;
    return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
  }
}

export async function getActivePaymentStatus() {
  const adapter = new RazorpayAdapter();
  const flagEnabled = await isFeatureEnabled("PAYMENTS_ENABLED");
  return {
    provider: adapter.name,
    credentialsConfigured: adapter.isConfigured(),
    enabled: flagEnabled && adapter.isConfigured(),
  };
}
