import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api.js";

const today = () => new Date().toISOString().slice(0, 10);

// Routes: /service (add) and /service/:id (edit)
export default function LogService() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [cars, setCars] = useState([]);
  const [types, setTypes] = useState([]);
  const [form, setForm] = useState({ car_id: "", service_type_id: "", service_date: today(), odometer_km: "", note: "" });
  const [lastOdo, setLastOdo] = useState(null);
  const [fields, setFields] = useState({});
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  const handle = (err) => (err.status === 401 ? navigate("/login") : setMessage(err.message));

  // 1. Fill the dropdowns (and the form, when editing).
  useEffect(() => {
    async function load() {
      try {
        const [{ cars }, { serviceTypes }] = await Promise.all([api.get("/cars"), api.get("/service-types")]);
        setCars(cars);
        setTypes(serviceTypes);
        if (id) {
          const { service: s } = await api.get(`/maintenance/${id}`);
          setForm({
            car_id: s.car_id,
            service_type_id: s.service_type_id,
            service_date: s.service_date,
            odometer_km: String(s.odometer_km),
            note: s.note ?? "",
          });
        } else if (cars[0]) {
          setForm((f) => ({ ...f, car_id: cars[0].id }));
        }
      } catch (err) {
        handle(err);
      }
    }
    load();
  }, [id]);

  // 2. Get the car's last odometer reading for the "check this number" warning.
  useEffect(() => {
    if (!form.car_id) return;
    api.get(`/cars/${form.car_id}/last-odometer`).then((d) => setLastOdo(d.last_odometer_km)).catch(() => {});
  }, [form.car_id]);

  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const lowReading = !id && lastOdo !== null && form.odometer_km !== "" && Number(form.odometer_km) < lastOdo;

  // 3. Save: POST to add, PUT to edit. The server checks everything again.
  async function onSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setFields({});
    setMessage("");
    const payload = { ...form, odometer_km: form.odometer_km === "" ? null : Number(form.odometer_km) };
    try {
      if (id) await api.put(`/maintenance/${id}`, payload);
      else await api.post("/maintenance", payload);
      navigate("/history");
    } catch (err) {
      setFields(err.fields);
      if (err.status === 401) navigate("/login");
      else setMessage(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="container">
      <h1>{id ? "Edit service" : "Log a service"}</h1>
      <p className="sub">Record what was done and the odometer reading.</p>
      <div className="card">
        <form onSubmit={onSubmit}>
          <div className="grid">
            <div className="f">
              <label htmlFor="car_id">Car</label>
              <select id="car_id" name="car_id" value={form.car_id} onChange={update}>
                {cars.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <p className="err">{fields.car_id}</p>
            </div>
            <div className="f">
              <label htmlFor="service_type_id">Service type</label>
              <select id="service_type_id" name="service_type_id" value={form.service_type_id} onChange={update}>
                <option value="">Choose a type</option>
                {types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              <p className="err">{fields.service_type_id}</p>
            </div>
            <div className="f">
              <label htmlFor="service_date">Service date</label>
              <input id="service_date" type="date" name="service_date" max={today()} value={form.service_date} onChange={update} />
              <p className="err">{fields.service_date}</p>
            </div>
            <div className="f">
              <label htmlFor="odometer_km">Odometer <span className="hint">(km)</span></label>
              <input id="odometer_km" type="number" name="odometer_km" min="0" value={form.odometer_km} onChange={update} />
              <p className="err">{fields.odometer_km}</p>
              {lowReading && <p className="warn">Heads up: the last logged reading for this car is {lastOdo.toLocaleString("en-US")} km. Check this number.</p>}
            </div>
          </div>
          <div className="f">
            <label htmlFor="note">Note <span className="hint">(optional)</span></label>
            <textarea id="note" name="note" value={form.note} onChange={update} />
            <p className="err">{fields.note}</p>
          </div>
          {message && <p className="err">{message}</p>}
          <div className="row">
            <button className="btn" disabled={saving}>{saving ? "Saving..." : id ? "Save changes" : "Save service"}</button>
            <Link className="btn alt" to="/history">Cancel</Link>
          </div>
        </form>
      </div>
  </main>
  );
}
