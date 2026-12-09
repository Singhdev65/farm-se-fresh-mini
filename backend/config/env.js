// Validate configuration once at startup and fail fast with a clear list of problems.
const REQUIRED = ["MONGO_URI", "JWT_SECRET", "JWT_REFRESH_SECRET"];
const REQUIRED_IN_PRODUCTION = ["FRONTEND_URL", "STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET", "EMAIL_USER", "EMAIL_PASS"];
const PLACEHOLDER = /^(your_|changeme|placeholder)|_placeholder$/i;

const validateEnv = (env = process.env) => {
  // Accept the older MONGODB_URI name.
  if (!env.MONGO_URI && env.MONGODB_URI) env.MONGO_URI = env.MONGODB_URI;

  const isProd = env.NODE_ENV === "production";
  const errors = [];
  const warnings = [];

  for (const key of [...REQUIRED, ...(isProd ? REQUIRED_IN_PRODUCTION : [])]) {
    if (!env[key]) errors.push(`${key} is not set`);
    else if (PLACEHOLDER.test(env[key])) errors.push(`${key} still has the example value`);
  }

  for (const key of ["JWT_SECRET", "JWT_REFRESH_SECRET"]) {
    if (env[key] && env[key].length < 32) {
      (isProd ? errors : warnings).push(`${key} should be at least 32 random characters`);
    }
  }
  if (env.JWT_SECRET && env.JWT_SECRET === env.JWT_REFRESH_SECRET) {
    errors.push("JWT_SECRET and JWT_REFRESH_SECRET must be different");
  }

  if (isProd) {
    if (env.STRIPE_SECRET_KEY?.startsWith("sk_test_")) warnings.push("STRIPE_SECRET_KEY is a test key in production");
    const origins = (env.FRONTEND_URL || "").split(",").map((s) => s.trim()).filter(Boolean);
    if (origins.some((o) => !o.startsWith("https://"))) warnings.push("FRONTEND_URL should use https:// in production");
  }
  if (env.S3_BUCKET && !env.S3_PUBLIC_URL) errors.push("S3_PUBLIC_URL is required when S3_BUCKET is set");
  if (isProd && !env.S3_BUCKET) warnings.push("S3_BUCKET is not set: uploaded images are stored on this server's disk");
  if (!env.GOOGLE_CLIENT_ID) warnings.push("GOOGLE_CLIENT_ID is not set: Google sign-in is disabled");

  return { errors, warnings };
};

module.exports = { validateEnv };
