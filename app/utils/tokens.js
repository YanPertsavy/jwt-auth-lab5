const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const config = require("../config/auth.config");

const sha256 = (value) => crypto.createHash("sha256").update(value).digest("hex");

// Access: JWT HS256, 15 минут. В payload: sub (id), username, roles, type=access
function signAccessToken(user, roleNames) {
  return jwt.sign(
    { username: user.username, roles: roleNames, type: "access" },
    config.secret,
    {
      algorithm: "HS256",
      expiresIn: config.accessTtlSeconds,
      subject: String(user.id)
    }
  );
}

// Refresh: случайная строка. В базу идёт только hash + срок действия
function generateRefreshToken() {
  const token = crypto.randomBytes(48).toString("base64url");
  return {
    token,
    hash: sha256(token),
    expiresAt: new Date(Date.now() + config.refreshTtlMs)
  };
}

// Ответ с парой токенов (общий для signin и refresh)
async function buildTokenResponse(user, refresh) {
  const roles = (await user.getRoles()).map((r) => r.name);
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    roles,
    tokenType: "Bearer",
    accessToken: signAccessToken(user, roles),
    expiresIn: config.accessTtlSeconds,
    refreshToken: refresh.token
  };
}

module.exports = { sha256, signAccessToken, generateRefreshToken, buildTokenResponse };
