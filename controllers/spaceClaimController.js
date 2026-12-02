import mongoose from "mongoose";
import { z } from "zod";
import { Space } from "../models/Space.js";

// ======================================
// CLAIM VALIDATION
// ======================================

const claimSchema = z
  .object({
    phoneNumber: z.string().trim().min(7).max(20),

    proofDocumentUrl: z
      .union([z.string().url(), z.literal("")])
      .optional(),

    notes: z.string().trim().max(500).optional(),
  })
  .strict();

// ======================================
// SUBMIT WORKSPACE CLAIM
// POST /api/spaces/:id/claim
// ======================================

export const submitSpaceClaim = async (req, res) => {
  try {
    const { id } = req.params;

    // Validate workspace ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid workspace ID format",
      });
    }

    // Check authentication
    if (!req.user?.id) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    // Validate request body
    const validationResult = claimSchema.safeParse(req.body);

    if (!validationResult.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid claim information",
        errors: validationResult.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      });
    }

    // Find workspace
    const space = await Space.findById(id);

    if (!space) {
      return res.status(404).json({
        success: false,
        message: "Workspace not found",
      });
    }

    // Prevent duplicate claims
    if (space.verificationStatus === "verified") {
      return res.status(400).json({
        success: false,
        message: "This workspace has already been verified",
      });
    }

    if (space.verificationStatus === "pending") {
      return res.status(400).json({
        success: false,
        message: "A claim for this workspace is already pending",
      });
    }

    // Save claim information
    space.verificationStatus = "pending";

    space.claimDetails = {
      applicant: req.user.id,
      phoneNumber: validationResult.data.phoneNumber,
      proofDocumentUrl: validationResult.data.proofDocumentUrl || "",
      notes: validationResult.data.notes || "",
      submittedAt: new Date(),
      reviewedBy: null,
      reviewedAt: null,
    };

    await space.save();

    return res.status(201).json({
      success: true,
      message: "Workspace claim submitted successfully",
      data: {
        spaceId: space._id,
        verificationStatus: space.verificationStatus,
        claimDetails: space.claimDetails,
      },
    });
  } catch (error) {
    console.error("Error submitting workspace claim:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// ======================================
// APPROVE WORKSPACE CLAIM
// PATCH /api/spaces/:id/claim/approve
// ======================================

export const approveSpaceClaim = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid workspace ID format",
      });
    }

    if (!req.user?.id) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    if (req.user.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Administrator permission required",
      });
    }

    const space = await Space.findById(id);

    if (!space) {
      return res.status(404).json({
        success: false,
        message: "Workspace not found",
      });
    }

    if (space.verificationStatus !== "pending") {
      return res.status(400).json({
        success: false,
        message: "No pending claim exists for this workspace",
      });
    }

    // Assign workspace manager
    space.manager = space.claimDetails.applicant;

    space.verificationStatus = "verified";
    space.claimDetails.reviewedBy = req.user.id;
    space.claimDetails.reviewedAt = new Date();

    await space.save();

    return res.status(200).json({
      success: true,
      message: "Workspace claim approved successfully",
      data: {
        spaceId: space._id,
        manager: space.manager,
        verificationStatus: space.verificationStatus,
        claimDetails: space.claimDetails,
      },
    });
  } catch (error) {
    console.error("Error approving workspace claim:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// ======================================
// REJECT WORKSPACE CLAIM
// PATCH /api/spaces/:id/claim/reject
// ======================================

export const rejectSpaceClaim = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid workspace ID format",
      });
    }

    if (!req.user?.id) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    if (req.user.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Administrator permission required",
      });
    }

    const space = await Space.findById(id);

    if (!space) {
      return res.status(404).json({
        success: false,
        message: "Workspace not found",
      });
    }

    if (space.verificationStatus !== "pending") {
      return res.status(400).json({
        success: false,
        message: "No pending claim exists for this workspace",
      });
    }

    // Reject claim
    space.verificationStatus = "rejected";
    space.claimDetails.reviewedBy = req.user.id;
    space.claimDetails.reviewedAt = new Date();

    await space.save();

    return res.status(200).json({
      success: true,
      message: "Workspace claim rejected successfully",
      data: {
        spaceId: space._id,
        verificationStatus: space.verificationStatus,
        claimDetails: space.claimDetails,
      },
    });
  } catch (error) {
    console.error("Error rejecting workspace claim:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};