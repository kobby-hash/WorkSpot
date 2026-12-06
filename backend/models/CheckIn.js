import mongoose from "mongoose";

const checkInSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    space: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Space",
      required: true,
    },

    checkedInAt: {
      type: Date,
      default: Date.now,
      required: true,
    },

    checkedOutAt: {
      type: Date,
      default: null,
    },

    expiresAt: {
      type: Date,
      required: true,
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true },
);

// Automatically remove expired check-ins.
checkInSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Improve queries for active workspace check-ins.
checkInSchema.index({
  space: 1,
  isActive: 1,
});

// Prevent a user from having multiple active check-ins
// for the same workspace.
checkInSchema.index(
  { user: 1, space: 1 },
  {
    unique: true,
    partialFilterExpression: {
      isActive: true,
    },
  },
);

const CheckIn = mongoose.model("CheckIn", checkInSchema);

export default CheckIn;
