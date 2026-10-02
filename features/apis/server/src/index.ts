import { createApp } from './app.js';
import { config, describeMode } from './config.js';
import { logger } from './lib/logger.js';
import { getRepo } from './repo/index.js';

const app = createApp();

async function start(): Promise<void> {
  // Touch the repository before accepting traffic so a broken Supabase
  // configuration surfaces at boot rather than on the first user request.
  const repo = getRepo();
  const catalogue = await repo.listAll();

  // Bind where we are told to. Under the product gateway that is HOST=127.0.0.1
  // (gateway/supervisor.js): this engine is reached through the gateway's
  // proxy and has no business listening on the container's public interface,
  // where the platform's port scan found it and logged a 404 for every probe.
  // Standalone deploys that set no HOST keep listening on every interface.
  const host = process.env.HOST?.trim();
  const onListening = (): void => {
    logger.info(
      { port: config.port, apis: catalogue.length },
      `ValWithProof API engine listening on :${config.port}`,
    );
    logger.info(describeMode());
    if (!config.llm.enabled) {
      logger.info(
        'No LLM key set. Feature extraction is running on the deterministic engine and explanations are templated. Everything works; the prose is just stiffer.',
      );
    }
    if (!config.admin.enabled) {
      logger.info('ADMIN_TOKEN is unset, so catalogue writes are refused. Reads are unaffected.');
    }
  };
  const server = host
    ? app.listen(config.port, host, onListening)
    : app.listen(config.port, onListening);

  const shutdown = (signal: string): void => {
    logger.info({ signal }, 'shutting down');
    server.close(() => process.exit(0));
    // Do not let a hung connection hold the process open forever.
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

start().catch((error) => {
  logger.error({ error }, 'failed to start');
  process.exit(1);
});
