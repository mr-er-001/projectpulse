import type { Request, Response } from 'express';
import * as projectsService from '../services/projects.service';

export async function list(req: Request, res: Response) {
  const projects = await projectsService.listProjects(req.user!, req.query as any);
  res.json({ projects });
}

export async function create(req: Request, res: Response) {
  const project = await projectsService.createProject(req.user!, req.body);
  res.status(201).json({ project });
}

export async function getById(req: Request, res: Response) {
  const project = await projectsService.getProjectById(req.user!, req.params.id);
  res.json({ project });
}

export async function update(req: Request, res: Response) {
  const project = await projectsService.updateProject(req.user!, req.params.id, req.body);
  res.json({ project });
}

export async function remove(req: Request, res: Response) {
  const result = await projectsService.deleteProject(req.user!, req.params.id);
  res.json(result);
}

export async function invite(req: Request, res: Response) {
  const result = await projectsService.inviteMember(req.user!, req.params.projectId, req.body.email);
  res.status(201).json(result);
}
