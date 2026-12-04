
import { useEffect, useState } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  Navigate,
  useNavigate,
} from "react-router-dom";
import { api } from "./api";
import LogService from "./pages/LogService";
import "./App.css";

function AuthPage({ mode, onLogin }) {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const result =
        mode === "register"
          ? await api.post("/auth/register", {
              email,
              password,
              display_name: displayName,
            })
          : await api.post("/auth/login", { email, password });

      onLogin(result.user);
      navigate("/");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-page">
      <header className="auth-banner">
        <Link to="/login" className="auth-brand">
          AutoLog
        </Link>
      </header>

      <main className="auth-container">
        <div className="card">
          <h1 style={{ fontSize: 32 }}>
            {mode === "register" ? "Create account" : "Welcome back"}
          </h1>

          <p className="sub">
            Your car’s care, all in one place.
          </p>

          <form onSubmit={submit}>
            {mode === "register" && (
              <div className="f">
                <label>Your name</label>
                <input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Your name"
                />
              </div>
            )}

            <div className="f">
              <label>Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </div>

            <div className="f">
              <label>Password</label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
              />
            </div>

            {error && <p className="err">{error}</p>}

            <button className="btn" disabled={loading}>
              {loading
                ? "Please wait..."
                : mode === "register"
                  ? "Create account"
                  : "Log in"}
            </button>
          </form>

          <p style={{ marginTop: 18 }}>
            {mode === "register"
              ? "Already have an account? "
              : "New to AutoLog? "}
            <Link to={mode === "register" ? "/login" : "/register"}>
              {mode === "register" ? "Log in" : "Create account"}
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}

function Dashboard() {
  const [cars, setCars] = useState([]);
  const [services, setServices] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([api.get("/cars"), api.get("/maintenance?limit=5")])
      .then(([carData, serviceData]) => {
        setCars(carData.cars || []);
        setServices(serviceData.services || []);
      })
      .catch((err) => setError(err.message));
  }, []);

  return (
    <main className="container">
      <h1 style={{ fontSize: 34 }}>Dashboard</h1>
      <p className="sub">Your vehicle maintenance at a glance.</p>

      {error && <p className="err">{error}</p>}

      <div className="grid" style={{ marginTop: 22 }}>
        <div className="card">
          <p className="sub">My vehicles</p>
          <h2 style={{ fontSize: 32 }}>{cars.length}</h2>
          <Link to="/cars">Manage cars →</Link>
        </div>

        <div className="card">
          <p className="sub">Recent services</p>
          <h2 style={{ fontSize: 32 }}>{services.length}</h2>
          <Link to="/history">View history →</Link>
        </div>
      </div>

      <div className="card">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <h2>Quick actions</h2>
          <Link className="btn" to="/service">
            + Log a service
          </Link>
        </div>

        <p style={{ marginTop: 12 }}>
          Keep track of repairs, maintenance, dates, and odometer readings.
        </p>
      </div>

      <div className="card">
        <h2>Recent maintenance</h2>

        {services.length === 0 ? (
          <p className="sub">No service records yet.</p>
        ) : (
          services.map((s) => (
            <div
              key={s.id}
              className="row"
              style={{
                justifyContent: "space-between",
                padding: "12px 0",
                borderBottom: "1px solid #e5eaf2",
              }}
            >
              <div>
                <strong>{s.service_type}</strong>
                <p className="sub">
                  {s.car_name} · {s.service_date}
                </p>
              </div>

              <span>
                {Number(s.odometer_km).toLocaleString()} km
              </span>
            </div>
          ))
        )}
      </div>
    </main>
  );
}

