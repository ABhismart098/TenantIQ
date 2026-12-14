module.exports = (sequelize, DataTypes) => sequelize.define(
  "AuthSession",
  {
    session_id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    user_id: {
      type: DataTypes.UUID,
      allowNull: false
    },
    active_assignment_id: {
      type: DataTypes.UUID,
      allowNull: true
    },
    expires_at: {
      type: DataTypes.DATE,
      allowNull: false
    },
    revoked_at: DataTypes.DATE
  },
  {
    tableName: "auth_sessions",
    timestamps: true,
    createdAt: "created_at",
    updatedAt: false,
    underscored: true
  }
);
