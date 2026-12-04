import mongoose from "mongoose";

const statusSchema = new mongoose.Schema(
  {
    space: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Space",
      required: true,
      index: true,
    },

    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    powerStatus: {
      type: String,
      enum: ["available", "unavailable", "unknown"],
      required: true,
    },

    internetStatus: {
      type: String,
      enum: ["fast", "slow", "unavailable", "unknown"],
      required: true,
    },

    occupancy: {
      type: String,
      enum: ["low", "moderate", "high", "full"],
      required: true,
    },

    noiseLevel: {
      type: String,
      enum: ["quiet", "moderate", "loud"],
      required: true,
    },

    reportedAt: {
      type: Date,
      default: Date.now,
      required: true,
    },

    expiresAt: {
      type: Date,
      required: true,
    },

    // Verification information
    verificationStatus: {
      type: String,
      enum: ["pending", "accurate", "inaccurate"],
      default: "pending",
    },

    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    verifiedAt: {
      type: Date,
      default: null,
    },

    // Prevents multiple trust-score adjustments for one report
    trustScoreUpdated: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true },
);

// Automatically delete expired reports
statusSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Retrieve reports for a workspace, newest first
statusSchema.index({ space: 1, reportedAt: -1 });

const Status = mongoose.model("Status", statusSchema);

export default Status;
