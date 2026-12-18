module.exports = {
  HOST: process.env.DB_HOST || "localhost",
  PORT: parseInt(process.env.DB_PORT || "1433", 10),
  USER: process.env.DB_USER || "sa",
  PASSWORD: process.env.DB_PASSWORD || "Str0ng_Passw0rd",
  DB: process.env.DB_NAME || "test_lab4db",
  dialect: "mssql",
  // контейнер SQL Server использует самоподписанный сертификат
  dialectOptions: {
    options: { encrypt: true, trustServerCertificate: true }
  },
  pool: {
    max: 5,
    min: 0,
    acquire: 30000,
    idle: 10000
  }
};
