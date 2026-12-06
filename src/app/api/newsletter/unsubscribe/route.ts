import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const token = searchParams.get("token");
    const email = searchParams.get("email");

    if (!token && !email) {
      return NextResponse.json({ error: "Missing token or email" }, { status: 400 });
    }

    const orClauses: Array<{ token?: string; email?: string }> = [];
    if (token && token.trim()) orClauses.push({ token: token.trim() });
    if (email && email.trim()) orClauses.push({ email: email.toLowerCase().trim() });

    if (orClauses.length === 0) {
      return NextResponse.json({ error: "Missing token or email" }, { status: 400 });
    }

    const subscriber = await prisma.newsletterSubscriber.findFirst({
      where: {
        OR: orClauses,
      },
    });

    if (!subscriber) {
      return NextResponse.json({ error: "Subscriber not found" }, { status: 404 });
    }

    await prisma.newsletterSubscriber.update({
      where: { id: subscriber.id },
      data: {
        status: "UNSUBSCRIBED",
        unsubscribedAt: new Date(),
      },
    });

    return NextResponse.redirect(new URL("/newsletter/confirmed?status=unsubscribed", "https://www.nimblux.xyz"));
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
