const {
  AccountReviewLog, User, UserRoleAssignment, Role, Property, RoleAssignmentReviewLog, sequelize
} = require("../../models");

const APPROVALS = {
  TENANT: ["OWNER", "PROPERTY_MANAGER"],
  PROPERTY_MANAGER: ["OWNER", "ADMIN"],
  OWNER: ["ADMIN"],
  ADMIN: []
};

const ROLE_CODE_BY_ID = {
  1: "ADMIN",
  2: "TENANT",
  3: "PROPERTY_MANAGER",
  4: "OWNER"
};

exports.processApproval = async (actingUser, dto) => {
  const { target_user_id, action: decision, reason } = dto;
  if (!["APPROVED", "REJECTED"].includes(decision)) throw new Error("Invalid decision");

  return sequelize.transaction(async transaction => {
    const targetUser = await User.findByPk(target_user_id, {
      transaction,
      lock: transaction.LOCK.UPDATE
    });
    if (!targetUser) throw new Error("Target user not found");
    if (actingUser.user_id === target_user_id) throw new Error("Self approval is not allowed");
    if (!actingUser.is_active || actingUser.status !== "ACTIVE") {
      throw new Error("Only active users can approve or reject accounts");
    }
    if (targetUser.status !== "PENDING") throw new Error("This account has already been reviewed");

    const roleCode = ROLE_CODE_BY_ID[targetUser.role_id];
    const assignment = await UserRoleAssignment.findOne({
      where: { user_id: target_user_id, role_id: targetUser.role_id, status: "PENDING" },
      include: [{ model: Role, as: "role" }],
      order: [["created_at", "ASC"]],
      transaction,
      lock: transaction.LOCK.UPDATE
    });
    if (!roleCode || !assignment) throw new Error("Initial role assignment was not found");
    if (!assignment.property_id || assignment.scope_type !== "PROPERTY") {
      throw new Error("Link the initial role request to a verified property before approving the account");
    }

    const actorRole = actingUser.role_code || ROLE_CODE_BY_ID[actingUser.role_id];
    const globalAdmin = actorRole === "ADMIN" && actingUser.scope_type === "GLOBAL";
    const sameProperty = actingUser.property_id === assignment.property_id;
    if (!(globalAdmin || (sameProperty && APPROVALS[roleCode]?.includes(actorRole)))) {
      throw new Error("You are not authorized to review this account for the requested property");
    }

    if (roleCode === "OWNER") {
      const property = await Property.findByPk(assignment.property_id, { transaction });
      if (!property || property.owner_id !== target_user_id) {
        throw new Error("OWNER request must match the property's registered owner");
      }
    }

    const reviewLog = await AccountReviewLog.create({
      target_user_id,
      reviewed_by: actingUser.user_id,
      decision,
      reason
    }, { transaction });

    await targetUser.update({
      status: decision === "APPROVED" ? "ACTIVE" : "REJECTED",
      is_active: decision === "APPROVED"
    }, { transaction });

    await assignment.update({
      status: decision === "APPROVED" ? "ACTIVE" : "REJECTED",
      approved_by: actingUser.user_id,
      approved_at: decision === "APPROVED" ? new Date() : null
    }, { transaction });

    await RoleAssignmentReviewLog.create({
      assignment_id: assignment.assignment_id,
      reviewed_by: actingUser.user_id,
      decision,
      reason: reason || null
    }, { transaction });

    return {
      review_id: reviewLog.review_id,
      target_user_id: targetUser.user_id,
      assignment_id: assignment.assignment_id,
      decision,
      reviewed_by: actingUser.user_id
    };
  });
};
