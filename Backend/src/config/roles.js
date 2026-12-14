// Stable legacy IDs retained for compatibility with existing records.
// New authorization checks must use role_code and user_role_assignments.
module.exports = Object.freeze({
  ADMIN: 1,
  TENANT: 2,
  PROPERTY_MANAGER: 3,
  OWNER: 4
});
