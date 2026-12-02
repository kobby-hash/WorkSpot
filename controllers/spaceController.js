import mongoose from "mongoose";
import { z } from "zod";
import { Space } from "../models/Space.js";

import {
  getOffsetPagination,
  buildPaginationMeta,
} from "../utils/pagination.js";

import { parseBooleanParam, parseEnumParam } from "../utils/queryValidation.js";

// ALLOWED QUERY VALUES

const ALLOWED_CATEGORIES = [
  "cafe",
  "coworking_space",
  "hotel_lounge",
  "library",
  "other",
];

const ALLOWED_PRICING_MODELS = ["free", "minimum_spend", "day_pass", "hourly"];

const ALLOWED_SORT_OPTIONS = ["newest", "oldest", "price_asc", "price_desc"];

const updateSpaceSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),

    description: z.string().trim().max(1000).optional(),

    category: z
      .enum(["cafe", "coworking_space", "hotel_lounge", "library", "other"])
      .optional(),

    address: z.string().trim().optional(),

    city: z.string().trim().optional(),

    neighborhood: z.string().trim().optional(),

    location: z
      .object({
        type: z.literal("Point"),
        coordinates: z.tuple([
          z.number().min(-180).max(180),
          z.number().min(-90).max(90),
        ]),
      })
      .strict()
      .optional(),

    photos: z.array(z.string()).optional(),

    amenities: z
      .object({
        hasAC: z.boolean().optional(),
        hasSockets: z.boolean().optional(),
        hasQuietZone: z.boolean().optional(),
        hasMeetingCorners: z.boolean().optional(),
        hasBackupGen: z.boolean().optional(),
      })
      .strict()
      .optional(),

    pricing: z
      .object({
        model: z
          .enum(["free", "minimum_spend", "day_pass", "hourly"])
          .optional(),

        amountNGN: z.number().nonnegative().optional(),

        notes: z.string().trim().optional(),
      })
      .strict()
      .optional(),

    operatingHours: z
      .array(
        z
          .object({
            dayOfWeek: z.number().int().min(0).max(6),
            openTime: z.string(),
            closeTime: z.string(),
            isClosed: z.boolean().optional(),
          })
          .strict(),
      )
      .optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one valid field must be provided",
  });

// CREATE WORKSPACE
// route POST /api/spaces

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
    } = req.body || {};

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
      createdBy: req.user.id,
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

// OPERATING HOURS HELPERS

const MINUTES_PER_DAY = 1440;
const MINUTES_PER_WEEK = MINUTES_PER_DAY * 7;

