const pino = require("pino");

const isProd = process.env.NODE_ENV === "production";
const isTest = process.env.NODE_ENV === "test";

// JSON logs in production; readable logs in development. Secrets are redacted.
const logger = pino({
  level: process.env.LOG_LEVEL || (isTest ? "silent" : isProd ? "info" : "debug"),
  redact: {
    paths: [
      "req.headers.authorization",
      "req.headers.cookie",
      "req.headers['stripe-signature']",
      "*.password",
      "*.otp",
      "*.token",
      "*.refreshToken",
      "*.tempToken",
    ],
    censor: "[redacted]",
  },
  ...(isProd || isTest
    ? {}
    : (() => {
        try {
          require.resolve("pino-pretty");
          return { transport: { target: "pino-pretty", options: { colorize: true } } };
        } catch {
          return {};
        }
      })()),
});

module.exports = logger;
