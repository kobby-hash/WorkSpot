import express from "express";
import protect from "../middleware/authMiddleware.js";

import {
  createSpace,
  getAllSpaces,
  getSpaceById,
  updateSpace,
  deleteSpace,
} from "../controllers/spaceController.js";

const router = express.Router();

// GET all workspaces (Public)
// POST a new workspace (Authentication required)
router.route("/").get(getAllSpaces).post(protect, createSpace);

// GET one workspace (Public)
// PATCH a workspace (Authentication required)
// DELETE a workspace (Authentication required)
router
  .route("/:id")
  .get(getSpaceById)
  .patch(protect, updateSpace)
  .delete(protect, deleteSpace);

export default router;
