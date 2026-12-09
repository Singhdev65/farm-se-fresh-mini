const express = require("express");
const mongoose = require("mongoose");
const path = require("path");
const fs = require("fs");
const pinoHttp = require("pino-http");
const compression = require("compression");
const crypto = require("crypto");
const logger = require("./config/logger");
const { applySecurity, notFound, errorHandler } = require("./middleware/security");

// Builds the Express app without connecting to MongoDB or listening on a port,
// so it can be imported by tests as well as by index.js.
const app = express();

// Request logs with a request id (from the load balancer if it sends one).
app.use(
  pinoHttp({
    logger,
    genReqId: (req, res) => {
      const id = req.headers["x-request-id"] || crypto.randomUUID();
      res.setHeader("x-request-id", id);
      return id;
    },
    autoLogging: { ignore: (req) => req.url === "/healthz" || req.url === "/readyz" },
    customLogLevel: (req, res, err) => (err || res.statusCode >= 500 ? "error" : res.statusCode >= 400 ? "warn" : "info"),
  })
);

// Health checks for the load balancer / orchestrator.
app.get("/healthz", (req, res) => res.json({ status: "ok" }));
app.get("/readyz", (req, res) => {
  const ready = mongoose.connection.readyState === 1;
  res.status(ready ? 200 : 503).json({ status: ready ? "ready" : "unavailable", db: ready ? "up" : "down" });
});

// Gzip JSON and HTML responses (product lists shrink 5-10x). Images are already compressed.
app.use(compression({ threshold: 1024 }));

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

// Stripe webhook needs raw body — must be before json parser
const paymentController = require("./controllers/paymentController");
app.post(
  "/payment/webhook",
  express.raw({ type: "application/json", limit: "1mb" }),
  paymentController.handleWebhook
);

// Headers, CORS, rate limit, JSON body, injection guard
applySecurity(app);

// Static uploads
app.use("/uploads", express.static(uploadsDir, {
  dotfiles: "deny",
  index: false,
  maxAge: "7d",
  setHeaders: (res) => res.set("Content-Security-Policy", "default-src 'none'; img-src 'self'"),
}));

// Routes
const routes = require("./routes");
app.use("/", routes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
