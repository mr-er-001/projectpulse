import session from 'express-session';
import type { RequestHandler } from 'express';
import connectPgSimple from 'connect-pg-simple';
import env from './env';

const PgSession = connectPgSimple(session);

function createSessionStore() {
  if (env.databaseUrl.startsWith('file:') || env.databaseUrl.startsWith('sqlite')) {
    // SQLite dev setup: keep sessions in memory. Swap for a persistent store in production.
    return new session.MemoryStore();
  }

  return new PgSession({
    conString: env.databaseUrl,
    tableName: 'session',
    createTableIfMissing: true,
  });
}

export const sessionMiddleware: RequestHandler = session({
  store: createSessionStore(),
  secret: env.sessionSecret,
  resave: false,
  saveUninitialized: false,
  name: 'projectpulse.sid',
  cookie: {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: env.isProduction ? 'strict' : 'lax',
    maxAge: 24 * 60 * 60 * 1000,
  },
});

export default sessionMiddleware;
