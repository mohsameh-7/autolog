import { Router } from "express";
import { query } from "../db.js";
import { requireAuth } from "../middleware/requireAuth.js";

const router = Router();

// GET /api/service-types  -> { serviceTypes: [{ id, name }] }  (fills the type dropdown)
router.get("/", requireAuth, async (req, res) => {
  const { rows } = await query("SELECT id, name FROM service_types ORDER BY name");
  res.json({ serviceTypes: rows });
});

export default router;
