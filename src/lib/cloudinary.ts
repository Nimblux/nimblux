import { v2 as cloudinary } from "cloudinary";

const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
const apiKey = process.env.CLOUDINARY_API_KEY;
const apiSecret = process.env.CLOUDINARY_API_SECRET;
const cloudinaryUrl = process.env.CLOUDINARY_URL;

export const isCloudinaryConfigured = Boolean(
  cloudinaryUrl || (cloudName && apiKey && apiSecret)
);

if (isCloudinaryConfigured) {
  if (cloudinaryUrl) {
    cloudinary.config();
  } else {
    cloudinary.config({
      cloud_name: cloudName,
      api_key: apiKey,
      api_secret: apiSecret,
      secure: true,
    });
  }
}

export type UploadFolder =
  | "users"
  | "organizations"
  | "opportunities"
  | "events"
  | "hackathons"
  | "gallery"
  | "certificates"
  | "signatures";

export const FOLDER_MAP: Record<UploadFolder, string> = {
  users: "nimblux/users",
  organizations: "nimblux/organizations",
  opportunities: "nimblux/opportunities",
  events: "nimblux/events",
  hackathons: "nimblux/hackathons",
  gallery: "nimblux/gallery",
  certificates: "nimblux/certificates",
  signatures: "nimblux/signatures",
};

export interface UploadResult {
  url: string;
  thumbnailUrl?: string;
  publicId: string;
  width: number;
  height: number;
  format: string;
}

export async function uploadImage(
  buffer: Buffer,
  folderType: UploadFolder,
  _fileName?: string
): Promise<UploadResult> {
  const targetFolder = FOLDER_MAP[folderType] || "nimblux/opportunities";

  if (!isCloudinaryConfigured) {
    throw new Error(
      "Cloudinary is not configured. Please set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in environment variables."
    );
  }

  return new Promise((resolve, reject) => {
    const isGallery = folderType === "gallery";
    const allowedFormats = isGallery
      ? ["jpg", "jpeg", "png", "webp", "avif"]
      : ["jpg", "jpeg", "png", "webp", "svg"];

    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: targetFolder,
        resource_type: "image",
        allowed_formats: allowedFormats,
        image_metadata: false,
        exif: false,
        transformation:
          folderType === "users"
            ? [{ width: 500, height: 500, crop: "fill", gravity: "face", quality: "auto", fetch_format: "auto" }]
            : folderType === "organizations"
            ? [{ width: 400, height: 400, crop: "fit", quality: "auto", fetch_format: "auto" }]
            : isGallery
            ? [{ width: 2400, crop: "limit", quality: "auto:good", fetch_format: "auto" }]
            : [{ quality: "auto", fetch_format: "png" }],
      },
      (error, result) => {
        if (error || !result) {
          reject(error || new Error("Failed to upload image to Cloudinary."));
        } else {
          const secureUrl = result.secure_url || result.url;
          const thumbnailUrl = isGallery
            ? cloudinary.url(result.public_id, {
                secure: true,
                width: 640,
                height: 480,
                crop: "fill",
                gravity: "auto",
                quality: "auto",
                fetch_format: "auto",
              })
            : secureUrl;

          resolve({
            url: secureUrl,
            thumbnailUrl,
            publicId: result.public_id,
            width: result.width,
            height: result.height,
            format: result.format,
          });
        }
      }
    );

    uploadStream.end(buffer);
  });
}

/**
 * Generates a short-lived signed Cloudinary delivery URL for protected signature assets.
 */
export function getSignedSignatureUrl(
  publicId: string,
  format = "png",
  ttlSeconds = 3600
): string {
  if (!isCloudinaryConfigured || !publicId) return "";
  const expiresAt = Math.floor(Date.now() / 1000) + ttlSeconds;
  return cloudinary.url(publicId, {
    resource_type: "image",
    type: "authenticated",
    sign_url: true,
    secure: true,
    format: format === "svg" ? "png" : format,
    expires_at: expiresAt,
  });
}

/**
 * Uploads a signature graphic cleanly to Cloudinary `nimblux/signatures` with
 * authenticated access control and preserved PNG transparency.
 */
export async function uploadSignatureImage(
  buffer: Buffer,
  isSvg = false
): Promise<UploadResult> {
  if (!isCloudinaryConfigured) {
    throw new Error(
      "Cloudinary is not configured. Please set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET."
    );
  }

  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: FOLDER_MAP.signatures,
        resource_type: "image",
        type: "authenticated",
        format: isSvg ? "svg" : "png",
        allowed_formats: ["png", "jpg", "jpeg", "webp", "svg"],
        image_metadata: false,
        exif: false,
      },
      (error, result) => {
        if (error || !result) {
          reject(error || new Error("Failed to upload signature asset to Cloudinary."));
        } else {
          const signedUrl = getSignedSignatureUrl(result.public_id, isSvg ? "png" : result.format || "png");
          resolve({
            url: signedUrl || result.secure_url || result.url,
            publicId: result.public_id,
            width: result.width,
            height: result.height,
            format: result.format || (isSvg ? "svg" : "png"),
          });
        }
      }
    );

    uploadStream.end(buffer);
  });
}

export async function uploadRawAsset(
  buffer: Buffer,
  folderType: UploadFolder,
  publicId: string
): Promise<{ url: string; publicId: string }> {
  const targetFolder = FOLDER_MAP[folderType] || "nimblux/certificates";

  if (!isCloudinaryConfigured) {
    throw new Error("Cloudinary is not configured.");
  }

  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: targetFolder,
        public_id: publicId,
        resource_type: "raw",
        overwrite: true,
      },
      (error, result) => {
        if (error || !result) {
          reject(error || new Error("Failed to upload raw asset to Cloudinary."));
        } else {
          resolve({
            url: result.secure_url || result.url,
            publicId: result.public_id,
          });
        }
      }
    );

    uploadStream.end(buffer);
  });
}

export function generateUploadSignature(folderType: UploadFolder) {
  if (!isCloudinaryConfigured) {
    throw new Error(
      "Cloudinary is not configured. Please set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET."
    );
  }

  const timestamp = Math.round(new Date().getTime() / 1000);
  const targetFolder = FOLDER_MAP[folderType] || "nimblux/opportunities";
  const paramsToSign = {
    folder: targetFolder,
    timestamp,
  };

  const secret = process.env.CLOUDINARY_API_SECRET || "";
  const signature = cloudinary.utils.api_sign_request(paramsToSign, secret);

  return {
    signature,
    timestamp,
    folder: targetFolder,
    apiKey: process.env.CLOUDINARY_API_KEY || "",
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || "",
  };
}

export async function deleteImage(publicId: string): Promise<boolean> {
  if (!isCloudinaryConfigured || !publicId || publicId.startsWith("local-")) {
    return true;
  }

  try {
    const res = await cloudinary.uploader.destroy(publicId);
    if (res.result === "ok") return true;
    const authRes = await cloudinary.uploader.destroy(publicId, { type: "authenticated" });
    return authRes.result === "ok";
  } catch {
    return false;
  }
}
