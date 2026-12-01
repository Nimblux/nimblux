import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { uploadImage, UploadFolder } from "@/lib/cloudinary";
import { checkRateLimit, sanitizeSvg } from "@/lib/security";
import { getClientIp } from "@/lib/otp";

const MAX_FILE_SIZE = 8 * 1024 * 1024; // 8 MB

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/svg+xml",
]);

function matchesImageMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 4) return false;
  if (mimeType === "image/jpeg" || mimeType === "image/jpg") {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === "image/png") {
    return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  }
  if (mimeType === "image/webp") {
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
      buffer.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  if (mimeType === "image/avif") {
    return buffer.length >= 12 && buffer.subarray(4, 8).toString("ascii") === "ftyp";
  }
  if (mimeType === "image/svg+xml") {
    return /<svg[\s>]/i.test(buffer.toString("utf-8", 0, Math.min(buffer.length, 1024)));
  }
  return false;
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Authentication required to upload media." },
        { status: 401 }
      );
    }

    const clientIp = getClientIp(req.headers);
    const rate = checkRateLimit(`upload:${user.id}:${clientIp}`, 30, 10 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Upload rate limit exceeded. Please try again shortly." },
        { status: 429 }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const folder = (formData.get("folder") as string) || "opportunities";

    if (!file) {
      return NextResponse.json({ error: "No image file provided." }, { status: 400 });
    }

    const mimeType = file.type.toLowerCase();
    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      return NextResponse.json(
        { error: `Unsupported file format (${file.type}). Allowed: JPG, PNG, WEBP, AVIF, SVG.` },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "File size exceeds the 8MB maximum limit." },
        { status: 400 }
      );
    }

    const validFolders: UploadFolder[] = [
      "users",
      "organizations",
      "opportunities",
      "events",
      "hackathons",
      "gallery",
      "certificates",
    ];
    const targetFolder: UploadFolder = validFolders.includes(folder as UploadFolder)
      ? (folder as UploadFolder)
      : "opportunities";

    // Strict RBAC on protected upload namespaces
    if (targetFolder === "gallery" && user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Forbidden: Only administrators may upload gallery assets." },
        { status: 403 }
      );
    }

    if (targetFolder === "certificates" && user.role !== "ADMIN" && !user.isOrganizer) {
      return NextResponse.json(
        { error: "Forbidden: Only administrators and organizers may upload certificate assets." },
        { status: 403 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    let buffer = Buffer.from(arrayBuffer);

    if (!matchesImageMagicBytes(buffer, mimeType)) {
      return NextResponse.json(
        { error: "Invalid image file signature. File contents do not match declared type." },
        { status: 400 }
      );
    }

    if (mimeType === "image/svg+xml") {
      if (user.role !== "ADMIN" && !user.isOrganizer) {
        return NextResponse.json(
          { error: "SVG uploads are restricted to administrators and organizers." },
          { status: 403 }
        );
      }
      const cleaned = sanitizeSvg(buffer.toString("utf-8"));
      if (!cleaned) {
        return NextResponse.json(
          { error: "SVG failed security sanitization." },
          { status: 400 }
        );
      }
      buffer = Buffer.from(cleaned, "utf-8");
    }

    const result = await uploadImage(buffer, targetFolder, file.name);

    return NextResponse.json({
      success: true,
      url: result.url,
      thumbnailUrl: result.thumbnailUrl || result.url,
      publicId: result.publicId,
      width: result.width,
      height: result.height,
      format: result.format,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to upload image." },
      { status: 500 }
    );
  }
}
