import type { Request, Response } from 'express';
import * as adminService from '../services/admin.service';

export async function listUsers(req: Request, res: Response) {
  const users = await adminService.listUsers(req.query as any);
  res.json({ users });
}

export async function createUser(req: Request, res: Response) {
  const user = await adminService.createUser(req.body);
  res.status(201).json({ user });
}

export async function updateUser(req: Request, res: Response) {
  const user = await adminService.updateUser(req.params.id, req.body);
  res.json({ user });
}

export async function listDepartments(_req: Request, res: Response) {
  const departments = await adminService.listDepartments();
  res.json({ departments });
}

export async function createDepartment(req: Request, res: Response) {
  const department = await adminService.createDepartment(req.body);
  res.status(201).json({ department });
}

export async function listCourses(_req: Request, res: Response) {
  const courses = await adminService.listCourses();
  res.json({ courses });
}

export async function createCourse(req: Request, res: Response) {
  const course = await adminService.createCourse(req.body);
  res.status(201).json({ course });
}

export async function listSessions(_req: Request, res: Response) {
  const sessions = await adminService.listSessions();
  res.json({ sessions });
}

export async function createSession(req: Request, res: Response) {
  const session = await adminService.createSession(req.body);
  res.status(201).json({ session });
}

export async function activity(_req: Request, res: Response) {
  const items = await adminService.activity();
  res.json({ items });
}
