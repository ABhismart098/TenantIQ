const { Op } = require("sequelize");
const {
  sequelize, User, Role, Property, UserRoleAssignment,
  AuthSession, RoleAssignmentReviewLog
} = require("../../models");

const APPROVERS = {
  TENANT: ["OWNER", "PROPERTY_MANAGER"],
  PROPERTY_MANAGER: ["OWNER", "ADMIN"],
  OWNER: ["ADMIN"],
  ADMIN: []
};

const contextDTO = assignment => ({
  assignment_id: assignment.assignment_id,
  role_id: assignment.role_id,
  role_code: assignment.role?.role_code,
  role_name: assignment.role?.role_name,
  scope_type: assignment.scope_type,
  property_id: assignment.property_id,
  status: assignment.status
});

exports.listMyAssignments = async userId => {
  const rows = await UserRoleAssignment.findAll({
    where: { user_id: userId },
    include: [{ model: Role, as: "role", attributes: ["role_id", "role_name", "role_code"] }],
    order: [["created_at", "ASC"]]
  });
  return rows.map(contextDTO);
};

exports.requestAssignment = async (userId, input) => {
  const user = await User.findByPk(userId);
  if (!user || user.status !== "ACTIVE" || !user.is_active) {
    throw new Error("Only active users can request additional roles");
  }

  const role = await Role.findOne({ where: { role_code: input.role_code } });
  if (!role || role.role_code === "ADMIN") throw new Error("This role cannot be self-requested");
  if (!input.property_id) throw new Error("A property is required for this role");

  const property = await Property.findByPk(input.property_id);
  if (!property) throw new Error("Property not found");
  if (role.role_code === "OWNER" && property.owner_id !== userId) {
    throw new Error("You can request OWNER only for a property that you own");
  }

  const duplicate = await UserRoleAssignment.findOne({
    where: {
      user_id: userId,
      role_id: role.role_id,
      property_id: input.property_id,
      status: { [Op.in]: ["PENDING", "ACTIVE"] }
    }
  });
  if (duplicate) throw new Error("An active or pending assignment already exists");

  // Reuse the conservative legacy placeholder created by the migration.
  const unmapped = await UserRoleAssignment.findOne({
    where: {
      user_id: userId,
      role_id: role.role_id,
      property_id: null,
      scope_type: "PROPERTY",
      status: "PENDING"
    }
  });

  const assignment = unmapped
    ? await unmapped.update({
        property_id: input.property_id,
        request_reason: input.reason || unmapped.request_reason
      })
    : await UserRoleAssignment.create({
        user_id: userId,
        role_id: role.role_id,
        scope_type: "PROPERTY",
        property_id: input.property_id,
        status: "PENDING",
        request_reason: input.reason || null
      });

  const hydrated = await UserRoleAssignment.findByPk(assignment.assignment_id, {
    include: [{ model: Role, as: "role" }]
  });
  return contextDTO(hydrated);
};

exports.switchContext = async (userId, sessionId, assignmentId) => {
  return sequelize.transaction(async transaction => {
    const session = await AuthSession.findOne({
      where: { session_id: sessionId, user_id: userId, revoked_at: null },
      transaction,
      lock: transaction.LOCK.UPDATE
    });
    if (!session || session.expires_at <= new Date()) throw new Error("Session is invalid or expired");

    const assignment = await UserRoleAssignment.findOne({
      where: { assignment_id: assignmentId, user_id: userId, status: "ACTIVE" },
      include: [{ model: Role, as: "role" }],
      transaction
    });
    if (!assignment) throw new Error("Role assignment is not active or does not belong to you");
    if (
      (assignment.scope_type === "GLOBAL" && assignment.property_id !== null) ||
      (assignment.scope_type === "PROPERTY" && !assignment.property_id)
    ) throw new Error("Role assignment has an invalid scope");

    await session.update({ active_assignment_id: assignment.assignment_id }, { transaction });
    return contextDTO(assignment);
  });
};

exports.listPendingApprovals = async actor => {
  const actorUser = await User.findByPk(actor.user_id);
  if (!actorUser || actorUser.status !== "ACTIVE" || !actorUser.is_active) {
    throw new Error("Only active users can review role requests");
  }

  if (actor.role_code === "ADMIN" && actor.scope_type === "GLOBAL") {
    return UserRoleAssignment.findAll({
      where: { status: "PENDING", property_id: { [Op.ne]: null } },
      include: [
        { model: User, as: "user", attributes: ["user_id", "full_name", "email"] },
        { model: Role, as: "role", attributes: ["role_code", "role_name"] }
      ],
      order: [["created_at", "ASC"]]
    });
  }

  if (!actor.property_id || !["OWNER", "PROPERTY_MANAGER"].includes(actor.role_code)) {
    throw new Error("Select an eligible property role to review requests");
  }

  const eligibleRoles = actor.role_code === "OWNER" ? ["TENANT", "PROPERTY_MANAGER"] : ["TENANT"];
  return UserRoleAssignment.findAll({
    where: { status: "PENDING", property_id: actor.property_id },
    include: [
      { model: User, as: "user", attributes: ["user_id", "full_name", "email"] },
      { model: Role, as: "role", where: { role_code: { [Op.in]: eligibleRoles } }, attributes: ["role_code", "role_name"] }
    ],
    order: [["created_at", "ASC"]]
  });
};

exports.reviewAssignment = async (actor, assignmentId, decision, reason) => {
  if (!["APPROVED", "REJECTED"].includes(decision)) throw new Error("Decision must be APPROVED or REJECTED");

  return sequelize.transaction(async transaction => {
    const actorUser = await User.findByPk(actor.user_id, { transaction });
    const assignment = await UserRoleAssignment.findByPk(assignmentId, {
      include: [{ model: Role, as: "role" }],
      transaction,
      lock: transaction.LOCK.UPDATE
    });

    if (!actorUser || actorUser.status !== "ACTIVE" || !actorUser.is_active) {
      throw new Error("Only active users can approve or reject role assignments");
    }
    if (!assignment || assignment.status !== "PENDING") throw new Error("Pending role assignment not found");
    if (assignment.user_id === actor.user_id) throw new Error("Self-approval is not allowed");
    if (assignment.scope_type !== "PROPERTY" || !assignment.property_id) {
      throw new Error("Role assignment must have a verified property scope");
    }

    const targetRole = assignment.role.role_code;
    const actorRole = actor.role_code;
    const isGlobalAdmin = actorRole === "ADMIN" && actor.scope_type === "GLOBAL";
    const sameProperty = actor.property_id && actor.property_id === assignment.property_id;
    if (!(isGlobalAdmin || (sameProperty && APPROVERS[targetRole]?.includes(actorRole)))) {
      throw new Error("You are not authorized to review this role assignment");
    }

    if (targetRole === "OWNER") {
      const property = await Property.findByPk(assignment.property_id, { transaction });
      if (!property || property.owner_id !== assignment.user_id) {
        throw new Error("OWNER assignment must match the property's registered owner");
      }
    }

    await assignment.update({
      status: decision === "APPROVED" ? "ACTIVE" : "REJECTED",
      approved_by: actor.user_id,
      approved_at: decision === "APPROVED" ? new Date() : null
    }, { transaction });

    const review = await RoleAssignmentReviewLog.create({
      assignment_id: assignment.assignment_id,
      reviewed_by: actor.user_id,
      decision,
      reason: reason || null
    }, { transaction });

    return { assignment_id: assignment.assignment_id, status: assignment.status, review_id: review.review_id };
  });
};
