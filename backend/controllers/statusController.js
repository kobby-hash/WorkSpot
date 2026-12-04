import mongoose from "mongoose";
import Status from "../models/Status.js";
import { Space } from "../models/Space.js";
import User from "../models/User.js";
import { calculateFieldConsensus } from "../utils/statusCalculator.js";

// CREATE OR UPDATE A STATUS REPORT
export const createStatusReport = async (req, res) => {
  try {
    const { spaceId } = req.params;
    const { powerStatus, internetStatus, occupancy, noiseLevel } = req.body;

    if (!powerStatus || !internetStatus || !occupancy || !noiseLevel) {
      return res.status(400).json({
        message: "All status fields are required",
      });
    }

    const space = await Space.findById(spaceId);

    if (!space) {
      return res.status(404).json({
        message: "Workspace not found",
      });
    }

    const now = new Date();
    const expiresAt = new Date(now.getTime() + 2 * 60 * 60 * 1000);

    const existingReports = await Status.find({
      space: spaceId,
      reportedBy: req.user._id,
      expiresAt: { $gt: now },
    }).sort({ reportedAt: -1 });

    let statusReport;

    if (existingReports.length > 0) {
      const latestReport = existingReports[0];

      // A verified report must not be reused for another
      // trust-score adjustment.
      if (latestReport.verificationStatus !== "pending") {
        latestReport.expiresAt = now;
        await latestReport.save();

        statusReport = await Status.create({
          space: spaceId,
          reportedBy: req.user._id,
          powerStatus,
          internetStatus,
          occupancy,
          noiseLevel,
          expiresAt,
        });
      } else {
        latestReport.powerStatus = powerStatus;
        latestReport.internetStatus = internetStatus;
        latestReport.occupancy = occupancy;
        latestReport.noiseLevel = noiseLevel;
        latestReport.reportedAt = now;
        latestReport.expiresAt = expiresAt;

        statusReport = await latestReport.save();
      }

      // Remove any older duplicate active reports.
      const duplicateIds = existingReports.slice(1).map((report) => report._id);

      if (duplicateIds.length > 0) {
        await Status.deleteMany({
          _id: { $in: duplicateIds },
        });
      }

      return res.status(200).json({
        message: "Status report updated successfully",
        statusReport,
      });
    }

    statusReport = await Status.create({
      space: spaceId,
      reportedBy: req.user._id,
      powerStatus,
      internetStatus,
      occupancy,
      noiseLevel,
      expiresAt,
    });

    return res.status(201).json({
      message: "Status report created successfully",
      statusReport,
    });
  } catch (error) {
    console.error("Create status report error:", error);

    if (error.name === "CastError") {
      return res.status(400).json({
        message: "Invalid workspace ID",
      });
    }

    return res.status(500).json({
      message: "Server error while creating status report",
    });
  }
};

// GET ALL ACTIVE STATUS REPORTS FOR A WORKSPACE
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
      count: reports.length,
      reports,
    });
  } catch (error) {
    console.error("Get status reports error:", error);

    if (error.name === "CastError") {
      return res.status(400).json({
        message: "Invalid workspace ID",
      });
    }

    return res.status(500).json({
      message: "Server error while fetching status reports",
    });
  }
};

// GET LATEST CONSENSUS STATUS FOR A WORKSPACE
export const getLatestSpaceStatus = async (req, res) => {
  try {
    const { spaceId } = req.params;

    const space = await Space.findById(spaceId);

    if (!space) {
      return res.status(404).json({
        message: "Workspace not found",
      });
    }

    const reports = await Status.find({
      space: spaceId,
      expiresAt: { $gt: new Date() },
    }).populate("reportedBy", "name trustScore");

    if (reports.length === 0) {
      return res.status(200).json({
        count: 0,
        message: "No active status reports available",
        status: null,
      });
    }

    const status = {
      powerStatus: calculateFieldConsensus(reports, "powerStatus"),
      internetStatus: calculateFieldConsensus(reports, "internetStatus"),
      occupancy: calculateFieldConsensus(reports, "occupancy"),
      noiseLevel: calculateFieldConsensus(reports, "noiseLevel"),
    };

    return res.status(200).json({
      count: reports.length,
      status,
    });
  } catch (error) {
    console.error("Get latest status error:", error);

    if (error.name === "CastError") {
      return res.status(400).json({
        message: "Invalid workspace ID",
      });
    }

    return res.status(500).json({
      message: "Server error while fetching latest status",
    });
  }
};

