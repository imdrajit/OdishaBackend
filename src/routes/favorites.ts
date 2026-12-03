import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { odishaStore } from '../store.js';
import { requireStudentOrAdmin } from '../auth.js';

export async function favoriteRoutes(fastify: FastifyInstance) {
  const getFavorites = async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const user = requireStudentOrAdmin(request);
      const favorites = odishaStore.getUserFavorites(user.id);
      favorites.forEach(f => f.isFavoritedByMe = true);

      return {
        success: true,
        data: favorites,
        count: favorites.length,
        timestamp: new Date().toISOString()
      };
    } catch (err: any) {
      return reply.status(err.statusCode || 500).send({
        success: false,
        message: err.message,
        timestamp: new Date().toISOString()
      });
    }
  };

  const toggleFavorite = async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const user = requireStudentOrAdmin(request);
      const { listingId } = (request.body as any) || {};

      if (!listingId) {
        return reply.status(400).send({
          success: false,
          message: 'listingId is required.',
          timestamp: new Date().toISOString()
        });
      }

      const isFavorited = odishaStore.toggleFavorite(user.id, listingId);
      const message = isFavorited ? 'Listing saved to favorites.' : 'Listing removed from favorites.';

      return {
        success: true,
        message,
        data: {
          listingId,
          isFavorited
        },
        timestamp: new Date().toISOString()
      };
    } catch (err: any) {
      return reply.status(err.statusCode || 500).send({
        success: false,
        message: err.message,
        timestamp: new Date().toISOString()
      });
    }
  };

  fastify.get('/api/v1/favorites', getFavorites);
  fastify.get('/api/v1/odisha/favorites', getFavorites);
  fastify.post('/api/v1/favorites', toggleFavorite);
  fastify.post('/api/v1/odisha/favorites', toggleFavorite);
}
