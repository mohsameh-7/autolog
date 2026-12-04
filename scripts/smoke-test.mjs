// Runs every route once and prints PASS or FAIL. Start the API first: npm run dev:api
// Then run: npm run test:api   (needs Node 20 or newer, no extra packages)
const BASE = process.env.API_URL || "http://localhost:3001";
let cookie = "";
let passed = 0;
let failed = 0;

async function call(method, path, body) {
  const res = await fetch(BASE + path, {
    method,
    headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...(cookie ? { Cookie: cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const token = (res.headers.getSetCookie?.() ?? []).find((c) => c.startsWith("token="));
  if (token) cookie = token.split(";")[0];
  let data = null;
  try { data = await res.json(); } catch { /* 204 has no body */ }
  return { status: res.status, data };
}

function check(name, ok) {
  if (ok) passed++; else failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}`);
}

const stamp = Date.now();
const A = { email: `owner-a-${stamp}@example.com`, password: "correct-horse-1" };
const B = { email: `owner-b-${stamp}@example.com`, password: "correct-horse-2" };
let r;

// ---- register and login ----
r = await call("POST", "/api/auth/register", { email: "nope", password: "123" });
check("register rejects bad input (400)", r.status === 400 && r.data.fields?.email && r.data.fields?.password);
r = await call("POST", "/api/auth/register", A);
check("register works (201)", r.status === 201 && r.data.user?.role === "user");
check("response never contains a password hash", !JSON.stringify(r.data).toLowerCase().includes("hash"));
r = await call("POST", "/api/auth/register", A);
check("register duplicate email (409)", r.status === 409);
r = await call("GET", "/api/auth/me");
check("me works after register (200)", r.status === 200 && r.data.user.email === A.email);
await call("POST", "/api/auth/logout");
r = await call("GET", "/api/auth/me");
check("me after logout (401)", r.status === 401);
r = await call("POST", "/api/auth/login", { email: A.email, password: "wrong-password" });
check("login wrong password (401)", r.status === 401 && r.data.error === "Invalid email or password.");
r = await call("POST", "/api/auth/login", { email: "nobody@example.com", password: "wrong-password" });
check("login unknown email gives the same message (401)", r.status === 401 && r.data.error === "Invalid email or password.");
r = await call("POST", "/api/auth/login", { email: A.email.toUpperCase(), password: A.password });
check("login works, email not case sensitive (200)", r.status === 200);

// ---- roles ----
r = await call("GET", "/api/admin/users");
check("normal user cannot open admin route (403)", r.status === 403);

// ---- service types ----
r = await call("GET", "/api/service-types");
const typeId = r.data?.serviceTypes?.[0]?.id;
check("service types list (200, not empty; run sql/seed-service-types.sql if this fails)", r.status === 200 && !!typeId);

// ---- cars ----
r = await call("POST", "/api/cars", { name: "", year: 3000 });
check("car rejects bad input (400)", r.status === 400 && r.data.fields?.name && r.data.fields?.year);
r = await call("POST", "/api/cars", { name: "Test Corolla", make: "Toyota", model: "Corolla", year: 2018 });
const carId = r.data?.car?.id;
check("car create (201)", r.status === 201 && !!carId);
r = await call("PUT", `/api/cars/${carId}`, { name: "Test Corolla 2", make: "Toyota", model: "Corolla", year: 2018 });
check("car update (200)", r.status === 200 && r.data.car.name === "Test Corolla 2");
r = await call("GET", "/api/cars");
check("car list (200)", r.status === 200 && r.data.cars.some((c) => c.id === carId));
r = await call("GET", `/api/cars/${carId}/last-odometer`);
check("last odometer is null before any service (200)", r.status === 200 && r.data.last_odometer_km === null);
r = await call("GET", "/api/cars/not-a-uuid/last-odometer");
check("bad id in address (400)", r.status === 400);

// ---- service log ----
const good = { car_id: carId, service_type_id: typeId, service_date: "2026-09-14", odometer_km: 84210, note: "Test service" };
r = await call("POST", "/api/maintenance", { ...good, service_date: "2999-01-01", odometer_km: -5 });
check("service rejects future date and negative odometer (400)", r.status === 400 && r.data.fields?.service_date && r.data.fields?.odometer_km);
r = await call("POST", "/api/maintenance", { ...good, car_id: "00000000-0000-4000-8000-000000000000" });
check("service for a car that is not yours (404)", r.status === 404);
r = await call("POST", "/api/maintenance", good);
const serviceId = r.data?.service?.id;
check("service create (201)", r.status === 201 && !!serviceId && r.data.service.service_type);
r = await call("GET", `/api/maintenance?carId=${carId}&typeId=${typeId}`);
check("history with car and type filter (200)", r.status === 200 && r.data.services.length === 1);
r = await call("GET", "/api/maintenance?limit=9999");
check("history rejects limit above 200 (400)", r.status === 400);
r = await call("PUT", `/api/maintenance/${serviceId}`, { ...good, odometer_km: 85000 });
check("service update (200)", r.status === 200 && r.data.service.odometer_km === 85000);
r = await call("GET", `/api/cars/${carId}/last-odometer`);
check("last odometer after a service (200)", r.data?.last_odometer_km === 85000);

// ---- parts ----
r = await call("POST", `/api/maintenance/${serviceId}/parts`, { name: "", quantity: 0 });
check("part rejects bad input (400)", r.status === 400 && r.data.fields?.name && r.data.fields?.quantity);
r = await call("POST", `/api/maintenance/${serviceId}/parts`, { name: "Oil filter", quantity: 2 });
const partId = r.data?.part?.id;
check("part create (201)", r.status === 201 && !!partId);
r = await call("PUT", `/api/parts/${partId}`, { name: "Oil filter", quantity: 3 });
check("part update (200)", r.status === 200 && r.data.part.quantity === 3);
r = await call("GET", `/api/maintenance/${serviceId}/parts`);
check("parts list (200)", r.status === 200 && r.data.parts.length === 1);
r = await call("GET", `/api/maintenance/${serviceId}`);
check("one service includes its parts (200)", r.status === 200 && r.data.service.parts.length === 1);

// ---- another user cannot see or change this data ----
await call("POST", "/api/auth/logout");
r = await call("POST", "/api/auth/register", { ...B, role: "admin" });
check("register ignores a role sent by the client", r.status === 201 && r.data.user.role === "user");
r = await call("GET", `/api/maintenance/${serviceId}`);
check("other user cannot read the service (404)", r.status === 404);
r = await call("DELETE", `/api/cars/${carId}`);
check("other user cannot delete the car (404)", r.status === 404);
r = await call("POST", `/api/maintenance/${serviceId}/parts`, { name: "Spy part", quantity: 1 });
check("other user cannot add parts (404)", r.status === 404);

// ---- clean up as the owner ----
await call("POST", "/api/auth/logout");
await call("POST", "/api/auth/login", A);
r = await call("DELETE", `/api/parts/${partId}`);
check("part delete (204)", r.status === 204);
r = await call("DELETE", `/api/maintenance/${serviceId}`);
check("service delete (204)", r.status === 204);
r = await call("DELETE", `/api/cars/${carId}`);
check("car delete (204)", r.status === 204);
r = await call("DELETE", `/api/cars/${carId}`);
check("car delete again (404)", r.status === 404);

// ---- forgot password (the link is printed in the API terminal) ----
r = await call("POST", "/api/auth/forgot", { email: A.email });
check("forgot password gives a generic message (200)", r.status === 200);
r = await call("POST", "/api/auth/reset", { token: "x".repeat(64), password: "new-password-1" });
check("reset with a bad token (400)", r.status === 400);

await call("POST", "/api/auth/logout");
r = await call("GET", "/api/cars");
check("cars without login (401)", r.status === 401);

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
