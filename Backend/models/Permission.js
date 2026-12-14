module.exports = (sequelize, DataTypes) => sequelize.define(
  "Permission",
  {
    permission_id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true
    },
    permission_code: {
      type: DataTypes.STRING(120),
      allowNull: false,
      unique: true
    },
    module: {
      type: DataTypes.STRING(60),
      allowNull: false
    },
    description: DataTypes.TEXT
  },
  {
    tableName: "permissions",
    timestamps: false,
    underscored: true
  }
);
