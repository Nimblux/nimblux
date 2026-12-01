"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  Grid,
  Type,
  QrCode,
  Square,
  Image as ImageIcon,
  Layers,
  Trash2,
  Eye,
  EyeOff,
  Save,
  CheckCircle2,
  ArrowUp,
  ArrowDown,
  Upload,
  Copy,
  Lock,
  Unlock,
  AlignLeft,
  AlignCenter,
  AlignRight,
  RotateCw,
  RotateCcw,
  FolderOpen,
  PenTool,
  RefreshCw,
  Download,
  Send,
  AlertTriangle,
} from "lucide-react";
import {
  BUILT_IN_TEMPLATES,
  CERTIFICATE_CATEGORIES,
  CERTIFICATE_PLACEHOLDERS,
  CertificateElement,
  CertificateLayoutConfig,
  PAGE_PRESETS,
  PagePresetKey,
  SIGNATURE_HANDWRITTEN_FONTS,
  autoFixLayoutOverlaps,
  detectLayoutCollisions,
  resolvePageDimensions,
} from "@/lib/certificates/constants";
import { exportCertificateLayoutToPngBlob } from "@/lib/certificates/png-export";
import CertificatePreviewCanvas from "./CertificatePreviewCanvas";
import SignatureStudioModal, { SavedSignatureAsset } from "./SignatureStudioModal";

interface EditableTemplate {
  id?: string;
  name: string;
  description?: string | null;
  category: string;
  orientation: "LANDSCAPE" | "PORTRAIT";
  pagePreset?: PagePresetKey;
  width: number;
  height: number;
  backgroundAsset?: string | null;
  layoutConfiguration: CertificateLayoutConfig;
  visibility?: "PUBLIC" | "APPROVED_ORGANIZERS" | "PRIVATE";
  approvalStatus?: string;
}

interface CertificateEditorProps {
  initialTemplate?: EditableTemplate;
  isAdmin: boolean;
  onSave: (payload: {
    id?: string;
    name: string;
    description?: string;
    category: string;
    orientation: "LANDSCAPE" | "PORTRAIT";
    pagePreset: PagePresetKey;
    width: number;
    height: number;
    backgroundAsset?: string | null;
    layoutConfiguration: CertificateLayoutConfig;
    visibility?: string;
    approvalStatus?: string;
  }) => Promise<void>;
  onCancel: () => void;
}

const SAMPLE_PREVIEW_VALUES = {
  recipient_name: "Aarav Sharma",
  event_name: "NIMBLUX Innovathon 2026",
  certificate_title: "Certificate of Excellence",
  body_statement:
    "This certificate is awarded to Aarav Sharma in recognition of securing 1st Place Winner in AI & Developer Tools in NIMBLUX Innovathon 2026.",
  achievement: "1st Place Winner in AI & Developer Tools",
  team_name: "Team Quantum",
  rank: "Rank #1",
  college_name: "IIT Delhi",
  metadata_line: "Rank #1   •   Team Quantum   •   Institution: IIT Delhi",
  organization_name: "NIMBLUX",
  organizer_name: "NIMBLUX",
  issuer_header: "NIMBLUX  •  OFFICIAL VERIFIED CREDENTIAL",
  event_date: "Dec 1, 2026",
  issue_date: "Dec 2, 2026",
  credential_id: "NMX-2026-A8F29C1D4E7B",
  verification_url: "https://www.nimblux.xyz/certificates/verify/NMX-2026-A8F29C1D4E7B",
  qr_code: "https://www.nimblux.xyz/certificates/verify/NMX-2026-A8F29C1D4E7B",
  signatory_name: "Dr. R. Krishnan",
  signatory_designation: "Program Director",
  custom_message: "Recognized for exceptional engineering execution.",
};

