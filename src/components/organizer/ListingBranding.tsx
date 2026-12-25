"use client";

import ImageUpload from "@/components/common/ImageUpload";
import { Image as ImageIcon, CheckCircle2, Info } from "lucide-react";
import type { UploadFolder } from "@/lib/cloudinary";

type Props = {
  logo: string | null;
  banner: string | null;
  onLogoChange: (url: string | null) => void;
  onBannerChange: (url: string | null) => void;
  bannerFolder: UploadFolder;
  logoLabel?: string;
  bannerLabel?: string;
  onLogoUploading?: (uploading: boolean) => void;
  onBannerUploading?: (uploading: boolean) => void;
};

export default function ListingBranding({
  logo,
  banner,
  onLogoChange,
  onBannerChange,
  bannerFolder,
  logoLabel = "Organization logo",
  bannerLabel = "Opportunity banner",
  onLogoUploading,
  onBannerUploading,
}: Props) {
  return (
    <section aria-label="Listing brand assets" className="rounded-2xl bg-[#111615] border border-white/[0.12] p-4 sm:p-5 space-y-4">
      <div className="flex items-start gap-3">
        <div className="rounded-xl p-2.5 shrink-0 bg-[#D8B77A]/15 text-[#D8B77A]">
          <ImageIcon aria-hidden="true" className="h-5 w-5" />
        </div>
        <div>
          <h3 className="text-base font-semibold text-[#F5F1E8]">Make your listing recognizable</h3>
          <p className="text-sm text-[#A9AAA5] mt-1">
            Upload your official logo so participants can recognize the organizer.
            A well-designed cover makes the listing more informative and attractive, but it is optional.
          </p>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
        <div className="md:col-span-4">
          <div className="flex items-center gap-1.5 mb-2">
            {logo ? <CheckCircle2 className="h-4 w-4 text-emerald-500" aria-hidden="true" /> : null}
            <span className="text-xs font-semibold text-[#F5F1E8]">Required</span>
          </div>
          <ImageUpload
            folder="organizations"
            label={logoLabel}
            required
            sublabel="Square image · PNG, JPG, WEBP or SVG · up to 5 MB"
            aspectRatio="1:1"
            value={logo}
            onChange={onLogoChange}
            onUploadingChange={onLogoUploading}
          />
        </div>
        <div className="md:col-span-8">
          <div className="flex items-center gap-1.5 mb-2">
            {banner ? <CheckCircle2 className="h-4 w-4 text-emerald-500" aria-hidden="true" /> : null}
            <span className="text-xs font-semibold text-[#D8B77A]">Recommended · optional</span>
          </div>
          <ImageUpload
            folder={bannerFolder}
            label={bannerLabel}
            sublabel="16:9 recommended (1280 × 720 px) · PNG, JPG, WEBP or SVG · up to 5 MB"
            aspectRatio="16:9"
            value={banner}
            onChange={onBannerChange}
            onUploadingChange={onBannerUploading}
          />
        </div>
      </div>
      <div className="flex items-start gap-2 text-sm text-[#A9AAA5]">
        <Info aria-hidden="true" className="w-4 h-4 shrink-0 mt-0.5" />
        <span>Use images you own or are authorized to use. No banner? Your logo and title will appear in a clean listing without a cover image.</span>
      </div>
    </section>
  );
}
