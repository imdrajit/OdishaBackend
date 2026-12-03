import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { odishaStore } from '../store.js';
import { requireOdishaAdmin } from '../auth.js';

export async function adminRoutes(fastify: FastifyInstance) {
  // Odisha State Analytics
  const getAnalytics = async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      requireOdishaAdmin(request);
      const analytics = odishaStore.getOdishaAnalytics();
      return {
        success: true,
        data: analytics,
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

  // Pending listings
  const getPendingListings = async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      requireOdishaAdmin(request);
      const pending = odishaStore.getListings({ status: 'PENDING_MODERATION' });
      return {
        success: true,
        data: pending,
        count: pending.length,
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

  // Moderate listing
  const moderateListing = async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const admin = requireOdishaAdmin(request);
      const { id } = request.params as { id: string };
      const { status, moderationNotes } = (request.body as any) || {};

      if (!status || !['ACTIVE', 'REJECTED'].includes(status)) {
        return reply.status(400).send({
          success: false,
          message: 'Status must be ACTIVE or REJECTED.',
          timestamp: new Date().toISOString()
        });
      }

      const updated = odishaStore.updateListing(id, l => {
        l.status = status;
        l.moderationNotes = moderationNotes;
      });

      if (!updated) {
        return reply.status(404).send({
          success: false,
          message: 'Listing not found.',
          timestamp: new Date().toISOString()
        });
      }

      odishaStore.addAuditLog(admin.id, admin.email, `LISTING_MODERATED_${status}`, id, moderationNotes);

      return {
        success: true,
        message: `Listing ${status === 'ACTIVE' ? 'approved' : 'rejected'} successfully.`,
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

  // Pending verifications
  const getPendingVerifications = async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      requireOdishaAdmin(request);
      const requests = odishaStore.getPendingVerificationRequests();
      return {
        success: true,
        data: requests,
        count: requests.length,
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

  // Review verification
  const reviewVerification = async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const admin = requireOdishaAdmin(request);
      const { id } = request.params as { id: string };
      const { status, reviewNotes } = (request.body as any) || {};

      if (!status || !['VERIFIED', 'REJECTED'].includes(status)) {
        return reply.status(400).send({
          success: false,
          message: 'Status must be VERIFIED or REJECTED.',
          timestamp: new Date().toISOString()
        });
      }

      const reviewed = odishaStore.reviewVerification(id, status, admin.email, reviewNotes);
      if (!reviewed) {
        return reply.status(404).send({
          success: false,
          message: 'Verification request not found.',
          timestamp: new Date().toISOString()
        });
      }

      odishaStore.addAuditLog(admin.id, admin.email, `STUDENT_VERIFICATION_${status}`, id, reviewNotes);

      return {
        success: true,
        message: `Student verification request marked as ${status}.`,
        data: reviewed,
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

  // Reports
  const getReports = async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      requireOdishaAdmin(request);
      const query = (request.query as any) || {};
      const reports = odishaStore.getReports(query.status);
      return {
        success: true,
        data: reports,
        count: reports.length,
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

  // Resolve report
  const resolveReport = async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const admin = requireOdishaAdmin(request);
      const { id } = request.params as { id: string };
      const { actionTaken } = (request.body as any) || {};

      const resolved = odishaStore.resolveReport(id, actionTaken || 'Investigated and resolved');
      if (!resolved) {
        return reply.status(404).send({
          success: false,
          message: 'Report not found.',
          timestamp: new Date().toISOString()
        });
      }

      odishaStore.addAuditLog(admin.id, admin.email, 'REPORT_RESOLVED', id, actionTaken);

      return {
        success: true,
        message: 'Report resolved successfully.',
        data: resolved,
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

  fastify.get('/api/v1/admin/analytics', getAnalytics);
  fastify.get('/api/v1/odisha/admin/analytics', getAnalytics);

  fastify.get('/api/v1/admin/listings/pending', getPendingListings);
  fastify.get('/api/v1/odisha/admin/listings/pending', getPendingListings);

  fastify.patch('/api/v1/admin/listings/:id/moderate', moderateListing);
  fastify.patch('/api/v1/odisha/admin/listings/:id/moderate', moderateListing);

  fastify.get('/api/v1/admin/verifications', getPendingVerifications);
  fastify.get('/api/v1/odisha/admin/verifications', getPendingVerifications);

  fastify.patch('/api/v1/admin/verifications/:id/review', reviewVerification);
  fastify.patch('/api/v1/odisha/admin/verifications/:id/review', reviewVerification);

  fastify.get('/api/v1/admin/reports', getReports);
  fastify.get('/api/v1/odisha/admin/reports', getReports);

  fastify.patch('/api/v1/admin/reports/:id/resolve', resolveReport);
  fastify.patch('/api/v1/odisha/admin/reports/:id/resolve', resolveReport);
}
