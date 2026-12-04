import Status from "../models/Status.js";
import { Space } from "../models/Space.js";
import { calculateFieldConsensus } from "../utils/statusCalculator.js";

// POST /api/status/:spaceId
// Create or update a user's active status report
export const createStatusReport = async (req, res) => {
  try {
    const { spaceId } = req.params;
    const { powerStatus, internetStatus, occupancy, noiseLevel } = req.body;

    // Validate required fields
    if (!powerStatus || !internetStatus || !occupancy || !noiseLevel) {
      return res.status(400).json({
        success: false,
        message: "All status fields are required",
      });
    }

    // Check whether workspace exists
    const space = await Space.findById(spaceId);

    if (!space) {
      return res.status(404).json({
        success: false,
        message: "Workspace not found",
      });
    }

    // Reports expire after 2 hours
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 2 * 60 * 60 * 1000);

    // Find all active reports submitted by this user for this workspace
    const existingReports = await Status.find({
      space: spaceId,
      reportedBy: req.user._id,
      expiresAt: { $gt: now },
    }).sort({ reportedAt: -1 });

    // If active reports exist, update the newest one
    if (existingReports.length > 0) {
      const latestReport = existingReports[0];

      latestReport.powerStatus = powerStatus;
      latestReport.internetStatus = internetStatus;
      latestReport.occupancy = occupancy;
      latestReport.noiseLevel = noiseLevel;
      latestReport.reportedAt = now;
      latestReport.expiresAt = expiresAt;

      await latestReport.save();

      // Delete older duplicate active reports from the same user
      if (existingReports.length > 1) {
        await Status.deleteMany({
          _id: {
            $in: existingReports.slice(1).map((report) => report._id),
          },
        });
      }

      return res.status(200).json({
        success: true,
        message: "Your active status report has been updated",
        data: latestReport,
      });
    }

    // If no active report exists, create a new one
    const newReport = await Status.create({
      space: spaceId,
      reportedBy: req.user._id,
      powerStatus,
      internetStatus,
      occupancy,
      noiseLevel,
      expiresAt,
    });

    return res.status(201).json({
      success: true,
      message: "Status report submitted successfully",
      data: newReport,
    });
  } catch (error) {
    console.error("Create status report error:", error);

    if (error.name === "ValidationError" || error.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    return res.status(500).json({
      success: false,
      message: "Server error while submitting status report",
    });
  }
};

// GET /api/status/:spaceId/reports
// Get all active status reports for a workspace
export const getSpaceStatusReports = async (req, res) => {
  try {
    const { spaceId } = req.params;

    const reports = await Status.find({
      space: spaceId,
      expiresAt: { $gt: new Date() },
    })
      .populate("reportedBy", "name trustScore")
      .sort({ reportedAt: -1 });

    return res.status(200).json({
      success: true,
      count: reports.length,
      data: reports,
    });
  } catch (error) {
    console.error("Get status reports error:", error);

    if (error.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: "Invalid workspace ID",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Server error while retrieving status reports",
    });
  }
};

// GET /api/status/:spaceId
// Get trust-weighted consensus for active reports
export const getLatestSpaceStatus = async (req, res) => {
  try {
    const { spaceId } = req.params;

    const reports = await Status.find({
      space: spaceId,
      expiresAt: { $gt: new Date() },
    })
      .populate("reportedBy", "name trustScore")
      .sort({ reportedAt: -1 });

    // Return null if there are no active reports
    if (reports.length === 0) {
      return res.status(200).json({
        success: true,
        count: 0,
        data: null,
      });
    }

    // Calculate consensus separately for each field
    const fields = ["powerStatus", "internetStatus", "occupancy", "noiseLevel"];

    const status = {};

    for (const field of fields) {
      status[field] = calculateFieldConsensus(reports, field);
    }

    return res.status(200).json({
      success: true,
      count: reports.length,
      data: status,
    });
  } catch (error) {
    console.error("Get latest status error:", error);

    if (error.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: "Invalid workspace ID",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Server error while retrieving workspace status",
    });
  }
};
