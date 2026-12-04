"use client";
import { useEffect, useState } from "react";
import { getAdapter } from "./storage";

/** File-picker accept list: PNG (incl. iPhone IMG_####.PNG), JPEG, WebP, and HEIC/HEIF when the browser can decode them. */
export const PHOTO_ACCEPT = "image/png,image/jpeg,image/webp,image/heic,image/heif,.png,.PNG,.jpg,.JPG,.jpeg,.JPEG,.webp,.WEBP,.heic,.HEIC,.heif,.HEIF,image/*";

const PHOTO_EXTS = [".png", ".jpg", ".jpeg", ".webp", ".gif", ".heic", ".heif", ".bmp"];

/** True for a typical camera/screenshot file, even when the MIME type is missing (common on iOS .PNG). */
export function isPhotoFile(file: { name?: string; type?: string }): boolean {
  const type = (file.type || "").toLowerCase();
  if (type.startsWith("image/")) return true;
  const name = file.name || "";
  const dot = name.lastIndexOf(".");
  const ext = dot >= 0 ? name.slice(dot).toLowerCase() : "";
  return PHOTO_EXTS.includes(ext);
}

async function decodeImage(file: File): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file);
  } catch {
    // Some browsers fail createImageBitmap on PNG/HEIC but can still decode via an <img>.
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((res, rej) => {
        const i = new Image();
        i.onload = () => res(i);
        i.onerror = () => rej(new Error("decode"));
        i.src = url;
      });
      return await createImageBitmap(img);
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

/** Downscale to max 1600px JPEG so photos stay small on-device. Strips EXIF by redrawing to a canvas. */
export async function compressImage(file: File, max = 1600): Promise<Blob> {
  const bmp = await decodeImage(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * scale);
  const h = Math.round(bmp.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, w, h);
  bmp.close?.();
  return await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("encode"))), "image/jpeg", 0.85));
}

export function usePhotoUrl(id: string | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!id) return;
    let alive = true;
    let u: string | null = null;
    getAdapter()
      .getPhoto(id)
      .then((b) => {
        if (b && alive) {
          u = URL.createObjectURL(b);
          setUrl(u);
        }
      });
    return () => {
      alive = false;
      if (u) URL.revokeObjectURL(u);
      setUrl(null);
    };
  }, [id]);
  return id ? url : null;
}
