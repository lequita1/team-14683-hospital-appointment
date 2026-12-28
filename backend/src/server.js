import app from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { env, validateEnv } from './config/env.js';

let server;

async function startServer() {
  validateEnv();
  await connectDB(env.MONGODB_URI);

  server = app.listen(env.PORT, () => {
    console.log(
      `[server] Listening on http://localhost:${env.PORT} (${env.NODE_ENV})`
    );
  });
}

async function shutdown(signal) {
  console.log(`[server] Received ${signal}. Shutting down gracefully...`);
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await disconnectDB();
  process.exit(0);
}

process.on('SIGINT', () => {
  shutdown('SIGINT').catch((err) => {
    console.error('[server] Error during SIGINT shutdown:', err.message);
    process.exit(1);
  });
});

process.on('SIGTERM', () => {
  shutdown('SIGTERM').catch((err) => {
    console.error('[server] Error during SIGTERM shutdown:', err.message);
    process.exit(1);
  });
});

startServer().catch((err) => {
  console.error('[server] Failed to start:', err.message);
  process.exit(1);
});