const toMinutes = (timeStr) => {
  if (!timeStr || typeof timeStr !== "string") {
    return null;
  }

  const parts = timeStr.split(":").map(Number);

  if (parts.length !== 2 || parts.some(Number.isNaN)) {
    return null;
  }

  const [hours, minutes] = parts;

  if (
    !Number.isInteger(hours) ||
    !Number.isInteger(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return null;
  }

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
  if (targetWeekMin === null) {
    return null;
  }

  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  const diffMinutes = targetWeekMin - currentWeekMin;

  const normalizedTarget =
    ((targetWeekMin % MINUTES_PER_WEEK) + MINUTES_PER_WEEK) % MINUTES_PER_WEEK;

  const targetDayIndex = Math.floor(normalizedTarget / MINUTES_PER_DAY);

  const timeLabel = formatTime12h(targetWeekMin);

  const now = new Date();

  const baseDate = new Date(now.toLocaleString("en-US", { timeZone }));

  const targetDate = new Date(baseDate.getTime() + diffMinutes * 60 * 1000);

  const dayDiff = Math.floor(diffMinutes / MINUTES_PER_DAY);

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
      Math.floor((normalizedTarget % MINUTES_PER_DAY) / 60),
    ).padStart(2, "0")}:${String(normalizedTarget % 60).padStart(2, "0")}`,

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
    if (!entry || entry.isClosed) {
      continue;
    }

    const openMin = toMinutes(entry.openTime);
    const closeMin = toMinutes(entry.closeTime);

    if (
      openMin === null ||
      closeMin === null ||
      !Number.isInteger(entry.dayOfWeek) ||
      entry.dayOfWeek < 0 ||
      entry.dayOfWeek > 6
    ) {
      continue;
    }

    for (const weekOffset of [0, 1]) {
      const start =
        weekOffset * MINUTES_PER_WEEK +
        entry.dayOfWeek * MINUTES_PER_DAY +
        openMin;

      let end;

      if (openMin === 0 && closeMin === 0) {
        // 24-hour operation
        end = start + MINUTES_PER_DAY;
      } else if (closeMin > openMin) {
        // Same-day operation
        end =
          weekOffset * MINUTES_PER_WEEK +
          entry.dayOfWeek * MINUTES_PER_DAY +
          closeMin;
      } else {
        // Overnight operation
        end =
          weekOffset * MINUTES_PER_WEEK +
          entry.dayOfWeek * MINUTES_PER_DAY +
          closeMin +
          MINUTES_PER_DAY;
      }

      intervals.push({ start, end });

      // Account for intervals crossing the week boundary
      intervals.push({
        start: start - MINUTES_PER_WEEK,
        end: end - MINUTES_PER_WEEK,
      });
    }
  }

  // Check whether the workspace is currently open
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

  // Find the next opening time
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

// QUERY VALIDATION HELPERS

// Escape special regular expression characters
const escapeRegex = (value) => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

// Validate price query parameters
const parsePriceParam = (value) => {
  if (value === undefined) {
    return undefined;
  }

  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();

  const PRICE_REGEX = /^(?:\d+\.?\d*|\.\d+)$/;

  if (!PRICE_REGEX.test(trimmed)) {
    return null;
  }

  const price = Number(trimmed);

  if (!Number.isFinite(price)) {
    return null;
  }

  return price;
};

// GET ALL WORKSPACES
// route GET /api/spaces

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
      openNow,
      page,
      limit,
      sort,
    } = req.query;

    // ========================================
    // 1. PAGINATION VALIDATION
    // ========================================

    const { currentPage, itemsPerPage, skip } = getOffsetPagination({
      page,
      limit,
    });

    // ========================================
    // 2. BOOLEAN VALIDATION
    // ========================================

    const parsedHasAC = parseBooleanParam(hasAC);
    const parsedHasSockets = parseBooleanParam(hasSockets);
    const parsedHasQuietZone = parseBooleanParam(hasQuietZone);
    const parsedOpenNow = parseBooleanParam(openNow);

    if (
      parsedHasAC === null ||
      parsedHasSockets === null ||
      parsedHasQuietZone === null ||
      parsedOpenNow === null
    ) {
      return res.status(400).json({
        success: false,
        message: "Boolean filters must be either true or false.",
      });
    }

    // ========================================
    // 3. ENUM VALIDATION
    // ========================================

    const parsedCategory = parseEnumParam(category, ALLOWED_CATEGORIES);

    const parsedPricingModel = parseEnumParam(
      pricingModel,
      ALLOWED_PRICING_MODELS,
    );

    const parsedSort = parseEnumParam(sort, ALLOWED_SORT_OPTIONS);

    if (parsedCategory === null) {
      return res.status(400).json({
        success: false,
        message: "Invalid category.",
        allowedValues: ALLOWED_CATEGORIES,
      });
    }

    if (parsedPricingModel === null) {
      return res.status(400).json({
        success: false,
        message: "Invalid pricing model.",
        allowedValues: ALLOWED_PRICING_MODELS,
      });
    }

    if (parsedSort === null) {
      return res.status(400).json({
        success: false,
        message: "Invalid sort option.",
        allowedValues: ALLOWED_SORT_OPTIONS,
      });
    }

    // 4. PRICE VALIDATION

    const parsedMinPrice = parsePriceParam(minPrice);
    const parsedMaxPrice = parsePriceParam(maxPrice);

    if (parsedMinPrice === null) {
      return res.status(400).json({
        success: false,
        message: "minPrice must be a valid non-negative number.",
      });
    }

    if (parsedMaxPrice === null) {
      return res.status(400).json({
        success: false,
        message: "maxPrice must be a valid non-negative number.",
      });
    }

    if (
      parsedMinPrice !== undefined &&
      parsedMaxPrice !== undefined &&
      parsedMinPrice > parsedMaxPrice
    ) {
      return res.status(400).json({
        success: false,
        message: "minPrice cannot be greater than maxPrice.",
      });
    }

    // 5. SORTING

    let sortOptions = { createdAt: -1 };

    if (parsedSort === "newest") {
      sortOptions = { createdAt: -1 };
    } else if (parsedSort === "oldest") {
      sortOptions = { createdAt: 1 };
    } else if (parsedSort === "price_asc") {
      sortOptions = { "pricing.amountNGN": 1 };
    } else if (parsedSort === "price_desc") {
      sortOptions = { "pricing.amountNGN": -1 };
    }

    // 6. BUILD MONGODB FILTER

    const filter = {};

    // Search by workspace name
    if (search !== undefined) {
      if (typeof search !== "string" || !search.trim()) {
        return res.status(400).json({
          success: false,
          message: "Search must be a non-empty string.",
        });
      }

      const safeSearch = escapeRegex(search.trim());

      filter.name = new RegExp(safeSearch, "i");
    }

    // Filter by city
    if (city !== undefined) {
      if (typeof city !== "string" || !city.trim()) {
        return res.status(400).json({
          success: false,
          message: "City must be a non-empty string.",
        });
      }

      const safeCity = escapeRegex(city.trim());

      filter.city = new RegExp(`^${safeCity}$`, "i");
    }

    // Filter by category
    if (parsedCategory !== undefined) {
      filter.category = parsedCategory;
    }

    // Filter by neighborhood
    if (neighborhood !== undefined) {
      if (typeof neighborhood !== "string" || !neighborhood.trim()) {
        return res.status(400).json({
          success: false,
          message: "Neighborhood must be a non-empty string.",
        });
      }

      const safeNeighborhood = escapeRegex(neighborhood.trim());

      filter.neighborhood = new RegExp(`^${safeNeighborhood}$`, "i");
    }

    // Filter by amenities
    if (parsedHasAC !== undefined) {
      filter["amenities.hasAC"] = parsedHasAC;
    }

    if (parsedHasSockets !== undefined) {
      filter["amenities.hasSockets"] = parsedHasSockets;
    }

    if (parsedHasQuietZone !== undefined) {
      filter["amenities.hasQuietZone"] = parsedHasQuietZone;
    }

    // Filter by minimum price
    if (parsedMinPrice !== undefined) {
      filter["pricing.amountNGN"] = {
        ...filter["pricing.amountNGN"],
        $gte: parsedMinPrice,
      };
    }

    // Filter by maximum price
    if (parsedMaxPrice !== undefined) {
      filter["pricing.amountNGN"] = {
        ...filter["pricing.amountNGN"],
        $lte: parsedMaxPrice,
      };
    }

    // Filter by pricing model
    if (parsedPricingModel !== undefined) {
      filter["pricing.model"] = parsedPricingModel;
    }

    // 7. EXECUTE QUERY

    let spaces;
    let totalCount;

    // OPEN NOW FILTER
    if (parsedOpenNow === true) {
      const allSpaces = await Space.find(filter)
        .sort(sortOptions)
        .maxTimeMS(5000);

      const openSpaces = allSpaces.filter(
        (space) => getSpaceStatus(space.operatingHours, "Africa/Lagos").isOpen,
      );

      totalCount = openSpaces.length;

      // Apply pagination after checking opening hours
      spaces = openSpaces.slice(skip, skip + itemsPerPage);
    } else {
      const [results, count] = await Promise.all([
        Space.find(filter)
          .sort(sortOptions)
          .skip(skip)
          .limit(itemsPerPage)
          .maxTimeMS(5000),

        Space.countDocuments(filter).maxTimeMS(5000),
      ]);

      spaces = results;
      totalCount = count;
    }

    // ========================================
    // 8. PAGINATION METADATA
    // ========================================

    const pagination = buildPaginationMeta({
      totalCount,
      currentPage,
      itemsPerPage,
    });

    // ========================================
    // 9. RESPONSE
    // ========================================

    return res.status(200).json({
      success: true,
      count: spaces.length,
      pagination,
      data: spaces,
    });
  } catch (error) {
    console.error("Error fetching spaces:", error);

    return res.status(error.statusCode || 500).json({
      success: false,
      message:
        error.statusCode === 400 ? error.message : "Internal server error",
    });
  }
};

// ========================================
// GET SINGLE WORKSPACE
// route GET /api/spaces/:id
// ========================================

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
      return res.status(400).json({
        success: false,
        message: "Invalid workspace ID format",
      });
    }

    console.error("Error fetching space:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

const flattenObject = (obj, prefix = "") => {
  return Object.keys(obj).reduce((acc, key) => {
    const pre = prefix ? `${prefix}.` : "";
    const value = obj[key];

    if (
      value !== null &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      !(value instanceof Date)
    ) {
      Object.assign(acc, flattenObject(value, pre + key));
    } else {
      acc[pre + key] = value;
    }

    return acc;
  }, {});
};

// UPDATE WORKSPACE
// route PATCH /api/spaces/:id

export const updateSpace = async (req, res) => {
  try {
    const { id } = req.params;

    // Validate workspace ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid workspace ID format",
      });
    }

    // Validate request body using Zod
    const validationResult = updateSpaceSchema.safeParse(req.body);

    if (!validationResult.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid update payload",
        errors: validationResult.error.issues.map((issue) => ({
          field: issue.path.join(".") || "body",
          message: issue.message,
        })),
      });
    }

    // Check whether workspace exists
    const space = await Space.findById(id);

    if (!space) {
      return res.status(404).json({
        success: false,
        message: "Workspace not found",
      });
    }

    // Check workspace ownership
if (!canManageSpace(space, req.user)) {
  return res.status(403).json({
    success: false,
    message: "You are not authorized to update this workspace",
  });
}

    // Flatten nested objects for safe partial updates
    const flattenedUpdates = flattenObject(validationResult.data);

    // Keep GeoJSON location as one complete object
    if (validationResult.data.location) {
      delete flattenedUpdates["location.type"];
      delete flattenedUpdates["location.coordinates"];

      flattenedUpdates.location = validationResult.data.location;
    }

    // Update workspace
    const updatedSpace = await Space.findByIdAndUpdate(
      id,
      {
        $set: flattenedUpdates,
      },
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

// Check whether a user can manage a workspace
const canManageSpace = (space, user) => {
  if (user.role === "admin") {
    return true;
  }

  const userId = String(user.id);

  const isCreator =
    String(space.createdBy) === userId;

  const isManager =
    space.manager &&
    String(space.manager) === userId;

  return isCreator || isManager;
};
// DELETE WORKSPACE
// route DELETE /api/spaces/:id

export const deleteSpace = async (req, res) => {
  try {
    const { id } = req.params;

    // Validate workspace ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid workspace ID format",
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

    // Check ownership
    if (!canManageSpace(space, req.user)) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to delete this workspace",
      });
    }

    // Delete workspace
    await space.deleteOne();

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

// NEARBY WORKSPACES

const MAX_RADIUS_METERS = 50000;
const DEFAULT_RADIUS_METERS = 5000;
const DEFAULT_NEARBY_LIMIT = 50;
const MAX_NEARBY_LIMIT = 100;
const QUERY_TIMEOUT_MS = 5000;

const STRICT_NUMBER_REGEX = /^[+-]?(?:\d+\.?\d*|\.\d+)$/;

const parseNumberParam = (value) => {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();

  if (trimmed === "" || !STRICT_NUMBER_REGEX.test(trimmed)) {
    return null;
  }

  const parsed = Number(trimmed);

  return Number.isFinite(parsed) ? parsed : null;
};

// route GET /api/spaces/nearby
export const getNearbySpaces = async (req, res) => {
  try {
    const { latitude, longitude, radius, limit } = req.query;

    const lat = parseNumberParam(latitude);
    const lng = parseNumberParam(longitude);

    // Validate coordinates
    if (lat === null || lng === null) {
      return res.status(400).json({
        success: false,
        message: "Valid latitude and longitude query parameters are required.",
      });
    }

    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return res.status(400).json({
        success: false,
        message:
          "Latitude must be between -90 and 90, and longitude between -180 and 180.",
      });
    }

    // Validate radius
    const distance =
      radius === undefined ? DEFAULT_RADIUS_METERS : parseNumberParam(radius);

    if (distance === null || distance <= 0 || distance > MAX_RADIUS_METERS) {
      return res.status(400).json({
        success: false,
        message: `Radius must be a number greater than 0 and at most ${MAX_RADIUS_METERS} meters.`,
      });
    }

    // Validate limit
    const parsedLimit =
      limit === undefined ? DEFAULT_NEARBY_LIMIT : parseNumberParam(limit);

    if (
      parsedLimit === null ||
      !Number.isInteger(parsedLimit) ||
      parsedLimit < 1 ||
      parsedLimit > MAX_NEARBY_LIMIT
    ) {
      return res.status(400).json({
        success: false,
        message: `Limit must be an integer between 1 and ${MAX_NEARBY_LIMIT}.`,
      });
    }

    // Geospatial query
    const filter = {
      location: {
        $near: {
          $geometry: {
            type: "Point",
            coordinates: [lng, lat],
          },
          $maxDistance: distance,
        },
      },
    };

    const spaces = await Space.find(filter)
      .select("-__v")
      .limit(parsedLimit)
      .maxTimeMS(QUERY_TIMEOUT_MS)
      .lean();

    return res.status(200).json({
      success: true,
      count: spaces.length,
      data: spaces,
    });
  } catch (error) {
    console.error("[GET /api/spaces/nearby] Failed to fetch nearby spaces:", {
      message: error?.message,
      code: error?.code,
    });

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};
