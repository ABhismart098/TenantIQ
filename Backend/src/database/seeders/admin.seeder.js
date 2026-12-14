"use strict";

const bcrypt = require("bcryptjs");

module.exports = {
  async up(queryInterface) {
    const { ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME = "TenantIQ Admin" } = process.env;
    if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
      console.log("Skipping admin bootstrap: ADMIN_EMAIL and ADMIN_PASSWORD are not set.");
      return;
    }

    const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 10);
    await queryInterface.sequelize.query(
      `INSERT INTO users
        (user_id, full_name, email, password_hash, role_id, status, is_active, created_at, updated_at)
       VALUES (gen_random_uuid(), :fullName, :email, :passwordHash, 1, 'ACTIVE', true, NOW(), NOW())
       ON CONFLICT (email) DO UPDATE SET
         full_name = EXCLUDED.full_name,
         password_hash = EXCLUDED.password_hash,
         role_id = 1,
         status = 'ACTIVE',
         is_active = true,
         updated_at = NOW();`,
      {
        replacements: {
          fullName: ADMIN_NAME,
          email: ADMIN_EMAIL.toLowerCase(),
          passwordHash
        }
      }
    );

    await queryInterface.sequelize.query(
      `INSERT INTO user_role_assignments
        (user_id, role_id, scope_type, property_id, status, created_at, updated_at)
       SELECT user_id, 1, 'GLOBAL', NULL, 'ACTIVE', NOW(), NOW()
       FROM users WHERE email = :email
       AND NOT EXISTS (
         SELECT 1 FROM user_role_assignments a
         WHERE a.user_id = users.user_id AND a.role_id = 1 AND a.scope_type = 'GLOBAL'
       );`,
      { replacements: { email: ADMIN_EMAIL.toLowerCase() } }
    );
  },

  async down(queryInterface) {
    if (process.env.ADMIN_EMAIL) {
      await queryInterface.bulkDelete("users", {
        email: process.env.ADMIN_EMAIL.toLowerCase()
      });
    }
  }
};
