import mongoose from "mongoose";

const statusSchema = new mongoose.Schema(
  {
    // Workspace this report belongs to
    space: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Space",
      required: true,
      index: true,
    },

    // User who submitted the report
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // Electricity availability
    powerStatus: {
      type: String,
      enum: ["available", "unavailable", "unknown"],
      required: true,
    },

    // Internet connectivity
    internetStatus: {
      type: String,
      enum: ["fast", "slow", "unavailable", "unknown"],
      required: true,
    },

    // Workspace occupancy
    occupancy: {
      type: String,
      enum: ["low", "moderate", "high", "full"],
      required: true,
    },

    // Noise level
    noiseLevel: {
      type: String,
      enum: ["quiet", "moderate", "loud"],
      required: true,
    },

    // Time the report was submitted
    reportedAt: {
      type: Date,
      default: Date.now,
      required: true,
    },

    // Time after which the report is considered stale
    expiresAt: {
      type: Date,
      required: true,
    },
  },
  {
    timestamps: true,
  },
);

// Automatically remove expired reports
statusSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Improve retrieval of reports for a workspace
statusSchema.index({
  space: 1,
  reportedAt: -1,
});

const Status = mongoose.model("Status", statusSchema);

export default Status;