function CarsPage() {
  const [cars, setCars] = useState([]);
  const [name, setName] = useState("");
  const [make, setMake] = useState("");
  const [model, setModel] = useState("");
  const [year, setYear] = useState("");
  const [error, setError] = useState("");

  async function loadCars() {
    try {
      const data = await api.get("/cars");
      setCars(data.cars || []);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadCars();
  }, []);

  async function addCar(e) {
    e.preventDefault();
    setError("");

    try {
      await api.post("/cars", {
        name,
        make,
        model,
        year: year ? Number(year) : null,
      });

      setName("");
      setMake("");
      setModel("");
      setYear("");

      await loadCars();
    } catch (err) {
      setError(err.message);
    }
  }

  async function deleteCar(id) {
    if (!window.confirm("Delete this car and its service records?")) return;

    try {
      await api.del(`/cars/${id}`);
      await loadCars();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <main className="container">
      <h1 style={{ fontSize: 34 }}>My Cars</h1>

      <div className="card">
        <h2>Add a vehicle</h2>

        <form onSubmit={addCar}>
          <div className="grid">
            <div className="f">
              <label>Vehicle name *</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="My daily car"
              />
            </div>

            <div className="f">
              <label>Make</label>
              <input
                value={make}
                onChange={(e) => setMake(e.target.value)}
                placeholder="Toyota"
              />
            </div>

            <div className="f">
              <label>Model</label>
              <input
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder="Corolla"
              />
            </div>

            <div className="f">
              <label>Year</label>
              <input
                type="number"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                placeholder="2022"
              />
            </div>
          </div>

          <button className="btn">Add car</button>
        </form>

        {error && <p className="err">{error}</p>}
      </div>

      <div className="card">
        <h2>Your vehicles</h2>

        {cars.length === 0 ? (
          <p className="sub">No cars added yet.</p>
        ) : (
          cars.map((car) => (
            <div
              key={car.id}
              className="row"
              style={{
                justifyContent: "space-between",
                padding: "14px 0",
                borderBottom: "1px solid #e5eaf2",
              }}
            >
              <div>
                <strong>{car.name}</strong>
                <p className="sub">
                  {[car.make, car.model, car.year]
                    .filter(Boolean)
                    .join(" ")}
                </p>
              </div>

              <button
                className="btn alt"
                onClick={() => deleteCar(car.id)}
              >
                Delete
              </button>
            </div>
          ))
        )}
      </div>
    </main>
  );
}

function HistoryPage() {
  const [services, setServices] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/maintenance")
      .then((data) => setServices(data.services || []))
      .catch((err) => setError(err.message));
  }, []);

  async function deleteService(id) {
    if (!window.confirm("Delete this service record?")) return;

    try {
      await api.del(`/maintenance/${id}`);
      setServices((current) =>
        current.filter((s) => s.id !== id)
      );
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <main className="container">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h1 style={{ fontSize: 34 }}>Service History</h1>
        <Link className="btn" to="/service">
          + Add service
        </Link>
      </div>

      <div className="card">
        {error && <p className="err">{error}</p>}

        {services.length === 0 ? (
          <p className="sub">No maintenance records yet.</p>
        ) : (
          services.map((s) => (
            <div
              key={s.id}
              style={{
                padding: "14px 0",
                borderBottom: "1px solid #e5eaf2",
              }}
            >
              <div className="row" style={{ justifyContent: "space-between" }}>
                <div>
                  <strong>{s.service_type}</strong>
                  <p className="sub">
                    {s.car_name} · {s.service_date}
                  </p>
                  <p className="sub">
                    {Number(s.odometer_km).toLocaleString()} km
                  </p>
                  {s.note && <p>{s.note}</p>}
                </div>

                <div className="row">
                  <Link className="btn alt" to={`/service/${s.id}`}>
                    Edit
                  </Link>

                  <button
                    className="btn alt"
                    onClick={() => deleteService(s.id)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </main>
  );
}

function FuelCalculator() {
  const [distance, setDistance] = useState("");
  const [consumption, setConsumption] = useState("");
  const [price, setPrice] = useState("");
  const [passengers, setPassengers] = useState("1");

  const valid =
    Number(distance) > 0 &&
    Number(consumption) > 0 &&
    Number(price) > 0 &&
    Number.isInteger(Number(passengers)) && Number(passengers) > 0;;

  const fuelNeeded = valid
    ? (Number(distance) * Number(consumption)) / 100
    : 0;

  const totalCost = fuelNeeded * Number(price);
  const costPerPerson = totalCost / Number(passengers);

  return (
    <main className="container">
      <h1 style={{ fontSize: 34 }}>Fuel Cost Calculator</h1>
      <p className="sub">
        Calculate your trip's fuel cost and split it between passengers.
      </p>

      <div className="card">
        <div className="grid">
          <div className="f">
            <label>Trip distance (km)</label>
            <input
              type="number"
              min="0"
              value={distance}
              onChange={(e) => setDistance(e.target.value)}
              placeholder="e.g. 250"
            />
          </div>

          <div className="f">
            <label>Fuel consumption (L/100 km)</label>
            <input
              type="number"
              min="0"
              step="0.1"
              value={consumption}
              onChange={(e) => setConsumption(e.target.value)}
              placeholder="e.g. 7.5"
            />
          </div>

          <div className="f">
            <label>Fuel price per litre (EGP)</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="e.g. 17.5"
            />
          </div>

          <div className="f">
            <label>Number of passengers</label>
            <input
              type="number"
              min="1"
              step="1"
              value={passengers}
              onChange={(e) => setPassengers(e.target.value)}
              placeholder="e.g. 4"
            />
          </div>
        </div>
      </div>

      <div className="card">
        <h2>Calculation Results</h2>

        {!valid ? (
          <p className="sub">
            Enter all values above to calculate your trip cost.
          </p>
        ) : (
          <>
            <div className="grid">
              <div>
                <p className="sub">Fuel needed</p>
                <h2>{fuelNeeded.toFixed(2)} litres</h2>
              </div>

              <div>
                <p className="sub">Total fuel cost</p>
                <h2>{totalCost.toFixed(2)} EGP</h2>
              </div>

              <div>
                <p className="sub">Cost per passenger</p>
                <h2>{costPerPerson.toFixed(2)} EGP</h2>
              </div>
            </div>
          </>
        )}
      </div>
    </main>
  );
}

function MainApp() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    api.get("/auth/me")
      .then((data) => setUser(data.user))
      .catch(() => setUser(null))
      .finally(() => setChecking(false));
  }, []);

  async function logout() {
    try {
      await api.post("/auth/logout", {});
    } finally {
      setUser(null);
      navigate("/login");
    }
  }

  if (checking) {
    return (
      <main className="container">
        <p>Loading AutoLog...</p>
      </main>
    );
  }

  return (
    <div className="app">
      {user && (
        <header className="navbar">
          <Link className="brand" to="/">
            AutoLog
          </Link>

          <nav className="nav-links">
            <Link to="/">Dashboard</Link>
            <Link to="/cars">My Cars</Link>
            <Link to="/service">Log Service</Link>
            <Link to="/history">History</Link>
            <Link to="/fuel">Fuel Calculator</Link>
            <button onClick={logout}>Log out</button>
          </nav>
        </header>
      )}

      <Routes>
        <Route
          path="/login"
          element={
            user ? (
              <Navigate to="/" />
            ) : (
              <AuthPage mode="login" onLogin={setUser} />
            )
          }
        />

        <Route
          path="/register"
          element={
            user ? (
              <Navigate to="/" />
            ) : (
              <AuthPage mode="register" onLogin={setUser} />
            )
          }
        />

        <Route
          path="/"
          element={user ? <Dashboard /> : <Navigate to="/login" />}
        />

        <Route
          path="/cars"
          element={user ? <CarsPage /> : <Navigate to="/login" />}
        />

        <Route
          path="/history"
          element={user ? <HistoryPage /> : <Navigate to="/login" />}
        />
<Route
  path="/fuel"
  element={user ? <FuelCalculator /> : <Navigate to="/login" />}
/>
        <Route
          path="/service"
          element={user ? <LogService /> : <Navigate to="/login" />}
        />

        <Route
          path="/service/:id"
          element={user ? <LogService /> : <Navigate to="/login" />}
        />

        <Route
          path="*"
          element={<Navigate to={user ? "/" : "/login"} />}
        />
      </Routes>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <MainApp />
    </BrowserRouter>
  );
}
