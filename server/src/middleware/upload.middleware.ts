import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import multer from 'multer';
import type { Request } from 'express';
import env from '../config/env';
import ApiError from '../utils/apiError';

export const uploadRoot = path.resolve(process.cwd(), env.uploadDir);

if (!fs.existsSync(uploadRoot)) {
  fs.mkdirSync(uploadRoot, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, callback) => {
    callback(null, uploadRoot);
  },
  filename: (_req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase().replace(/[^.a-z0-9]/g, '');
    const base = crypto.randomBytes(16).toString('hex');
    callback(null, `${Date.now()}-${base}${extension}`);
  },
});

function fileFilter(_req: Request, file: Express.Multer.File, callback: multer.FileFilterCallback) {
  const extension = path.extname(file.originalname).toLowerCase().replace('.', '');
  if (!env.allowedFileTypes.includes(extension)) {
    callback(ApiError.badRequest(`File type .${extension} is not allowed`));
    return;
  }
  callback(null, true);
}

export const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: env.maxFileSize, files: 5 },
});

export default upload;
