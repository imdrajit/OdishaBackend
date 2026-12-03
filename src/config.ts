import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

function requiredSecret(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} must be set in the environment`);
  }
  return value;
}

// Try loading root .env first, then local .env
const rootEnvPath = path.resolve(process.cwd(), '../.env');
const currentEnvPath = path.resolve(process.cwd(), '.env');

if (fs.existsSync(rootEnvPath)) {
  dotenv.config({ path: rootEnvPath });
} else if (fs.existsSync(currentEnvPath)) {
  dotenv.config({ path: currentEnvPath });
} else {
  dotenv.config();
}

export const config = {
  port: parseInt(process.env.ODISHA_PORT || '4001', 10),
  stateCode: 'OD',
  stateName: 'Odisha',
  jwtSecret: requiredSecret('CENTRAL_JWT_SECRET'),
  internalServiceSecret: requiredSecret('CENTRAL_INTERNAL_SERVICE_SECRET'),
  companyName: process.env.NEXT_PUBLIC_COMPANY_NAME || 'Stwapy Technologies Pvt LTD',
  corsOrigin: process.env.CORS_ORIGIN || '*',

  // MongoDB Commerce
  mongodbUri: process.env.MONGODB_URI || 'mongodb+srv://stwapy:<db_password>@cluster0.cwteya0.mongodb.net/stwapy_commerce?retryWrites=true&w=majority',
  mongodbDatabase: process.env.MONGODB_DATABASE || 'stwapy_commerce',
  mongodbEnabled: process.env.MONGODB_ENABLED !== 'false',

  // Paytm Payment Gateway (Staging by default, credentials from env only)
  paytm: {
    mid: process.env.PAYTM_MID || '',
    mkey: process.env.PAYTM_MKEY || '',
    website: process.env.PAYTM_WEBSITE || 'WEBSTAGING',
    env: (process.env.PAYTM_ENV || 'staging').toLowerCase() === 'production' ? 'production' : 'staging',
    callbackUrl: process.env.PAYTM_CALLBACK_URL || 'http://localhost:4001/api/v1/payments/paytm/callback',
    frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3000'
  },

  // Database files
  dataFile: path.resolve(process.cwd(), 'data/odisha.db.json'),
  legacyDbFile: path.resolve(process.cwd(), 'odisha.db')
};
