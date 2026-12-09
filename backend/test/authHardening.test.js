const { test, before } = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const speakeasy = require("speakeasy");

before(() => {
  process.env.JWT_SECRET = process.env.JWT_SECRET || "test-access-secret";
  process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || "test-refresh-secret";
});

const auth = require("../services/authSecurity");
const { checkTotp } = require("../controllers/twoFactorController");

const fakeUser = (extra = {}) => ({
  _id: "64b000000000000000000001",
  email: "u@example.com",
  refreshTokens: [],
  saves: 0,
  async save() { this.saves += 1; },
  ...extra,
});
const fakeReq = { ip: "1.2.3.4", headers: { "user-agent": "test" } };

test("OTPs are random 6-digit codes and only their hash is stored", () => {
  const user = fakeUser();
  const otp = auth.issueOtp(user, "login");
  assert.match(otp, /^\d{6}$/);
  assert.notEqual(user.otpCode, otp);
  assert.equal(user.otpCode, auth.sha256(otp));
});

test("OTP is accepted once and only for its purpose", async () => {
  const user = fakeUser();
  const otp = auth.issueOtp(user, "register");
  assert.equal(await auth.verifyOtp(user, otp, "login"), false);
  assert.equal(await auth.verifyOtp(user, otp, "register"), true);
  assert.equal(await auth.verifyOtp(user, otp, "register"), false, "cannot be reused");
});

test("OTP is burned after 5 wrong guesses, even if the right code follows", async () => {
  const user = fakeUser();
  const otp = auth.issueOtp(user, "login");
  const wrong = otp === "000000" ? "111111" : "000000";
  for (let i = 0; i < auth.MAX_OTP_ATTEMPTS; i++) assert.equal(await auth.verifyOtp(user, wrong, "login"), false);
  assert.equal(await auth.verifyOtp(user, otp, "login"), false);
});

test("expired OTP and non-string OTP are rejected", async () => {
  const user = fakeUser();
  const otp = auth.issueOtp(user, "login");
  assert.equal(await auth.verifyOtp(user, { $ne: null }, "login"), false);
  user.otpExpires = new Date(Date.now() - 1000);
  assert.equal(await auth.verifyOtp(user, otp, "login"), false);
});

test("every login path asks for 2FA when it is enabled", async () => {
  const user = fakeUser({ twoFactorEnabled: true });
  const result = await auth.completeLogin(user, fakeReq);
  assert.equal(result.require2FA, true);
  assert.equal(result.accessToken, undefined);
  assert.equal(jwt.verify(result.tempToken, process.env.JWT_SECRET).require2FA, true);
  assert.equal(user.refreshTokens.length, 0);
});

test("sessions store a hash of the refresh token, never the token", async () => {
  const user = fakeUser();
  const { refreshToken, accessToken, user: pub } = await auth.completeLogin(user, fakeReq);
  assert.ok(accessToken);
  assert.equal(user.refreshTokens.length, 1);
  assert.equal(user.refreshTokens[0].token, undefined);
  assert.equal(user.refreshTokens[0].tokenHash, auth.sha256(refreshToken));
  assert.ok(auth.findSession(user, refreshToken));
  assert.equal(auth.findSession(user, refreshToken + "x"), undefined);
  assert.equal(pub.password, undefined);
});

test("legacy plaintext sessions are still found", () => {
  const user = fakeUser({ refreshTokens: [{ token: "legacy-token", createdAt: new Date(), lastUsed: new Date() }] });
  assert.ok(auth.findSession(user, "legacy-token"));
});

test("sessions are capped and old ones pruned", async () => {
  const old = new Date(Date.now() - 40 * 24 * 3600 * 1000);
  const user = fakeUser({
    refreshTokens: [
      { tokenHash: "expired", createdAt: old, lastUsed: old },
      ...Array.from({ length: 15 }, (_, i) => ({ tokenHash: `h${i}`, createdAt: new Date(), lastUsed: new Date(Date.now() - i * 1000) })),
    ],
  });
  await auth.startSession(user, fakeReq);
  assert.equal(user.refreshTokens.length, 10);
  assert.ok(!user.refreshTokens.some((t) => t.tokenHash === "expired"));
});

test("signing in reactivates a deactivated account; blocked accounts are refused", async () => {
  const user = fakeUser({ isActive: false, deactivatedAt: new Date() });
  await auth.startSession(user, fakeReq);
  assert.equal(user.isActive, true);
  assert.equal(auth.accountBlock(fakeUser({ isBlocked: true })).status, 403);
  assert.equal(auth.accountBlock(fakeUser()), null);
});

test("password policy", () => {
  assert.ok(auth.validatePassword("short1"));
  assert.ok(auth.validatePassword("onlyletters"));
  assert.ok(auth.validatePassword({ length: 20 }));
  assert.equal(auth.validatePassword("fresh-apples-2026"), null);
});

test("TOTP codes cannot be replayed", () => {
  const secret = speakeasy.generateSecret({ length: 20 }).base32;
  const user = { twoFactorSecret: secret };
  const code = speakeasy.totp({ secret, encoding: "base32" });
  assert.equal(checkTotp(user, code), true);
  assert.equal(checkTotp(user, code), false);
  assert.equal(checkTotp(user, "abc"), false);
  assert.equal(checkTotp({ twoFactorSecret: secret }, { $gt: "" }), false);
});

test("protect() refuses a 2FA temp token", async () => {
  const { protect } = require("../middleware/authMiddleware");
  const token = auth.signTemp2FAToken("64b000000000000000000001");
  let status;
  const res = { status(s) { status = s; return this; }, json() { return this; } };
  let called = false;
  await protect({ headers: { authorization: `Bearer ${token}` } }, res, () => { called = true; });
  assert.equal(called, false);
  assert.equal(status, 401);
});
