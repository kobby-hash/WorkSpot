import express from "express";

import {
  createSpace,
  getAllSpaces,
  getSpaceById,
  updateSpace,
  deleteSpace,
  getNearbySpaces,
} from "../controllers/spaceController.js";

import {
  submitSpaceClaim,
  approveSpaceClaim,
  rejectSpaceClaim,
} from "../controllers/spaceClaimController.js";

import { protect, authorize } from "../middleware/authMiddleware.js";

const router = express.Router();

// ======================================
// WORKSPACE ROUTES
// ======================================

// GET all workspaces and CREATE a workspace
router.route("/").get(getAllSpaces).post(protect, createSpace);

// GET nearby workspaces
router.get("/nearby", getNearbySpaces);

// ======================================
// WORKSPACE CLAIM ROUTES
// ======================================

// Logged-in users can submit claims
router.post("/:id/claim", protect, submitSpaceClaim);

// Only administrators can approve claims
router.patch(
  "/:id/claim/approve",
  protect,
  authorize("admin"),
  approveSpaceClaim,
);

// Only administrators can reject claims
router.patch(
  "/:id/claim/reject",
  protect,
  authorize("admin"),
  rejectSpaceClaim,
);

// SINGLE WORKSPACE ROUTES
// ======================================

router
  .route("/:id")
  .get(getSpaceById)
  .patch(protect, updateSpace)
  .delete(protect, deleteSpace);

export default router;
