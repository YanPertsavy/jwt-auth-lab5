const bcrypt = require("bcryptjs");
const db = require("./models");
const config = require("./config/auth.config");

module.exports = async function seed() {
  const roles = {};
  for (const name of db.ROLES) {
    const [role] = await db.role.findOrCreate({ where: { name } });
    roles[name] = role;
  }

  // необязательный администратор из окружения (ADMIN_USERNAME / ADMIN_EMAIL / ADMIN_PASSWORD)
  const { ADMIN_USERNAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (ADMIN_USERNAME && ADMIN_EMAIL && ADMIN_PASSWORD) {
    const exists = await db.user.findOne({ where: { username: ADMIN_USERNAME } });
    if (!exists) {
      const admin = await db.user.create({
        username: ADMIN_USERNAME,
        email: ADMIN_EMAIL,
        password: await bcrypt.hash(ADMIN_PASSWORD, config.bcryptRounds)
      });
      await admin.setRoles([roles.user, roles.admin]);
      console.log(`Admin user "${ADMIN_USERNAME}" created`);
    }
  }
};
