const express = require("express");
const cors = require("cors");

const app = express();

app.use(cors({
  origin: process.env.CORS_ORIGIN || "http://localhost:8081",
  allowedHeaders: ["Authorization", "Content-Type", "Accept"]
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const db = require("./app/models");
const ensureDatabase = require("./app/models/ensure-database");
const seed = require("./app/seed");

app.get("/", (req, res) => {
  res.json({ message: "Test lab 4!" });
});

require("./app/routes/auth.routes")(app);
require("./app/routes/user.routes")(app);

const PORT = process.env.PORT || 8080;

(async () => {
  await ensureDatabase();
  await db.sequelize.sync();   // без force: данные между запусками сохраняются
  await seed();
  app.listen(PORT, () => console.log(`Server is running on port ${PORT}.`));
})().catch((err) => {
  console.error("Startup failed:", err);
  process.exit(1);
});
