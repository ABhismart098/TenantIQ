"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    const { sequelize } = queryInterface;

    // Stable role identifiers. Keep the existing IDs for backward compatibility.
    await queryInterface.addColumn("roles", "role_code", {
      type: Sequelize.STRING(60),
      allowNull: true
    });

    await sequelize.query(`
      UPDATE roles
      SET role_code = CASE role_id
        WHEN 1 THEN 'ADMIN'
        WHEN 2 THEN 'TENANT'
        WHEN 3 THEN 'PROPERTY_MANAGER'
        WHEN 4 THEN 'OWNER'
        ELSE UPPER(REPLACE(role_name, ' ', '_'))
      END
      WHERE role_code IS NULL;

      INSERT INTO roles (role_id, role_name, role_code, created_at, updated_at)
      VALUES
        (1, 'ADMIN', 'ADMIN', NOW(), NOW()),
        (2, 'TENANT', 'TENANT', NOW(), NOW()),
        (3, 'PROPERTY_MANAGER', 'PROPERTY_MANAGER', NOW(), NOW()),
        (4, 'OWNER', 'OWNER', NOW(), NOW())
      ON CONFLICT (role_id) DO UPDATE
      SET role_name = EXCLUDED.role_name,
          role_code = EXCLUDED.role_code,
          updated_at = NOW();
    `);

    await queryInterface.changeColumn("roles", "role_code", {
      type: Sequelize.STRING(60),
      allowNull: false
    });
    await queryInterface.addIndex("roles", ["role_code"], {
      unique: true,
      name: "uq_roles_role_code"
    });

    await queryInterface.createTable("permissions", {
      permission_id: {
        type: Sequelize.INTEGER,
        autoIncrement: true,
        primaryKey: true
      },
      permission_code: {
        type: Sequelize.STRING(120),
        allowNull: false,
        unique: true
      },
      module: {
        type: Sequelize.STRING(60),
        allowNull: false
      },
      description: Sequelize.TEXT,
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.NOW
      }
    });

    await queryInterface.createTable("role_permissions", {
      role_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        primaryKey: true,
        references: { model: "roles", key: "role_id" },
        onUpdate: "CASCADE",
        onDelete: "RESTRICT"
      },
      permission_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        primaryKey: true,
        references: { model: "permissions", key: "permission_id" },
        onUpdate: "CASCADE",
        onDelete: "RESTRICT"
      }
    });

    await queryInterface.createTable("user_role_assignments", {
      assignment_id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.literal("gen_random_uuid()"),
        primaryKey: true
      },
      user_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: "users", key: "user_id" },
        onUpdate: "CASCADE",
        onDelete: "RESTRICT"
      },
      role_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: "roles", key: "role_id" },
        onUpdate: "CASCADE",
        onDelete: "RESTRICT"
      },
      scope_type: {
        type: Sequelize.STRING(20),
        allowNull: false
      },
      property_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: { model: "properties", key: "property_id" },
        onUpdate: "CASCADE",
        onDelete: "RESTRICT"
      },
      status: {
        type: Sequelize.STRING(20),
        allowNull: false,
        defaultValue: "PENDING"
      },
      assigned_by: {
        type: Sequelize.UUID,
        allowNull: true,
        references: { model: "users", key: "user_id" },
        onUpdate: "CASCADE",
        onDelete: "SET NULL"
      },
      approved_by: {
        type: Sequelize.UUID,
        allowNull: true,
        references: { model: "users", key: "user_id" },
        onUpdate: "CASCADE",
        onDelete: "SET NULL"
      },
      request_reason: Sequelize.TEXT,
      approved_at: Sequelize.DATE,
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.NOW
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.NOW
      }
    });

    await sequelize.query(`
      ALTER TABLE user_role_assignments
      ADD CONSTRAINT ck_user_role_assignment_scope
      CHECK (
        (scope_type = 'GLOBAL' AND property_id IS NULL)
        OR
        (scope_type = 'PROPERTY' AND (property_id IS NOT NULL OR status = 'PENDING'))
      );

      ALTER TABLE user_role_assignments
      ADD CONSTRAINT ck_user_role_assignment_status
      CHECK (status IN ('PENDING', 'ACTIVE', 'REJECTED', 'REVOKED'));

      CREATE UNIQUE INDEX uq_user_global_role_active_pending
      ON user_role_assignments(user_id, role_id)
      WHERE scope_type = 'GLOBAL' AND status IN ('PENDING', 'ACTIVE');

      CREATE UNIQUE INDEX uq_user_property_role_active_pending
      ON user_role_assignments(user_id, role_id, property_id)
      WHERE scope_type = 'PROPERTY'
        AND property_id IS NOT NULL
        AND status IN ('PENDING', 'ACTIVE');

      CREATE UNIQUE INDEX uq_user_unmapped_property_role_pending
      ON user_role_assignments(user_id, role_id)
      WHERE scope_type = 'PROPERTY'
        AND property_id IS NULL
        AND status = 'PENDING';

      CREATE INDEX idx_user_role_assignments_user_status
      ON user_role_assignments(user_id, status);

      CREATE INDEX idx_user_role_assignments_property_status
      ON user_role_assignments(property_id, status);
    `);

    await queryInterface.createTable("auth_sessions", {
      session_id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.literal("gen_random_uuid()"),
        primaryKey: true
      },
      user_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: "users", key: "user_id" },
        onUpdate: "CASCADE",
        onDelete: "CASCADE"
      },
      active_assignment_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: { model: "user_role_assignments", key: "assignment_id" },
        onUpdate: "CASCADE",
        onDelete: "SET NULL"
      },
      expires_at: {
        type: Sequelize.DATE,
        allowNull: false
      },
      revoked_at: Sequelize.DATE,
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.NOW
      }
    });

    await queryInterface.createTable("role_assignment_review_logs", {
      review_id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.literal("gen_random_uuid()"),
        primaryKey: true
      },
      assignment_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: "user_role_assignments", key: "assignment_id" },
        onUpdate: "CASCADE",
        onDelete: "RESTRICT"
      },
      reviewed_by: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: "users", key: "user_id" },
        onUpdate: "CASCADE",
        onDelete: "RESTRICT"
      },
      decision: {
        type: Sequelize.STRING(20),
        allowNull: false
      },
      reason: Sequelize.TEXT,
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.NOW
      }
    });

    await sequelize.query(`
      INSERT INTO permissions (permission_code, module, description) VALUES
        ('user.approve', 'users', 'Approve eligible role assignments'),
        ('role.assign', 'roles', 'Assign roles through the approval workflow'),
        ('property.create', 'properties', 'Create properties'),
        ('property.view', 'properties', 'View permitted properties'),
        ('property.update', 'properties', 'Update permitted properties'),
        ('complaint.create', 'complaints', 'Create complaints'),
        ('complaint.view', 'complaints', 'View permitted complaints'),
        ('complaint.escalate', 'complaints', 'Escalate complaints'),
        ('payment.create', 'payments', 'Create payment records or requests'),
        ('payment.verify', 'payments', 'Verify permitted payments'),
        ('report.view', 'reports', 'View permitted reports'),
        ('report.export', 'reports', 'Export permitted reports')
      ON CONFLICT (permission_code) DO NOTHING;

      INSERT INTO role_permissions (role_id, permission_id)
      SELECT r.role_id, p.permission_id
      FROM roles r CROSS JOIN permissions p
      WHERE r.role_code = 'ADMIN'
      ON CONFLICT DO NOTHING;

      INSERT INTO role_permissions (role_id, permission_id)
      SELECT r.role_id, p.permission_id
      FROM roles r CROSS JOIN permissions p
      WHERE r.role_code = 'OWNER'
        AND p.permission_code IN (
          'property.create', 'property.view', 'property.update',
          'complaint.create', 'complaint.view', 'complaint.escalate',
          'payment.create', 'payment.verify', 'report.view', 'report.export'
        )
      ON CONFLICT DO NOTHING;

      INSERT INTO role_permissions (role_id, permission_id)
      SELECT r.role_id, p.permission_id
      FROM roles r CROSS JOIN permissions p
      WHERE r.role_code = 'PROPERTY_MANAGER'
        AND p.permission_code IN (
          'property.view', 'complaint.create', 'complaint.view',
          'complaint.escalate', 'payment.create', 'payment.verify',
          'report.view', 'report.export'
        )
      ON CONFLICT DO NOTHING;

      INSERT INTO role_permissions (role_id, permission_id)
      SELECT r.role_id, p.permission_id
      FROM roles r CROSS JOIN permissions p
      WHERE r.role_code = 'TENANT'
        AND p.permission_code IN (
          'complaint.create', 'complaint.view', 'payment.create', 'report.view'
        )
      ON CONFLICT DO NOTHING;
    `);

    // Conservative legacy backfill:
    // ADMIN is global; OWNER is mapped through properties.owner_id.
    // TENANT/PROPERTY_MANAGER remain pending and unmapped until their property
    // relationship is verified. This avoids granting cross-property access.
    await sequelize.query(`
      INSERT INTO user_role_assignments
        (user_id, role_id, scope_type, property_id, status, created_at, updated_at)
      SELECT u.user_id, r.role_id, 'GLOBAL', NULL,
        CASE WHEN u.status = 'ACTIVE' AND u.is_active = TRUE THEN 'ACTIVE' ELSE 'PENDING' END,
        NOW(), NOW()
      FROM users u
      JOIN roles r ON r.role_id = u.role_id
      WHERE r.role_code = 'ADMIN'
        AND NOT EXISTS (
          SELECT 1 FROM user_role_assignments a
          WHERE a.user_id = u.user_id AND a.role_id = r.role_id
            AND a.scope_type = 'GLOBAL'
        );

      INSERT INTO user_role_assignments
        (user_id, role_id, scope_type, property_id, status, created_at, updated_at)
      SELECT u.user_id, r.role_id, 'PROPERTY', p.property_id,
        CASE WHEN u.status = 'ACTIVE' AND u.is_active = TRUE THEN 'ACTIVE' ELSE 'PENDING' END,
        NOW(), NOW()
      FROM users u
      JOIN roles r ON r.role_id = u.role_id AND r.role_code = 'OWNER'
      JOIN properties p ON p.owner_id = u.user_id
      WHERE NOT EXISTS (
        SELECT 1 FROM user_role_assignments a
        WHERE a.user_id = u.user_id AND a.role_id = r.role_id
          AND a.property_id = p.property_id
      );

      INSERT INTO user_role_assignments
        (user_id, role_id, scope_type, property_id, status, created_at, updated_at)
      SELECT u.user_id, r.role_id, 'PROPERTY', NULL, 'PENDING', NOW(), NOW()
      FROM users u
      JOIN roles r ON r.role_id = u.role_id
      WHERE r.role_code IN ('TENANT', 'PROPERTY_MANAGER')
        AND NOT EXISTS (
          SELECT 1 FROM user_role_assignments a
          WHERE a.user_id = u.user_id AND a.role_id = r.role_id
        );
    `);
  },

  async down(queryInterface) {
    const { sequelize } = queryInterface;
    await queryInterface.dropTable("role_assignment_review_logs");
    await queryInterface.dropTable("auth_sessions");
    await queryInterface.dropTable("user_role_assignments");
    await queryInterface.dropTable("role_permissions");
    await queryInterface.dropTable("permissions");
    await queryInterface.removeIndex("roles", "uq_roles_role_code");
    await queryInterface.removeColumn("roles", "role_code");
  }
};
