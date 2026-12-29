import type { Request, Response } from 'express';
import * as authService from '../services/auth.service';
import { logAudit } from '../services/activity.service';
import ApiError from '../utils/apiError';

function regenerateSession(req: Request): Promise<void> {
  return new Promise((resolve, reject) => {
    req.session.regenerate((error) => {
      if (error) reject(error);
      else resolve();
    });
  });
}

function saveSession(req: Request): Promise<void> {
  return new Promise((resolve, reject) => {
    req.session.save((error) => {
      if (error) reject(error);
      else resolve();
    });
  });
}

export async function login(req: Request, res: Response) {
  const { email, password } = req.body as { email: string; password: string };

  const user = await authService.authenticate(email, password);

  await regenerateSession(req);
  req.session.userId = user.id;
  req.session.role = user.role;
  await saveSession(req);

  await logAudit({
    userId: user.id,
    action: 'LOGIN',
    resource: 'auth',
    status: 'success',
    req,
  });

  res.json({ user });
}

export async function logout(req: Request, res: Response) {
  const userId = req.session.userId;
  if (userId) {
    await logAudit({ userId, action: 'LOGOUT', resource: 'auth', req });
  }

  req.session.destroy((error) => {
    if (error) {
      res.status(500).json({ error: 'Could not end session' });
      return;
    }
    res.clearCookie('projectpulse.sid');
    res.json({ message: 'Logged out' });
  });
}

export async function me(req: Request, res: Response) {
  if (!req.user) throw ApiError.unauthorized();
  const user = await authService.getCurrentUser(req.user.id);
  res.json({ user });
}

export async function forgotPassword(req: Request, res: Response) {
  const result = await authService.requestPasswordReset(req.body.email);
  res.json({
    message: 'If an account exists for that email, a reset link has been sent.',
    ...(result.devToken ? { devToken: result.devToken } : {}),
  });
}

export async function resetPassword(req: Request, res: Response) {
  const { token, password } = req.body as { token: string; password: string };
  await authService.resetPassword(token, password);
  res.json({ message: 'Password updated. You can now sign in.' });
}

export async function changePassword(req: Request, res: Response) {
  if (!req.user) throw ApiError.unauthorized();
  const { currentPassword, newPassword } = req.body as {
    currentPassword: string;
    newPassword: string;
  };
  await authService.changePassword(req.user.id, currentPassword, newPassword);
  await logAudit({
    userId: req.user.id,
    action: 'PASSWORD_CHANGED',
    resource: 'user',
    resourceId: req.user.id,
    req,
  });
  res.json({ message: 'Password changed successfully' });
}

export async function bootstrapAdmin(req: Request, res: Response) {
  const admin = await authService.bootstrapAdmin(req.body);
  res.status(201).json({ user: admin });
}

export async function updateProfile(req: Request, res: Response) {
  if (!req.user) throw ApiError.unauthorized();
  const user = await authService.updateProfile(req.user.id, req.body);
  res.json({ user });
}
