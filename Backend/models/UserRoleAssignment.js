module.exports = (sequelize, DataTypes) => sequelize.define(
  "UserRoleAssignment",
  {
    assignment_id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    user_id: {
      type: DataTypes.UUID,
      allowNull: false
    },
    role_id: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    scope_type: {
      type: DataTypes.STRING(20),
      allowNull: false,
      validate: { isIn: [["GLOBAL", "PROPERTY"]] }
    },
    property_id: {
      type: DataTypes.UUID,
      allowNull: true
    },
    status: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: "PENDING",
      validate: { isIn: [["PENDING", "ACTIVE", "REJECTED", "REVOKED"]] }
    },
    assigned_by: DataTypes.UUID,
    approved_by: DataTypes.UUID,
    request_reason: DataTypes.TEXT,
    approved_at: DataTypes.DATE
  },
  {
    tableName: "user_role_assignments",
    timestamps: true,
    underscored: true
  }
);
