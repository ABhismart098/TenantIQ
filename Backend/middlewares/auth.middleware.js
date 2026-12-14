const jwt = require("jsonwebtoken");
const {
  User,
  AuthSession,
  UserRoleAssignment,
  Role,
  Permission
} = require("../models");

module.exports = async (req, res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    return res.status(401).json({ success: false, message: "Authorization token missing" });
  }

  try {
    const decoded = jwt.verify(header.slice(7), process.env.JWT_SECRET);
    if (!decoded.session_id || !decoded.user_id) {
      return res.status(401).json({
        success: false,
        code: "LEGACY_TOKEN",
        message: "Please sign in again to establish a secure session"
      });
    }

    const session = await AuthSession.findOne({
      where: {
        session_id: decoded.session_id,
        user_id: decoded.user_id,
        revoked_at: null
      },
      include: [
        { model: User, as: "user" },
        {
          model: UserRoleAssignment,
          as: "activeAssignment",
          include: [{
            model: Role,
            as: "role",
            include: [{ model: Permission, as: "permissions" }]
          }]
        }
      ]
    });

    if (!session || session.expires_at <= new Date()) {
      return res.status(401).json({ success: false, message: "Session expired or revoked" });
    }

    const user = session.user;
    if (!user || user.status !== "ACTIVE" || !user.is_active) {
      return res.status(403).json({ success: false, message: "Your account is not active" });
    }

    const assignment = session.activeAssignment;
    if (assignment) {
      if (
        assignment.user_id !== user.user_id ||
        assignment.status !== "ACTIVE" ||
        (assignment.scope_type === "GLOBAL" && assignment.property_id !== null) ||
        (assignment.scope_type === "PROPERTY" && !assignment.property_id)
      ) {
        return res.status(403).json({ success: false, message: "Active role context is invalid" });
      }
    }

    req.user = {
      user_id: user.user_id,
      full_name: user.full_name,
      email: user.email,
      is_active: user.is_active,
      status: user.status,
      session_id: session.session_id,
      assignment_id: assignment?.assignment_id || null,
      role_id: assignment?.role_id || null,
      role_code: assignment?.role?.role_code || null,
      role_name: assignment?.role?.role_name || null,
      scope_type: assignment?.scope_type || null,
      property_id: assignment?.property_id || null,
      permissions: assignment?.role?.permissions?.map(item => item.permission_code) || []
    };

    req.context = assignment ? {
      assignment_id: assignment.assignment_id,
      role_id: assignment.role_id,
      role_code: assignment.role.role_code,
      role_name: assignment.role.role_name,
      scope_type: assignment.scope_type,
      property_id: assignment.property_id,
      permissions: req.user.permissions
    } : null;

    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: error.name === "TokenExpiredError" ? "Token expired, login again" : "Invalid or expired token"
    });
  }
};
