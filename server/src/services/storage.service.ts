import fs from 'fs';
import path from 'path';
import { uploadRoot } from '../middleware/upload.middleware';
import ApiError from '../utils/apiError';

export function resolveStoredFile(filePath: string): string {
  const absolute = path.resolve(uploadRoot, path.basename(filePath));
  const relative = path.relative(uploadRoot, absolute);
  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    throw ApiError.forbidden('Invalid file path');
  }
  if (!fs.existsSync(absolute)) {
    throw ApiError.notFound('File not found');
  }
  return absolute;
}

export async function deleteStoredFile(filePath: string): Promise<void> {
  try {
    const absolute = resolveStoredFile(filePath);
    await fs.promises.unlink(absolute);
  } catch {
    // Deleting a missing file is not an error worth surfacing.
  }
}

export function storageKeyFromUpload(file: Express.Multer.File): string {
  return path.basename(file.path);
}
