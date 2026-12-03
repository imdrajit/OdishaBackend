import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { odishaStore } from '../store.js';
import { requireStudentOrAdmin } from '../auth.js';

export async function chatRoutes(fastify: FastifyInstance) {
  const getConversations = async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const user = requireStudentOrAdmin(request);
      const conversations = odishaStore.getConversationsForUser(user.id);

      for (const c of conversations) {
        const messages = odishaStore.getMessagesForConversation(c.id);
        const unread = messages.filter(m => m.senderId !== user.id && !m.isRead).length;
        c.unreadCount = unread;
      }

      return {
        success: true,
        data: conversations,
        count: conversations.length,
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

  const getMessages = async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const user = requireStudentOrAdmin(request);
      const { id, conversationId } = request.params as any;
      const targetConvId = id || conversationId;

      const messages = odishaStore.getMessagesForConversation(targetConvId);
      odishaStore.markMessagesRead(targetConvId, user.id);

      return {
        success: true,
        data: messages,
        count: messages.length,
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

  const sendMessage = async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const user = requireStudentOrAdmin(request);
      const body = (request.body as any) || {};

      const { conversationId, listingId, content, buyerPhone } = body;

      if (!content || !content.trim()) {
        return reply.status(400).send({
          success: false,
          message: 'Message content cannot be empty.',
          timestamp: new Date().toISOString()
        });
      }

      let targetConvId = conversationId;
      if (!targetConvId) {
        if (!listingId) {
          return reply.status(400).send({
            success: false,
            message: 'Either conversationId or listingId must be provided.',
            timestamp: new Date().toISOString()
          });
        }
        const buyerName = user.email && user.email.includes('@')
          ? user.email.split('@')[0]
          : 'Student';
        const profile = odishaStore.getStudentProfile(user.id);
        const resolvedBuyerPhone = buyerPhone || profile?.studentPhone;
        const conv = odishaStore.getOrCreateConversation(listingId, user.id, buyerName, resolvedBuyerPhone);
        targetConvId = conv.id;
      }

      const senderName = user.email && user.email.includes('@')
        ? user.email.split('@')[0]
        : 'Student';

      const newMsg = odishaStore.addMessage(targetConvId, user.id, senderName, content.trim());

      return reply.status(201).send({
        success: true,
        data: {
          message: newMsg,
          conversationId: targetConvId
        },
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

  fastify.get('/api/v1/conversations', getConversations);
  fastify.get('/api/v1/odisha/conversations', getConversations);

  fastify.get('/api/v1/conversations/:id/messages', getMessages);
  fastify.get('/api/v1/odisha/conversations/:id/messages', getMessages);

  fastify.post('/api/v1/conversations/messages', sendMessage);
  fastify.post('/api/v1/odisha/conversations/messages', sendMessage);
}
