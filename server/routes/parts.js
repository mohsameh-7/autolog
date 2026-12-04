import { Router } from "express";
import { query } from "../db.js";
import { requireAuth, requireRole } from "../middleware/requireAuth.js";
import { body, text, toInt, sendInvalid, uuidParam } from "../validate.js";

const router = Router();
router.param("id", uuidParam);
// Guard each route (not the whole router) so unknown /api paths still return a clean 404.
const guard = [requireAuth, requireRole("user", "admin")];

function readPart(req) {
  const b = body(req);
  const errors = {};
  const name = text(b.name);
  const quantity = b.quantity === undefined || b.quantity === "" ? 1 : toInt(b.quantity);
  if (!name) errors.name = "Part name is required.";
  else if (name.length > 100) errors.name = "Part name must be 100 characters or fewer.";
  if (!(quantity >= 1 && quantity <= 1000)) errors.quantity = "Quantity must be a whole number from 1 to 1000.";
  return { errors, v: { name, quantity } };
}

// GET /api/maintenance/:id/parts
router.get("/maintenance/:id/parts", guard, async (req, res) => {
  const owned = await query("SELECT 1 FROM maintenance WHERE id = $1 AND user_id = $2", [req.params.id, req.user.id]);
  if (!owned.rowCount) return res.status(404).json({ error: "Service not found." });
  const { rows } = await query(
    "SELECT id, name, quantity FROM parts WHERE maintenance_id = $1 AND user_id = $2 ORDER BY created_at",
    [req.params.id, req.user.id]
  );
  res.json({ parts: rows });
});

// POST /api/maintenance/:id/parts   { name, quantity? }
router.post("/maintenance/:id/parts", guard, async (req, res) => {
  const { errors, v } = readPart(req);
  if (Object.keys(errors).length) return sendInvalid(res, errors);
  const { rows } = await query(
    `INSERT INTO parts (user_id, maintenance_id, name, quantity)
     SELECT $1::uuid, m.id, $3::text, $4::int FROM maintenance m WHERE m.id = $2::uuid AND m.user_id = $1::uuid
     RETURNING id, name, quantity`,
    [req.user.id, req.params.id, v.name, v.quantity]
  );
  if (!rows[0]) return res.status(404).json({ error: "Service not found." });
  res.status(201).json({ part: rows[0] });
});

// PUT /api/parts/:id   { name, quantity? }
router.put("/parts/:id", guard, async (req, res) => {
  const { errors, v } = readPart(req);
  if (Object.keys(errors).length) return sendInvalid(res, errors);
  const { rows } = await query(
    "UPDATE parts SET name = $3, quantity = $4 WHERE id = $1 AND user_id = $2 RETURNING id, name, quantity",
    [req.params.id, req.user.id, v.name, v.quantity]
  );
  if (!rows[0]) return res.status(404).json({ error: "Part not found." });
  res.json({ part: rows[0] });
});

// DELETE /api/parts/:id
router.delete("/parts/:id", guard, async (req, res) => {
  const { rowCount } = await query("DELETE FROM parts WHERE id = $1 AND user_id = $2", [req.params.id, req.user.id]);
  if (!rowCount) return res.status(404).json({ error: "Part not found." });
  res.status(204).end();
});

export default router;
