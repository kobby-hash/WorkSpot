import express from "express";
import protect from "../middleware/authMiddleware.js";

import {
  createStatusReport,
  getSpaceStatusReports,
  getLatestSpaceStatus,
  verifyStatusReport,
} from "../controllers/statusController.js";

const router = express.Router();

// Submit or update a workspace status report
router.post("/:spaceId", protect, createStatusReport);

// Verify a status report (manager/admin only, checked in controller)
router.patch("/verify/:reportId", protect, verifyStatusReport);

// Get the latest consensus status for a workspace
router.get("/:spaceId", getLatestSpaceStatus);

// Get all active status reports for a workspace
router.get("/:spaceId/reports", getSpaceStatusReports);

export default router;
