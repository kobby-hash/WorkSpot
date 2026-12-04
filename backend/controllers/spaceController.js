import { Space } from "../models/Space.js";

// Create a new workspace
// route   POST /api/spaces
export const createSpace = async (req, res) => {
  try {
    const {
      name,
      description,
      category,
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
      address,
      city,
      neighborhood,
      location,
      amenities,
      pricing,
      operatingHours,
      photos,
      createdBy: req.user._id,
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

  // Build an actual Date object in the target timezone for exact ISO/Date output
  const now = new Date();
  const baseDate = new Date(now.toLocaleString("en-US", { timeZone }));
  const targetDate = new Date(baseDate.getTime() + diffMinutes * 60 * 1000);

  const currentDayIndex = Math.floor(
    (currentWeekMin % MINUTES_PER_WEEK) / MINUTES_PER_DAY,
  );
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
    time24h: `${String(Math.floor((targetWeekMin % MINUTES_PER_DAY) / 60)).padStart(2, "0")}:${String(targetWeekMin % 60).padStart(2, "0")}`,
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

  // Build normalized intervals across two weeks so overnight/week-wrap transitions are easy to query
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
        // 24-hour window
        end = start + MINUTES_PER_DAY;
      } else if (closeMin > openMin) {
        end =
          weekOffset * MINUTES_PER_WEEK +
          entry.dayOfWeek * MINUTES_PER_DAY +
          closeMin;
      } else {
        // Overnight window crossing midnight into the next day
        end =
          weekOffset * MINUTES_PER_WEEK +
          entry.dayOfWeek * MINUTES_PER_DAY +
          closeMin +
          MINUTES_PER_DAY;
      }

      // Shift back by 1 week if an overnight shift from previous week spills into currentWeekMin
      intervals.push({ start, end });
      intervals.push({
        start: start - MINUTES_PER_WEEK,
        end: end - MINUTES_PER_WEEK,
      });
    }
  }

  // Check if currently inside an active open interval
  const activeInterval = intervals.find(
    ({ start, end }) => currentWeekMin >= start && currentWeekMin < end,
  );

  if (activeInterval) {
    // Check if the next interval starts immediately when this one ends (e.g., back-to-back shifts)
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

  // Otherwise, find the soonest upcoming opening time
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

// description    Get all workspaces (with optional city/category filtering)
// route   GET /api/spaces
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

    // Build dynamic filter object based on query parameters
    const filter = {};
    if (search) {
      filter.name = new RegExp(search, "i");
    }
    if (city) filter.city = new RegExp(`^${city}$`, "i"); // Case-insensitive exact match
    if (category) filter.category = category;
    if (neighborhood)
      filter.neighborhood = new RegExp(`^${neighborhood}$`, "i");
    if (hasAC !== undefined) {
      filter["amenities.hasAC"] = hasAC === "true";
    }

    if (hasSockets !== undefined) {
      filter["amenities.hasSockets"] = hasSockets === "true";
    }

    if (hasQuietZone !== undefined) {
      filter["amenities.hasQuietZone"] = hasQuietZone === "true";
    }

    // this handles Filtering  by minimum price
    if (minPrice !== undefined) {
      filter["pricing.amountNGN"] = {
        ...filter["pricing.amountNGN"],
        $gte: Number(minPrice),
      };
    }

    // this handles Filtering  by maximum price
    if (maxPrice !== undefined) {
      filter["pricing.amountNGN"] = {
        ...filter["pricing.amountNGN"],
        $lte: Number(maxPrice),
      };
    }

    // this handles Filtering by pricing model/ranges
    if (pricingModel) {
      filter["pricing.model"] = pricingModel;
    }

    const spaces = await Space.find(filter).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: spaces.length,
      data: spaces,
    });
  } catch (error) {
    console.error("Error fetching spaces:", error);
    return res
      .status(500)
      .json({ success: false, message: "Internal server error" });
  }
};

// description :   Get a single workspace by ID
// route   GET /api/spaces/:id
export const getSpaceById = async (req, res) => {
  try {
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
    if (error.name === "CastError") {
      return res
        .status(400)
        .json({ success: false, message: "Invalid workspace ID format" });
    }
    console.error("Error fetching space:", error);
    return res
      .status(500)
      .json({ success: false, message: "Internal server error" });
  }
};

// this  Updates a workspace
// @route   PATCH /api/spaces/:id
export const updateSpace = async (req, res) => {
  try {
    // Prevent clients from overwriting/editing ownership or timestamps
    const { createdBy, _id, createdAt, updatedAt, ...allowedUpdates } =
      req.body;

    const updatedSpace = await Space.findByIdAndUpdate(
      req.params.id,
      { $set: allowedUpdates },
      {
        new: true, // Return the updated document rather than the old one
        runValidators: true, // Enforce Mongoose schema validation on updates
      },
    );

    if (!updatedSpace) {
      return res.status(404).json({
        success: false,
        message: "Workspace not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Workspace updated successfully",
      data: updatedSpace,
    });
  } catch (error) {
    if (error.name === "ValidationError" || error.name === "CastError") {
      return res.status(400).json({ success: false, message: error.message });
    }
    console.error("Error updating space:", error);
    return res
      .status(500)
      .json({ success: false, message: "Internal server error" });
  }
};

//this Deletes a workspace
// @route   DELETE /api/spaces/:id
export const deleteSpace = async (req, res) => {
  try {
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
    if (error.name === "CastError") {
      return res
        .status(400)
        .json({ success: false, message: "Invalid workspace ID format" });
    }
    console.error("Error deleting space:", error);
    return res
      .status(500)
      .json({ success: false, message: "Internal server error" });
  }
};
