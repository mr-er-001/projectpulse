import type { Request, Response } from 'express';
import prisma from '../config/database';
import ApiError from '../utils/apiError';
import { getProjectAccess } from '../services/projectAccess.service';
import { resolveStoredFile } from '../services/storage.service';

async function projectIdForAttachment(attachmentId: string): Promise<string> {
  const attachment = await prisma.taskAttachment.findUnique({
    where: { id: attachmentId },
    include: {
      task: { select: { projectId: true } },
      submission: { include: { task: { select: { projectId: true } } } },
    },
  });

  if (!attachment) throw ApiError.notFound('Attachment not found');

  const projectId = attachment.task?.projectId ?? attachment.submission?.task.projectId;
  if (!projectId) throw ApiError.notFound('Attachment is not linked to a project');

  return projectId;
}

export async function download(req: Request, res: Response) {
  const attachmentId = req.params.attachmentId;
  const projectId = await projectIdForAttachment(attachmentId);

  await getProjectAccess(req.user!, projectId);

  const attachment = await prisma.taskAttachment.findUnique({
    where: { id: attachmentId },
    select: { filePath: true, originalName: true },
  });
  if (!attachment) throw ApiError.notFound('Attachment not found');

  const absolutePath = resolveStoredFile(attachment.filePath);
  res.download(absolutePath, attachment.originalName);
}
