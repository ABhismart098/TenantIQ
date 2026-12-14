const express = require("express");
const cors = require("cors");
const sequelize = require("./config/db");

const authRoutes = require("./routes/auth.routes");
const approvalRoutes = require("./routes/approval.routes");
const userRoutes = require("./routes/user.routes");
const roleAssignmentRoutes = require("./routes/roleAssignment.routes");
const swaggerUi = require("swagger-ui-express");
const swaggerSpec = require("./config/swagger");

const app = express();

app.use(express.json({ limit: "1mb" }));
app.use(cors({
  origin: process.env.FRONTEND_URL || "*",
  optionsSuccessStatus: 200
}));

app.get("/", (req, res) => res.status(200).json({
  success: true,
  message: "TenantIQ Backend Running"
}));

app.use("/api/auth", authRoutes);
app.use("/api/approve", approvalRoutes);
app.use("/api/users", userRoutes);
app.use("/api/role-assignments", roleAssignmentRoutes);
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));

app.use((err, req, res, next) => {
  console.error("GLOBAL ERROR:", err);
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json({ success: false, message: "Invalid JSON payload" });
  }
  return res.status(err.status || 500).json({
    success: false,
    message: err.message || "Internal Server Error"
  });
});

module.exports = app;
