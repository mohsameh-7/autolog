import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "node:crypto";
import { config } from "../config.js";
import { query } from "../db.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { body, text, isEmail, sendInvalid } from "../validate.js";

const router = Router();

// Used when the email is unknown, so a wrong email and a wrong password take the same time.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", config.bcryptCost);

const publicUser = (u) => ({ id: u.id, email: u.email, display_name: u.display_name, role: u.role });
const sha256 = (s) => crypto.createHash("sha256").update(s).digest("hex");
const cookieBase = { httpOnly: true, secure: config.isProd, sameSite: "lax", path: "/" };

function setLoginCookie(res, userId) {
  const token = jwt.sign({ sub: userId }, config.jwtSecret, {
    algorithm: "HS256",
    expiresIn: `${config.tokenDays}d`,
  });
  res.cookie("token", token, { ...cookieBase, maxAge: config.tokenDays * 24 * 60 * 60 * 1000 });
}

function checkPassword(password) {
  if (password.length < 8) return "Password must be at least 8 characters.";
  if (Buffer.byteLength(password) > 72) return "Password is too long (72 bytes at most).";
  return null;
}

// POST /api/auth/register  { email, password, display_name? }
router.post("/register", async (req, res) => {
  const b = body(req);
  const email = text(b.email).toLowerCase();
  const password = typeof b.password === "string" ? b.password : "";
  const displayName = text(b.display_name);
  const errors = {};

  if (!isEmail(email)) errors.email = "Enter a valid email address.";
  const pwError = checkPassword(password);
  if (pwError) errors.password = pwError;
  if (displayName.length > 80) errors.display_name = "Display name must be 80 characters or fewer.";
  if (Object.keys(errors).length) return sendInvalid(res, errors);

  const hash = await bcrypt.hash(password, config.bcryptCost);
  try {
    // The role is never read from the request. The database default ("user") is always used.
    const { rows } = await query(
      "INSERT INTO users (email, password_hash, display_name) VALUES ($1, $2, $3) RETURNING id, email, display_name, role",
      [email, hash, displayName || null]
    );
    setLoginCookie(res, rows[0].id);
    return res.status(201).json({ user: publicUser(rows[0]) });
  } catch (err) {
    if (err.code === "23505") {
      return res.status(409).json({
        error: "An account with this email already exists.",
        fields: { email: "This email is already registered." },
      });
    }
    throw err;
  }
});

// POST /api/auth/login  { email, password }
router.post("/login", async (req, res) => {
  const b = body(req);
  const email = text(b.email).toLowerCase();
  const password = typeof b.password === "string" ? b.password : "";
  const errors = {};
  if (!email) errors.email = "Enter your email.";
  if (!password) errors.password = "Enter your password.";
  if (Object.keys(errors).length) return sendInvalid(res, errors);

  const { rows } = await query(
    "SELECT id, email, display_name, role, password_hash FROM users WHERE lower(email) = $1",
    [email]
  );
  const user = rows[0];

  let ok = false;
  try {
    ok = await bcrypt.compare(password, user ? user.password_hash : DUMMY_HASH);
  } catch {
    ok = false;
  }
  // Same message for "no such email" and "wrong password".
  if (!user || !ok) return res.status(401).json({ error: "Invalid email or password." });

  setLoginCookie(res, user.id);
  return res.json({ user: publicUser(user) });
});

// POST /api/auth/logout
router.post("/logout", (req, res) => {
  res.clearCookie("token", cookieBase);
  res.json({ ok: true });
});

// GET /api/auth/me  (who am I?)
router.get("/me", requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

// POST /api/auth/forgot  { email }
router.post("/forgot", async (req, res) => {
  const email = text(body(req).email).toLowerCase();
  if (!isEmail(email)) return sendInvalid(res, { email: "Enter a valid email address." });

  const token = crypto.randomBytes(32).toString("hex");
  const { rowCount } = await query(
    "UPDATE users SET reset_token_hash = $1, reset_expires_at = now() + interval '30 minutes' WHERE lower(email) = $2",
    [sha256(token), email]
  );
  // No email service yet: in development the link is printed in the terminal.
  if (rowCount && !config.isProd) {
    console.log(`Password reset link (development only): http://localhost:5173/reset?token=${token}`);
  }
  // Same answer whether or not the email exists.
  res.json({ message: "If that email has an account, a reset link is on its way." });
});

// POST /api/auth/reset  { token, password }
router.post("/reset", async (req, res) => {
  const b = body(req);
  const token = text(b.token);
  const password = typeof b.password === "string" ? b.password : "";
  const errors = {};
  if (!/^[0-9a-f]{64}$/.test(token)) errors.token = "The reset link is not valid.";
  const pwError = checkPassword(password);
  if (pwError) errors.password = pwError;
  if (Object.keys(errors).length) return sendInvalid(res, errors);

  const hash = await bcrypt.hash(password, config.bcryptCost);
  const { rowCount } = await query(
    "UPDATE users SET password_hash = $1, reset_token_hash = NULL, reset_expires_at = NULL WHERE reset_token_hash = $2 AND reset_expires_at > now()",
    [hash, sha256(token)]
  );
  if (!rowCount) {
    return res.status(400).json({ error: "This reset link is invalid or has expired. Request a new one." });
  }
  res.json({ message: "Password updated. You can log in now." });
});

export default router;
