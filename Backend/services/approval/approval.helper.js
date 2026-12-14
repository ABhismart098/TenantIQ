const { Op } = require("sequelize");
const { UserRoleAssignment, User, Role } = require("../../models");

exports.getPendingApprovals = async actingUser => {
  if (!actingUser?.is_active || actingUser.status !== "ACTIVE") {
    throw new Error("Inactive users cannot view pending approvals");
  }

  let allowedRoles = [];
  if (actingUser.role_code === "ADMIN" && actingUser.scope_type === "GLOBAL") {
    allowedRoles = ["TENANT", "PROPERTY_MANAGER", "OWNER"];
  } else if (actingUser.role_code === "OWNER") {
    allowedRoles = ["TENANT", "PROPERTY_MANAGER"];
  } else if (actingUser.role_code === "PROPERTY_MANAGER") {
    allowedRoles = ["TENANT"];
  } else {
    return [];
  }

  const where = { status: "PENDING", property_id: { [Op.ne]: null } };
  if (!(actingUser.role_code === "ADMIN" && actingUser.scope_type === "GLOBAL")) {
    where.property_id = actingUser.property_id;
  }

  return UserRoleAssignment.findAll({
    where,
    include: [
      { model: User, as: "user", where: { status: "PENDING" }, attributes: ["user_id", "full_name", "email", "created_at"] },
      { model: Role, as: "role", where: { role_code: { [Op.in]: allowedRoles } }, attributes: ["role_code", "role_name"] }
    ],
    order: [["created_at", "ASC"]]
  });
};
