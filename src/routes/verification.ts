import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { odishaStore } from '../store.js';
import { requireStudentOrAdmin } from '../auth.js';

export async function verificationRoutes(fastify: FastifyInstance) {
  const getStatus = async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const user = requireStudentOrAdmin(request);
      const profile = odishaStore.getStudentProfile(user.id);

      return {
        success: true,
        data: {
          userId: user.id,
          verificationStatus: profile ? profile.verificationStatus : 'UNVERIFIED',
          profile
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

  const submitVerification = async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const user = requireStudentOrAdmin(request);
      const body = (request.body as any) || {};

      const { institutionName, enrollmentNumber, idCardUrl, studentName, studentPhone, degree, yearOfStudy } = body;

      if (!institutionName || !enrollmentNumber || !idCardUrl) {
        return reply.status(400).send({
          success: false,
          message: 'Institution name, student enrollment number, and ID card image URL are required.',
          timestamp: new Date().toISOString()
        });
      }

      const existingProfile = odishaStore.getStudentProfile(user.id);
      if (existingProfile && existingProfile.verificationStatus === 'VERIFIED') {
        return reply.status(400).send({
          success: false,
          message: 'Your student account is already verified in Odisha.',
          timestamp: new Date().toISOString()
        });
      }

      const displayName = studentName && studentName.trim()
        ? studentName.trim()
        : (user.email && user.email.includes('@') ? user.email.split('@')[0] : 'Student');

      const newReq = odishaStore.submitVerificationRequest({
        studentId: existingProfile ? existingProfile.id : user.id,
        globalUserId: user.id,
        studentName: displayName,
        studentEmail: user.email,
        studentPhone,
        institutionName,
        enrollmentNumber,
        idCardUrl
      });

      odishaStore.addAuditLog(user.id, user.email, 'STUDENT_VERIFICATION_SUBMITTED', newReq.id);

      return reply.status(201).send({
        success: true,
        message: 'Student verification submitted successfully! Pending review by Odisha administrators.',
        data: newReq,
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

  fastify.get('/api/v1/verification/status', getStatus);
  fastify.get('/api/v1/odisha/verification/status', getStatus);

  fastify.post('/api/v1/verification/submit', submitVerification);
  fastify.post('/api/v1/odisha/verification/submit', submitVerification);
}

export async function reportRoutes(fastify: FastifyInstance) {
  const createReport = async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const user = requireStudentOrAdmin(request);
      const body = (request.body as any) || {};

      const { targetType, targetId, reason, details } = body;

      if (!targetType || !targetId || !reason) {
        return reply.status(400).send({
          success: false,
          message: 'targetType (LISTING/USER/MESSAGE), targetId, and reason are required.',
          timestamp: new Date().toISOString()
        });
      }

      const reporterName = user.email && user.email.includes('@')
        ? user.email.split('@')[0]
        : 'Student';

      const report = odishaStore.createReport({
        reporterId: user.id,
        reporterName,
        targetType,
        targetId,
        reason,
        details
      });

      odishaStore.addAuditLog(user.id, user.email, 'REPORT_SUBMITTED', report.id, `User ${user.id} reported ${targetType} '${targetId}' for '${reason}'`);

      return reply.status(201).send({
        success: true,
        message: 'Report submitted. Our moderation team will investigate promptly.',
        data: report,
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

  fastify.post('/api/v1/reports', createReport);
  fastify.post('/api/v1/odisha/reports', createReport);
}
