const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;

// Allows an optional sign followed by digits.
// Leading and trailing whitespace is removed before validation.
const STRICT_INT_REGEX = /^[+-]?\d+$/;

function parsePositiveSafeInt(value, fallback, maxAllowed = Infinity) {
  if (value === undefined) {
    return fallback;
  }

  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  if (!STRICT_INT_REGEX.test(trimmed)) {
    return null;
  }

  const num = Number(trimmed);
  if (!Number.isSafeInteger(num) || num < 1 || num > maxAllowed) {
    return null;
  }

  return num;
}

export function getOffsetPagination({
  page,
  limit,
  defaultPage = DEFAULT_PAGE,
  defaultLimit = DEFAULT_LIMIT,
  maxLimit = MAX_LIMIT,
} = {}) {
  const currentPage = parsePositiveSafeInt(page, defaultPage);
  const itemsPerPage = parsePositiveSafeInt(limit, defaultLimit, maxLimit);

  if (currentPage === null || itemsPerPage === null) {
    const error = new Error(
      `Invalid pagination: 'page' must be an integer >= 1 and 'limit' must be an integer between 1 and ${maxLimit}.`,
    );
    error.statusCode = 400;
    error.code = "INVALID_PAGINATION";
    throw error;
  }

  const skip = (currentPage - 1) * itemsPerPage;
  if (!Number.isSafeInteger(skip)) {
    const error = new Error("Requested page offset exceeds safe integer range.");
    error.statusCode = 400;
    error.code = "PAGINATION_OVERFLOW";
    throw error;
  }

  return {
    currentPage,
    itemsPerPage,
    skip,
  };
}

export function buildPaginationMeta({ totalCount, currentPage, itemsPerPage }) {
  const safeTotal = Math.max(0, totalCount);
  const totalPages = Math.max(1, Math.ceil(safeTotal / itemsPerPage));

  return {
    totalCount: safeTotal,
    totalPages,
    currentPage,
    itemsPerPage,
    hasPrevPage: currentPage > 1,
    hasNextPage: currentPage < totalPages,
  };
}