export default function CertificateEditor({
  initialTemplate,
  isAdmin,
  onSave,
  onCancel,
}: CertificateEditorProps) {
  const defaultPreset = BUILT_IN_TEMPLATES[0];

  const [name, setName] = useState(initialTemplate?.name || "Custom Certificate Template");
  const [description, setDescription] = useState(initialTemplate?.description || "");
  const [category, setCategory] = useState(initialTemplate?.category || CERTIFICATE_CATEGORIES[0]);
  const [pagePreset, setPagePreset] = useState<PagePresetKey>(
    initialTemplate?.pagePreset || "A4_LANDSCAPE"
  );
  const [orientation, setOrientation] = useState<"LANDSCAPE" | "PORTRAIT">(
    initialTemplate?.orientation || "LANDSCAPE"
  );
  const [width, setWidth] = useState(initialTemplate?.width || 1123);
  const [height, setHeight] = useState(initialTemplate?.height || 794);
  const [backgroundAsset, setBackgroundAsset] = useState<string | null>(
    initialTemplate?.backgroundAsset || null
  );
  const [visibility, setVisibility] = useState<string>(
    initialTemplate?.visibility || (isAdmin ? "PUBLIC" : "PRIVATE")
  );

  const [layout, setLayout] = useState<CertificateLayoutConfig>(
    initialTemplate?.layoutConfiguration || defaultPreset.layout
  );
  const [history, setHistory] = useState<CertificateLayoutConfig[]>([
    initialTemplate?.layoutConfiguration || defaultPreset.layout,
  ]);
  const [historyIdx, setHistoryIdx] = useState(0);

  const [selectedIds, setSelectedIds] = useState<string[]>(
    layout.elements[0]?.id ? [layout.elements[0].id] : []
  );
  const [leftTab, setLeftTab] = useState<"elements" | "assets">("elements");
  const [assets, setAssets] = useState<any[]>([]);
  const [assetFilter, setAssetFilter] = useState("ALL");
  const [customFieldName, setCustomFieldName] = useState("");
  const [zoom, setZoom] = useState(0.72);
  const [showGrid, setShowGrid] = useState(true);
  const [snapGuides, setSnapGuides] = useState<{ xCenter?: boolean; yCenter?: boolean }>({});
  const [previewMode, setPreviewMode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingAsset, setUploadingAsset] = useState(false);
  const [showSigModal, setShowSigModal] = useState(false);
  const [replacingSigAsset, setReplacingSigAsset] = useState<SavedSignatureAsset | null>(null);

  const dragRef = useRef<{
    id: string;
    mode: "move" | "resize";
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
  } | null>(null);

  const primaryId = selectedIds[0] || null;
  const selectedElement = layout.elements.find((el) => el.id === primaryId) || null;

  const commitLayout = useCallback(
    (next: CertificateLayoutConfig) => {
      setHistory((prevHistory) => {
        const trimmed = prevHistory.slice(0, historyIdx + 1);
        const nextHistory = [...trimmed, next].slice(-35);
        setHistoryIdx(nextHistory.length - 1);
        return nextHistory;
      });
      setLayout(next);
    },
    [historyIdx]
  );

  const handleUndo = useCallback(() => {
    if (historyIdx > 0) {
      const nextIdx = historyIdx - 1;
      setHistoryIdx(nextIdx);
      setLayout(history[nextIdx]);
    }
  }, [history, historyIdx]);

  const handleRedo = useCallback(() => {
    if (historyIdx < history.length - 1) {
      const nextIdx = historyIdx + 1;
      setHistoryIdx(nextIdx);
      setLayout(history[nextIdx]);
    }
  }, [history, historyIdx]);

  const duplicateSelected = useCallback(() => {
    if (!selectedElement) return;
    const copy: CertificateElement = {
      ...JSON.parse(JSON.stringify(selectedElement)),
      id: `el-${Date.now()}`,
      label: `${selectedElement.label || selectedElement.type} (Copy)`,
      x: Math.min(width - 40, selectedElement.x + 24),
      y: Math.min(height - 30, selectedElement.y + 24),
      locked: false,
      zIndex: layout.elements.reduce((m, e) => Math.max(m, e.zIndex || 1), 1) + 1,
    };
    commitLayout({ ...layout, elements: [...layout.elements, copy] });
    setSelectedIds([copy.id]);
  }, [selectedElement, width, height, layout, commitLayout]);

  const deleteSelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    const removable = new Set(
      layout.elements
        .filter((el) => selectedIds.includes(el.id) && !el.locked)
        .map((el) => el.id)
    );
    if (removable.size === 0) return;
    commitLayout({
      ...layout,
      elements: layout.elements.filter((el) => !removable.has(el.id)),
    });
    setSelectedIds([]);
  }, [selectedIds, layout, commitLayout]);

  // Keyboard shortcuts (Undo, Redo, Duplicate, Delete, Arrow nudge)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select") return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        handleRedo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d") {
        e.preventDefault();
        duplicateSelected();
      } else if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        deleteSelected();
      } else if (
        primaryId &&
        !selectedElement?.locked &&
        ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)
      ) {
        e.preventDefault();
        const step = e.shiftKey ? 8 : 1;
        const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
        commitLayout({
          ...layout,
          elements: layout.elements.map((el) =>
            selectedIds.includes(el.id) && !el.locked
              ? { ...el, x: Math.max(0, el.x + dx), y: Math.max(0, el.y + dy) }
              : el
          ),
        });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    handleUndo,
    handleRedo,
    duplicateSelected,
    deleteSelected,
    primaryId,
    selectedElement,
    selectedIds,
    layout,
    commitLayout,
  ]);

  const loadAssets = useCallback(async () => {
    const res = await fetch("/api/certificates/assets");
    if (res.ok) {
      const d = await res.json();
      setAssets(d.assets || []);
    }
  }, []);

  useEffect(() => {
    loadAssets();
  }, [loadAssets]);

  const updateElement = (id: string, patch: Partial<CertificateElement>, recordHistory = true) => {
    const next: CertificateLayoutConfig = {
      ...layout,
      elements: layout.elements.map((el) => (el.id === id ? { ...el, ...patch } : el)),
    };
    if (recordHistory) commitLayout(next);
    else setLayout(next);
  };

  const alignSelected = (mode: "left" | "centerX" | "right" | "top" | "centerY" | "bottom") => {
    if (selectedIds.length === 0) return;
    commitLayout({
      ...layout,
      elements: layout.elements.map((el) => {
        if (!selectedIds.includes(el.id) || el.locked) return el;
        if (mode === "left") return { ...el, x: 48 };
        if (mode === "centerX") return { ...el, x: Math.round((width - el.width) / 2) };
        if (mode === "right") return { ...el, x: Math.max(0, width - el.width - 48) };
        if (mode === "top") return { ...el, y: 48 };
        if (mode === "centerY") return { ...el, y: Math.round((height - el.height) / 2) };
        return { ...el, y: Math.max(0, height - el.height - 48) };
      }),
    });
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current) return;
    const { id, mode, startX, startY, origX, origY, origW, origH } = dragRef.current;
    const dx = Math.round((e.clientX - startX) / zoom);
    const dy = Math.round((e.clientY - startY) / zoom);

    if (mode === "move") {
      let nextX = showGrid ? Math.round((origX + dx) / 8) * 8 : origX + dx;
      let nextY = showGrid ? Math.round((origY + dy) / 8) * 8 : origY + dy;

      // Smart center snap guides (within 8px of canvas centerline)
      const centerXPos = Math.round((width - origW) / 2);
      const centerYPos = Math.round((height - origH) / 2);
      const xSnapped = Math.abs(nextX - centerXPos) <= 8;
      const ySnapped = Math.abs(nextY - centerYPos) <= 8;
      if (xSnapped) nextX = centerXPos;
      if (ySnapped) nextY = centerYPos;
      setSnapGuides({ xCenter: xSnapped, yCenter: ySnapped });

      updateElement(id, { x: Math.max(0, nextX), y: Math.max(0, nextY) }, false);
    } else {
      const targetEl = layout.elements.find((item) => item.id === id);
      const nextWidth = Math.max(30, origW + dx);
      let nextHeight = Math.max(12, origH + dy);
      if (targetEl?.aspectLocked && origW > 0 && origH > 0) {
        const ratio = origH / origW;
        nextHeight = Math.max(12, Math.round(nextWidth * ratio));
      }
      updateElement(
        id,
        {
          width: nextWidth,
          height: nextHeight,
        },
        false
      );
    }
  };

  const handlePointerUp = () => {
    if (dragRef.current) {
      dragRef.current = null;
      setSnapGuides({});
      commitLayout(layout);
    }
  };

  const addElement = (type: CertificateElement["type"], presetContent?: string, labelOverride?: string) => {
    const id = `el-${Date.now()}`;
    const maxZ = layout.elements.reduce((m, e) => Math.max(m, e.zIndex || 1), 1);
    const newEl: CertificateElement =
      type === "qr"
        ? {
            id,
            type: "qr",
            label: "QR Code",
            content: "{{verification_url}}",
            href: "{{verification_url}}",
            x: Math.round(width / 2 - 55),
            y: Math.round(height - 170),
            width: 110,
            height: 110,
            zIndex: maxZ + 1,
          }
        : type === "shape"
        ? {
            id,
            type: "shape",
            label: labelOverride || "Decorative Bar",
            x: Math.round(width / 2 - 150),
            y: Math.round(height / 2),
            width: 300,
            height: 4,
            fillColor: layout.accentColor || "#D8B77A",
            borderRadius: 0,
            zIndex: maxZ + 1,
          }
        : {
            id,
            type: "text",
            label: labelOverride || (presetContent ? "Dynamic Field" : "Text Block"),
            content: presetContent || "Editable Certificate Text",
            x: Math.round(width / 2 - 220),
            y: Math.round(height / 2 - 24),
            width: 440,
            height: 44,
            fontFamily: "Sans",
            fontSize: 20,
            fontWeight: "bold",
            color: layout.isDarkTheme ? "#F5F1E8" : "#111827",
            textAlign: "center",
            lineHeight: 1.35,
            zIndex: maxZ + 1,
          };

    commitLayout({ ...layout, elements: [...layout.elements, newEl] });
    setSelectedIds([id]);
  };

  const addImageToCanvas = (url: string, label: string, widthPx = 140, heightPx = 72) => {
    const id = `img-${Date.now()}`;
    const maxZ = layout.elements.reduce((m, el) => Math.max(m, el.zIndex || 1), 1);
    commitLayout({
      ...layout,
      elements: [
        ...layout.elements,
        {
          id,
          type: "image",
          label,
          src: url,
          x: Math.round(width / 2 - widthPx / 2),
          y: 72,
          width: widthPx,
          height: heightPx,
          objectFit: "contain",
          aspectLocked: true,
          zIndex: maxZ + 1,
        },
      ],
    });
    setSelectedIds([id]);
  };

  const addSignatureBlockToCanvas = (asset: SavedSignatureAsset) => {
    const existingSigCount = layout.elements.filter((el) =>
      el.id.startsWith("sig-img-") || el.id.startsWith("sig-name-")
    ).length;
    if (existingSigCount >= 6) {
      alert("Up to 6 signature blocks are supported per certificate template.");
      return;
    }
    const maxZ = layout.elements.reduce((m, el) => Math.max(m, el.zIndex || 1), 1);
    const sigWidth = 148;
    const sigHeight = 52;
    const colIdx = existingSigCount % 3;
    const xPos =
      colIdx === 0 ? 110 : colIdx === 1 ? Math.round(width / 2 - sigWidth / 2) : width - 260;
    const yBase = existingSigCount < 3 ? height - 185 : height - 285;
    const suffix = Date.now();
    const roleText = asset.signatoryOrg
      ? `${asset.signatoryDesignation || "Authorized Signatory"}, ${asset.signatoryOrg}`
      : asset.signatoryDesignation || "Authorized Signatory";

    const sigNameText = asset.signatoryName || asset.name || "Authorized Signatory";
    const typedCfg = (() => {
      if (!asset.typedConfig) return null;
      try {
        return JSON.parse(asset.typedConfig);
      } catch {
        return null;
      }
    })();

    const isTyped = (asset.signatureMode || "").toUpperCase() === "TYPE" && typedCfg;
    const isTextOnly = (asset.signatureMode || "").toUpperCase() === "TEXT_ONLY";

    const graphicElement: CertificateElement | null = isTyped
      ? {
          id: `sig-typed-${suffix}`,
          type: "text",
          label: `Typed Signature: ${sigNameText}`,
          content: typedCfg.typedText || sigNameText,
          x: xPos,
          y: yBase,
          width: sigWidth,
          height: sigHeight,
          fontFamily: typedCfg.typedFont || "SigGreatVibes",
          fontSize: typedCfg.typedFontSize || 30,
          fontWeight: "normal",
          color: typedCfg.typedColor || (layout.isDarkTheme ? "#F5F1E8" : "#0F172A"),
          letterSpacing: typedCfg.typedLetterSpacing ?? 0.5,
          rotation: typedCfg.typedRotation ?? 0,
          opacity: typedCfg.typedOpacity ?? 1,
          textAlign: "center",
          zIndex: maxZ + 1,
        }
      : !isTextOnly && asset.url
      ? {
          id: `sig-img-${suffix}`,
          type: "image",
          label: `Signature: ${sigNameText}`,
          src: asset.url,
          x: xPos,
          y: yBase,
          width: sigWidth,
          height: sigHeight,
          objectFit: "contain",
          aspectLocked: true,
          zIndex: maxZ + 1,
        }
      : null;

    const blockEls: CertificateElement[] = [
      ...(graphicElement ? [graphicElement] : []),
      {
        id: `sig-line-${suffix}`,
        type: "shape",
        label: "Signature Line",
        x: xPos - 10,
        y: yBase + sigHeight + 4,
        width: sigWidth + 20,
        height: 1.5,
        fillColor: layout.accentColor || "#D8B77A",
        opacity: 0.75,
        zIndex: maxZ + 1,
      },
      {
        id: `sig-name-${suffix}`,
        type: "text",
        label: "Signatory Name",
        content: sigNameText,
        x: xPos - 26,
        y: yBase + sigHeight + 10,
        width: sigWidth + 52,
        height: 22,
        fontFamily: "Serif",
        fontSize: 13,
        fontWeight: "bold",
        color: layout.isDarkTheme ? "#F5F1E8" : "#0F172A",
        textAlign: "center",
        zIndex: maxZ + 1,
      },
      {
        id: `sig-desig-${suffix}`,
        type: "text",
        label: "Signatory Role",
        content: roleText,
        x: xPos - 26,
        y: yBase + sigHeight + 28,
        width: sigWidth + 52,
        height: 20,
        fontFamily: "Sans",
        fontSize: 9.5,
        fontWeight: "normal",
        color: layout.isDarkTheme ? "#A9AAA5" : "#475569",
        textAlign: "center",
        zIndex: maxZ + 1,
      },
    ];

    commitLayout({
      ...layout,
      elements: [...layout.elements, ...blockEls],
    });
    setSelectedIds([blockEls[0].id]);
  };

  const handleUploadAsset = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: "background" | "image-element" | "signature"
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAsset(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/certificates/templates/upload", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Upload failed");
        return;
      }

      if (target === "background") {
        setBackgroundAsset(data.url);
        // Detect uploaded image dimensions & recommend canvas dimensions if portrait/landscape differs
        let nextW = width;
        let nextH = height;
        if (data.width && data.height) {
          const isUpPortrait = data.height > data.width;
          const nextOrient = isUpPortrait ? "PORTRAIT" : "LANDSCAPE";
          setOrientation(nextOrient);
          if (isUpPortrait && width > height) {
            nextW = 794;
            nextH = 1123;
            setPagePreset("A4_PORTRAIT");
            setWidth(nextW);
            setHeight(nextH);
          } else if (!isUpPortrait && height > width) {
            nextW = 1123;
            nextH = 794;
            setPagePreset("A4_LANDSCAPE");
            setWidth(nextW);
            setHeight(nextH);
          }
        }
        // Clear dark background tint and heavy default procedural borders when custom design uploaded
        commitLayout({
          ...layout,
          backgroundColor: "#FFFFFF",
          backgroundImage: data.url,
          borderWidth: 0,
          innerBorderColor: undefined,
        });
      } else {
        const assetType = target === "signature" ? "SIGNATURE" : "ORG_LOGO";
        // Save into reusable CertificateAsset library as well
        await fetch("/api/certificates/assets", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: file.name.replace(/\.[^.]+$/, ""),
            type: assetType,
            url: data.url,
            publicId: data.publicId,
            width: data.width,
            height: data.height,
            format: data.format,
            visibility: "PRIVATE",
            isProtected: assetType === "SIGNATURE",
          }),
        }).catch(() => {});
        await loadAssets();
        addImageToCanvas(
          data.url,
          assetType === "SIGNATURE" ? "Authorized Signature" : "Logo / Graphic",
          160,
          assetType === "SIGNATURE" ? 64 : 80
        );
      }
    } finally {
      setUploadingAsset(false);
      e.target.value = "";
    }
  };

  const handlePresetChange = (nextPreset: PagePresetKey) => {
    setPagePreset(nextPreset);
    if (nextPreset !== "CUSTOM") {
      const spec = PAGE_PRESETS[nextPreset];
      setOrientation(spec.orientation);
      setWidth(spec.canvasWidth);
      setHeight(spec.canvasHeight);
    }
  };

  const handleSave = async (approvalStatus: "DRAFT" | "PENDING" | "APPROVED") => {
    setSaving(true);
    try {
      const dims = resolvePageDimensions({ pagePreset, orientation, width, height });
      await onSave({
        id: initialTemplate?.id,
        name,
        description,
        category,
        orientation: dims.orientation,
        pagePreset: dims.preset,
        width: dims.canvasWidth,
        height: dims.canvasHeight,
        backgroundAsset,
        layoutConfiguration: layout,
        visibility,
        approvalStatus,
      });
    } finally {
      setSaving(false);
    }
  };

  const collisions = detectLayoutCollisions(layout, width, height);

  const handleExportSamplePng = async () => {
    const blob = await exportCertificateLayoutToPngBlob({
      layout,
      width,
      height,
      backgroundAsset,
      values: SAMPLE_PREVIEW_VALUES,
      scale: 2,
      isSample: true,
    });
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${name.replace(/[^a-zA-Z0-9_-]/g, "_")}-SAMPLE.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const handleExportSamplePdf = async () => {
    const res = await fetch("/api/certificates/sample", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        templateId: initialTemplate?.id,
        customLayout: layout,
        width,
        height,
        orientation,
        pagePreset,
        backgroundAsset,
        category,
        certificateTitle: SAMPLE_PREVIEW_VALUES.certificate_title,
        recipientName: SAMPLE_PREVIEW_VALUES.recipient_name,
        eventName: SAMPLE_PREVIEW_VALUES.event_name,
        organizationName: SAMPLE_PREVIEW_VALUES.organization_name,
      }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      alert(err.error || "Failed to generate sample PDF");
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${name.replace(/[^a-zA-Z0-9_-]/g, "_")}-SAMPLE.pdf`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  return (
    <div className="space-y-4">
      {/* Collision Warning Banner */}
      {collisions.length > 0 && (
        <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-200">
          <div className="flex items-center space-x-2">
            <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0" />
            <span>
              {collisions.length} layout notice(s): {collisions[0].message}
            </span>
          </div>
          <button
            type="button"
            onClick={() => commitLayout(autoFixLayoutOverlaps(layout, width, height))}
            className="px-3 py-1 rounded-lg bg-[#D8B77A] text-[#090B0B] font-semibold"
          >
            Auto-Fix Overlaps
          </button>
        </div>
      )}
      {/* Top Toolbar */}
      <div className="rounded-2xl bg-[#111615] border border-white/[0.08] p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Template name"
            aria-label="Template name"
            className="px-3 py-1.5 rounded-lg bg-[#090B0B] border border-white/[0.1] text-xs font-semibold text-[#F5F1E8] w-52"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Certificate category"
            className="px-2.5 py-1.5 rounded-lg bg-[#090B0B] border border-white/[0.1] text-xs text-[#F5F1E8]"
          >
            {CERTIFICATE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            value={pagePreset}
            onChange={(e) => handlePresetChange(e.target.value as PagePresetKey)}
            aria-label="Page dimensions preset"
            className="px-2.5 py-1.5 rounded-lg bg-[#090B0B] border border-white/[0.1] text-xs text-[#F5F1E8]"
          >
            <option value="A4_LANDSCAPE">A4 Landscape (1123×794)</option>
            <option value="A4_PORTRAIT">A4 Portrait (794×1123)</option>
            <option value="LETTER_LANDSCAPE">US Letter Landscape (1056×816)</option>
            <option value="LETTER_PORTRAIT">US Letter Portrait (816×1056)</option>
            <option value="CUSTOM">Custom Dimensions</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleUndo}
            disabled={historyIdx <= 0}
            className="p-1.5 rounded-lg bg-[#090B0B] border border-white/[0.08] text-[#A9AAA5] disabled:opacity-30"
            title="Undo (Ctrl+Z)"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={historyIdx >= history.length - 1}
            className="p-1.5 rounded-lg bg-[#090B0B] border border-white/[0.08] text-[#A9AAA5] disabled:opacity-30"
            title="Redo (Ctrl+Y)"
          >
            <Redo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.35, Number((z - 0.1).toFixed(2))))}
            className="p-1.5 rounded-lg bg-[#090B0B] border border-white/[0.08] text-[#A9AAA5]"
            title="Zoom Out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="text-[11px] font-mono text-[#A9AAA5] px-1">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.25, Number((z + 0.1).toFixed(2))))}
            className="p-1.5 rounded-lg bg-[#090B0B] border border-white/[0.08] text-[#A9AAA5]"
            title="Zoom In"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setShowGrid(!showGrid)}
            className={`p-1.5 rounded-lg border ${
              showGrid
                ? "bg-[#D8B77A]/15 border-[#D8B77A]/40 text-[#D8B77A]"
                : "bg-[#090B0B] border-white/[0.08] text-[#A9AAA5]"
            }`}
            title="Snap-to-Grid & Alignment Guides"
          >
            <Grid className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setPreviewMode(!previewMode)}
            className={`inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg border text-xs ${
              previewMode
                ? "bg-[#8FA58E]/20 border-[#8FA58E]/40 text-[#8FA58E]"
                : "bg-[#090B0B] border-white/[0.08] text-[#A9AAA5]"
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{previewMode ? "Edit Canvas" : "Live Preview"}</span>
          </button>
          <button
            type="button"
            onClick={() => setZoom(0.72)}
            className="inline-flex items-center space-x-1 px-2 py-1.5 rounded-lg bg-[#090B0B] border border-white/[0.08] text-[11px] text-[#A9AAA5]"
            title="Reset Canvas Zoom & View"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset View</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportSamplePng}
            className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg bg-[#090B0B] border border-white/[0.1] text-xs text-[#F5F1E8]"
            title="Export high-resolution PNG preview"
          >
            <Download className="w-3.5 h-3.5 text-[#8FA58E]" />
            <span>Export PNG</span>
          </button>
          <button
            type="button"
            onClick={handleExportSamplePdf}
            className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg bg-[#090B0B] border border-white/[0.1] text-xs text-[#F5F1E8]"
            title="Export Watermarked Sample PDF"
          >
            <Download className="w-3.5 h-3.5 text-[#D8B77A]" />
            <span>Export Sample PDF</span>
          </button>
          <Link
            href={isAdmin ? "/admin/certificates/issue" : "/organizer/certificates/issue"}
            className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg bg-[#151A18] border border-white/[0.12] text-xs text-[#D8B77A]"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Issue</span>
          </Link>
          <button
            type="button"
            onClick={onCancel}
            className="px-3 py-1.5 rounded-lg bg-[#151A18] text-xs text-[#A9AAA5]"
          >
            Close
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave("DRAFT")}
            className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-[#151A18] border border-white/[0.12] text-xs text-[#F5F1E8]"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save Draft</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave(isAdmin ? "APPROVED" : "PENDING")}
            className="inline-flex items-center space-x-1 px-4 py-1.5 rounded-lg bg-[#D8B77A] text-[#090B0B] text-xs font-semibold hover:bg-[#E7D5B2]"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{isAdmin ? "Publish Template" : "Submit for Approval"}</span>
          </button>
        </div>
      </div>

      {/* Main 3-Column Studio Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Left Sidebar: Elements, Placeholders, Logos/Signatures Library, Canvas/Background */}
        <div className="xl:col-span-3 rounded-2xl bg-[#111615] border border-white/[0.08] p-4 space-y-4">
          <div className="grid grid-cols-2 gap-1 bg-[#090B0B] p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setLeftTab("elements")}
              className={`py-1.5 rounded-lg text-[11px] font-medium ${
                leftTab === "elements" ? "bg-[#D8B77A] text-[#090B0B] font-semibold" : "text-[#A9AAA5]"
              }`}
            >
              Elements & Fields
            </button>
            <button
              type="button"
              onClick={() => setLeftTab("assets")}
              className={`py-1.5 rounded-lg text-[11px] font-medium ${
                leftTab === "assets" ? "bg-[#D8B77A] text-[#090B0B] font-semibold" : "text-[#A9AAA5]"
              }`}
            >
              Logos & Signatures
            </button>
          </div>

          {leftTab === "elements" ? (
            <>
              <div>
                <div className="text-[11px] font-mono uppercase tracking-wider text-[#A9AAA5] mb-2">
                  Add Elements
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => addElement("text")}
                    className="flex items-center space-x-1.5 px-2.5 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8] hover:border-[#D8B77A]/40"
                  >
                    <Type className="w-3.5 h-3.5 text-[#D8B77A]" />
                    <span>Add Text</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => addElement("qr")}
                    className="flex items-center space-x-1.5 px-2.5 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8] hover:border-[#D8B77A]/40"
                  >
                    <QrCode className="w-3.5 h-3.5 text-[#D8B77A]" />
                    <span>QR Code</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => addElement("shape")}
                    className="flex items-center space-x-1.5 px-2.5 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8] hover:border-[#D8B77A]/40"
                  >
                    <Square className="w-3.5 h-3.5 text-[#D8B77A]" />
                    <span>Shape / Line</span>
                  </button>
                  <label className="cursor-pointer flex items-center space-x-1.5 px-2.5 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8] hover:border-[#D8B77A]/40">
                    <ImageIcon className="w-3.5 h-3.5 text-[#D8B77A]" />
                    <span>{uploadingAsset ? "..." : "Upload Img"}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      onChange={(e) => handleUploadAsset(e, "image-element")}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {/* Dynamic Placeholders */}
              <div className="pt-3 border-t border-white/[0.06] space-y-2">
                <div className="text-[11px] font-mono uppercase tracking-wider text-[#A9AAA5]">
                  Dynamic Fields
                </div>
                <div className="flex flex-wrap gap-1 max-h-40 overflow-y-auto pr-1">
                  {CERTIFICATE_PLACEHOLDERS.map((ph) => (
                    <button
                      key={ph}
                      type="button"
                      onClick={() => {
                        if (selectedElement?.type === "text" && !selectedElement.locked) {
                          updateElement(selectedElement.id, {
                            content: `${selectedElement.content || ""} ${ph}`.trim(),
                          });
                        } else {
                          addElement("text", ph);
                        }
                      }}
                      className="px-2 py-0.5 rounded bg-[#090B0B] border border-white/[0.08] text-[10px] font-mono text-[#D8B77A] hover:border-[#D8B77A]/50"
                    >
                      {ph}
                    </button>
                  ))}
                </div>
                <div className="flex gap-1.5 pt-1">
                  <input
                    type="text"
                    value={customFieldName}
                    onChange={(e) => setCustomFieldName(e.target.value)}
                    placeholder="custom_field key"
                    className="flex-1 px-2 py-1 rounded bg-[#090B0B] border border-white/[0.08] text-[11px] font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const clean = customFieldName.trim().toLowerCase().replace(/[^a-z0-9_]/g, "_");
                      if (!clean) return;
                      addElement("text", `{{${clean}}}`, `Field: ${clean}`);
                      setCustomFieldName("");
                    }}
                    className="px-2.5 py-1 rounded bg-[#151A18] border border-white/[0.1] text-[11px] text-[#D8B77A]"
                  >
                    + Add
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => addImageToCanvas("/nimblux-logo-dark.png", "NIMBLUX Dark Logo", 130, 40)}
                  className="p-2 rounded-lg bg-white text-black text-[10px] font-semibold flex flex-col items-center gap-1"
                >
                  <img src="/nimblux-logo-dark.png" alt="Dark Logo" className="h-6 object-contain" />
                  <span>NIMBLUX Dark</span>
                </button>
                <button
                  type="button"
                  onClick={() => addImageToCanvas("/nimblux-logo-white.png", "NIMBLUX Light Logo", 130, 40)}
                  className="p-2 rounded-lg bg-[#090B0B] border border-white/15 text-[#F5F1E8] text-[10px] font-semibold flex flex-col items-center gap-1"
                >
                  <img src="/nimblux-logo-white.png" alt="Light Logo" className="h-6 object-contain" />
                  <span>NIMBLUX Light</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <label className="cursor-pointer flex items-center justify-center space-x-1 px-2 py-2 rounded-lg bg-[#090B0B] border border-dashed border-white/[0.15] text-[11px] text-[#F5F1E8]">
                  <Upload className="w-3.5 h-3.5 text-[#D8B77A]" />
                  <span>Upload Logo</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    onChange={(e) => handleUploadAsset(e, "image-element")}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setReplacingSigAsset(null);
                    setShowSigModal(true);
                  }}
                  className="flex items-center justify-center space-x-1 px-2 py-2 rounded-lg bg-[#D8B77A]/15 border border-[#D8B77A]/40 text-[11px] font-semibold text-[#D8B77A] hover:bg-[#D8B77A]/25"
                >
                  <PenTool className="w-3.5 h-3.5" />
                  <span>Upload / Draw Sign</span>
                </button>
              </div>

              <select
                value={assetFilter}
                onChange={(e) => setAssetFilter(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded bg-[#090B0B] border border-white/[0.08] text-xs"
              >
                <option value="ALL">All Saved Assets</option>
                <option value="SIGNATURE">Signatures</option>
                <option value="ORG_LOGO">Organization Logos</option>
                <option value="COLLEGE_LOGO">College Logos</option>
                <option value="SPONSOR_LOGO">Sponsor / Partner Logos</option>
                <option value="SEAL">Official Seals</option>
              </select>

              <div className="max-h-60 overflow-y-auto grid grid-cols-2 gap-2">
                {assets
                  .filter((a) => assetFilter === "ALL" || a.type === assetFilter)
                  .map((a) => (
                    <div
                      key={a.id}
                      className={`p-2 rounded-lg bg-[#090B0B] border ${
                        a.isActive === false
                          ? "border-rose-500/30 opacity-60"
                          : "border-white/[0.08] hover:border-[#D8B77A]/50"
                      } text-left space-y-1`}
                    >
                      <button
                        type="button"
                        disabled={a.isActive === false}
                        onClick={() =>
                          a.type === "SIGNATURE"
                            ? addSignatureBlockToCanvas(a)
                            : addImageToCanvas(a.url, a.name, 140, 70)
                        }
                        className="w-full text-left space-y-1 disabled:cursor-not-allowed"
                        title={
                          a.type === "SIGNATURE"
                            ? "Click to add signature block with name & designation"
                            : "Click to insert graphic"
                        }
                      >
                        <div className="h-10 flex items-center justify-center bg-white/95 rounded p-1">
                          <img src={a.url} alt={a.name} className="max-h-full object-contain" />
                        </div>
                        <div className="text-[10px] text-[#F5F1E8] truncate font-medium">
                          {a.signatoryName || a.name}
                        </div>
                        {a.type === "SIGNATURE" && (
                          <div className="flex items-center justify-between text-[9px] text-[#7E807B]">
                            <span className="truncate">{a.signatoryDesignation || "Signatory"}</span>
                            <span className={a.isActive === false ? "text-rose-400" : "text-emerald-400"}>
                              {a.isActive === false ? "Revoked" : `v${a.version || 1}`}
                            </span>
                          </div>
                        )}
                      </button>
                      {a.type === "SIGNATURE" && (
                        <div className="flex items-center justify-between pt-1 border-t border-white/[0.05]">
                          <button
                            type="button"
                            onClick={() => {
                              setReplacingSigAsset(a);
                              setShowSigModal(true);
                            }}
                            className="inline-flex items-center gap-1 text-[9px] text-[#D8B77A] hover:underline"
                          >
                            <RefreshCw className="w-2.5 h-2.5" />
                            <span>Replace</span>
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              if (!confirm(`Delete signature "${a.name}"? Existing issued certificates stay intact.`)) return;
                              const res = await fetch(`/api/certificates/assets/${a.id}`, { method: "DELETE" });
                              if (res.ok) await loadAssets();
                            }}
                            className="text-[9px] text-rose-400 hover:underline"
                          >
                            Delete
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                {assets.length === 0 && (
                  <div className="col-span-2 text-center py-6 text-[11px] text-[#7E807B]">
                    <FolderOpen className="w-5 h-5 mx-auto mb-1 opacity-60" />
                    Upload transparent PNG logos or signatures to reuse them across certificates.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Background & Canvas Settings */}
          <div className="pt-3 border-t border-white/[0.06] space-y-2.5 text-xs">
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#A9AAA5]">
              Canvas & Custom Design
            </div>
            <div className="grid grid-cols-3 gap-2">
              <label className="space-y-1">
                <span className="text-[10px] text-[#7E807B]">Paper Fill</span>
                <input
                  type="color"
                  value={layout.backgroundColor || "#FFFFFF"}
                  onChange={(e) => commitLayout({ ...layout, backgroundColor: e.target.value })}
                  className="w-full h-8 rounded bg-[#090B0B] border border-white/[0.08]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-[#7E807B]">Border</span>
                <input
                  type="color"
                  value={layout.borderColor || "#D8B77A"}
                  onChange={(e) => commitLayout({ ...layout, borderColor: e.target.value })}
                  className="w-full h-8 rounded bg-[#090B0B] border border-white/[0.08]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-[#7E807B]">Border px</span>
                <input
                  type="number"
                  min={0}
                  max={24}
                  value={layout.borderWidth || 0}
                  onChange={(e) =>
                    commitLayout({ ...layout, borderWidth: Number(e.target.value) || 0 })
                  }
                  className="w-full h-8 px-2 rounded bg-[#090B0B] border border-white/[0.08] text-xs"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="text-[10px] text-[#7E807B]">Width (px)</span>
                <input
                  type="number"
                  value={width}
                  min={400}
                  max={3000}
                  onChange={(e) => {
                    setPagePreset("CUSTOM");
                    setWidth(Number(e.target.value) || 1123);
                  }}
                  className="w-full px-2 py-1 rounded bg-[#090B0B] border border-white/[0.08] text-xs"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-[#7E807B]">Height (px)</span>
                <input
                  type="number"
                  value={height}
                  min={400}
                  max={3000}
                  onChange={(e) => {
                    setPagePreset("CUSTOM");
                    setHeight(Number(e.target.value) || 794);
                  }}
                  className="w-full px-2 py-1 rounded bg-[#090B0B] border border-white/[0.08] text-xs"
                />
              </label>
            </div>

            <label className="cursor-pointer flex items-center justify-center space-x-1.5 px-3 py-2 rounded-lg bg-[#090B0B] border border-dashed border-white/[0.15] text-xs text-[#A9AAA5] hover:text-[#F5F1E8]">
              <Upload className="w-3.5 h-3.5 text-[#D8B77A]" />
              <span>Upload Blank Design (PNG/JPG/PDF/SVG)</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml,application/pdf"
                onChange={(e) => handleUploadAsset(e, "background")}
                className="hidden"
              />
            </label>
            {backgroundAsset && (
              <button
                type="button"
                onClick={() => {
                  setBackgroundAsset(null);
                  commitLayout({ ...layout, backgroundImage: undefined });
                }}
                className="w-full py-1 text-[11px] text-rose-400 hover:underline"
              >
                Remove uploaded background
              </button>
            )}

            {isAdmin && (
              <div className="space-y-1">
                <span className="text-[10px] text-[#7E807B]">Template Visibility</span>
                <select
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded bg-[#090B0B] border border-white/[0.08] text-xs"
                >
                  <option value="PUBLIC">Public (All Organizers)</option>
                  <option value="APPROVED_ORGANIZERS">Verified Organizers</option>
                  <option value="PRIVATE">Admin Only</option>
                </select>
              </div>
            )}
          </div>
        </div>

        {/* Center Interactive Canvas */}
        <div className="xl:col-span-6 rounded-2xl bg-[#090B0B] border border-white/[0.08] p-4 overflow-auto flex items-center justify-center min-h-[540px]">
          {previewMode ? (
            <div className="w-full max-w-4xl">
              <CertificatePreviewCanvas
                layout={layout}
                width={width}
                height={height}
                backgroundAsset={backgroundAsset}
                values={SAMPLE_PREVIEW_VALUES}
              />
            </div>
          ) : (
            <div
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerUp}
              onClick={() => setSelectedIds([])}
              style={{
                width: width * zoom,
                height: height * zoom,
                backgroundColor: layout.backgroundColor || "#FFFFFF",
                backgroundImage: showGrid
                  ? "radial-gradient(rgba(128,128,128,0.18) 1px, transparent 1px)"
                  : undefined,
                backgroundSize: showGrid ? `${16 * zoom}px ${16 * zoom}px` : undefined,
              }}
              className="relative shadow-2xl border border-white/15 overflow-hidden flex-shrink-0 select-none"
            >
              {(backgroundAsset || layout.backgroundImage) &&
                !(backgroundAsset || layout.backgroundImage || "").toLowerCase().endsWith(".pdf") && (
                  <img
                    src={backgroundAsset || layout.backgroundImage}
                    alt="Background"
                    className="absolute inset-0 w-full h-full object-contain pointer-events-none"
                  />
                )}

              {(backgroundAsset || layout.backgroundImage) &&
                (backgroundAsset || layout.backgroundImage || "").toLowerCase().endsWith(".pdf") && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none bg-zinc-200/40 text-zinc-700 font-mono text-xs">
                    PDF Vector Background Attached
                  </div>
                )}

              {(layout.borderWidth || 0) > 0 && (
                <div
                  className="absolute pointer-events-none"
                  style={{
                    inset: `${16 * zoom}px`,
                    border: `${Math.max(1, layout.borderWidth * zoom)}px solid ${layout.borderColor}`,
                  }}
                />
              )}
              {layout.innerBorderColor && (
                <div
                  className="absolute pointer-events-none"
                  style={{
                    inset: `${28 * zoom}px`,
                    border: `1px solid ${layout.innerBorderColor}`,
                  }}
                />
              )}

              {/* Smart Center Snap Guides */}
              {snapGuides.xCenter && (
                <div className="absolute inset-y-0 left-1/2 w-[1px] bg-[#D8B77A] pointer-events-none z-50" />
              )}
              {snapGuides.yCenter && (
                <div className="absolute inset-x-0 top-1/2 h-[1px] bg-[#D8B77A] pointer-events-none z-50" />
              )}

              {layout.elements.map((el) => {
                const isSelected = selectedIds.includes(el.id);
                return (
                  <div
                    key={el.id}
                    onClick={(e) => e.stopPropagation()}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      if (e.shiftKey) {
                        setSelectedIds((prev) =>
                          prev.includes(el.id) ? prev.filter((x) => x !== el.id) : [...prev, el.id]
                        );
                        return;
                      }
                      setSelectedIds([el.id]);
                      if (el.locked) return;
                      dragRef.current = {
                        id: el.id,
                        mode: "move",
                        startX: e.clientX,
                        startY: e.clientY,
                        origX: el.x,
                        origY: el.y,
                        origW: el.width,
                        origH: el.height,
                      };
                    }}
                    style={{
                      position: "absolute",
                      left: el.x * zoom,
                      top: el.y * zoom,
                      width: el.width * zoom,
                      height: el.height * zoom,
                      transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
                      zIndex: el.zIndex || 1,
                      cursor: el.locked ? "not-allowed" : "move",
                    }}
                    className={`group ${
                      isSelected ? "ring-2 ring-[#D8B77A]" : "hover:ring-1 hover:ring-[#D8B77A]/50"
                    } ${el.hidden ? "opacity-25 border border-dashed border-rose-400" : ""}`}
                  >
                    {el.type === "shape" && (
                      <div
                        className="w-full h-full"
                        style={{
                          backgroundColor: el.fillColor || "#D8B77A",
                          border: el.borderWidth
                            ? `${Math.max(1, el.borderWidth * zoom)}px solid ${el.borderColor || "#D8B77A"}`
                            : undefined,
                          borderRadius: el.borderRadius ? `${el.borderRadius * zoom}px` : undefined,
                          opacity: el.opacity ?? 1,
                        }}
                      />
                    )}
                    {el.type === "qr" && (
                      <div
                        style={{
                          backgroundColor: el.bgColor || "#FFFFFF",
                          color: el.color || "#090B0B",
                        }}
                        className="w-full h-full border border-zinc-300 flex items-center justify-center font-mono text-[10px] font-bold"
                      >
                        QR CODE
                      </div>
                    )}
                    {el.type === "image" && el.src && (
                      <img
                        src={el.src}
                        alt={el.label || "Asset"}
                        className={`w-full h-full pointer-events-none ${
                          el.objectFit === "cover" ? "object-cover" : "object-contain"
                        }`}
                        style={
                          el.cropZoom && el.cropZoom > 1
                            ? { transform: `scale(${el.cropZoom})` }
                            : undefined
                        }
                      />
                    )}
                    {el.type === "text" && (
                      <div
                        style={{
                          fontFamily: el.fontFamily?.startsWith("Sig")
                            ? `"${el.fontFamily}", cursive`
                            : el.fontFamily === "Times" || el.fontFamily === "Serif"
                            ? "Georgia, serif"
                            : el.fontFamily === "Courier" || el.fontFamily === "Mono"
                            ? "monospace"
                            : "Inter, sans-serif",
                          fontSize: (el.fontSize || 16) * zoom,
                          fontWeight: el.fontWeight === "bold" ? 700 : 400,
                          color: el.color || "#111827",
                          textAlign: el.textAlign || "left",
                          lineHeight: el.lineHeight || 1.35,
                          letterSpacing: el.letterSpacing ? `${el.letterSpacing * zoom}px` : undefined,
                          opacity: el.opacity ?? 1,
                          whiteSpace: "pre-wrap",
                        }}
                        className="w-full h-full overflow-hidden"
                      >
                        {el.content}
                      </div>
                    )}

                    {/* Resize Handle */}
                    {isSelected && !el.locked && (
                      <div
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          dragRef.current = {
                            id: el.id,
                            mode: "resize",
                            startX: e.clientX,
                            startY: e.clientY,
                            origX: el.x,
                            origY: el.y,
                            origW: el.width,
                            origH: el.height,
                          };
                        }}
                        className="absolute -right-1.5 -bottom-1.5 w-3.5 h-3.5 rounded-full bg-[#D8B77A] border border-black cursor-nwse-resize"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Sidebar: Alignment, Element Inspector & Layers */}
        <div className="xl:col-span-3 rounded-2xl bg-[#111615] border border-white/[0.08] p-4 space-y-4 text-xs">
          {selectedIds.length > 0 && (
            <div className="flex items-center justify-between gap-1 pb-2 border-b border-white/[0.06]">
              <span className="text-[10px] font-mono text-[#7E807B]">
                Align ({selectedIds.length})
              </span>
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => alignSelected("left")} className="p-1 rounded bg-[#090B0B]" title="Align Left">
                  <AlignLeft className="w-3.5 h-3.5" />
                </button>
                <button type="button" onClick={() => alignSelected("centerX")} className="p-1 rounded bg-[#090B0B]" title="Center Horizontally">
                  <AlignCenter className="w-3.5 h-3.5 text-[#D8B77A]" />
                </button>
                <button type="button" onClick={() => alignSelected("right")} className="p-1 rounded bg-[#090B0B]" title="Align Right">
                  <AlignRight className="w-3.5 h-3.5" />
                </button>
                <button type="button" onClick={() => alignSelected("centerY")} className="px-1.5 py-0.5 rounded bg-[#090B0B] text-[10px] font-mono" title="Center Vertically">
                  Mid
                </button>
              </div>
            </div>
          )}

          {selectedElement ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-white/[0.06]">
                <span className="font-mono uppercase text-[11px] text-[#D8B77A] font-semibold truncate">
                  {selectedElement.label || selectedElement.type}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => updateElement(selectedElement.id, { hidden: !selectedElement.hidden })}
                    className={`p-1 rounded bg-[#090B0B] ${selectedElement.hidden ? "text-rose-400" : "text-[#A9AAA5]"}`}
                    title={selectedElement.hidden ? "Show Element" : "Hide Element"}
                  >
                    {selectedElement.hidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => updateElement(selectedElement.id, { locked: !selectedElement.locked })}
                    className={`p-1 rounded bg-[#090B0B] ${selectedElement.locked ? "text-[#D8B77A]" : "text-[#A9AAA5]"}`}
                    title={selectedElement.locked ? "Unlock" : "Lock"}
                  >
                    {selectedElement.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={duplicateSelected}
                    className="p-1 rounded bg-[#090B0B] text-[#A9AAA5]"
                    title="Duplicate (Ctrl+D)"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateElement(selectedElement.id, { zIndex: (selectedElement.zIndex || 1) + 1 })
                    }
                    className="p-1 rounded bg-[#090B0B] text-[#A9AAA5]"
                    title="Bring forward"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateElement(selectedElement.id, {
                        zIndex: Math.max(1, (selectedElement.zIndex || 1) - 1),
                      })
                    }
                    className="p-1 rounded bg-[#090B0B] text-[#A9AAA5]"
                    title="Send backward"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={deleteSelected}
                    disabled={selectedElement.locked}
                    className="p-1 rounded bg-rose-500/10 text-rose-400 disabled:opacity-30"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {selectedElement.type === "text" && (
                <>
                  <textarea
                    rows={3}
                    value={selectedElement.content || ""}
                    disabled={selectedElement.locked}
                    onChange={(e) => updateElement(selectedElement.id, { content: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8]"
                  />

                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={selectedElement.fontFamily || "Sans"}
                      onChange={(e) =>
                        updateElement(selectedElement.id, { fontFamily: e.target.value as any })
                      }
                      className="px-2 py-1.5 rounded bg-[#090B0B] border border-white/[0.08]"
                    >
                      <option value="Sans">Sans (Noto Sans)</option>
                      <option value="Serif">Serif (Noto Serif)</option>
                      <option value="Mono">Mono (JetBrains)</option>
                      {SIGNATURE_HANDWRITTEN_FONTS.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.label} (Handwritten)
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      value={selectedElement.fontSize || 16}
                      min={8}
                      max={96}
                      onChange={(e) =>
                        updateElement(selectedElement.id, { fontSize: Number(e.target.value) || 16 })
                      }
                      className="px-2 py-1.5 rounded bg-[#090B0B] border border-white/[0.08]"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="color"
                      value={selectedElement.color || "#111827"}
                      onChange={(e) => updateElement(selectedElement.id, { color: e.target.value })}
                      className="w-full h-8 rounded bg-[#090B0B] border border-white/[0.08]"
                    />
                    <select
                      value={selectedElement.fontWeight || "normal"}
                      onChange={(e) =>
                        updateElement(selectedElement.id, { fontWeight: e.target.value as any })
                      }
                      className="px-2 py-1 rounded bg-[#090B0B] border border-white/[0.08]"
                    >
                      <option value="normal">Regular</option>
                      <option value="bold">Bold</option>
                    </select>
                    <select
                      value={selectedElement.textAlign || "left"}
                      onChange={(e) =>
                        updateElement(selectedElement.id, { textAlign: e.target.value as any })
                      }
                      className="px-2 py-1 rounded bg-[#090B0B] border border-white/[0.08]"
                    >
                      <option value="left">Left</option>
                      <option value="center">Center</option>
                      <option value="right">Right</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      <span className="text-[10px] text-[#7E807B]">Line Spacing</span>
                      <input
                        type="number"
                        step={0.1}
                        min={0.9}
                        max={2.5}
                        value={selectedElement.lineHeight || 1.35}
                        onChange={(e) =>
                          updateElement(selectedElement.id, {
                            lineHeight: Number(e.target.value) || 1.35,
                          })
                        }
                        className="w-full px-2 py-1 rounded bg-[#090B0B] border border-white/[0.08]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] text-[#7E807B]">Letter Spacing</span>
                      <input
                        type="number"
                        min={0}
                        max={12}
                        step={0.5}
                        value={selectedElement.letterSpacing || 0}
                        onChange={(e) =>
                          updateElement(selectedElement.id, {
                            letterSpacing: Number(e.target.value) || 0,
                          })
                        }
                        className="w-full px-2 py-1 rounded bg-[#090B0B] border border-white/[0.08]"
                      />
                    </label>
                  </div>

                  <label className="flex items-center space-x-2 text-[11px] text-[#A9AAA5]">
                    <input
                      type="checkbox"
                      checked={selectedElement.autoFit !== false}
                      onChange={(e) => updateElement(selectedElement.id, { autoFit: e.target.checked })}
                    />
                    <span>Auto-fit long names / text</span>
                  </label>
                </>
              )}

              {selectedElement.type === "image" && (
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      <span className="text-[10px] text-[#7E807B]">Fit Mode</span>
                      <select
                        value={selectedElement.objectFit || "contain"}
                        onChange={(e) =>
                          updateElement(selectedElement.id, { objectFit: e.target.value as any })
                        }
                        className="w-full px-2 py-1 rounded bg-[#090B0B] border border-white/[0.08]"
                      >
                        <option value="contain">Contain (No Crop)</option>
                        <option value="cover">Cover (Fill Box)</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] text-[#7E807B]">Crop Zoom</span>
                      <input
                        type="number"
                        step={0.1}
                        min={1}
                        max={2.5}
                        value={selectedElement.cropZoom || 1}
                        onChange={(e) =>
                          updateElement(selectedElement.id, { cropZoom: Number(e.target.value) || 1 })
                        }
                        className="w-full px-2 py-1 rounded bg-[#090B0B] border border-white/[0.08]"
                      />
                    </label>
                  </div>
                  <label className="flex items-center space-x-2 text-[11px] text-[#A9AAA5]">
                    <input
                      type="checkbox"
                      checked={selectedElement.aspectLocked !== false}
                      onChange={(e) =>
                        updateElement(selectedElement.id, { aspectLocked: e.target.checked })
                      }
                    />
                    <span>Lock aspect ratio while resizing</span>
                  </label>
                </div>
              )}

              {selectedElement.type === "qr" && (
                <div className="space-y-2 p-2.5 rounded-lg bg-[#090B0B] border border-white/[0.06]">
                  <div className="text-[10px] font-mono uppercase text-[#D8B77A]">QR Customization</div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      <span className="text-[10px] text-[#7E807B]">Foreground</span>
                      <input
                        type="color"
                        value={selectedElement.color || "#090B0B"}
                        onChange={(e) => updateElement(selectedElement.id, { color: e.target.value })}
                        className="w-full h-7 rounded bg-[#111615] border border-white/[0.08]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] text-[#7E807B]">Background</span>
                      <input
                        type="color"
                        value={selectedElement.bgColor || "#FFFFFF"}
                        onChange={(e) => updateElement(selectedElement.id, { bgColor: e.target.value })}
                        className="w-full h-7 rounded bg-[#111615] border border-white/[0.08]"
                      />
                    </label>
                  </div>
                  <label className="flex items-center space-x-2 text-[11px] text-[#A9AAA5]">
                    <input
                      type="checkbox"
                      checked={layout.showQrLabel !== false}
                      onChange={(e) => commitLayout({ ...layout, showQrLabel: e.target.checked })}
                    />
                    <span>Show &ldquo;Scan to verify&rdquo; label</span>
                  </label>
                </div>
              )}

              {selectedElement.type === "shape" && (
                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1">
                    <span className="text-[10px] text-[#7E807B]">Fill Color</span>
                    <input
                      type="color"
                      value={selectedElement.fillColor || "#D8B77A"}
                      onChange={(e) => updateElement(selectedElement.id, { fillColor: e.target.value })}
                      className="w-full h-8 rounded bg-[#090B0B] border border-white/[0.08]"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] text-[#7E807B]">Corner Radius</span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={selectedElement.borderRadius || 0}
                      onChange={(e) =>
                        updateElement(selectedElement.id, { borderRadius: Number(e.target.value) || 0 })
                      }
                      className="w-full h-8 px-2 rounded bg-[#090B0B] border border-white/[0.08]"
                    />
                  </label>
                </div>
              )}

              {/* Common Geometry: Opacity, Rotation, X, Y, W, H */}
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/[0.06]">
                <label className="space-y-1">
                  <span className="text-[10px] text-[#7E807B] inline-flex items-center gap-1">
                    <RotateCw className="w-3 h-3" /> Rotate (deg)
                  </span>
                  <input
                    type="number"
                    min={-180}
                    max={180}
                    value={selectedElement.rotation || 0}
                    onChange={(e) =>
                      updateElement(selectedElement.id, { rotation: Number(e.target.value) || 0 })
                    }
                    className="w-full px-2 py-1 rounded bg-[#090B0B] border border-white/[0.08]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] text-[#7E807B]">Opacity</span>
                  <input
                    type="number"
                    min={0.1}
                    max={1}
                    step={0.05}
                    value={selectedElement.opacity ?? 1}
                    onChange={(e) =>
                      updateElement(selectedElement.id, { opacity: Number(e.target.value) || 1 })
                    }
                    className="w-full px-2 py-1 rounded bg-[#090B0B] border border-white/[0.08]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] text-[#7E807B]">X</span>
                  <input
                    type="number"
                    value={selectedElement.x}
                    onChange={(e) => updateElement(selectedElement.id, { x: Number(e.target.value) || 0 })}
                    className="w-full px-2 py-1 rounded bg-[#090B0B] border border-white/[0.08]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] text-[#7E807B]">Y</span>
                  <input
                    type="number"
                    value={selectedElement.y}
                    onChange={(e) => updateElement(selectedElement.id, { y: Number(e.target.value) || 0 })}
                    className="w-full px-2 py-1 rounded bg-[#090B0B] border border-white/[0.08]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] text-[#7E807B]">Width</span>
                  <input
                    type="number"
                    value={selectedElement.width}
                    onChange={(e) => {
                      const nextW = Math.max(20, Number(e.target.value) || 40);
                      if (selectedElement.aspectLocked && selectedElement.width > 0) {
                        const nextH = Math.max(
                          12,
                          Math.round(nextW * (selectedElement.height / selectedElement.width))
                        );
                        updateElement(selectedElement.id, { width: nextW, height: nextH });
                      } else {
                        updateElement(selectedElement.id, { width: nextW });
                      }
                    }}
                    className="w-full px-2 py-1 rounded bg-[#090B0B] border border-white/[0.08]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] text-[#7E807B]">Height</span>
                  <input
                    type="number"
                    value={selectedElement.height}
                    onChange={(e) => {
                      const nextH = Math.max(12, Number(e.target.value) || 20);
                      if (selectedElement.aspectLocked && selectedElement.height > 0) {
                        const nextW = Math.max(
                          20,
                          Math.round(nextH * (selectedElement.width / selectedElement.height))
                        );
                        updateElement(selectedElement.id, { width: nextW, height: nextH });
                      } else {
                        updateElement(selectedElement.id, { height: nextH });
                      }
                    }}
                    className="w-full px-2 py-1 rounded bg-[#090B0B] border border-white/[0.08]"
                  />
                </label>
              </div>
              <div className="grid grid-cols-3 gap-1.5 pt-1 text-[10px]">
                <button
                  type="button"
                  onClick={() => alignSelected("top")}
                  className="px-2 py-1 rounded bg-[#090B0B] border border-white/[0.08] text-[#A9AAA5] hover:text-[#F5F1E8]"
                >
                  Align Top
                </button>
                <button
                  type="button"
                  onClick={() => alignSelected("centerY")}
                  className="px-2 py-1 rounded bg-[#090B0B] border border-white/[0.08] text-[#A9AAA5] hover:text-[#F5F1E8]"
                >
                  V-Middle
                </button>
                <button
                  type="button"
                  onClick={() => alignSelected("bottom")}
                  className="px-2 py-1 rounded bg-[#090B0B] border border-white/[0.08] text-[#A9AAA5] hover:text-[#F5F1E8]"
                >
                  Align Bottom
                </button>
              </div>
              <div className="flex items-center justify-between pt-2 text-[10.5px]">
                <label className="flex items-center space-x-1.5 text-[#A9AAA5]">
                  <input
                    type="checkbox"
                    checked={Boolean(selectedElement.allowOverlap)}
                    onChange={(e) =>
                      updateElement(selectedElement.id, { allowOverlap: e.target.checked })
                    }
                  />
                  <span>Allow decorative overlap</span>
                </label>
                <button
                  type="button"
                  onClick={() =>
                    updateElement(selectedElement.id, {
                      x: Math.round((width - selectedElement.width) / 2),
                      y: Math.round((height - selectedElement.height) / 2),
                      rotation: 0,
                    })
                  }
                  className="text-[#D8B77A] hover:underline"
                >
                  Reset Position
                </button>
              </div>
            </div>
          ) : (
            <div className="text-center py-6 text-[#7E807B]">
              Click any element to inspect properties. Shift+Click to multi-select.
            </div>
          )}

          {/* Layers List */}
          <div className="pt-3 border-t border-white/[0.06] space-y-1.5">
            <div className="flex items-center space-x-1.5 text-[11px] font-mono uppercase text-[#A9AAA5]">
              <Layers className="w-3.5 h-3.5 text-[#D8B77A]" />
              <span>Layers ({layout.elements.length})</span>
            </div>
            <div className="max-h-40 overflow-y-auto space-y-1">
              {layout.elements.map((el) => (
                <button
                  key={el.id}
                  type="button"
                  onClick={() => setSelectedIds([el.id])}
                  className={`w-full flex items-center justify-between text-left px-2.5 py-1.5 rounded-lg text-[11px] ${
                    selectedIds.includes(el.id)
                      ? "bg-[#D8B77A]/15 text-[#D8B77A]"
                      : "bg-[#090B0B] text-[#A9AAA5] hover:text-[#F5F1E8]"
                  }`}
                >
                  <span className="truncate">{el.label || el.content || el.type}</span>
                  {el.locked && <Lock className="w-3 h-3 flex-shrink-0 opacity-70" />}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <SignatureStudioModal
        open={showSigModal}
        isAdmin={isAdmin}
        replacingAsset={replacingSigAsset}
        onClose={() => {
          setShowSigModal(false);
          setReplacingSigAsset(null);
        }}
        onSaved={async (savedAsset) => {
          await loadAssets();
          if (!replacingSigAsset && savedAsset.isActive !== false) {
            addSignatureBlockToCanvas(savedAsset);
          }
          setReplacingSigAsset(null);
        }}
      />
    </div>
  );
}
