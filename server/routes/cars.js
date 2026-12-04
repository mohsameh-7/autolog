import { Router } from "express";
import { query } from "../db.js";
import { requireAuth, requireRole } from "../middleware/requireAuth.js";
import { body, text, toInt, sendInvalid, uuidParam } from "../validate.js";

const router = Router();
router.use(requireAuth, requireRole("user", "admin")); // car owners only
router.param("id", uuidParam);

function readCar(req) {
  const b = body(req);
  const errors = {};
  const name = text(b.name);
  const make = text(b.make);
  const model = text(b.model);
  const year = b.year === undefined || b.year === null || b.year === "" ? null : toInt(b.year);

  if (!name) errors.name = "Car name is required.";
  else if (name.length > 80) errors.name = "Car name must be 80 characters or fewer.";
  if (make.length > 60) errors.make = "Make must be 60 characters or fewer.";
  if (model.length > 60) errors.model = "Model must be 60 characters or fewer.";
  if (year !== null && !(year >= 1886 && year <= 2100)) errors.year = "Year must be a whole number from 1886 to 2100.";

  return { errors, v: { name, make: make || null, model: model || null, year } };
}

const COLUMNS = "id, name, make, model, year, created_at";

// GET /api/cars
router.get("/", async (req, res) => {
  const { rows } = await query(`SELECT ${COLUMNS} FROM cars WHERE user_id = $1 ORDER BY created_at`, [req.user.id]);
  res.json({ cars: rows });
});

// POST /api/cars
router.post("/", async (req, res) => {
  const { errors, v } = readCar(req);
  if (Object.keys(errors).length) return sendInvalid(res, errors);
  const { rows } = await query(
    `INSERT INTO cars (user_id, name, make, model, year) VALUES ($1, $2, $3, $4, $5) RETURNING ${COLUMNS}`,
    [req.user.id, v.name, v.make, v.model, v.year]
  );
  res.status(201).json({ car: rows[0] });
});

// PUT /api/cars/:id
router.put("/:id", async (req, res) => {
  const { errors, v } = readCar(req);
  if (Object.keys(errors).length) return sendInvalid(res, errors);
  const { rows } = await query(
    `UPDATE cars SET name = $3, make = $4, model = $5, year = $6 WHERE id = $1 AND user_id = $2 RETURNING ${COLUMNS}`,
    [req.params.id, req.user.id, v.name, v.make, v.model, v.year]
  );
  if (!rows[0]) return res.status(404).json({ error: "Car not found." });
  res.json({ car: rows[0] });
});

// DELETE /api/cars/:id  (also deletes that car's services and parts)
router.delete("/:id", async (req, res) => {
  const { rowCount } = await query("DELETE FROM cars WHERE id = $1 AND user_id = $2", [req.params.id, req.user.id]);
  if (!rowCount) return res.status(404).json({ error: "Car not found." });
  res.status(204).end();
});

// GET /api/cars/:id/last-odometer  -> { last_odometer_km } (null if no services yet)
router.get("/:id/last-odometer", async (req, res) => {
  const { rows } = await query(
    `SELECT max(m.odometer_km) AS last_odometer_km
       FROM cars c LEFT JOIN maintenance m ON m.car_id = c.id
      WHERE c.id = $1 AND c.user_id = $2
      GROUP BY c.id`,
    [req.params.id, req.user.id]
  );
  if (!rows[0]) return res.status(404).json({ error: "Car not found." });
  res.json({ last_odometer_km: rows[0].last_odometer_km });
});

export default router;
