import { NextResponse } from "next/server";
import { getActivePaymentStatus, NIMBLUX_PLANS } from "@/lib/payments/provider";

export async function GET() {
  try {
    const status = await getActivePaymentStatus();
    return NextResponse.json({
      ...status,
      plans: NIMBLUX_PLANS,
    });
  } catch {
    return NextResponse.json({ error: "Failed to inspect billing status" }, { status: 500 });
  }
}
