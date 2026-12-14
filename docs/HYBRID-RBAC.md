# TenantIQ Hybrid RBAC

## Model

TenantIQ uses hybrid role assignments:

- `ADMIN` is global (`scope_type = GLOBAL`, `property_id = NULL`).
- `OWNER`, `PROPERTY_MANAGER`, and `TENANT` are property-scoped.
- A user may hold multiple active role assignments.
- A login session selects one active assignment as its current context.
- Every protected business operation must enforce both permission and property scope.

The old `users.role_id` column is retained temporarily for migration compatibility.
It is not an authorization source. New code must use `user_role_assignments`.

## Approval rules

- TENANT: active OWNER or PROPERTY_MANAGER for the same property; global ADMIN.
- PROPERTY_MANAGER: active OWNER for the same property; global ADMIN.
- OWNER: global ADMIN only.
- ADMIN: provisioned by a trusted bootstrap process; never self-requested.

Only active accounts can approve. Self-approval is prohibited. Every decision is written
to `role_assignment_review_logs`.

## APIs

- `POST /api/auth/login`: creates a server-side session and returns active contexts.
- `POST /api/auth/switch-context`: accepts `{ "assignment_id": "..." }`.
- `GET /api/role-assignments/mine`: lists the signed-in user's assignments.
- `POST /api/role-assignments/request`: requests a property role using
  `{ "role_code": "TENANT|OWNER|PROPERTY_MANAGER", "property_id": "...", "reason": "..." }`.
- `GET /api/role-assignments/pending`: lists requests approvable in the active context.
- `POST /api/role-assignments/:assignmentId/approve`.
- `POST /api/role-assignments/:assignmentId/reject`.

## Legacy data migration

The migration preserves existing role IDs (1 ADMIN, 2 TENANT, 3 PROPERTY_MANAGER,
4 OWNER). ADMIN assignments are migrated globally. OWNER assignments are mapped through
`properties.owner_id`. Legacy TENANT and PROPERTY_MANAGER assignments without a verified
property relationship are imported as pending and unmapped; they cannot be selected as
an active context until their property is assigned and approved.

Do not manually set those assignments to ACTIVE until the correct property relationship
has been verified. Back up the database before running migrations.

## Docker

The Compose backend runs Sequelize migrations, role seeding, admin bootstrap, and then
starts the API. The Sequelize CLI config is in `src/config/sequelize-cli.js`.
Keep secrets in the local root `.env`; never commit it.

## Important integration notes

- Existing business routes still need explicit `requireContext`, `requirePermission`,
  and property-scope middleware as each module is migrated.
- The legacy account-approval endpoint is retained during transition. New additional
  role requests use the role-assignment endpoints above.
- The frontend must call switch-context and refresh its application state after success.
- Verify all legacy role references before removing `users.role_id`.
