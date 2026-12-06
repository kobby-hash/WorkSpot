import express from "express";
import protect from "../middleware/authMiddleware.js";

import {
  createCheckIn,
  checkOut,
  getActiveCheckIns,
} from "../controllers/checkInController.js";

const router = express.Router();

// Check into a workspace
router.post("/:spaceId", protect, createCheckIn);

// Check out of a workspace
router.patch("/:spaceId/checkout", protect, checkOut);

// Get active check-ins for a workspace
router.get("/:spaceId", getActiveCheckIns);

export default router;
