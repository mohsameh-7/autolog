import express from "express";
import cookieParser from "cookie-parser";
import authRoutes from "./routes/auth.js";
import serviceTypeRoutes from "./routes/serviceTypes.js";
import carRoutes from "./routes/cars.js";
import maintenanceRoutes from "./routes/maintenance.js";
import partsRoutes from "./routes/parts.js";
import adminRoutes from "./routes/admin.js";

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "20kb" }));
app.use(cookieParser());

app.get("/api/health", (req, res) => res.json({ ok: true }));
app.use("/api/auth", authRoutes);
app.use("/api/service-types", serviceTypeRoutes);
app.use("/api/cars", carRoutes);
app.use("/api/maintenance", maintenanceRoutes);
app.use("/api", partsRoutes); // /api/maintenance/:id/parts and /api/parts/:id
app.use("/api/admin", adminRoutes);

app.use("/api", (req, res) => res.status(404).json({ error: "Route not found." }));

// Last stop for errors: clear message for the user, details only in the server log.
app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") return res.status(400).json({ error: "The request body is not valid JSON." });
  if (err.type === "entity.too.large") return res.status(413).json({ error: "The request body is too large." });
  console.error(err);
  res.status(500).json({ error: "Something went wrong on the server. Please try again." });
});

export default app;
