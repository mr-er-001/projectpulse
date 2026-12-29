import type { Request, Response } from 'express';
import * as tasksService from '../services/tasks.service';

export async function list(req: Request, res: Response) {
  const tasks = await tasksService.listTasks(req.user!, req.query as any);
  res.json({ tasks });
}

export async function myTasks(req: Request, res: Response) {
  const tasks = await tasksService.myTasks(req.user!);
  res.json({ tasks });
}

export async function create(req: Request, res: Response) {
  const task = await tasksService.createTask(req.user!, req.body);
  res.status(201).json({ task });
}

export async function getById(req: Request, res: Response) {
  const task = await tasksService.getTaskById(req.user!, req.params.id);
  res.json({ task });
}

export async function update(req: Request, res: Response) {
  const task = await tasksService.updateTask(req.user!, req.params.id, req.body);
  res.json({ task });
}

export async function updateStatus(req: Request, res: Response) {
  const task = await tasksService.updateTaskStatus(req.user!, req.params.id, req.body.status);
  res.json({ task });
}

export async function submit(req: Request, res: Response) {
  const files = (req.files as Express.Multer.File[] | undefined) ?? [];
  const task = await tasksService.submitTask(req.user!, req.params.id, req.body, files);
  res.json({ task });
}

export async function review(req: Request, res: Response) {
  const task = await tasksService.reviewSubmission(
    req.user!,
    req.params.id,
    req.params.submissionId,
    req.body,
  );
  res.json({ task });
}

export async function addComment(req: Request, res: Response) {
  const task = await tasksService.addComment(req.user!, req.params.id, req.body.content);
  res.json({ task });
}

export async function remove(req: Request, res: Response) {
  const result = await tasksService.deleteTask(req.user!, req.params.id);
  res.json(result);
}
