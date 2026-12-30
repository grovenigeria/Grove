"use client";

import { useEffect, useRef, useState } from "react";
import { ImagePlus, Loader2, RefreshCw, Trash2, Check } from "lucide-react";
import { ButtonSpinner, Skeleton } from "./skeleton";

const ALLOWED_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_BYTES = 2 * 1024 * 1024;

async function compressImageInBrowser(
  file: File,
  maxWidth: number
): Promise<File> {
  if (typeof window === "undefined" || !ALLOWED_TYPES.has(file.type)) {
    return file;
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new window.Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not decode image"));
      el.src = objectUrl;
    });

    if (img.naturalWidth <= maxWidth && file.size <= MAX_BYTES) {
      return file;
    }

    const scale = Math.min(1, maxWidth / Math.max(1, img.naturalWidth));
    const targetW = Math.max(1, Math.round(img.naturalWidth * scale));
    const targetH = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const mime = file.type;
    const quality = mime === "image/png" ? undefined : 0.86;
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, mime, quality)
    );
    if (!blob) return file;

    return new File([blob], file.name, { type: mime });
  } catch {
    return file;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

interface MediaUploadFieldProps {
  id: string;
  label: string;
  variant: "cover" | "avatar";
  currentUrl: string | null | undefined;
  onUpload: (file: File) => Promise<string | null>;
  onRemove: () => Promise<boolean>;
}

export function MediaUploadField({
  id,
  label,
  variant,
  currentUrl,
  onUpload,
  onRemove,
}: MediaUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const objectUrlRef = useRef<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(currentUrl ?? null);
  const [uploading, setUploading] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  useEffect(() => {
    if (!objectUrlRef.current) {
      setPreviewUrl(currentUrl ?? null);
    }
  }, [currentUrl]);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, []);

  async function processFile(rawFile: File | null) {
    if (!rawFile) return;
    setError(null);
    setSavedFlag(false);

    if (!ALLOWED_TYPES.has(rawFile.type)) {
      setError("Only PNG, JPEG, or WebP images are allowed.");
      return;
    }

    const maxWidth = variant === "cover" ? 1600 : 400;
    const processed = await compressImageInBrowser(rawFile, maxWidth);

    if (processed.size > MAX_BYTES) {
      setError("Image is still over 2 MB after compression. Choose a smaller file.");
      return;
    }

    const prevUrl = previewUrl;
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
    }
    const localUrl = URL.createObjectURL(processed);
    objectUrlRef.current = localUrl;
    setPreviewUrl(localUrl);
    setUploading(true);

    try {
      const uploadedUrl = await onUpload(processed);
      if (uploadedUrl) {
        if (objectUrlRef.current) {
          URL.revokeObjectURL(objectUrlRef.current);
          objectUrlRef.current = null;
        }
        setPreviewUrl(uploadedUrl);
        setSavedFlag(true);
        setTimeout(() => setSavedFlag(false), 2500);
      } else {
        if (objectUrlRef.current) {
          URL.revokeObjectURL(objectUrlRef.current);
          objectUrlRef.current = null;
        }
        setPreviewUrl(prevUrl);
        setError("Upload failed. Restored previous image.");
      }
    } catch {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
      setPreviewUrl(prevUrl);
      setError("Upload failed. Restored previous image.");
    } finally {
      setUploading(false);
    }
  }

  async function handleRemoveClick() {
    const prevUrl = previewUrl;
    setError(null);
    setSavedFlag(false);
    setPreviewUrl(null);
    setUploading(true);
    const ok = await onRemove();
    setUploading(false);
    if (ok) {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
      setSavedFlag(true);
      setTimeout(() => setSavedFlag(false), 2000);
    } else {
      setPreviewUrl(prevUrl);
      setError("Could not remove image.");
    }
  }

  return (
    <div className="rounded-[14px] border-[2px] border-[#111] bg-[#FFF6E5] p-3.5 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-xs font-bold uppercase text-[#111]">
          {label}
        </label>
        {savedFlag && !uploading && (
          <span className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-[#111] bg-[#7BD389] px-2 py-0.5 text-[10px] font-bold text-[#111]">
            <Check className="h-3 w-3" aria-hidden="true" />
            Saved
          </span>
        )}
      </div>

      <input
        ref={inputRef}
        id={id}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0] ?? null;
          e.target.value = "";
          void processFile(f);
        }}
      />

      {previewUrl ? (
        <div className="space-y-2.5">
          <div
            className={`relative overflow-hidden border-[2px] border-[#111] bg-white ${
              variant === "cover"
                ? "aspect-[3/1] w-full rounded-[12px]"
                : "h-20 w-20 rounded-full"
            }`}
          >
            {!imgLoaded && (
              <Skeleton
                variant={variant === "cover" ? "block" : "circle"}
                className="absolute inset-0 h-full w-full border-0"
              />
            )}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewUrl}
              alt={`${label} preview`}
              onLoad={() => setImgLoaded(true)}
              className={`h-full w-full object-cover transition-opacity duration-200 ${
                imgLoaded ? "opacity-100" : "opacity-0"
              }`}
            />
            {uploading && (
              <div className="absolute inset-0 flex items-center justify-center gap-1.5 bg-[#111]/45 text-xs font-bold text-white">
                <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" />
                <span>Uploading...</span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[10px] border-[2px] border-[#111] bg-white px-3 text-xs font-bold text-[#111] shadow-[2px_2px_0_#111] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Replace</span>
            </button>
            <button
              type="button"
              disabled={uploading}
              onClick={() => void handleRemoveClick()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[10px] border-[2px] border-[#111] bg-[#FFF6E5] px-3 text-xs font-bold text-[#B91C1C] hover:bg-white disabled:opacity-50 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Remove</span>
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            const f = e.dataTransfer.files?.[0] ?? null;
            void processFile(f);
          }}
          className={`flex min-h-[84px] w-full flex-col items-center justify-center gap-1.5 rounded-[12px] border-[2px] border-dashed border-[#111] px-4 py-3 text-center transition-colors cursor-pointer ${
            dragOver ? "bg-[#7BD389]/35" : "bg-white hover:bg-[#FAF6EE]"
          }`}
        >
          {uploading ? (
            <ButtonSpinner className="h-5 w-5 text-[#12372A]" />
          ) : (
            <ImagePlus className="h-5 w-5 text-[#12372A]" aria-hidden="true" />
          )}
          <span className="text-xs font-bold text-[#111]">
            {uploading ? "Uploading..." : "Click or drop PNG, JPEG, or WebP (max 2 MB)"}
          </span>
        </button>
      )}

      {error && (
        <p role="alert" className="text-xs font-bold text-[#B91C1C]">
          {error}
        </p>
      )}
    </div>
  );
}
