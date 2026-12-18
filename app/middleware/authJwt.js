const jwt = require("jsonwebtoken");
const config = require("../config/auth.config.js");

const unauthorized = (res, code, message) =>
  res.status(401).send({ code, message });

const verifyToken = (req, res, next) => {
  const header = req.get("authorization") || "";
  const [scheme, token] = header.split(" ");

  if (!/^Bearer$/i.test(scheme || "") || !token) {
    return unauthorized(res, "TOKEN_MISSING", "Access token is required");
  }

  let decoded;
  try {
    // algorithms фиксирует HS256: токены с alg=none или RS256 отклоняются
    decoded = jwt.verify(token, config.secret, { algorithms: ["HS256"] });
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return unauthorized(res, "TOKEN_EXPIRED", "Access token has expired");
    }
    return unauthorized(res, "TOKEN_INVALID", "Access token is invalid");
  }

  if (decoded.type !== "access") {
    return unauthorized(res, "TOKEN_INVALID_TYPE", "Token is not an access token");
  }

  const userId = Number(decoded.sub);
  if (!Number.isInteger(userId)) {
    return unauthorized(res, "TOKEN_INVALID", "Access token is invalid");
  }

  req.userId = userId;
  req.username = decoded.username;
  req.roles = Array.isArray(decoded.roles) ? decoded.roles : [];
  next();
};

// Роли берутся из payload access-токена: смена роли вступает в силу
// не позднее чем через 15 минут (срок жизни access-токена).
const isAdmin = (req, res, next) => {
  if (req.roles && req.roles.includes("admin")) {
    return next();
  }
  res.status(403).send({ code: "FORBIDDEN", message: "Require Admin Role!" });
};

module.exports = { verifyToken, isAdmin };
