const service = require("../../services/rbac/RoleAssignmentService");

exports.mine = async (req, res) => {
  try {
    const data = await service.listMyAssignments(req.user.user_id);
    return res.json({ success: true, data });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }
};

exports.request = async (req, res) => {
  try {
    const data = await service.requestAssignment(req.user.user_id, req.body);
    return res.status(201).json({
      success: true,
      message: "Role assignment request submitted",
      data
    });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }
};

exports.pending = async (req, res) => {
  try {
    const data = await service.listPendingApprovals(req.user);
    return res.json({ success: true, total: data.length, data });
  } catch (error) {
    return res.status(403).json({ success: false, message: error.message });
  }
};

exports.review = decision => async (req, res) => {
  try {
    const data = await service.reviewAssignment(
      req.user,
      req.params.assignmentId,
      decision,
      req.body.reason
    );
    return res.json({ success: true, message: "Role assignment reviewed", data });
  } catch (error) {
    return res.status(403).json({ success: false, message: error.message });
  }
};
