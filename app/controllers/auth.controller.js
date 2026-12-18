const db = require("../models");
const config = require("../config/auth.config");
const { sha256, generateRefreshToken, buildTokenResponse } = require("../utils/tokens");
const User = db.user;
const Role = db.role;

const bcrypt = require("bcryptjs");

// Сравнение с «пустышкой», чтобы время ответа не выдавало существование логина
const DUMMY_HASH = bcrypt.hashSync("dummy-password", config.bcryptRounds);

const CLEAR_REFRESH = {
  refreshTokenHash: null,
  refreshTokenExpires: null,
  refreshTokenUaHash: null
};

const serverError = (res, err) => {
  console.error(err);
  res.status(500).send({ message: "Internal server error" });
};

exports.signup = async (req, res) => {
  try {
    const { username, email, password } = req.body;

    const user = await User.create({
      username,
      email,
      password: await bcrypt.hash(password, config.bcryptRounds)
    });

    // роль выдаётся только сервером; клиент назначить себе роль не может
    const userRole = await Role.findOne({ where: { name: "user" } });
    await user.setRoles([userRole]);

    // токены при регистрации не выдаются — только при входе или обновлении
    res.status(201).send({ message: "User registered successfully!" });
  } catch (err) {
    if (err.name === "SequelizeUniqueConstraintError") {
      return res.status(409).send({ message: "Username or email is already in use" });
    }
    serverError(res, err);
  }
};

exports.signin = async (req, res) => {
  try {
    const { username, password } = req.body || {};
    if (typeof username !== "string" || typeof password !== "string" || !username || !password) {
      return res.status(400).send({ message: "username and password are required" });
    }

    const user = await User.scope("withSecrets").findOne({ where: { username } });
    const passwordIsValid = await bcrypt.compare(password, user ? user.password : DUMMY_HASH);

    if (!user || !passwordIsValid) {
      return res.status(401).send({
        code: "INVALID_CREDENTIALS",
        message: "Invalid username or password"
      });
    }

    // новый вход заменяет предыдущий refresh-токен (в базе он один на пользователя)
    const refresh = generateRefreshToken();
    await user.update({
      refreshTokenHash: refresh.hash,
      refreshTokenExpires: refresh.expiresAt,
      refreshTokenUaHash: req.uaHash
    });

    res.status(200).send(await buildTokenResponse(user, refresh));
  } catch (err) {
    serverError(res, err);
  }
};

exports.refresh = async (req, res) => {
  try {
    const { refreshToken } = req.body || {};
    if (typeof refreshToken !== "string" || !refreshToken) {
      return res.status(400).send({ message: "refreshToken is required" });
    }

    const oldHash = sha256(refreshToken);
    const user = await User.scope("withSecrets").findOne({
      where: { refreshTokenHash: oldHash }
    });

    // неизвестный, уже использованный (заменён новым) или отозванный токен
    if (!user) {
      return res.status(401).send({
        code: "REFRESH_TOKEN_INVALID",
        message: "Refresh token is invalid or already used. Sign in again"
      });
    }

    if (user.refreshTokenExpires <= new Date()) {
      await User.update(CLEAR_REFRESH, { where: { id: user.id, refreshTokenHash: oldHash } });
      return res.status(401).send({
        code: "REFRESH_TOKEN_EXPIRED",
        message: "Refresh token has expired. Sign in again"
      });
    }

    // Вариант 8: токен привязан к User-Agent. Другой клиент -> токен сжигается,
    // нужен новый вход.
    if (user.refreshTokenUaHash !== req.uaHash) {
      await User.update(CLEAR_REFRESH, { where: { id: user.id, refreshTokenHash: oldHash } });
      return res.status(401).send({
        code: "REFRESH_TOKEN_CLIENT_MISMATCH",
        message: "Refresh token was issued to another client. Sign in again"
      });
    }

    // Ротация. Условие refreshTokenHash = oldHash делает замену атомарной:
    // при двух параллельных запросах с одним токеном успеет только один.
    const fresh = generateRefreshToken();
    const [affected] = await User.update(
      {
        refreshTokenHash: fresh.hash,
        refreshTokenExpires: fresh.expiresAt,
        refreshTokenUaHash: req.uaHash
      },
      { where: { id: user.id, refreshTokenHash: oldHash } }
    );

    if (affected !== 1) {
      return res.status(401).send({
        code: "REFRESH_TOKEN_INVALID",
        message: "Refresh token is invalid or already used. Sign in again"
      });
    }

    res.status(200).send(await buildTokenResponse(user, fresh));
  } catch (err) {
    serverError(res, err);
  }
};

exports.logout = async (req, res) => {
  try {
    await User.update(CLEAR_REFRESH, { where: { id: req.userId } });
    res.status(200).send({ message: "Logged out" });
  } catch (err) {
    serverError(res, err);
  }
};
