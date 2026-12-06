import express from "express";
import protect from "../middleware/authMiddleware.js";

import {
  createSpace,
  getAllSpaces,
  getSpaceById,
  updateSpace,
  deleteSpace,
  submitSpaceClaim,
  reviewSpaceClaim,
} from "../controllers/spaceController.js";

const router = express.Router();

// Public workspace routes
router.route("/").get(getAllSpaces).post(protect, createSpace);

// Manager claim submission
router.post("/:id/claim", protect, submitSpaceClaim);

// Admin claim review
router.patch("/:id/claim/review", protect, reviewSpaceClaim);

// Individual workspace routes
router
  .route("/:id")
  .get(getSpaceById)
  .patch(protect, updateSpace)
  .delete(protect, deleteSpace);

export default router;
