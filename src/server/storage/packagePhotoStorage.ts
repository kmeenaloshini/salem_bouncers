import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";

function uploadRoot(): string {
  return path.resolve(process.cwd(), process.env.UPLOAD_DIR || "./storage/uploads");
}

type PackagePhotoMime = "image/jpeg" | "image/png" | "image/webp";

const EXT_BY_MIME: Record<PackagePhotoMime, "jpg" | "png" | "webp"> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

const MIME_BY_EXT: { ext: "jpg" | "png" | "webp"; mime: PackagePhotoMime }[] = [
  { ext: "jpg", mime: "image/jpeg" },
  { ext: "png", mime: "image/png" },
  { ext: "webp", mime: "image/webp" },
];

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function resolvePackageDir(): string {
  const root = uploadRoot();
  const abs = path.resolve(root, "packages");
  if (abs !== root && !abs.startsWith(root + path.sep)) {
    throw new Error("Invalid package storage path");
  }
  return abs;
}

function resolvePackageFile(packageId: string, ext: "jpg" | "png" | "webp"): string {
  if (!UUID_RE.test(packageId)) {
    throw new Error("Invalid package ID");
  }
  const dir = resolvePackageDir();
  const abs = path.resolve(dir, `${packageId}.${ext}`);
  if (!abs.startsWith(dir + path.sep)) {
    throw new Error("Invalid package photo path");
  }
  return abs;
}

async function findPackagePhotoFile(
  packageId: string,
): Promise<{ absPath: string; mimeType: PackagePhotoMime; mtimeMs: number } | null> {
  if (!UUID_RE.test(packageId)) return null;
  for (const { ext, mime } of MIME_BY_EXT) {
    const absPath = resolvePackageFile(packageId, ext);
    try {
      const info = await stat(absPath);
      if (info.isFile()) {
        return { absPath, mimeType: mime, mtimeMs: info.mtimeMs };
      }
    } catch {
      // Try next extension.
    }
  }
  return null;
}

export async function getPackagePhotoUrl(packageId: string): Promise<string | null> {
  const found = await findPackagePhotoFile(packageId);
  if (!found) return null;
  return `/api/v1/package-photos/${packageId}?v=${Math.floor(found.mtimeMs)}`;
}

export async function savePackagePhoto(
  packageId: string,
  photo: { mimeType: PackagePhotoMime; data: Buffer },
): Promise<string> {
  const dir = resolvePackageDir();
  await mkdir(dir, { recursive: true });
  await deletePackagePhoto(packageId);

  const ext = EXT_BY_MIME[photo.mimeType];
  const absPath = resolvePackageFile(packageId, ext);
  await writeFile(absPath, photo.data, { mode: 0o640 });
  const info = await stat(absPath);
  return `/api/v1/package-photos/${packageId}?v=${Math.floor(info.mtimeMs)}`;
}

export async function deletePackagePhoto(packageId: string): Promise<void> {
  if (!UUID_RE.test(packageId)) return;
  for (const { ext } of MIME_BY_EXT) {
    const absPath = resolvePackageFile(packageId, ext);
    await rm(absPath, { force: true }).catch(() => undefined);
  }
}

export async function readPackagePhoto(
  packageId: string,
): Promise<{ bytes: Buffer; mimeType: PackagePhotoMime } | null> {
  const found = await findPackagePhotoFile(packageId);
  if (!found) return null;
  const bytes = await readFile(found.absPath);
  return { bytes, mimeType: found.mimeType };
}
