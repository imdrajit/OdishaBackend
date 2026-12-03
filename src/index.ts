import Fastify from 'fastify';
import cors from '@fastify/cors';
import { config } from './config.js';
import { healthRoutes } from './routes/health.js';
import { categoryRoutes } from './routes/categories.js';
import { locationRoutes } from './routes/locations.js';
import { listingRoutes } from './routes/listings.js';
import { orderRoutes } from './routes/orders.js';
import { favoriteRoutes } from './routes/favorites.js';
import { chatRoutes } from './routes/chat.js';
import { verificationRoutes, reportRoutes } from './routes/verification.js';
import { adminRoutes } from './routes/admin.js';
import { businessRoutes } from './routes/business.js';
import { paytmRoutes } from './routes/paytm.js';

const fastify = Fastify({
  logger: {
    level: 'info'
  }
});

async function main() {
  await fastify.register(cors, {
    origin: true,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']
  });

  // Register routes
  await fastify.register(healthRoutes);
  await fastify.register(categoryRoutes);
  await fastify.register(locationRoutes);
  await fastify.register(listingRoutes);
  await fastify.register(orderRoutes);
  await fastify.register(favoriteRoutes);
  await fastify.register(chatRoutes);
  await fastify.register(verificationRoutes);
  await fastify.register(reportRoutes);
  await fastify.register(adminRoutes);
  await fastify.register(businessRoutes);
  await fastify.register(paytmRoutes);

  try {
    await fastify.listen({ port: config.port, host: '0.0.0.0' });
    console.log(`====================================================`);
    console.log(`  STWAPY ODISHA STATE BACKEND (FASTIFY + TYPESCRIPT)`);
    console.log(`  State Code: ${config.stateCode} (${config.stateName})`);
    console.log(`  Port: ${config.port}`);
    console.log(`====================================================`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
}

main();
