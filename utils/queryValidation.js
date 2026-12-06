/**
 * Parses an optional boolean query parameter.
 * Returns:
 * - undefined: parameter omitted
 * - true/false: valid boolean
 * - null: invalid value
 */
export const parseBooleanParam = (value) => {
  if (value === undefined) {
    return undefined;
  }

  if (typeof value !== "string") {
    return null;
  }

  const normalized = value.trim().toLowerCase();

  if (normalized === "true") return true;
  if (normalized === "false") return false;

  return null;
};

/**
 * Validates an optional enum query parameter.
 * Returns:
 * - undefined: parameter omitted
 * - matched allowlist value: valid
 * - null: invalid value
 */
export const parseEnumParam = (
  value,
  allowedValues,
  { caseInsensitive = true } = {},
) => {
  if (value === undefined) {
    return undefined;
  }

  if (
    typeof value !== "string" ||
    !Array.isArray(allowedValues) ||
    !allowedValues.every((item) => typeof item === "string")
  ) {
    return null;
  }

  const trimmed = value.trim();

  if (!trimmed) {
    return null;
  }

  if (caseInsensitive) {
    const target = trimmed.toLowerCase();

    return (
      allowedValues.find(
        (item) => item.toLowerCase() === target,
      ) ?? null
    );
  }

  return allowedValues.includes(trimmed) ? trimmed : null;
};