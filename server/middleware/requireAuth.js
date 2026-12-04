import jwt from "jsonwebtoken";
import { config } from "../config.js";
import { query } from "../db.js";

// Step 1: is the visitor logged in? Reads the cookie, checks the token,
// then loads the user from the database so a deleted user or a changed role takes effect at once.
export async function requireAuth(req, res, next) {
  const token = req.cookies?.token;
  if (!token) return res.status(401).json({ error: "Please log in to continue." });

  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret, { algorithms: ["HS256"] });
  } catch (err) {
    const expired = err.name === "TokenExpiredError";
    return res.status(401).json({
      error: expired ? "Your session has expired. Please log in again." : "Your login is not valid. Please log in again.",
    });
  }

  const { rows } = await query("SELECT id, email, display_name, role FROM users WHERE id = $1", [payload.sub]);
  if (!rows[0]) return res.status(401).json({ error: "This account no longer exists." });

  req.user = rows[0]; // never contains password_hash
  next();
}

// Step 2: is the logged-in user allowed? Example: requireRole("user", "admin")
export const requireRole = (...roles) => (req, res, next) =>
  roles.includes(req.user?.role)
    ? next()
    : res.status(403).json({ error: "You do not have permission to do this." });
