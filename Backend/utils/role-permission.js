const ROLE = require("../src/config/roles");

const APPROVAL_RULES = Object.freeze({
  [ROLE.TENANT]: [ROLE.OWNER, ROLE.PROPERTY_MANAGER],
  [ROLE.PROPERTY_MANAGER]: [ROLE.OWNER, ROLE.ADMIN],
  [ROLE.OWNER]: [ROLE.ADMIN],
  [ROLE.ADMIN]: []
});

// Legacy compatibility helper only. New approval code must use the
// assignment-aware RoleAssignmentService and property-scoped context.
exports.canActOnUser = (actingUser, targetUser) => {
  if (!actingUser?.is_active || actingUser.status !== "ACTIVE") {
    throw new Error("Only active users can perform this action");
  }
  if (actingUser.user_id === targetUser.user_id) {
    throw new Error("Self action is not allowed");
  }

  const allowedRoles = APPROVAL_RULES[targetUser.role_id] || [];
  if (!allowedRoles.includes(Number(actingUser.role_id))) {
    throw new Error("You are not authorized to perform this action");
  }

  return true;
};

module.exports = { ROLE, APPROVAL_RULES, canActOnUser: exports.canActOnUser };
