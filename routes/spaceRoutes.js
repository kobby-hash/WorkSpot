import express from "express";
import {
  createSpace,
  getAllSpaces,
  getSpaceById,
  updateSpace,
  deleteSpace,
} from "../controllers/spaceController.js";

const router = express.Router();

// Routes for /api/spaces
router
  .route("/")
  .get(getAllSpaces)
  .post(createSpace);

// Routes for /api/spaces/:id
router
  .route("/:id")
  .get(getSpaceById)
  .patch(updateSpace) // I used because PATCH is preferred over PUT for partial updates
  .delete(deleteSpace);

export default router;