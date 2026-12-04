const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isUuid = (v) => typeof v === "string" && UUID.test(v);

export const isEmail = (v) =>
  typeof v === "string" && v.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

// Trimmed string, or "" when the value is not a string.
export const text = (v) => (typeof v === "string" ? v.trim() : "");

// Whole number from a number or a numeric string, otherwise NaN.
export function toInt(v) {
  if (typeof v === "number") return Number.isInteger(v) ? v : NaN;
  if (typeof v === "string" && /^-?\d+$/.test(v.trim())) return Number(v.trim());
  return NaN;
}

export function isRealDate(v) {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

// One day of slack, so users in time zones ahead of the server (like Cairo) can still pick "today".
export function isFutureDate(v) {
  const limit = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  return v > limit;
}

// The request body as a plain object (never undefined).
export const body = (req) =>
  req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};

export const sendInvalid = (res, fields) =>
  res.status(400).json({ error: "Some fields are not valid. Please fix them and try again.", fields });

// Use with router.param("id", uuidParam): rejects ids that are not UUIDs.
export function uuidParam(req, res, next, value) {
  if (!isUuid(value)) return res.status(400).json({ error: "The id in the address is not valid." });
  next();
}
