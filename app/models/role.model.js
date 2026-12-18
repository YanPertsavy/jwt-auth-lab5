module.exports = (sequelize, Sequelize) => {
  const Role = sequelize.define("roles", {
    name: {
      type: Sequelize.STRING(50),
      allowNull: false,
      unique: true
    }
  });

  return Role;
};
