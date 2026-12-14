module.exports = (sequelize, DataTypes) => {
  return sequelize.define(
    "Role",
    {
      role_id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true
      },
      role_name: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true
      },
      role_code: {
        type: DataTypes.STRING(60),
        allowNull: false,
        unique: true
      }
    },
    {
      tableName: "roles",
      timestamps: true,
      createdAt: "created_at",
      updatedAt: "updated_at",
      underscored: true
    }
  );
};
