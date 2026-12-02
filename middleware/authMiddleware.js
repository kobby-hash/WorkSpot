import "dotenv/config";
import jwt from "jsonwebtoken";


const JWT_SECRET = process.env.JWT_SECRET;
const ALLOWED_ALGORITHMS = ["HS256"];
const EXPECTED_ISSUER = process.env.JWT_ISSUER;     // Optional: e.g. "auth.example.com"
const EXPECTED_AUDIENCE = process.env.JWT_AUDIENCE;   // Optional: e.g. "api.example.com"

if (!JWT_SECRET || JWT_SECRET.length < 32) {
  throw new Error("FATAL: JWT_SECRET must be set and at least 32 characters long.");
}

function extractBearerToken(authorizationHeader) {
  if (typeof authorizationHeader !== "string") {
    return null;
  }

  // Match "Bearer <token>" with single-space separation and non-empty token
  const match = authorizationHeader.match(/^Bearer\s+(\S+)$/i);
  return match ? match[1] : null;
}

function unauthorized(res, message, code = "UNAUTHORIZED") {
  res.setHeader("WWW-Authenticate", `Bearer realm="api", error="invalid_token"`);
  return res.status(401).json({
    success: false,
    code,
    message,
  });
}

/**
 * Verifies the Bearer JWT and attaches normalized user identity to `req.user`.
 */
export const protect = (req, res, next) => {
  try {
    const token = extractBearerToken(req.headers.authorization);

    if (!token) {
      return unauthorized(
        res,
        "Authentication required. Please log in.",
        "MISSING_TOKEN"
      );
    }

    const verifyOptions = {
      algorithms: ALLOWED_ALGORITHMS,
      ...(EXPECTED_ISSUER ? { issuer: EXPECTED_ISSUER } : {}),
      ...(EXPECTED_AUDIENCE ? { audience: EXPECTED_AUDIENCE } : {}),
    };

    const payload = jwt.verify(token, JWT_SECRET, verifyOptions);

    if (
      typeof payload !== "object" ||
      payload === null ||
      typeof payload.id !== "string" ||
      payload.id.trim() === ""
    ) {
      return unauthorized(
        res,
        "Invalid authentication token payload.",
        "INVALID_PAYLOAD"
      );
    }

    // Normalize role(s) so downstream checks work consistently
    const normalizedRole =
      typeof payload.role === "string" ? payload.role.toLowerCase() : null;

    req.user = Object.freeze({
      id: payload.id,
      role: normalizedRole,
      tokenExp: payload.exp,
    });

    return next();
  } catch (error) {
    if (error.name === "TokenExpiredError") {
      return unauthorized(
        res,
        "Your session has expired. Please log in again.",
        "TOKEN_EXPIRED"
      );
    }

    return unauthorized(
      res,
      "Invalid or expired authentication token.",
      "INVALID_TOKEN"
    );
  }
};

/**
 * Restricts access to users matching at least one allowed role.
 * Must be placed after `protect`.
 */
export const authorize = (...allowedRoles) => {
  const normalizedAllowed = allowedRoles.map((r) => String(r).toLowerCase());

  if (normalizedAllowed.length === 0) {
    throw new Error("authorize() requires at least one role.");
  }

  return (req, res, next) => {
    if (!req.user || !req.user.id) {
      return unauthorized(
        res,
        "Authentication required.",
        "UNAUTHENTICATED"
      );
    }

    if (!req.user.role || !normalizedAllowed.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        code: "FORBIDDEN",
        message: "You do not have permission to perform this action.",
      });
    }

    return next();
  };
};