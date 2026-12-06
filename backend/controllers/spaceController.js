import mongoose from "mongoose";
import { Space } from "../models/Space.js";

// Create a new workspace
// Route: POST /api/spaces
export const createSpace = async (req, res) => {
  try {
    const {
      name,
      description,
      category,
      capacity,
      address,
      city,
      neighborhood,
      location,
      amenities,
      pricing,
      operatingHours,
      photos,
    } = req.body;

    const newSpace = await Space.create({
      name,
      description,
      category,
      capacity,
      address,
      city,
      neighborhood,
      location,
      amenities,
      pricing,
      operatingHours,
      photos,
      createdBy: req.user._id,
      manager: null,
      verificationStatus: "unclaimed",
    });

    return res.status(201).json({
      success: true,
      message: "Workspace created successfully",
      data: newSpace,
    });
  } catch (error) {
    if (error.name === "ValidationError" || error.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    console.error("Error creating space:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

const MINUTES_PER_DAY = 1440;
const MINUTES_PER_WEEK = MINUTES_PER_DAY * 7;

const toMinutes = (timeStr) => {
  if (!timeStr || typeof timeStr !== "string") return null;

  const parts = timeStr.split(":").map(Number);

  if (parts.length < 2 || parts.some(Number.isNaN)) return null;

  const [hours, minutes] = parts;

  return hours * 60 + minutes;
};

const formatTime12h = (totalMinutesInDay) => {
  const normalized =
    ((totalMinutesInDay % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;

  const hours24 = Math.floor(normalized / 60);
  const mins = normalized % 60;

  const period = hours24 >= 12 ? "PM" : "AM";
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;

  return `${hours12}:${String(mins).padStart(2, "0")} ${period}`;
};

const formatNextTransition = (targetWeekMin, currentWeekMin, timeZone) => {
  if (targetWeekMin === null) return null;

  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  const diffMinutes = targetWeekMin - currentWeekMin;

  const targetDayIndex = Math.floor(
    (targetWeekMin % MINUTES_PER_WEEK) / MINUTES_PER_DAY,
  );

  const timeLabel = formatTime12h(targetWeekMin);

  const now = new Date();

  const baseDate = new Date(now.toLocaleString("en-US", { timeZone }));

  const targetDate = new Date(baseDate.getTime() + diffMinutes * 60 * 1000);

  const dayDiff =
    Math.floor(targetWeekMin / MINUTES_PER_DAY) -
    Math.floor(currentWeekMin / MINUTES_PER_DAY);

  let relativeLabel;

  if (dayDiff === 0) {
    relativeLabel = `Today at ${timeLabel}`;
  } else if (dayDiff === 1) {
    relativeLabel = `Tomorrow at ${timeLabel}`;
  } else if (dayDiff < 7) {
    relativeLabel = `${dayNames[targetDayIndex]} at ${timeLabel}`;
  } else {
    relativeLabel = `${dayNames[targetDayIndex]} (next week) at ${timeLabel}`;
  }

  return {
    label: relativeLabel,
    time24h: `${String(
      Math.floor((targetWeekMin % MINUTES_PER_DAY) / 60),
    ).padStart(2, "0")}:${String(targetWeekMin % 60).padStart(2, "0")}`,
    minutesFromNow: diffMinutes,
    at: targetDate,
  };
};

const getSpaceStatus = (operatingHours = [], timeZone = "UTC") => {
  const now = new Date();

  const localNow = new Date(now.toLocaleString("en-US", { timeZone }));

  const currentDay = localNow.getDay();

  const currentTimeOfDay = localNow.getHours() * 60 + localNow.getMinutes();

  const currentWeekMin = currentDay * MINUTES_PER_DAY + currentTimeOfDay;

  const intervals = [];

  for (const entry of operatingHours || []) {
    if (!entry || entry.isClosed) continue;

    const openMin = toMinutes(entry.openTime);
    const closeMin = toMinutes(entry.closeTime);

    if (openMin === null || closeMin === null) continue;

    for (const weekOffset of [0, 1]) {
      const start =
        weekOffset * MINUTES_PER_WEEK +
        entry.dayOfWeek * MINUTES_PER_DAY +
        openMin;

      let end;

      if (openMin === 0 && closeMin === 0) {
        end = start + MINUTES_PER_DAY;
      } else if (closeMin > openMin) {
        end =
          weekOffset * MINUTES_PER_WEEK +
          entry.dayOfWeek * MINUTES_PER_DAY +
          closeMin;
      } else {
        end =
          weekOffset * MINUTES_PER_WEEK +
          entry.dayOfWeek * MINUTES_PER_DAY +
          closeMin +
          MINUTES_PER_DAY;
      }

      intervals.push({ start, end });

      intervals.push({
        start: start - MINUTES_PER_WEEK,
        end: end - MINUTES_PER_WEEK,
      });
    }
  }

  const activeInterval = intervals.find(
    ({ start, end }) => currentWeekMin >= start && currentWeekMin < end,
  );

  if (activeInterval) {
    const nextOpenInterval = intervals
      .filter(({ start }) => start >= activeInterval.end)
      .sort((a, b) => a.start - b.start)[0];

    return {
      isOpen: true,

      closesNext: formatNextTransition(
        activeInterval.end,
        currentWeekMin,
        timeZone,
      ),

      opensNext: nextOpenInterval
        ? formatNextTransition(nextOpenInterval.start, currentWeekMin, timeZone)
        : null,
    };
  }

  const upcomingInterval = intervals
    .filter(({ start }) => start > currentWeekMin)
    .sort((a, b) => a.start - b.start)[0];

  return {
    isOpen: false,
    closesNext: null,

    opensNext: upcomingInterval
      ? formatNextTransition(upcomingInterval.start, currentWeekMin, timeZone)
      : null,
  };
};

// Get all workspaces
// Route: GET /api/spaces
export const getAllSpaces = async (req, res) => {
  try {
    const {
      city,
      category,
      neighborhood,
      search,
      hasAC,
      hasSockets,
      hasQuietZone,
      minPrice,
      maxPrice,
      pricingModel,
    } = req.query;

    const filter = {};

    if (search) {
      filter.name = new RegExp(search, "i");
    }

    if (city) {
      filter.city = new RegExp(`^${city}$`, "i");
    }

    if (category) {
      filter.category = category;
    }

    if (neighborhood) {
      filter.neighborhood = new RegExp(`^${neighborhood}$`, "i");
    }

    if (hasAC !== undefined) {
      filter["amenities.hasAC"] = hasAC === "true";
    }

    if (hasSockets !== undefined) {
      filter["amenities.hasSockets"] = hasSockets === "true";
    }

    if (hasQuietZone !== undefined) {
      filter["amenities.hasQuietZone"] = hasQuietZone === "true";
    }

    if (minPrice !== undefined) {
      filter["pricing.amountNGN"] = {
        ...filter["pricing.amountNGN"],
        $gte: Number(minPrice),
      };
    }

    if (maxPrice !== undefined) {
      filter["pricing.amountNGN"] = {
        ...filter["pricing.amountNGN"],
        $lte: Number(maxPrice),
      };
    }

    if (pricingModel) {
      filter["pricing.model"] = pricingModel;
    }

    const spaces = await Space.find(filter).sort({
      createdAt: -1,
    });

    return res.status(200).json({
      success: true,
      count: spaces.length,
      data: spaces,
    });
  } catch (error) {
    console.error("Error fetching spaces:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// Get a single workspace by ID
// Route: GET /api/spaces/:id
export const getSpaceById = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid workspace ID format",
      });
    }

    const space = await Space.findById(req.params.id);

    if (!space) {
      return res.status(404).json({
        success: false,
        message: "Workspace not found",
      });
    }

    return res.status(200).json({
      success: true,
      data: space,
    });
  } catch (error) {
    console.error("Error fetching space:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// Update a workspace
// Route: PATCH /api/spaces/:id
export const updateSpace = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid workspace ID format",
      });
    }

    const space = await Space.findById(req.params.id);

    if (!space) {
      return res.status(404).json({
        success: false,
        message: "Workspace not found",
      });
    }

    const isAdmin = req.user.role === "admin";

    const isAssignedManager =
      req.user.role === "manager" &&
      space.manager?.toString() === req.user._id.toString();

    if (!isAdmin && !isAssignedManager) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to update this workspace.",
      });
    }

    const allowedFields = [
      "name",
      "description",
      "category",
      "capacity",
      "address",
      "city",
      "neighborhood",
      "location",
      "amenities",
      "pricing",
      "operatingHours",
      "photos",
      "managerNotice",
    ];

    const updates = {};

    for (const field of allowedFields) {
      if (Object.prototype.hasOwnProperty.call(req.body, field)) {
        updates[field] = req.body[field];
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid workspace fields provided for update.",
      });
    }

    const updatedSpace = await Space.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      {
        new: true,
        runValidators: true,
      },
    );

    return res.status(200).json({
      success: true,
      message: "Workspace updated successfully",
      data: updatedSpace,
    });
  } catch (error) {
    if (error.name === "ValidationError" || error.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    console.error("Error updating space:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// Delete a workspace
// Route: DELETE /api/spaces/:id
export const deleteSpace = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid workspace ID format",
      });
    }

    // Only administrators can delete workspaces
    if (req.user.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Only administrators can delete workspaces.",
      });
    }

    const deletedSpace = await Space.findByIdAndDelete(req.params.id);

    if (!deletedSpace) {
      return res.status(404).json({
        success: false,
        message: "Workspace not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Workspace deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting space:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// Submit a manager claim for an existing workspace
// Route: POST /api/spaces/:id/claim
export const submitSpaceClaim = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid workspace ID format",
      });
    }

    // Only managers can submit claims
    if (req.user.role !== "manager") {
      return res.status(403).json({
        success: false,
        message:
          "Only users with the manager role can submit workspace claims.",
      });
    }

    const { phoneNumber, proofDocumentUrl, notes = "" } = req.body;

    if (
      typeof phoneNumber !== "string" ||
      !phoneNumber.trim() ||
      typeof proofDocumentUrl !== "string" ||
      !proofDocumentUrl.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Phone number and proof document URL are required.",
      });
    }

    if (typeof notes !== "string") {
      return res.status(400).json({
        success: false,
        message: "Notes must be a string.",
      });
    }

    // Only unclaimed or rejected workspaces can be claimed.
    // Atomic update prevents two managers claiming simultaneously.
    const claimedSpace = await Space.findOneAndUpdate(
      {
        _id: req.params.id,
        manager: null,
        verificationStatus: {
          $in: ["unclaimed", "rejected"],
        },
      },
      {
        $set: {
          verificationStatus: "pending",
          manager: null,
          claimDetails: {
            applicant: req.user._id,
            phoneNumber: phoneNumber.trim(),
            proofDocumentUrl: proofDocumentUrl.trim(),
            notes: notes.trim(),
            submittedAt: new Date(),
            reviewedBy: null,
            reviewedAt: null,
          },
        },
      },
      {
        new: true,
        runValidators: true,
      },
    );

    if (!claimedSpace) {
      const existingSpace = await Space.findById(req.params.id);

      if (!existingSpace) {
        return res.status(404).json({
          success: false,
          message: "Workspace not found",
        });
      }

      return res.status(409).json({
        success: false,
        message:
          "This workspace is already claimed, has a pending claim, or is not available for a new claim.",
      });
    }

    return res.status(201).json({
      success: true,
      message:
        "Workspace claim submitted successfully. Awaiting administrator review.",
      data: claimedSpace,
    });
  } catch (error) {
    if (error.name === "ValidationError" || error.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    console.error("Error submitting workspace claim:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// Approve or reject a pending workspace claim
// Route: PATCH /api/spaces/:id/claim/review
export const reviewSpaceClaim = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid workspace ID format",
      });
    }

    // Only administrators can review claims
    if (req.user.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Only administrators can review workspace claims.",
      });
    }

    const { decision } = req.body;

    if (!["approve", "reject"].includes(decision)) {
      return res.status(400).json({
        success: false,
        message: 'Decision must be either "approve" or "reject".',
      });
    }

    const space = await Space.findById(req.params.id);

    if (!space) {
      return res.status(404).json({
        success: false,
        message: "Workspace not found",
      });
    }

    if (
      space.verificationStatus !== "pending" ||
      !space.claimDetails?.applicant
    ) {
      return res.status(409).json({
        success: false,
        message: "There is no pending claim to review for this workspace.",
      });
    }

    const update = {
      $set: {
        verificationStatus: decision === "approve" ? "verified" : "rejected",

        manager: decision === "approve" ? space.claimDetails.applicant : null,

        "claimDetails.reviewedBy": req.user._id,
        "claimDetails.reviewedAt": new Date(),
      },
    };

    // Only update if the claim is still pending.
    const reviewedSpace = await Space.findOneAndUpdate(
      {
        _id: req.params.id,
        verificationStatus: "pending",
        "claimDetails.applicant": space.claimDetails.applicant,
      },
      update,
      {
        new: true,
        runValidators: true,
      },
    );

    if (!reviewedSpace) {
      return res.status(409).json({
        success: false,
        message: "This claim has already been reviewed or changed.",
      });
    }

    return res.status(200).json({
      success: true,
      message:
        decision === "approve"
          ? "Workspace claim approved successfully. The manager has been assigned."
          : "Workspace claim rejected successfully.",
      data: reviewedSpace,
    });
  } catch (error) {
    if (error.name === "ValidationError" || error.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    console.error("Error reviewing workspace claim:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};
