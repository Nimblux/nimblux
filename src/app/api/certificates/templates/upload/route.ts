import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { uploadImage, uploadRawAsset } from "@/lib/cloudinary";
import { sanitizeSvg } from "@/lib/security";

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/svg+xml",
  "application/pdf",
]);

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth();
    if (user.role !== "ADMIN" && !user.isOrganizer) {
      return NextResponse.json(
        { error: "Forbidden: Organizer or administrator role required." },
        { status: 403 }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    if (!file) {
      return NextResponse.json({ error: "Template asset file is required." }, { status: 400 });
    }

    const mimeType = file.type.toLowerCase();
    if (!ALLOWED_TYPES.has(mimeType)) {
      return NextResponse.json(
        { error: "Unsupported format. Allowed: PNG, JPG, WEBP, PDF, or sanitized SVG." },
        { status: 400 }
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: "File exceeds 10MB limit." }, { status: 400 });
    }

    let buffer = Buffer.from(await file.arrayBuffer());

    if (mimeType === "application/pdf") {
      // Check %PDF- magic header
      if (buffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
        return NextResponse.json({ error: "Invalid PDF file signature." }, { status: 400 });
      }
      const uploaded = await uploadRawAsset(
        buffer,
        "certificates",
        `tpl-bg-${user.id}-${Date.now()}`
      );
      return NextResponse.json({
        success: true,
        url: uploaded.url,
        publicId: uploaded.publicId,
        format: "pdf",
      });
    }

    if (mimeType === "image/svg+xml") {
      const sanitized = sanitizeSvg(buffer.toString("utf-8"));
      if (!sanitized) {
        return NextResponse.json(
          { error: "SVG rejected: unsafe or invalid SVG markup." },
          { status: 400 }
        );
      }
      buffer = Buffer.from(sanitized, "utf-8");
    }

    const res = await uploadImage(buffer, "certificates", file.name);
    return NextResponse.json({
      success: true,
      url: res.url,
      publicId: res.publicId,
      width: res.width,
      height: res.height,
      format: res.format,
    });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    return NextResponse.json({ error: error.message || "Failed to upload template asset" }, { status: 500 });
  }
}
