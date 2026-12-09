const dotenv = require("dotenv");

dotenv.config();

const mongoose = require("mongoose");
const logger = require("./config/logger");
const { validateEnv } = require("./config/env");

const { loadStoreConfig, setStore } = require("./config/store");

const { errors, warnings } = validateEnv();
const store = loadStoreConfig();
errors.push(...store.errors);
setStore(store.config);
warnings.forEach((w) => logger.warn(w));
if (errors.length) {
  errors.forEach((e) => logger.fatal(e));
  logger.fatal("Invalid configuration. See backend/.env.example and backend/store.config.example.json.");
  process.exit(1);
}

const app = require("./app");

const PORT = Number(process.env.PORT) || 5000;
const SHUTDOWN_TIMEOUT_MS = 10_000;
let server;

const start = async () => {
  // Accept traffic only once the database is reachable.
  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10_000 });
  logger.info("MongoDB connected");
  mongoose.connection.on("disconnected", () => logger.error("MongoDB disconnected"));
  mongoose.connection.on("reconnected", () => logger.info("MongoDB reconnected"));

  server = app.listen(PORT, () => logger.info(`Server running on port ${PORT}`));
  // Slightly above typical load balancer idle timeouts to avoid 502s on reused connections.
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;
};

const shutdown = (signal, code = 0) => {
  logger.info(`${signal} received, shutting down`);
  const force = setTimeout(() => {
    logger.error("Shutdown timed out, forcing exit");
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS);
  force.unref();

  const closeServer = server ? new Promise((resolve) => server.close(resolve)) : Promise.resolve();
  closeServer
    .then(() => mongoose.connection.close())
    .then(() => process.exit(code))
    .catch((err) => {
      logger.error(err, "Error during shutdown");
      process.exit(1);
    });
};

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("unhandledRejection", (reason) => logger.error({ err: reason }, "Unhandled promise rejection"));
process.on("uncaughtException", (err) => {
  logger.fatal(err, "Uncaught exception");
  shutdown("uncaughtException", 1);
});

start().catch((err) => {
  logger.fatal(err, "Failed to start");
  process.exit(1);
});
