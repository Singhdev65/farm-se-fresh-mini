// JWT secrets must come from the environment. There is deliberately no
// fallback: a hard-coded default would let anyone who has read the source
// forge tokens for any user.
const required = (name) => {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not set. Add it to backend/.env (see .env.example).`);
  }
  return value;
};

const JWT_SECRET = required("JWT_SECRET");
const JWT_REFRESH_SECRET = required("JWT_REFRESH_SECRET");

const jwt = require("jsonwebtoken");

// Verifies a Bearer access token from the request and returns its payload,
// or null when it is missing or invalid. Temporary 2FA login tokens are
// signed with the same secret, so they are rejected here: they must only be
// accepted by the 2FA validation endpoint.
const getUserFromToken = (req) => {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) return null;
    const decoded = jwt.verify(header.split(" ")[1], JWT_SECRET);
    if (decoded.require2FA) return null;
    return decoded;
  } catch {
    return null;
  }
};

module.exports = { JWT_SECRET, JWT_REFRESH_SECRET, getUserFromToken };
