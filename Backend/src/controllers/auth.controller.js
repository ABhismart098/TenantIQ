const authService = require("../../services/auth/AuthService");
const contextSwitchService = require("../../services/rbac/ContextSwitchService");
const { AuthSession } = require("../../models");
const RegisterRequestDTO = require("../dto/auth/register.dto");
const LoginRequestDTO = require("../dto/auth/login.dto");
const UserResponseDTO = require("../dto/Common/user.response.dto");
const ForgotPasswordDTO = require("../dto/auth/forgot-password.request.dto");
const ResetPasswordDTO = require("../dto/auth/reset-password.request.dto");

exports.forgotPassword = async (req, res) => {
  try {
    await authService.forgotPassword(new ForgotPasswordDTO(req.body));
    return res.json({ success: true, message: "If email exists, reset link sent" });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }
};

exports.resetPassword = async (req, res) => {
  try {
    await authService.resetPassword(new ResetPasswordDTO(req.body));
    return res.json({ success: true, message: "Password updated successfully" });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }
};

exports.register = async (req, res) => {
  try {
    const user = await authService.registerUser(new RegisterRequestDTO(req.body));
    return res.status(201).json({
      success: true,
      message: "User registered successfully. Awaiting approval",
      data: UserResponseDTO.userResponseDTO(user)
    });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }
};

exports.login = async (req, res) => {
  try {
    const result = await authService.loginUser(new LoginRequestDTO(req.body));
    return res.status(200).json({ success: true, message: "Login successful", data: result });
  } catch (error) {
    return res.status(401).json({ success: false, message: error.message });
  }
};

exports.switchContext = async (req, res) => {
  try {
    const { assignment_id } = req.body;
    if (!assignment_id) return res.status(400).json({ success: false, message: "assignment_id is required" });
    const activeContext = await contextSwitchService.switchContext(
      req.user.user_id, req.user.session_id, assignment_id
    );
    return res.json({ success: true, message: "Role context switched successfully", data: { active_context: activeContext } });
  } catch (error) {
    return res.status(403).json({ success: false, message: error.message });
  }
};

exports.me = async (req, res) => {
  try {
    const assignments = await authService.listContexts(req.user.user_id);
    return res.json({
      success: true,
      data: {
        user: {
          user_id: req.user.user_id,
          full_name: req.user.full_name,
          email: req.user.email
        },
        active_context: req.context,
        available_contexts: assignments
      }
    });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }
};

exports.logout = async (req, res) => {
  await AuthSession.update(
    { revoked_at: new Date() },
    { where: { session_id: req.user.session_id, user_id: req.user.user_id, revoked_at: null } }
  );
  return res.json({ success: true, message: "Session logged out" });
};
