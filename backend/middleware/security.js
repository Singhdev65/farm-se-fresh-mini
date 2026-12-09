// HTTP hardening shared by the whole API: headers, CORS, body limits,
// operator-injection guard, safe 5xx responses, 404 and error handlers.
const helmet = require("helmet");
const cors = require("cors");
const express = require("express");
const rateLimit = require("express-rate-limit");

const isProd = () => process.env.NODE_ENV === "production";

const DEV_ORIGINS = ["http://localhost:5173", "http://localhost:5174", "http://localhost:5175"];

// FRONTEND_URL may hold several comma-separated origins. Localhost is only allowed outside production.
const allowedOrigins = () => {
  const configured = (process.env.FRONTEND_URL || "")
    .split(",")
    .map((s) => s.trim().replace(/\/$/, ""))
    .filter(Boolean);
  return isProd() ? configured : [...new Set([...configured, ...DEV_ORIGINS])];
};

// Reject any object key that MongoDB would treat as an operator or a path ("$ne", "a.b").
const findUnsafeKey = (value, depth = 0) => {
  if (depth > 20) return "(too deeply nested)";
  if (Array.isArray(value)) {
    for (const v of value) {
      const bad = findUnsafeKey(v, depth + 1);
      if (bad) return bad;
    }
  } else if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) {
      if (k.startsWith("$") || k.includes(".") || k === "__proto__" || k === "constructor") return k;
      const bad = findUnsafeKey(v, depth + 1);
      if (bad) return bad;
    }
  }
  return null;
};

const rejectOperatorInjection = (req, res, next) => {
  const bad = findUnsafeKey(req.body);
  if (bad) return res.status(400).json({ message: "Invalid request body" });
  next();
};

// Never send internal error details to clients. Controllers that reply
// `res.status(500).json({ message: err.message })` get a generic message instead,
// and the original is logged.
const hideServerErrors = (req, res, next) => {
  const json = res.json.bind(res);
  res.json = (body) => {
    if (res.statusCode >= 500 && isProd()) {
      (req.log || console).error({ responseMessage: body?.message ?? body }, "Server error response hidden from client");
      return json({ message: "Something went wrong. Please try again." });
    }
    return json(body);
  };
  next();
};

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 600,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many requests. Please slow down." },
});

const applySecurity = (app) => {
  // Behind a load balancer / reverse proxy, req.ip must come from X-Forwarded-For.
  const trustProxy = process.env.TRUST_PROXY ?? (isProd() ? "1" : "0");
  app.set("trust proxy", /^\d+$/.test(trustProxy) ? Number(trustProxy) : trustProxy);
  app.disable("x-powered-by");

  app.use(
    helmet({
      // Product and profile images in /uploads are loaded by the frontend on another origin.
      crossOriginResourcePolicy: { policy: "cross-origin" },
    })
  );

  const origins = allowedOrigins();
  app.use(
    cors({
      origin: (origin, cb) => cb(null, !origin || origins.includes(origin)),
      credentials: true,
      // Paged lists report their total here; the admin panel reads it.
      exposedHeaders: ["X-Total-Count", "X-Price-Max"],
    })
  );

  app.use(apiLimiter);
  app.use(hideServerErrors);
  app.use(express.json({ limit: "100kb" }));
  app.use(rejectOperatorInjection);
};

const notFound = (req, res) => res.status(404).json({ message: "Not found" });

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  let status = err.status || err.statusCode || 500;
  let message = err.expose || status < 500 ? err.message : "Something went wrong. Please try again.";

  if (err.type === "entity.parse.failed") message = "Malformed JSON body";
  else if (err.type === "entity.too.large") message = "Request body too large";
  else if (err.name === "MulterError") {
    status = 400;
    message = err.code === "LIMIT_FILE_SIZE" ? "File is too large" : "Invalid file upload";
  } else if (err.name === "CastError") {
    status = 400;
    message = "Invalid id";
  } else if (err.name === "ValidationError") {
    status = 400;
    message = "Invalid data";
  } else if (err.isUploadRejection) {
    status = 400;
    message = err.message;
  }

  if (status >= 500) (req.log || console).error({ err }, "Unhandled error");
  if (res.headersSent) return;
  res.status(status).json({ message });
};

module.exports = {
  applySecurity,
  notFound,
  errorHandler,
  allowedOrigins,
  findUnsafeKey,
};
