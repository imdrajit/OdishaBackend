import { FastifyInstance } from 'fastify';
import { config } from '../config.js';
import { odishaStore } from '../store.js';
import { mongoCommerceService } from '../mongo.js';

const startTime = Date.now();

export async function healthRoutes(fastify: FastifyInstance) {
  fastify.get('/health', async (request, reply) => {
    const uptimeSeconds = Math.floor((Date.now() - startTime) / 1000);
    const activeListings = odishaStore.getListings({ status: 'ACTIVE' }).length;

    return {
      success: true,
      data: {
        service: 'Stwapy Odisha State Marketplace Backend (Fastify TypeScript)',
        stateCode: config.stateCode,
        stateName: config.stateName,
        status: 'ONLINE',
        uptimeSeconds,
        timestamp: new Date().toISOString(),
        timezone: 'Asia/Kolkata',
        metrics: {
          activeListings
        },
        mongoCommerce: mongoCommerceService.getStatus()
      },
      timestamp: new Date().toISOString()
    };
  });

  fastify.get('/', async (request, reply) => {
    return {
      name: 'Stwapy Odisha State Marketplace Backend API',
      stateCode: config.stateCode,
      status: 'ONLINE',
      docs: '/api/v1/health'
    };
  });
}
