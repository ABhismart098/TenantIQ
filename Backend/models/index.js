const { Sequelize, DataTypes } = require("sequelize");
const sequelize = require("../src/config/db");

/* Models */
const Role = require("./Role")(sequelize, DataTypes);
const User = require("./User")(sequelize, DataTypes);
const PasswordResetToken = require("./passwordResetToken.model")(sequelize, DataTypes);
const Property = require("./Property")(sequelize, DataTypes);
const Floor = require("./Floor")(sequelize, DataTypes);
const Room = require("./Room")(sequelize, DataTypes);
const Bed = require("./Bed")(sequelize, DataTypes);
const Complaint = require("./Complaint")(sequelize, DataTypes);
const ComplaintHistory = require("./complaintHistory.model")(sequelize, DataTypes);
const Comment = require("./comment.model")(sequelize, DataTypes);
const AccountReviewLog = require("./approval.model")(sequelize, DataTypes);
const UserStatusLog = require("./userStatusLog.model")(sequelize, DataTypes);
const Notification = require("./notification.model")(sequelize, DataTypes);
const NotificationLog = require("./NotificationLog.model")(sequelize, DataTypes);

/* RBAC models */
const Permission = require("./Permission")(sequelize, DataTypes);
const RolePermission = require("./RolePermission")(sequelize, DataTypes);
const UserRoleAssignment = require("./UserRoleAssignment")(sequelize, DataTypes);
const AuthSession = require("./AuthSession")(sequelize, DataTypes);
const RoleAssignmentReviewLog = require("./RoleAssignmentReviewLog")(sequelize, DataTypes);

/* Legacy role association retained temporarily for old read-only code.
   Authorization is moved to UserRoleAssignment and must not use User.role_id. */
Role.hasMany(User, { foreignKey: "role_id", as: "legacyUsers" });
User.belongsTo(Role, { foreignKey: "role_id", as: "legacyRole" });

User.belongsToMany(Role, {
  through: UserRoleAssignment,
  foreignKey: "user_id",
  otherKey: "role_id",
  as: "roles"
});
Role.belongsToMany(User, {
  through: UserRoleAssignment,
  foreignKey: "role_id",
  otherKey: "user_id",
  as: "users"
});

User.hasMany(UserRoleAssignment, { foreignKey: "user_id", as: "roleAssignments" });
UserRoleAssignment.belongsTo(User, { foreignKey: "user_id", as: "user" });
Role.hasMany(UserRoleAssignment, { foreignKey: "role_id", as: "assignments" });
UserRoleAssignment.belongsTo(Role, { foreignKey: "role_id", as: "role" });

Property.hasMany(UserRoleAssignment, { foreignKey: "property_id", as: "roleAssignments" });
UserRoleAssignment.belongsTo(Property, { foreignKey: "property_id", as: "property" });

Role.belongsToMany(Permission, {
  through: RolePermission,
  foreignKey: "role_id",
  otherKey: "permission_id",
  as: "permissions"
});
Permission.belongsToMany(Role, {
  through: RolePermission,
  foreignKey: "permission_id",
  otherKey: "role_id",
  as: "roles"
});

User.hasMany(AuthSession, { foreignKey: "user_id", as: "sessions" });
AuthSession.belongsTo(User, { foreignKey: "user_id", as: "user" });
AuthSession.belongsTo(UserRoleAssignment, {
  foreignKey: "active_assignment_id",
  as: "activeAssignment"
});

UserRoleAssignment.hasMany(RoleAssignmentReviewLog, {
  foreignKey: "assignment_id",
  as: "reviewLogs"
});
RoleAssignmentReviewLog.belongsTo(UserRoleAssignment, {
  foreignKey: "assignment_id",
  as: "assignment"
});
RoleAssignmentReviewLog.belongsTo(User, {
  foreignKey: "reviewed_by",
  as: "reviewer"
});

/* Existing domain associations */
User.hasMany(Property, { foreignKey: "owner_id" });
Property.belongsTo(User, { foreignKey: "owner_id" });

Property.hasMany(Floor, { foreignKey: "property_id" });
Floor.belongsTo(Property, { foreignKey: "property_id" });
Floor.hasMany(Room, { foreignKey: "floor_id" });
Room.belongsTo(Floor, { foreignKey: "floor_id" });
Room.hasMany(Bed, { foreignKey: "room_id" });
Bed.belongsTo(Room, { foreignKey: "room_id" });

User.hasMany(Complaint, { foreignKey: "tenant_id" });
Complaint.belongsTo(User, { foreignKey: "tenant_id" });
Property.hasMany(Complaint, { foreignKey: "property_id" });
Complaint.belongsTo(Property, { foreignKey: "property_id" });
Complaint.hasMany(ComplaintHistory, { foreignKey: "complaint_id" });
ComplaintHistory.belongsTo(Complaint, { foreignKey: "complaint_id" });
Complaint.hasMany(Comment, { foreignKey: "complaint_id" });
Comment.belongsTo(Complaint, { foreignKey: "complaint_id" });
User.hasMany(Comment, { foreignKey: "user_id" });
Comment.belongsTo(User, { foreignKey: "user_id" });

User.hasMany(AccountReviewLog, { foreignKey: "target_user_id", as: "receivedReviews" });
User.hasMany(AccountReviewLog, { foreignKey: "reviewed_by", as: "performedReviews" });
AccountReviewLog.belongsTo(User, { foreignKey: "target_user_id", as: "targetUser" });
AccountReviewLog.belongsTo(User, { foreignKey: "reviewed_by", as: "reviewer" });

User.hasMany(UserStatusLog, { foreignKey: "target_user_id", as: "statusChanges" });
UserStatusLog.belongsTo(User, { foreignKey: "target_user_id", as: "targetUser" });
UserStatusLog.belongsTo(User, { foreignKey: "performed_by", as: "performedBy" });

User.hasMany(Notification, { foreignKey: "user_id" });
Notification.belongsTo(User, { foreignKey: "user_id" });
User.hasMany(NotificationLog, { foreignKey: "user_id" });
NotificationLog.belongsTo(User, { foreignKey: "user_id" });

User.hasMany(PasswordResetToken, { foreignKey: "user_id" });
PasswordResetToken.belongsTo(User, { foreignKey: "user_id" });

module.exports = {
  sequelize, Sequelize, Role, User, PasswordResetToken,
  Property, Floor, Room, Bed, Complaint, ComplaintHistory, Comment,
  AccountReviewLog, UserStatusLog, Notification, NotificationLog,
  Permission, RolePermission, UserRoleAssignment, AuthSession,
  RoleAssignmentReviewLog
};
