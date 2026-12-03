import { FastifyInstance } from 'fastify';
import { ODISHA_DISTRICTS, ODISHA_INSTITUTIONS } from '../data/geo.js';

export async function locationRoutes(fastify: FastifyInstance) {
  const getDistricts = async () => {
    return {
      success: true,
      data: ODISHA_DISTRICTS,
      count: ODISHA_DISTRICTS.length,
      timestamp: new Date().toISOString()
    };
  };

  const getInstitutions = async (request: any) => {
    const query = request.query || {};
    let list = ODISHA_INSTITUTIONS;

    if (query.district && query.district !== 'ALL') {
      list = list.filter(i => i.district.toLowerCase() === String(query.district).toLowerCase());
    }

    if (query.type && query.type !== 'ALL') {
      list = list.filter(i => i.type.toUpperCase() === String(query.type).toUpperCase());
    }

    if (query.search && String(query.search).trim()) {
      const q = String(query.search).toLowerCase().trim();
      list = list.filter(i =>
        i.name.toLowerCase().includes(q) ||
        i.shortName.toLowerCase().includes(q) ||
        i.city.toLowerCase().includes(q) ||
        i.district.toLowerCase().includes(q)
      );
    }

    if (query.limit && parseInt(query.limit, 10) > 0) {
      list = list.slice(0, parseInt(query.limit, 10));
    }

    return {
      success: true,
      data: list,
      count: list.length,
      timestamp: new Date().toISOString()
    };
  };

  fastify.get('/api/v1/locations/districts', getDistricts);
  fastify.get('/api/v1/odisha/locations/districts', getDistricts);

  fastify.get('/api/v1/locations/institutions', getInstitutions);
  fastify.get('/api/v1/odisha/locations/institutions', getInstitutions);
}
