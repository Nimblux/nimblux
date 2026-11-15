import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const token = searchParams.get("token");

    if (!token) {
      return NextResponse.redirect(new URL("/newsletter/confirmed?status=invalid", "https://www.nimblux.xyz"));
    }

    const subscriber = await prisma.newsletterSubscriber.findUnique({
      where: { token },
    });

    if (!subscriber) {
      return NextResponse.redirect(new URL("/newsletter/confirmed?status=not-found", "https://www.nimblux.xyz"));
    }

    await prisma.newsletterSubscriber.update({
      where: { id: subscriber.id },
      data: {
        status: "CONFIRMED",
        confirmedAt: new Date(),
      },
    });

    return NextResponse.redirect(new URL("/newsletter/confirmed?status=success", "https://www.nimblux.xyz"));
  } catch (error) {
    return NextResponse.redirect(new URL("/newsletter/confirmed?status=error", "https://www.nimblux.xyz"));
  }
}
