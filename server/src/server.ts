import app from './app';
import { createServer } from 'http';
import env from './config/env';
import { initializeSocket } from './realtime/socket';

const PORT = env.port;

const httpServer = createServer(app);
initializeSocket(httpServer);

httpServer.listen(PORT, () => {
  console.log('ProjectPulse Server running on port ' + PORT);
  console.log('Environment: ' + env.nodeEnv);
});
