const express = require("express");
const router = express.Router();
const authMiddleware = require("../../middlewares/auth.middleware");
const controller = require("../controllers/roleAssignment.controller");

router.use(authMiddleware);
router.get("/mine", controller.mine);
router.post("/request", controller.request);
router.get("/pending", controller.pending);
router.post("/:assignmentId/approve", controller.review("APPROVED"));
router.post("/:assignmentId/reject", controller.review("REJECTED"));

module.exports = router;
