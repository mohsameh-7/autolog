import { Router } from "express";
import { query } from "../db.js";
import { requireAuth, requireRole } from "../middleware/requireAuth.js";
import { body, text, toInt, isUuid, isRealDate, isFutureDate, sendInvalid, uuidParam } from "../validate.js";

const router = Router();
router.use(requireAuth, requireRole("user", "admin"));
router.param("id", uuidParam);

// One query shape for the history list and for a single service.
const SELECT = `
  SELECT m.id, m.car_id, c.name AS car_name, m.service_type_id, st.name AS service_type,
         m.service_date, m.odometer_km, m.note, m.created_at,
         (SELECT count(*)::int FROM parts p WHERE p.maintenance_id = m.id) AS parts_count
    FROM maintenance m
    JOIN cars c ON c.id = m.car_id
    JOIN service_types st ON st.id = m.service_type_id`;

async function findOne(userId, id) {
  const { rows } = await query(`${SELECT} WHERE m.id = $1 AND m.user_id = $2`, [id, userId]);
  if (!rows[0]) return null;
  const parts = await query(
    "SELECT id, name, quantity FROM parts WHERE maintenance_id = $1 AND user_id = $2 ORDER BY created_at",
    [id, userId]
  );
  return { ...rows[0], parts: parts.rows };
}

function readService(req) {
  const b = body(req);
  const errors = {};
  const v = {
    car_id: b.car_id,
    service_type_id: b.service_type_id,
    service_date: typeof b.service_date === "string" ? b.service_date.trim() : b.service_date,
    odometer_km: toInt(b.odometer_km),
    note: text(b.note) || null,
  };
  if (!isUuid(v.car_id)) errors.car_id = "Choose one of your cars.";
  if (!isUuid(v.service_type_id)) errors.service_type_id = "Choose a service type.";
  if (!isRealDate(v.service_date)) errors.service_date = "Enter a valid date (YYYY-MM-DD).";
  else if (isFutureDate(v.service_date)) errors.service_date = "The date cannot be in the future.";
  if (!(v.odometer_km >= 0 && v.odometer_km <= 9999999)) {
    errors.odometer_km = "Odometer must be a whole number from 0 to 9,999,999.";
  }
  if (v.note && v.note.length > 500) errors.note = "Note must be 500 characters or fewer.";
  return { errors, v };
}

// GET /api/maintenance?carId=&typeId=&limit=&offset=   (service history, newest first)
router.get("/", async (req, res) => {
  const { carId, typeId } = req.query;
  const errors = {};
  if (carId !== undefined && !isUuid(carId)) errors.carId = "carId must be a valid id.";
  if (typeId !== undefined && !isUuid(typeId)) errors.typeId = "typeId must be a valid id.";
  const limit = req.query.limit === undefined ? 50 : toInt(req.query.limit);
  const offset = req.query.offset === undefined ? 0 : toInt(req.query.offset);
  if (!(limit >= 1 && limit <= 200)) errors.limit = "limit must be a whole number from 1 to 200.";
  if (!(offset >= 0)) errors.offset = "offset must be a whole number, 0 or more.";
  if (Object.keys(errors).length) return sendInvalid(res, errors);

  const { rows } = await query(
    `${SELECT}
      WHERE m.user_id = $1
        AND ($2::uuid IS NULL OR m.car_id = $2::uuid)
        AND ($3::uuid IS NULL OR m.service_type_id = $3::uuid)
      ORDER BY m.service_date DESC, m.created_at DESC
      LIMIT $4 OFFSET $5`,
    [req.user.id, carId ?? null, typeId ?? null, limit, offset]
  );
  res.json({ services: rows });
});

// GET /api/maintenance/:id   (one service with its parts, used by the edit form)
router.get("/:id", async (req, res) => {
  const service = await findOne(req.user.id, req.params.id);
  if (!service) return res.status(404).json({ error: "Service not found." });
  res.json({ service });
});

// POST /api/maintenance   { car_id, service_type_id, service_date, odometer_km, note? }
router.post("/", async (req, res) => {
  const { errors, v } = readService(req);
  if (Object.keys(errors).length) return sendInvalid(res, errors);
  try {
    // The SELECT only returns a row when the car belongs to the logged-in user.
    const { rows } = await query(
      `INSERT INTO maintenance (user_id, car_id, service_type_id, service_date, odometer_km, note)
       SELECT $1::uuid, c.id, $3::uuid, $4::date, $5::int, $6::text
         FROM cars c WHERE c.id = $2::uuid AND c.user_id = $1::uuid
       RETURNING id`,
      [req.user.id, v.car_id, v.service_type_id, v.service_date, v.odometer_km, v.note]
    );
    if (!rows[0]) {
      return res.status(404).json({ error: "Car not found.", fields: { car_id: "Choose one of your cars." } });
    }
    res.status(201).json({ service: await findOne(req.user.id, rows[0].id) });
  } catch (err) {
    if (err.code === "23503") {
      return res.status(400).json({
        error: "Unknown service type.",
        fields: { service_type_id: "Choose a service type from the list." },
      });
    }
    throw err;
  }
});

// PUT /api/maintenance/:id   (same body as POST)
router.put("/:id", async (req, res) => {
  const { errors, v } = readService(req);
  if (Object.keys(errors).length) return sendInvalid(res, errors);
  try {
    const { rowCount } = await query(
      `UPDATE maintenance
          SET car_id = $3::uuid, service_type_id = $4::uuid, service_date = $5::date, odometer_km = $6::int, note = $7::text
        WHERE id = $1::uuid AND user_id = $2::uuid
          AND EXISTS (SELECT 1 FROM cars c WHERE c.id = $3::uuid AND c.user_id = $2::uuid)`,
      [req.params.id, req.user.id, v.car_id, v.service_type_id, v.service_date, v.odometer_km, v.note]
    );
    if (!rowCount) return res.status(404).json({ error: "Service not found, or the car is not yours." });
    res.json({ service: await findOne(req.user.id, req.params.id) });
  } catch (err) {
    if (err.code === "23503") {
      return res.status(400).json({
        error: "Unknown service type.",
        fields: { service_type_id: "Choose a service type from the list." },
      });
    }
    throw err;
  }
});

// DELETE /api/maintenance/:id  (also deletes its parts)
router.delete("/:id", async (req, res) => {
  const { rowCount } = await query("DELETE FROM maintenance WHERE id = $1 AND user_id = $2", [
    req.params.id,
    req.user.id,
  ]);
  if (!rowCount) return res.status(404).json({ error: "Service not found." });
  res.status(204).end();
});

export default router;
