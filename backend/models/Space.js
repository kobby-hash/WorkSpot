import mongoose from "mongoose";

const operatingHourSchema = new mongoose.Schema(
  {
    dayOfWeek: {
      type: Number,
      min: 0,
      max: 6,
      required: true,
    }, // 0 = Sun, 6 = Sat

    openTime: {
      type: String,
      default: "08:00",
    }, // 24h format "HH:mm"

    closeTime: {
      type: String,
      default: "20:00",
    },

    isClosed: {
      type: Boolean,
      default: false,
    },
  },
  { _id: false },
);

const spaceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },

    description: {
      type: String,
      default: "",
      trim: true,
      maxlength: 1000,
    },

    category: {
      type: String,
      required: true,
      enum: ["cafe", "coworking_space", "hotel_lounge", "library", "other"],
    },

    // Maximum number of people the workspace can accommodate
    capacity: {
      type: Number,
      min: 1,
      default: null,
    },

    address: {
      type: String,
      required: true,
      trim: true,
    },

    city: {
      type: String,
      required: true,
      trim: true,
      default: "Aba",
    },

    neighborhood: {
      type: String,
      trim: true,
      index: true,
    },

    photos: [{ type: String }],

    // GeoJSON Point — [longitude, latitude]
    location: {
      type: {
        type: String,
        enum: ["Point"],
        required: true,
        default: "Point",
      },

      coordinates: {
        type: [Number],
        required: true,
        validate: {
          validator: (coords) =>
            coords.length === 2 &&
            coords[0] >= -180 &&
            coords[0] <= 180 &&
            coords[1] >= -90 &&
            coords[1] <= 90,

          message: "Coordinates must be [longitude, latitude]",
        },
      },
    },

    // Ownership & Verification
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    manager: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    verificationStatus: {
      type: String,
      enum: ["unclaimed", "pending", "verified", "rejected"],
      default: "unclaimed",
      index: true,
    },

    claimDetails: {
      applicant: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null,
      },

      phoneNumber: {
        type: String,
        trim: true,
        default: "",
      },

      proofDocumentUrl: {
        type: String,
        trim: true,
        default: "",
      },

      notes: {
        type: String,
        trim: true,
        default: "",
      },

      submittedAt: {
        type: Date,
      },

      reviewedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null,
      },

      reviewedAt: {
        type: Date,
      },
    },

    // Amenities & Pricing
    amenities: {
      hasAC: {
        type: Boolean,
        default: false,
      },

      hasSockets: {
        type: Boolean,
        default: false,
      },

      hasQuietZone: {
        type: Boolean,
        default: false,
      },

      hasMeetingCorners: {
        type: Boolean,
        default: false,
      },

      hasBackupGen: {
        type: Boolean,
        default: true,
      },
    },

    pricing: {
      model: {
        type: String,
        enum: ["free", "minimum_spend", "day_pass", "hourly"],
        default: "minimum_spend",
      },

      amountNGN: {
        type: Number,
        default: 0,
        min: 0,
      },

      notes: {
        type: String,
        trim: true,
        default: "",
      },
    },

    // Hours & Manager Notices
    operatingHours: {
      type: [operatingHourSchema],

      default: () =>
        [1, 2, 3, 4, 5, 6].map((day) => ({
          dayOfWeek: day,
          openTime: "08:00",
          closeTime: "20:00",
          isClosed: false,
        })),
    },

    managerNotice: {
      text: {
        type: String,
        trim: true,
        maxlength: 280,
        default: "",
      },

      updatedAt: {
        type: Date,
      },
    },
  },
  { timestamps: true },
);

spaceSchema.index({ location: "2dsphere" });

export const Space = mongoose.model("Space", spaceSchema);
