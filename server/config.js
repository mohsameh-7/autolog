// Reads secrets from environment variables only. Nothing secret is written in code.
function need(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing environment variable ${name}. Add it to .env (local) or to the Vercel project settings.`);
  }
  return value;
}

export const config = {
  isProd: process.env.NODE_ENV === "production",
  databaseUrl: need("DATABASE_URL"),
  jwtSecret: need("JWT_SECRET"),
  tokenDays: 7,
  bcryptCost: 12,
};

if (config.jwtSecret.length < 32) {
  throw new Error("JWT_SECRET must be at least 32 characters long.");
}
