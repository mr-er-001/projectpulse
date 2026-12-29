import type { Server as HttpServer } from 'http';
import { Server } from 'socket.io';
import env from '../config/env';
import { sessionMiddleware } from '../config/session';

let io: Server | null = null;

export function initializeSocket(httpServer: HttpServer): Server {
  io = new Server(httpServer, {
    cors: {
      origin: env.clientUrl,
      credentials: true,
    },
  });

  // Reuse the Express session so Socket.IO handshakes are authenticated by the
  // same HTTP-only session cookie as the REST API.
  io.engine.use(sessionMiddleware);

  io.use((socket, next) => {
    const session = (socket.request as { session?: { userId?: string } }).session;
    if (!session?.userId) {
      next(new Error('Authentication required'));
      return;
    }
    socket.data.userId = session.userId;
    next();
  });

  io.on('connection', (socket) => {
    const userId = socket.data.userId as string | undefined;
    if (userId) socket.join(`user:${userId}`);

    socket.on('join:project', (projectId: string) => {
      if (typeof projectId === 'string' && projectId.trim()) {
        socket.join(`project:${projectId.trim()}`);
      }
    });

    socket.on('leave:project', (projectId: string) => {
      if (typeof projectId === 'string' && projectId.trim()) {
        socket.leave(`project:${projectId.trim()}`);
      }
    });

    socket.on('disconnect', () => {
      // Socket.IO removes the socket from its rooms automatically.
    });
  });

  return io;
}

export function broadcastToProject(projectId: string, event: string, data?: unknown): void {
  try {
    io?.to(`project:${projectId}`).emit(event, data);
  } catch {
    // Realtime broadcast is best-effort.
  }
}
export function getIO(): Server {
  if (!io) {
    throw new Error('Socket.IO has not been initialized');
  }
  return io;
}

export default { initializeSocket, getIO };
