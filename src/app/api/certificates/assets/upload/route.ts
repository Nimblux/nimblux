import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { uploadImage, uploadSignatureImage } from "@/lib/cloudinary";
import { checkRateLimit, logAdminAudit, sanitizeSvg } from "@/lib/security";
import { isValidGalleryImageSignature } from "@/lib/gallery/validation";
import { getClientIp } from "@/lib/otp";

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/svg+xml",
]);

function hasValidImageHeader(buffer: Buffer, mime: string): boolean {
  if (mime === "image/svg+xml") return true;
  if (isValidGalleryImageSignature(buffer, mime)) return true;
  return false;
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth();
    if (user.role !== "ADMIN" && !user.isOrganizer) {
      return NextResponse.json(
        { error: "Forbidden: Only administrators and organizers may upload signature assets." },
        { status: 403 }
      );
    }

    const rate = checkRateLimit(`sig-upload:${user.id}`, 25, 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many uploads. Please wait a minute before trying again." },
        { status: 429 }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const assetType = String(formData.get("assetType") || "SIGNATURE").toUpperCase();

    if (!file) {
      return NextResponse.json({ error: "Signature or asset file is required." }, { status: 400 });
    }

    const mimeType = file.type.toLowerCase();
    if (!ALLOWED_TYPES.has(mimeType)) {
      return NextResponse.json(
        { error: "Unsupported format. Allowed: PNG, JPG, JPEG, WebP, or sanitized SVG." },
        { status: 400 }
      );
    }

    if (file.size < 150) {
      return NextResponse.json(
        { error: "Uploaded image is empty or below minimum signature quality size." },
        { status: 400 }
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: "Signature file exceeds 5MB limit." }, { status: 400 });
    }

    let buffer = Buffer.from(await file.arrayBuffer());
    const isSvg = mimeType === "image/svg+xml";

    if (isSvg) {
      const sanitized = sanitizeSvg(buffer.toString("utf-8"));
      if (!sanitized) {
        return NextResponse.json(
          { error: "SVG rejected: unsafe or malformed SVG markup." },
          { status: 400 }
        );
      }
      buffer = Buffer.from(sanitized, "utf-8");
    } else if (!hasValidImageHeader(buffer, mimeType)) {
      return NextResponse.json(
        { error: "Invalid binary image signature." },
        { status: 400 }
      );
    }

    const isSignatureOrSeal = assetType === "SIGNATURE" || assetType === "SEAL";
    const result = isSignatureOrSeal
      ? await uploadSignatureImage(buffer, isSvg)
      : await uploadImage(buffer, "certificates", file.name);

    // Quality check for raster signatures
    if (!isSvg && result.width && result.height && (result.width < 60 || result.height < 20)) {
      return NextResponse.json(
        { error: "Signature image resolution is too low (minimum 60×20 px recommended)." },
        { status: 400 }
      );
    }

    if (user.role === "ADMIN") {
      await logAdminAudit({
        adminId: user.id,
        action: "UPLOAD_SIGNATURE_ASSET",
        targetType: "CERTIFICATE_ASSET",
        targetId: result.publicId,
        details: { assetType, width: result.width, height: result.height, format: result.format },
        ipAddress: getClientIp(req.headers),
      });
    }

    return NextResponse.json({
      success: true,
      url: result.url,
      publicId: result.publicId,
      width: result.width,
      height: result.height,
      format: result.format,
    });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    return NextResponse.json({ error: error.message || "Failed to upload signature asset" }, { status: 500 });
  }
}
