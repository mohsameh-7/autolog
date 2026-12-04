import { Router } from "express";
import { query } from "../db.js";
import { requireAuth, requireRole } from "../middleware/requireAuth.js";

const router = Router();

// GET /api/admin/users  (admins only; never includes password hashes)
router.get("/users", requireAuth, requireRole("admin"), async (req, res) => {
  const { rows } = await query(
    "SELECT id, email, display_name, role, created_at FROM users ORDER BY created_at DESC LIMIT 200"
  );
  res.json({ users: rows });
});

export default router;
