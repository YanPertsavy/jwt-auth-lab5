module.exports = (sequelize, Sequelize) => {
  const User = sequelize.define(
    "users",
    {
      username: {
        type: Sequelize.STRING(64),
        allowNull: false,
        unique: true
      },
      email: {
        type: Sequelize.STRING(255),
        allowNull: false,
        unique: true
      },
      // bcrypt-хеш пароля
      password: {
        type: Sequelize.STRING(60),
        allowNull: false
      },
      // SHA-256 (hex) от refresh-токена; самого токена в базе нет
      refreshTokenHash: {
        type: Sequelize.STRING(64),
        allowNull: true
      },
      refreshTokenExpires: {
        type: Sequelize.DATE,
        allowNull: true
      },
      // Вариант 8: SHA-256 (hex) от User-Agent клиента, которому выдан refresh-токен
      refreshTokenUaHash: {
        type: Sequelize.STRING(64),
        allowNull: true
      }
    },
    {
      indexes: [{ fields: ["refreshTokenHash"] }],
      // по умолчанию секретные поля не попадают в выборки (и, значит, в ответы)
      defaultScope: {
        attributes: {
          exclude: ["password", "refreshTokenHash", "refreshTokenExpires", "refreshTokenUaHash"]
        }
      },
      scopes: {
        withSecrets: { attributes: {} }
      }
    }
  );

  return User;
};