// VERIFY A STATUS REPORT AND UPDATE THE REPORTER'S TRUST SCORE
export const verifyStatusReport = async (req, res) => {
  const { reportId } = req.params;
  const { decision } = req.body;

  if (!["accurate", "inaccurate"].includes(decision)) {
    return res.status(400).json({
      message: "Decision must be either accurate or inaccurate",
    });
  }

  const session = await mongoose.startSession();

  try {
    let verificationResult;

    await session.withTransaction(async () => {
      const report = await Status.findById(reportId).session(session);

      if (!report) {
        throw Object.assign(new Error("Status report not found"), {
          statusCode: 404,
        });
      }

      if (report.expiresAt <= new Date()) {
        throw Object.assign(new Error("This report has expired"), {
          statusCode: 400,
        });
      }

      if (report.reportedBy.toString() === req.user._id.toString()) {
        throw Object.assign(new Error("You cannot verify your own report"), {
          statusCode: 403,
        });
      }

      const space = await Space.findById(report.space).session(session);

      if (!space) {
        throw Object.assign(new Error("Workspace not found"), {
          statusCode: 404,
        });
      }

      const isAdmin = req.user.role === "admin";

      const isAssignedManager =
        req.user.role === "manager" &&
        space.manager?.toString() === req.user._id.toString();

      if (!isAdmin && !isAssignedManager) {
        throw Object.assign(
          new Error(
            "Only the assigned workspace manager or an admin can verify reports",
          ),
          { statusCode: 403 },
        );
      }

      const reportingUser = await User.findById(report.reportedBy).session(
        session,
      );

      if (!reportingUser) {
        throw Object.assign(new Error("Reporting user not found"), {
          statusCode: 404,
        });
      }

      const updatedReport = await Status.findOneAndUpdate(
        {
          _id: reportId,
          verificationStatus: "pending",
          trustScoreUpdated: false,
          expiresAt: { $gt: new Date() },
        },
        {
          $set: {
            verificationStatus: decision,
            verifiedBy: req.user._id,
            verifiedAt: new Date(),
            trustScoreUpdated: true,
          },
        },
        {
          new: true,
          session,
        },
      );

      if (!updatedReport) {
        throw Object.assign(
          new Error("This report has already been verified"),
          { statusCode: 409 },
        );
      }

      const previousTrustScore = reportingUser.trustScore ?? 50;

      const scoreChange = decision === "accurate" ? 5 : -10;

      const newTrustScore = Math.max(
        0,
        Math.min(100, previousTrustScore + scoreChange),
      );

      reportingUser.trustScore = newTrustScore;

      await reportingUser.save({ session });

      verificationResult = {
        reportId: updatedReport._id,
        verificationStatus: updatedReport.verificationStatus,
        verifiedBy: req.user._id,
        verifiedAt: updatedReport.verifiedAt,
        previousTrustScore,
        newTrustScore,
        scoreChange: newTrustScore - previousTrustScore,
      };
    });

    return res.status(200).json({
      message: "Status report verified successfully",
      result: verificationResult,
    });
  } catch (error) {
    console.error("Status verification error:", error);

    return res.status(error.statusCode || 500).json({
      message: error.message || "Server error while verifying report",
    });
  } finally {
    await session.endSession();
  }
};
