const db = require("../models");
const User = db.user;
const Op = db.Sequelize.Op;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const validateSignUp = (req, res, next) => {
  const { username, email, password } = req.body || {};

  if (typeof username !== "string" || username.trim().length < 3 || username.length > 64) {
    return res.status(400).send({ message: "username must be a string of 3-64 characters" });
  }
  if (typeof email !== "string" || !EMAIL_RE.test(email) || email.length > 255) {
    return res.status(400).send({ message: "a valid email is required" });
  }
  // bcrypt учитывает только первые 72 байта пароля
  if (typeof password !== "string" || password.length < 8 || Buffer.byteLength(password) > 72) {
    return res.status(400).send({ message: "password must be 8-72 bytes long" });
  }
  next();
};

const checkDuplicateUsernameOrEmail = async (req, res, next) => {
  try {
    const existing = await User.findOne({
      where: { [Op.or]: [{ username: req.body.username }, { email: req.body.email }] }
    });
    if (existing) {
      return res.status(409).send({ message: "Username or email is already in use" });
    }
    next();
  } catch (err) {
    console.error(err);
    res.status(500).send({ message: "Internal server error" });
  }
};

module.exports = { validateSignUp, checkDuplicateUsernameOrEmail };
