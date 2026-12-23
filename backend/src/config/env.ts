import dotenv from 'dotenv';

dotenv.config();

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  databaseUrl: process.env.DATABASE_URL || 'file:./dev.db',
  jwtSecret: process.env.JWT_SECRET || 'aquasentinel_fallback_dev_secret_do_not_use_in_prod',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '24h',
  cookieSecure: process.env.COOKIE_SECURE === 'true',
  dataSourceMode: (process.env.DATA_SOURCE_MODE === 'HARDWARE' ? 'HARDWARE' : 'DEMO') as 'DEMO' | 'HARDWARE',
  hardwareApiKey: process.env.HARDWARE_API_KEY || 'aquasentinel_esp32_dev_key_change_in_production',
};
