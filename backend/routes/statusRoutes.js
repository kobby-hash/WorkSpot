import express from "express";
import protect from "../middleware/authMiddleware.js";

import {
  createStatusReport,
  getSpaceStatusReports,
  getLatestSpaceStatus,
} from "../controllers/statusController.js";

const router = express.Router();

// Submit a status report (authenticated users only)
router.post("/:spaceId", protect, createStatusReport);

// Get the latest status for a workspace (public)
router.get("/:spaceId", getLatestSpaceStatus);

// Get all active reports for a workspace (public)
router.get("/:spaceId/reports", getSpaceStatusReports);

export default router;
