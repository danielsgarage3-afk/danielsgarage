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
 * Validates, resizes, and compresses an uploaded image to WebP using sharp.
 */
export async function saveOptimizedImage(
  file: File | null,
  { subdir, prefix, maxWidth, maxHeight, quality = 80 }: SaveImageOptions
): Promise<string | null> {
  if (!file || file.size === 0) return null;

  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error("IMAGE_TOO_LARGE");
  }

  if (file.type && !ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
    throw new Error("INVALID_IMAGE_TYPE");
  }

  const uploadDir = path.join(process.cwd(), "public", "uploads", subdir);
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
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

  const fileName = `${prefix}_${Date.now()}.webp`;
  fs.writeFileSync(path.join(uploadDir, fileName), optimizedBuffer);
  return fileName;
}

/**
 * Optimizes an uploaded favicon to a 64x64 PNG and removes any previous favicon files.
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

  const uploadDir = path.join(process.cwd(), "public", "uploads", "favicon");
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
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

  // Remove any previous favicon files so no orphan files accumulate
  for (const existing of fs.readdirSync(uploadDir)) {
    try {
      fs.unlinkSync(path.join(uploadDir, existing));
    } catch {
      // ignore
    }
  }

  const fileName = `favicon_${Date.now()}.png`;
  fs.writeFileSync(path.join(uploadDir, fileName), optimizedBuffer);
  return fileName;
}

/**
 * Removes all files inside a specific upload subdirectory.
 */
export function clearUploadedDir(subdir: "favicon"): void {
  const dir = path.join(process.cwd(), "public", "uploads", subdir);
  if (!fs.existsSync(dir)) return;
  for (const f of fs.readdirSync(dir)) {
    try {
      fs.unlinkSync(path.join(dir, f));
    } catch {
      // ignore
    }
  }
}

/**
 * Safely removes an uploaded image file if it exists on disk.
 */
export function deleteUploadedImage(
  subdir: "productos" | "logo" | "favicon",
  fileName?: string | null
): void {
  if (!fileName) return;
  try {
    const safeName = path.basename(fileName);
    const targetPath = path.join(
      process.cwd(),
      "public",
      "uploads",
      subdir,
      safeName
    );
    if (fs.existsSync(targetPath)) {
      fs.unlinkSync(targetPath);
    }
  } catch (err) {
    console.error(`Error eliminando imagen ${fileName}:`, err);
  }
}
