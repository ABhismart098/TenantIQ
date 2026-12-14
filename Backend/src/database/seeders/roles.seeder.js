"use strict";

module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.query(`
      INSERT INTO roles (role_id, role_name, role_code, created_at, updated_at)
      VALUES
        (1, 'ADMIN', 'ADMIN', NOW(), NOW()),
        (2, 'TENANT', 'TENANT', NOW(), NOW()),
        (3, 'PROPERTY_MANAGER', 'PROPERTY_MANAGER', NOW(), NOW()),
        (4, 'OWNER', 'OWNER', NOW(), NOW())
      ON CONFLICT (role_id) DO UPDATE SET
        role_name = EXCLUDED.role_name,
        role_code = EXCLUDED.role_code,
        updated_at = NOW();
    `);
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete("roles", {
      role_id: [1, 2, 3, 4]
    });
  }
};
