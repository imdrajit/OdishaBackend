import { FastifyInstance } from 'fastify';
import { MARKETPLACE_CATEGORIES } from '../data/categories.js';

export async function categoryRoutes(fastify: FastifyInstance) {
  const handler = async () => {
    return {
      success: true,
      data: MARKETPLACE_CATEGORIES,
      count: MARKETPLACE_CATEGORIES.length,
      timestamp: new Date().toISOString()
    };
  };

  fastify.get('/api/v1/categories', handler);
  fastify.get('/api/v1/odisha/categories', handler);
}
