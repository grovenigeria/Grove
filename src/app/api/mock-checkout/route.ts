import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { getPaystackWebhookSecret, isMockPaymentsEnabled } from "@/lib/env";
import { POST as handlePaystackWebhook } from "@/app/api/webhooks/paystack/route";

const mockCheckoutSchema = z.object({
  reference: z.string().min(4),
  amount_kobo: z.number().int().positive(),
});

/**
 * Server-side helper for MOCK_PAYMENTS=true.
 * Signs a Paystack-style `charge.success` payload locally and calls the exact same
 * `/api/webhooks/paystack` handler so the entire confirmation flow is exercised.
 */
export async function POST(req: NextRequest) {
  if (!isMockPaymentsEnabled()) {
    return NextResponse.json(
      { error: "Mock checkout is disabled." },
      { status: 403 }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = mockCheckoutSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const secret = getPaystackWebhookSecret();
  const webhookPayload = JSON.stringify({
    event: "charge.success",
    data: {
      reference: parsed.data.reference,
      status: "success",
      currency: "NGN",
      amount: parsed.data.amount_kobo,
    },
  });

  const signature = crypto
    .createHmac("sha512", secret)
    .update(webhookPayload)
    .digest("hex");

  const internalReq = new NextRequest(
    new URL("/api/webhooks/paystack", req.url),
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-paystack-signature": signature,
      },
      body: webhookPayload,
    }
  );

  const res = await handlePaystackWebhook(internalReq);
  if (!res.ok) {
    const errJson = await res.json().catch(() => ({}));
    return NextResponse.json(
      { error: errJson.error || "Webhook simulation failed" },
      { status: res.status }
    );
  }

  return NextResponse.json({ ok: true });
}
