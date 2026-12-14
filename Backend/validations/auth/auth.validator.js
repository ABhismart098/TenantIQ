const Joi = require("joi");

const registerSchema = Joi.object({
  full_name: Joi.string().trim().min(2).required(),
  email: Joi.string().email().required(),
  phone: Joi.string().optional(),
  password: Joi.string().min(8).required(),
  // All self-service roles are property-scoped. ADMIN is provisioned separately.
  role_id: Joi.number().integer().valid(2, 3, 4).required(),
  property_id: Joi.string().guid({ version: ["uuidv4", "uuidv5"] }).required(),
  request_reason: Joi.string().max(1000).optional()
});

const loginSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().required()
});

module.exports = { registerSchema, loginSchema };
