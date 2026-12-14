const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const {
  User, Role, PasswordResetToken, UserRoleAssignment, AuthSession, sequelize
} = require("../../models");
const notificationService = require("../../notification/notification.service");

exports.forgotPassword = async dto => {
  const user = await User.findOne({ where: { email: dto.email } });
  if (!user) return;
  if (user.status !== "ACTIVE" || !user.is_active) throw new Error("User not eligible");

  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

  await sequelize.transaction(async transaction => {
    await PasswordResetToken.update({ used: true }, {
      where: { user_id: user.user_id }, transaction
    });
    await PasswordResetToken.create({
      user_id: user.user_id, token_hash: tokenHash, expires_at: expiresAt, used: false
    }, { transaction });
  });

  await notificationService.sendEmail({
    to: user.email, subject: "Reset Password", template: "reset-password",
    user_id: user.user_id,
    data: { reset_link: `${process.env.FRONTEND_URL}/reset-password?token=${rawToken}` }
  });
};

exports.resetPassword = async dto => {
  const hashedToken = crypto.createHash("sha256").update(dto.token).digest("hex");
  const record = await PasswordResetToken.findOne({
    where: { token_hash: hashedToken, used: false }
  });
  if (!record) throw new Error("Invalid token");
  if (record.expires_at < new Date()) throw new Error("Token expired");

  const hashedPassword = await bcrypt.hash(dto.password, 10);
  await sequelize.transaction(async transaction => {
    await User.update({ password_hash: hashedPassword }, {
      where: { user_id: record.user_id }, transaction
    });
    await record.update({ used: true }, { transaction });
    await AuthSession.update({ revoked_at: new Date() }, {
      where: { user_id: record.user_id, revoked_at: null }, transaction
    });
  });
};

exports.registerUser = async data => {
  const existingUser = await User.findOne({ where: { email: data.email } });
  if (existingUser) throw new Error("User already exists");
  const role = await Role.findByPk(data.role_id);
  if (!role || role.role_code === "ADMIN") throw new Error("Invalid or restricted role");

  const hashedPassword = await bcrypt.hash(data.password, 10);
  return sequelize.transaction(async transaction => {
    const user = await User.create({
      full_name: data.full_name, email: data.email, phone: data.phone,
      password_hash: hashedPassword, role_id: role.role_id,
      is_active: false, status: "PENDING"
    }, { transaction });

    await UserRoleAssignment.create({
      user_id: user.user_id, role_id: role.role_id,
      scope_type: "PROPERTY", property_id: data.property_id || null,
      status: "PENDING", request_reason: data.request_reason || null
    }, { transaction });
    return user;
  });
};

exports.loginUser = async data => {
  const user = await User.findOne({ where: { email: data.email } });
  if (!user || !(await bcrypt.compare(data.password, user.password_hash))) {
    throw new Error("Invalid email or password");
  }
  if (!user.is_active || user.status !== "ACTIVE") throw new Error("Account not approved");

  const assignments = await UserRoleAssignment.findAll({
    where: { user_id: user.user_id, status: "ACTIVE" },
    include: [{ model: Role, as: "role", attributes: ["role_id", "role_name", "role_code"] }],
    order: [["created_at", "ASC"]]
  });

  const selected = assignments.length === 1 ? assignments[0] : null;
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const session = await AuthSession.create({
    user_id: user.user_id,
    active_assignment_id: selected?.assignment_id || null,
    expires_at: expiresAt
  });

  const token = jwt.sign(
    { user_id: user.user_id, session_id: session.session_id },
    process.env.JWT_SECRET,
    { expiresIn: "1d" }
  );

  return {
    token,
    user: { user_id: user.user_id, full_name: user.full_name, email: user.email },
    active_context: selected ? {
      assignment_id: selected.assignment_id, role_code: selected.role.role_code,
      role_name: selected.role.role_name, scope_type: selected.scope_type,
      property_id: selected.property_id
    } : null,
    available_contexts: assignments.map(item => ({
      assignment_id: item.assignment_id, role_code: item.role.role_code,
      role_name: item.role.role_name, scope_type: item.scope_type,
      property_id: item.property_id
    }))
  };
};

exports.listContexts = async userId => {
  const assignments = await UserRoleAssignment.findAll({
    where: { user_id: userId, status: "ACTIVE" },
    include: [{ model: Role, as: "role", attributes: ["role_id", "role_name", "role_code"] }],
    order: [["created_at", "ASC"]]
  });
  return assignments.map(item => ({
    assignment_id: item.assignment_id, role_code: item.role.role_code,
    role_name: item.role.role_name, scope_type: item.scope_type,
    property_id: item.property_id
  }));
};
