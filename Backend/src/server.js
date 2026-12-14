require("./config/env");

const http = require("http");
const app = require("./app");
const sequelize = require("./config/db");
const { initSocket } = require("./socket/socket");

const PORT = Number(process.env.PORT || 4000);
const server = http.createServer(app);

async function startServer() {
  try {
    await sequelize.authenticate();
    console.log("Database connected successfully");

    initSocket(server);

    server.listen(PORT, () => {
      console.log(`TenantIQ API listening on port ${PORT}`);
    });
  } catch (error) {
    console.error("TenantIQ startup failed:", error);
    process.exit(1);
  }
}

startServer();

async function shutdown(signal) {
  console.log(`${signal} received; shutting down TenantIQ`);
  server.close(async () => {
    await sequelize.close();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000).unref();
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
