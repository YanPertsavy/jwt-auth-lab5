const secret = process.env.JWT_SECRET;

if (!secret || secret.length < 32) {
  throw new Error("JWT_SECRET must be set in the environment (at least 32 characters)");
}

module.exports = {
  secret,
  accessTtlSeconds: 15 * 60,                    // access: 15 минут
  refreshTtlMs: 7 * 24 * 60 * 60 * 1000,        // refresh: 7 дней
  bcryptRounds: 10
};
