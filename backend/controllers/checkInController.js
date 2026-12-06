import mongoose from "mongoose";
import CheckIn from "../models/CheckIn.js";
import { Space } from "../models/Space.js";

// Check a user into a workspace
export const createCheckIn = async (req, res) => {
  try {
    const { spaceId } = req.params;

    // Validate workspace ID
    if (!mongoose.isValidObjectId(spaceId)) {
      return res.status(400).json({
        message: "Invalid workspace ID",
      });
    }

    // Confirm that the workspace exists
    const space = await Space.findById(spaceId);

    if (!space) {
      return res.status(404).json({
        message: "Workspace not found",
      });
    }

    const now = new Date();

    // Deactivate expired check-ins before creating a new one
    await CheckIn.updateMany(
      {
        user: req.user._id,
        space: spaceId,
        isActive: true,
        expiresAt: { $lte: now },
      },
      {
        $set: {
          isActive: false,
        },
      },
    );

    // Check whether the user already has an active check-in
    const existingCheckIn = await CheckIn.findOne({
      user: req.user._id,
      space: spaceId,
      isActive: true,
      expiresAt: { $gt: now },
    });

    if (existingCheckIn) {
      return res.status(409).json({
        message: "You are already checked into this workspace",
      });
    }

    // Check-in expires after two hours
    const expiresAt = new Date(now.getTime() + 2 * 60 * 60 * 1000);

    const checkIn = await CheckIn.create({
      user: req.user._id,
      space: spaceId,
      checkedInAt: now,
      expiresAt,
    });

    return res.status(201).json({
      message: "Successfully checked into workspace",
      checkIn,
    });
  } catch (error) {
    // Handle duplicate-key errors from the unique index
    if (error.code === 11000) {
      return res.status(409).json({
        message: "You are already checked into this workspace",
      });
    }

    console.error("Create check-in error:", error);

    return res.status(500).json({
      message: "Failed to check into workspace",
      error: error.message,
    });
  }
};

// Check a user out of a workspace
export const checkOut = async (req, res) => {
  try {
    const { spaceId } = req.params;

    // Validate workspace ID
    if (!mongoose.isValidObjectId(spaceId)) {
      return res.status(400).json({
        message: "Invalid workspace ID",
      });
    }

    const now = new Date();

    // Find and deactivate the user's active check-in
    const checkIn = await CheckIn.findOneAndUpdate(
      {
        user: req.user._id,
        space: spaceId,
        isActive: true,
        checkedOutAt: null,
        expiresAt: { $gt: now },
      },
      {
        $set: {
          isActive: false,
          checkedOutAt: now,
        },
      },
      {
        new: true,
        runValidators: true,
      },
    );

    if (!checkIn) {
      return res.status(404).json({
        message: "No active check-in found for this workspace",
      });
    }

    return res.status(200).json({
      message: "Successfully checked out of workspace",
      checkIn,
    });
  } catch (error) {
    console.error("Check-out error:", error);

    return res.status(500).json({
      message: "Failed to check out of workspace",
      error: error.message,
    });
  }
};

// Get all active check-ins and estimated occupancy
export const getActiveCheckIns = async (req, res) => {
  try {
    const { spaceId } = req.params;

    // Validate workspace ID
    if (!mongoose.isValidObjectId(spaceId)) {
      return res.status(400).json({
        message: "Invalid workspace ID",
      });
    }

    const now = new Date();

    // Confirm that the workspace exists
    const space = await Space.findById(spaceId);

    if (!space) {
      return res.status(404).json({
        message: "Workspace not found",
      });
    }

    // Retrieve all active and unexpired check-ins
    const checkIns = await CheckIn.find({
      space: spaceId,
      isActive: true,
      expiresAt: { $gt: now },
    })
      .populate("user", "name")
      .sort({ checkedInAt: -1 });

    // Count active check-ins
    const activeCount = checkIns.length;

    // Get workspace capacity
    const capacity = space.capacity;

    // Calculate estimated occupancy percentage
    const occupancyPercentage =
      capacity !== null && capacity > 0
        ? Number(((activeCount / capacity) * 100).toFixed(2))
        : null;

    // Calculate remaining capacity
    const remainingCapacity =
      capacity !== null && capacity > 0
        ? Math.max(capacity - activeCount, 0)
        : null;

    // Determine whether capacity has been reached
    const isAtCapacity =
      capacity !== null && capacity > 0 ? activeCount >= capacity : null;

    return res.status(200).json({
      message: "Active check-ins retrieved successfully",

      workspace: {
        id: space._id,
        name: space.name,
        capacity,
      },

      occupancy: {
        activeCheckIns: activeCount,
        occupancyPercentage,
        remainingCapacity,
        isAtCapacity,
      },

      checkIns,
    });
  } catch (error) {
    console.error("Get active check-ins error:", error);

    return res.status(500).json({
      message: "Failed to retrieve active check-ins",
      error: error.message,
    });
  }
};
