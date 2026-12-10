import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
  "image/svg+xml",
]);

interface SaveImageOptions {
  subdir: "productos" | "logo" | "favicon";
  prefix: string;
  maxWidth: number;
  maxHeight: number;
  quality?: number;
}

/**
 * Validates, resizes, and compresses an uploaded image to WebP using sharp,
 * returning a compact base64 Data URL that persists in PostgreSQL across
 * serverless deployments (e.g. Vercel).
 */
export async function saveOptimizedImage(
  file: File | null,
  { maxWidth, maxHeight, quality = 80 }: SaveImageOptions
): Promise<string | null> {
  if (!file || file.size === 0) return null;

  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error("IMAGE_TOO_LARGE");
  }

  if (file.type && !ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
    throw new Error("INVALID_IMAGE_TYPE");
  }

  const inputBuffer = Buffer.from(await file.arrayBuffer());
  const optimizedBuffer = await sharp(inputBuffer)
    .rotate()
    .resize(maxWidth, maxHeight, {
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality })
    .toBuffer();

  return `data:image/webp;base64,${optimizedBuffer.toString("base64")}`;
}

/**
 * Optimizes an uploaded favicon to a 64x64 PNG Data URL for PostgreSQL storage.
 */
export async function saveOptimizedFavicon(
  file: File | null
): Promise<string | null> {
  if (!file || file.size === 0) return null;

  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error("IMAGE_TOO_LARGE");
  }

  if (file.type && !ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
    throw new Error("INVALID_IMAGE_TYPE");
  }

  const inputBuffer = Buffer.from(await file.arrayBuffer());
  const optimizedBuffer = await sharp(inputBuffer)
    .rotate()
    .resize(64, 64, {
      fit: "contain",
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png({ compressionLevel: 9, palette: true })
    .toBuffer();

  return `data:image/png;base64,${optimizedBuffer.toString("base64")}`;
}

/**
 * Best-effort cleanup for legacy local favicon files (safe no-op on read-only
 * serverless filesystems such as Vercel).
 */
export function clearUploadedDir(subdir: "favicon"): void {
  try {
    const dir = path.join(process.cwd(), "public", "uploads", subdir);
    if (!fs.existsSync(dir)) return;
    for (const f of fs.readdirSync(dir)) {
      fs.unlinkSync(path.join(dir, f));
    }
  } catch {
    // ignore on read-only filesystems
  }
}

/**
 * Best-effort cleanup for legacy local uploaded files; skips Data URLs.
 */
export function deleteUploadedImage(
  subdir: "productos" | "logo" | "favicon",
  fileName: string | null | undefined
): void {
  if (!fileName || fileName.startsWith("data:") || fileName.startsWith("http")) {
    return;
  }
  const safeName = path.basename(fileName);
  const filePath = path.join(process.cwd(), "public", "uploads", subdir, safeName);
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch {
    // ignore on read-only filesystems
  }
}
