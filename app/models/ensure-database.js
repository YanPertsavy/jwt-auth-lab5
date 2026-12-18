// Контейнер MSSQL не создаёт БД по переменным окружения (в отличие от Postgres),
// поэтому создаём её сами и ждём, пока сервер станет готов принимать запросы.
const { Sequelize } = require("sequelize");
const config = require("../config/db.config.js");

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

module.exports = async function ensureDatabase(attempts = 30, delayMs = 2000) {
  if (!/^[A-Za-z0-9_]+$/.test(config.DB)) {
    throw new Error("DB_NAME may contain only letters, digits and underscores");
  }

  const master = new Sequelize("master", config.USER, config.PASSWORD, {
    host: config.HOST,
    port: config.PORT,
    dialect: config.dialect,
    dialectOptions: config.dialectOptions,
    logging: false
  });

  try {
    for (let i = 1; ; i++) {
      try {
        await master.query(
          `IF DB_ID(N'${config.DB}') IS NULL CREATE DATABASE [${config.DB}]`
        );
        return;
      } catch (err) {
        if (i >= attempts) throw err;
        console.log(`MSSQL not ready (${i}/${attempts}): ${err.message}`);
        await sleep(delayMs);
      }
    }
  } finally {
    await master.close();
  }
};
