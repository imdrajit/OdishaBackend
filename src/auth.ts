import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { FastifyRequest } from 'fastify';
import { config } from './config.js';

export interface StateUserContext {
  id: string;
  email: string;
  role: string;
  primaryState: string;
}

export function authenticate(req: FastifyRequest): StateUserContext | null {
  // 1. Check if forwarded by Central Backend via HMAC signed headers
  const signature = req.headers['x-stwapy-signature'] as string | undefined;
  const timestamp = req.headers['x-stwapy-timestamp'] as string | undefined;
  const userId = req.headers['x-stwapy-user-id'] as string | undefined;
  const userRole = req.headers['x-stwapy-user-role'] as string | undefined;
  const userState = req.headers['x-stwapy-user-state'] as string | undefined;
  const userEmail = req.headers['x-stwapy-user-email'] as string | undefined;

  if (signature && timestamp) {
    try {
      const ts = parseInt(timestamp, 10);
      const ageMs = Math.abs(Date.now() - ts);
      if (ageMs < 60000) {
        const payloadToSign = `${timestamp}:${userId || 'anonymous'}:${userRole || 'ANONYMOUS'}:${userState || ''}`;
        const expectedSig = crypto
          .createHmac('sha256', config.internalServiceSecret)
          .update(payloadToSign, 'utf8')
          .digest('hex');

        if (signature === expectedSig) {
          if (userId && userId !== 'anonymous') {
            return {
              id: userId,
              email: userEmail || '',
              role: userRole || 'STUDENT',
              primaryState: userState || ''
            };
          }
        }
      }
    } catch {
      // Ignore HMAC failure and fallback
    }
  }

  // 2. Direct Bearer token
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7);
    try {
      const decoded = jwt.verify(token, config.jwtSecret) as any;
      if (decoded && decoded.userId) {
        return {
          id: decoded.userId,
          email: decoded.email || '',
          role: decoded.role || 'STUDENT',
          primaryState: decoded.primaryState || ''
        };
      }
    } catch {
      // Invalid token
    }
  }

  return null;
}

export function requireStudentOrAdmin(req: FastifyRequest): StateUserContext {
  const user = authenticate(req);
  if (!user || !user.id) {
    const err: any = new Error('Authentication is required to perform this marketplace action.');
    err.statusCode = 401;
    throw err;
  }

  // Strict state isolation check: user must belong to Odisha ('OD') or be a SUPER_ADMIN
  if (user.role === 'STUDENT' && (!user.primaryState || user.primaryState.toUpperCase() !== 'OD')) {
    const err: any = new Error(`State isolation error: You are registered in state '${user.primaryState}'. You cannot perform actions in the Odisha marketplace.`);
    err.statusCode = 403;
    throw err;
  }

  return user;
}

export function requireOdishaAdmin(req: FastifyRequest): StateUserContext {
  const user = authenticate(req);
  if (!user || !user.id) {
    const err: any = new Error('Authentication is required.');
    err.statusCode = 401;
    throw err;
  }

  if (user.role !== 'STATE_ADMIN' && user.role !== 'SUPER_ADMIN') {
    const err: any = new Error('Access denied: Odisha state moderation privileges required.');
    err.statusCode = 403;
    throw err;
  }

  return user;
}
