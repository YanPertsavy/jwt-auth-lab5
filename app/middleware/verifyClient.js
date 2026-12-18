const { sha256 } = require("../utils/tokens");

// Вариант 8: refresh-токен привязывается к User-Agent клиента.
// Заголовок обязателен на signin и refresh, хеш кладём в req.uaHash.
const requireUserAgent = (req, res, next) => {
  const ua = (req.get("user-agent") || "").trim();

  if (!ua) {
    return res.status(400).send({
      code: "USER_AGENT_REQUIRED",
      message: "User-Agent header is required"
    });
  }

  req.uaHash = sha256(ua);
  next();
};

module.exports = { requireUserAgent };
