import http from 'http';
import { createApp } from './app';
import { env } from './config/env';
import { prisma } from './config/prisma';
import { safetyEngine } from './services/safetyService';
import { simulationEngine } from './simulation/simulationEngine';
import { socketHub } from './socket/socketHub';

async function bootstrap() {
  await prisma.$connect();
  await safetyEngine.initFromDatabase();

  const app = createApp();
  const server = http.createServer(app);
  socketHub.init(server);

  server.listen(env.port, () => {
    console.log(`[AquaSentinel Backend] Listening at http://localhost:${env.port}`);
    console.log(`[AquaSentinel Backend] API root: http://localhost:${env.port}/api`);
    console.log(`[AquaSentinel Backend] Mode: ${env.dataSourceMode}`);
  });

  // Start virtual DEMO simulation automatically so the exhibition dashboard comes alive
  if (env.dataSourceMode === 'DEMO' && env.nodeEnv !== 'test') {
    await simulationEngine.start(undefined, 'NORMAL_FLOW');
    console.log('[AquaSentinel Backend] DEMO simulation engine started.');
  }

  const shutdown = async () => {
    console.log('\n[AquaSentinel Backend] Shutting down gracefully...');
    await simulationEngine.stop();
    await prisma.$disconnect();
    server.close(() => process.exit(0));
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((err) => {
  console.error('[AquaSentinel Backend] Fatal bootstrap error:', err);
  process.exit(1);
});
