import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { generateUploadSignature, UploadFolder, FOLDER_MAP } from "@/lib/cloudinary";

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Authentication required to generate upload signature." },
        { status: 401 }
      );
    }

    const { folder = "opportunities" } = await req.json().catch(() => ({}));

    const validFolders = Object.keys(FOLDER_MAP) as UploadFolder[];
    const targetFolder: UploadFolder = validFolders.includes(folder as UploadFolder)
      ? (folder as UploadFolder)
      : "opportunities";

    if (targetFolder === "gallery" && user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Forbidden: Only administrators can sign gallery uploads." },
        { status: 403 }
      );
    }

    if (targetFolder === "certificates" && user.role !== "ADMIN" && !user.isOrganizer) {
      return NextResponse.json(
        { error: "Forbidden: Organizer or administrator role required." },
        { status: 403 }
      );
    }

    const signData = generateUploadSignature(targetFolder);

    return NextResponse.json({
      success: true,
      ...signData,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to generate upload signature." },
      { status: 500 }
    );
  }
}
