exports.requireContext = (req, res, next) => {
  if (!req.context) {
    return res.status(409).json({
      success: false,
      code: "ROLE_CONTEXT_REQUIRED",
      message: "Select an active role and property context first"
    });
  }
  next();
};

exports.requirePermission = (...requiredPermissions) => (req, res, next) => {
  if (!req.context) {
    return res.status(409).json({
      success: false,
      code: "ROLE_CONTEXT_REQUIRED",
      message: "Select an active role and property context first"
    });
  }

  const granted = new Set(req.context.permissions || []);
  if (!requiredPermissions.every(permission => granted.has(permission))) {
    return res.status(403).json({
      success: false,
      code: "INSUFFICIENT_PERMISSION",
      message: "You do not have permission to perform this action"
    });
  }

  next();
};

exports.requirePropertyScope = (propertyIdResolver = req =>
  req.params.propertyId || req.body?.property_id || req.query?.property_id
) => (req, res, next) => {
  if (!req.context) {
    return res.status(409).json({ success: false, message: "Role context is required" });
  }

  const requestedPropertyId = propertyIdResolver(req);
  if (req.context.scope_type === "GLOBAL" && req.context.role_code === "ADMIN") {
    return next();
  }

  if (!requestedPropertyId || requestedPropertyId !== req.context.property_id) {
    return res.status(403).json({
      success: false,
      code: "PROPERTY_SCOPE_VIOLATION",
      message: "You cannot access data outside your active property"
    });
  }

  next();
};
