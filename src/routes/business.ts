import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { odishaStore } from '../store.js';
import { requireOdishaAdmin, requireStudentOrAdmin } from '../auth.js';

export async function businessRoutes(fastify: FastifyInstance) {
  // Public business configuration: active price-range fee slabs + boost plans + non-refundable policy
  const getBusinessConfig = async (_request: FastifyRequest, _reply: FastifyReply) => {
    const feeSlabs = odishaStore.getFeeSlabs(true);
    const boostPlans = odishaStore.getBoostPlans(true);

    return {
      success: true,
      data: {
        feeSlabs,
        boostPlans,
        policy: {
          isRefundable: false,
          summary: 'All listing fees and Sponsored Boost charges (24 Hours ₹9, 3 Days ₹19, 5 Days ₹39) are strictly non-refundable once published or activated.',
          deliverySupported: false,
          contactModel: 'DIRECT_CHAT_AND_PHONE'
        }
      },
      timestamp: new Date().toISOString()
    };
  };

  // Boost an existing listing (24hr ₹9, 3d ₹19, 5d ₹39 — non-refundable)
  const boostListing = async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const user = requireStudentOrAdmin(request);
      const { id } = request.params as { id: string };
      const body = (request.body as any) || {};
      const { planId, paymentMethod = 'UPI', nonRefundableAccepted } = body;

      if (!planId) {
        return reply.status(400).send({
          success: false,
          message: 'Boost planId is required (boost_24h, boost_3d, or boost_5d).',
          timestamp: new Date().toISOString()
        });
      }

      if (!nonRefundableAccepted) {
        return reply.status(400).send({
          success: false,
          message: 'You must acknowledge that Sponsored Boost charges are strictly non-refundable.',
          timestamp: new Date().toISOString()
        });
      }

      const existing = odishaStore.getListingById(id);
      if (!existing) {
        return reply.status(404).send({
          success: false,
          message: 'Listing not found.',
          timestamp: new Date().toISOString()
        });
      }

      if (existing.sellerId !== user.id && user.role !== 'STATE_ADMIN' && user.role !== 'SUPER_ADMIN') {
        return reply.status(403).send({
          success: false,
          message: 'You can only boost your own listings.',
          timestamp: new Date().toISOString()
        });
      }

      const result = odishaStore.activateListingBoost(id, planId, paymentMethod);
      if (!result) {
        return reply.status(400).send({
          success: false,
          message: 'Selected boost plan is invalid or inactive.',
          timestamp: new Date().toISOString()
        });
      }

      odishaStore.addAuditLog(
        user.id,
        user.email,
        'LISTING_BOOST_ACTIVATED',
        id,
        `Activated ${result.transaction.planName} (₹${result.transaction.amountPaid}, non-refundable) until ${result.transaction.expiresAt}`
      );

      return {
        success: true,
        message: `Sponsored Boost activated (${result.transaction.planName})!`,
        data: result.listing,
        transaction: result.transaction,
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

  // Admin: Full business overview (fee slabs, boost plans, real transactions & revenue)
  const getAdminBusinessOverview = async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      requireOdishaAdmin(request);
      const feeSlabs = odishaStore.getFeeSlabs(false);
      const boostPlans = odishaStore.getBoostPlans(false);
      const feeTransactions = odishaStore.getFeeTransactions();
      const boostTransactions = odishaStore.getBoostTransactions();
      const analytics = odishaStore.getOdishaAnalytics();

      return {
        success: true,
        data: {
          feeSlabs,
          boostPlans,
          feeTransactions,
          boostTransactions,
          stats: {
            activeSlabsCount: feeSlabs.filter(s => s.isActive).length,
            totalSlabsCount: feeSlabs.length,
            totalListingFeeRevenue: analytics.totalListingFeeRevenue,
            totalBoostRevenue: analytics.totalBoostRevenue,
            totalPlatformRevenue: analytics.totalPlatformRevenue,
            totalPaidListings: feeTransactions.length,
            totalBoostedOrders: boostTransactions.length,
            activeSponsoredListings: analytics.sponsoredListings
          }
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

  // Admin: Create fee slab
  const createFeeSlab = async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const admin = requireOdishaAdmin(request);
      const body = (request.body as any) || {};
      const { name, minPrice, maxPrice, fee, isActive = true, description = '' } = body;

      if (!name || minPrice === undefined || maxPrice === undefined || fee === undefined) {
        return reply.status(400).send({
          success: false,
          message: 'name, minPrice, maxPrice, and fee are required.',
          timestamp: new Date().toISOString()
        });
      }

      const min = Number(minPrice);
      const max = Number(maxPrice);
      const numFee = Number(fee);

      if (min < 0 || max < min || numFee < 0) {
        return reply.status(400).send({
          success: false,
          message: 'Invalid price range or fee amount.',
          timestamp: new Date().toISOString()
        });
      }

      const slab = odishaStore.createFeeSlab({
        name: String(name).trim(),
        minPrice: min,
        maxPrice: max,
        fee: numFee,
        isActive: Boolean(isActive),
        description: String(description).trim()
      });

      odishaStore.addAuditLog(admin.id, admin.email, 'FEE_SLAB_CREATED', slab.id, `${slab.name} (₹${slab.fee})`);

      return reply.status(201).send({
        success: true,
        message: 'Listing fee slab created.',
        data: slab,
        timestamp: new Date().toISOString()
      });
    } catch (err: any) {
      return reply.status(err.statusCode || 500).send({
        success: false,
        message: err.message,
        timestamp: new Date().toISOString()
      });
    }
  };

  // Admin: Update fee slab
  const updateFeeSlab = async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const admin = requireOdishaAdmin(request);
      const { id } = request.params as { id: string };
      const body = (request.body as any) || {};

      if (body.minPrice !== undefined && body.maxPrice !== undefined && Number(body.maxPrice) < Number(body.minPrice)) {
        return reply.status(400).send({
          success: false,
          message: 'maxPrice must be greater than or equal to minPrice.',
          timestamp: new Date().toISOString()
        });
      }
      if (body.fee !== undefined && Number(body.fee) < 0) {
        return reply.status(400).send({
          success: false,
          message: 'fee cannot be negative.',
          timestamp: new Date().toISOString()
        });
      }

      const updated = odishaStore.updateFeeSlab(id, body);
      if (!updated) {
        return reply.status(404).send({
          success: false,
          message: 'Fee slab not found.',
          timestamp: new Date().toISOString()
        });
      }

      odishaStore.addAuditLog(admin.id, admin.email, 'FEE_SLAB_UPDATED', id, `${updated.name} -> ₹${updated.fee}`);

      return {
        success: true,
        message: 'Listing fee slab updated.',
        data: updated,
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

  // Admin: Delete fee slab
  const deleteFeeSlab = async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const admin = requireOdishaAdmin(request);
      const { id } = request.params as { id: string };
      const ok = odishaStore.deleteFeeSlab(id);
      if (!ok) {
        return reply.status(404).send({
          success: false,
          message: 'Fee slab not found.',
          timestamp: new Date().toISOString()
        });
      }
      odishaStore.addAuditLog(admin.id, admin.email, 'FEE_SLAB_DELETED', id);
      return {
        success: true,
        message: 'Fee slab removed.',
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

  // Admin: Reset fee slabs to defaults
  const resetFeeSlabs = async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const admin = requireOdishaAdmin(request);
      const slabs = odishaStore.resetDefaultFeeSlabs();
      odishaStore.addAuditLog(admin.id, admin.email, 'FEE_SLABS_RESET', 'ALL');
      return {
        success: true,
        message: 'Listing fee slabs reset to defaults.',
        data: slabs,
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

  // Admin: Update boost plan
  const updateBoostPlan = async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const admin = requireOdishaAdmin(request);
      const { id } = request.params as { id: string };
      const body = (request.body as any) || {};
      const updated = odishaStore.updateBoostPlan(id, body);
      if (!updated) {
        return reply.status(404).send({
          success: false,
          message: 'Boost plan not found.',
          timestamp: new Date().toISOString()
        });
      }
      odishaStore.addAuditLog(admin.id, admin.email, 'BOOST_PLAN_UPDATED', id, `${updated.name} -> ₹${updated.price}`);
      return {
        success: true,
        message: 'Sponsored boost plan updated.',
        data: updated,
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

  // Free listing entitlement status for current user
  const getFreeListingsStatus = async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const user = requireStudentOrAdmin(request);
      const status = odishaStore.getFreeListingStatus(user.id);
      return {
        success: true,
        data: status,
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

  // Calculate listing fee from selling price (never from MRP)
  const calculateFee = async (request: FastifyRequest) => {
    const query = (request.query as any) || {};
    const price = Math.max(0, Number(query.price || 0));
    const calc = odishaStore.calculateListingFee(price);
    return {
      success: true,
      data: {
        sellingPrice: price,
        listingFee: calc.fee,
        slabId: calc.slabId,
        slabName: calc.slabName,
        isRefundable: false
      },
      timestamp: new Date().toISOString()
    };
  };

  // Register routes (both /api/v1/* and /api/v1/odisha/*)
  fastify.get('/api/v1/business/config', getBusinessConfig);
  fastify.get('/api/v1/odisha/business/config', getBusinessConfig);

  fastify.get('/api/v1/business/free-listings', getFreeListingsStatus);
  fastify.get('/api/v1/odisha/business/free-listings', getFreeListingsStatus);

  fastify.get('/api/v1/business/calculate-fee', calculateFee);
  fastify.get('/api/v1/odisha/business/calculate-fee', calculateFee);

  fastify.post('/api/v1/listings/:id/boost', boostListing);
  fastify.post('/api/v1/odisha/listings/:id/boost', boostListing);

  fastify.get('/api/v1/admin/business/overview', getAdminBusinessOverview);
  fastify.get('/api/v1/odisha/admin/business/overview', getAdminBusinessOverview);

  fastify.post('/api/v1/admin/business/fee-slabs', createFeeSlab);
  fastify.post('/api/v1/odisha/admin/business/fee-slabs', createFeeSlab);

  fastify.patch('/api/v1/admin/business/fee-slabs/:id', updateFeeSlab);
  fastify.patch('/api/v1/odisha/admin/business/fee-slabs/:id', updateFeeSlab);

  fastify.delete('/api/v1/admin/business/fee-slabs/:id', deleteFeeSlab);
  fastify.delete('/api/v1/odisha/admin/business/fee-slabs/:id', deleteFeeSlab);

  fastify.post('/api/v1/admin/business/fee-slabs/reset', resetFeeSlabs);
  fastify.post('/api/v1/odisha/admin/business/fee-slabs/reset', resetFeeSlabs);

  fastify.patch('/api/v1/admin/business/boost-plans/:id', updateBoostPlan);
  fastify.patch('/api/v1/odisha/admin/business/boost-plans/:id', updateBoostPlan);
}
