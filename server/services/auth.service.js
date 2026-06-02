const crypto = require("crypto");
const { getRoleSummary, ROLES } = require("../config/permissions");

const AUTH_SECRET = process.env.AUTH_SECRET || "smart-tarp-demo-secret";

const USERS = Object.freeze([
  Object.freeze({ username: "admin", password: "123", role: ROLES.ADMIN }),
  Object.freeze({ username: "user", password: "123", role: ROLES.USER }),
  Object.freeze({ username: "view", password: "123", role: ROLES.VIEWER })
]);

const base64UrlEncode = (value) => Buffer.from(value).toString("base64url");

const base64UrlDecode = (value) => Buffer.from(value, "base64url").toString("utf8");

const sign = (payload) =>
  crypto
    .createHmac("sha256", AUTH_SECRET)
    .update(payload)
    .digest("base64url");

const toPublicUser = (account) => ({
  username: account.username,
  ...getRoleSummary(account.role)
});

const findUser = (username) => {
  const normalized = String(username || "").trim().toLowerCase();
  return USERS.find((user) => user.username === normalized) || null;
};

const createToken = (account) => {
  const payload = base64UrlEncode(JSON.stringify({
    username: account.username,
    role: account.role,
    iat: Date.now()
  }));
  const signature = sign(payload);
  return `${payload}.${signature}`;
};

const authenticate = (username, password) => {
  const account = findUser(username);

  if (!account || account.password !== String(password || "")) {
    const error = new Error("Invalid username or password");
    error.statusCode = 401;
    throw error;
  }

  return {
    token: createToken(account),
    user: toPublicUser(account)
  };
};

const verifyToken = (token) => {
  const [payload, signature] = String(token || "").split(".");

  if (!payload || !signature || sign(payload) !== signature) {
    const error = new Error("Invalid or missing auth token");
    error.statusCode = 401;
    throw error;
  }

  let parsed;
  try {
    parsed = JSON.parse(base64UrlDecode(payload));
  } catch (error) {
    const invalidTokenError = new Error("Invalid or missing auth token");
    invalidTokenError.statusCode = 401;
    throw invalidTokenError;
  }

  const account = findUser(parsed.username);
  if (!account || account.role !== parsed.role) {
    const error = new Error("Invalid or missing auth token");
    error.statusCode = 401;
    throw error;
  }

  return toPublicUser(account);
};

const getDemoAccounts = () =>
  USERS.map((user) => ({
    username: user.username,
    role: user.role
  }));

module.exports = {
  authenticate,
  verifyToken,
  getDemoAccounts
};
