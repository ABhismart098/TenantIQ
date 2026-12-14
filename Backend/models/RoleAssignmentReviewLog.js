module.exports = (sequelize, DataTypes) => sequelize.define(
  "RoleAssignmentReviewLog",
  {
    review_id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    assignment_id: {
      type: DataTypes.UUID,
      allowNull: false
    },
    reviewed_by: {
      type: DataTypes.UUID,
      allowNull: false
    },
    decision: {
      type: DataTypes.STRING(20),
      allowNull: false,
      validate: { isIn: [["APPROVED", "REJECTED", "REVOKED"]] }
    },
    reason: DataTypes.TEXT
  },
  {
    tableName: "role_assignment_review_logs",
    timestamps: true,
    createdAt: "created_at",
    updatedAt: false,
    underscored: true
  }
);
