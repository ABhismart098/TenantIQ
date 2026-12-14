const roleAssignmentService = require("./RoleAssignmentService");

exports.switchContext = (userId, sessionId, assignmentId) =>
  roleAssignmentService.switchContext(userId, sessionId, assignmentId);
