import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { odishaStore } from '../store.js';
import { requireStudentOrAdmin } from '../auth.js';
import { OrderItemRecord } from '../types.js';

export async function orderRoutes(fastify: FastifyInstance) {
  // Cart
  const getCart = async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const user = requireStudentOrAdmin(request);
      const items = odishaStore.getCart(user.id);
      const enrichedItems = items.map(c => {
        const listing = odishaStore.getListingById(c.productId);
        return {
          id: c.id,
          productId: c.productId,
          quantity: c.quantity,
          product: listing || null,
          title: listing?.title || 'Product',
          price: listing?.price || 0,
          imageUrl: listing?.images?.[0]?.url || ''
        };
      });

      const totalAmount = enrichedItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);

      return {
        success: true,
        data: {
          items: enrichedItems,
          totalAmount,
          itemCount: enrichedItems.length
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

  const addToCart = async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const user = requireStudentOrAdmin(request);
      const { productId, quantity = 1 } = (request.body as any) || {};

      if (!productId) {
        return reply.status(400).send({
          success: false,
          message: 'productId is required',
          timestamp: new Date().toISOString()
        });
      }

      const item = odishaStore.addToCart(user.id, productId, Number(quantity));
      return reply.status(201).send({
        success: true,
        message: 'Item added to cart',
        data: item,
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

  const updateCartQuantity = async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      requireStudentOrAdmin(request);
      const { itemId } = request.params as { itemId: string };
      const { quantity } = (request.body as any) || {};

      odishaStore.updateCartQuantity(itemId, Number(quantity));
      return {
        success: true,
        message: 'Cart updated',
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

  const removeFromCart = async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      requireStudentOrAdmin(request);
      const { itemId } = request.params as { itemId: string };

      odishaStore.removeFromCart(itemId);
      return {
        success: true,
        message: 'Item removed from cart',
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

  fastify.get('/api/v1/cart', getCart);
  fastify.get('/api/v1/odisha/cart', getCart);
  fastify.post('/api/v1/cart/items', addToCart);
  fastify.post('/api/v1/odisha/cart/items', addToCart);
  fastify.patch('/api/v1/cart/items/:itemId', updateCartQuantity);
  fastify.patch('/api/v1/odisha/cart/items/:itemId', updateCartQuantity);
  fastify.delete('/api/v1/cart/items/:itemId', removeFromCart);
  fastify.delete('/api/v1/odisha/cart/items/:itemId', removeFromCart);

  // Orders
  const createOrder = async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const user = requireStudentOrAdmin(request);
      const body = (request.body as any) || {};

      const { items, totalAmount, paymentMethod, pickupPoint, institutionName, notes, buyerPhone } = body;

      if (!Array.isArray(items) || items.length === 0) {
        return reply.status(400).send({
          success: false,
          message: 'Cart items are required to place an order.',
          timestamp: new Date().toISOString()
        });
      }

      if (!pickupPoint || !pickupPoint.trim()) {
        return reply.status(400).send({
          success: false,
          message: 'Campus pickup point is required.',
          timestamp: new Date().toISOString()
        });
      }

      const formattedItems: OrderItemRecord[] = items.map((it: any, idx: number) => ({
        id: `item-${Date.now()}-${idx}`,
        productId: it.productId || it.id || '',
        title: it.title || 'Marketplace Item',
        price: Number(it.price || 0),
        quantity: Number(it.quantity || 1),
        imageUrl: it.imageUrl || (it.images && it.images[0] ? (typeof it.images[0] === 'string' ? it.images[0] : it.images[0].url) : ''),
        sellerId: it.sellerId || 'unknown',
        sellerName: it.sellerName || 'Seller'
      }));

      const buyerName = user.email && user.email.includes('@')
        ? user.email.split('@')[0]
        : 'Student';

      const order = odishaStore.createOrder({
        buyerId: user.id,
        buyerName,
        buyerEmail: user.email,
        buyerPhone: buyerPhone || '+91 98765 43210',
        totalAmount: Number(totalAmount || 0),
        paymentMethod: paymentMethod || 'CASH_ON_DELIVERY',
        pickupPoint: pickupPoint.trim(),
        institutionName,
        notes,
        items: formattedItems
      });

      odishaStore.addAuditLog(user.id, user.email, 'ORDER_PLACED', order.id, `Order placed: ${order.orderNumber}`);

      return reply.status(201).send({
        success: true,
        message: 'Order placed successfully!',
        data: order,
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

  const getMyOrders = async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const user = requireStudentOrAdmin(request);
      const orders = odishaStore.getOrdersByBuyer(user.id);
      return {
        success: true,
        data: orders,
        count: orders.length,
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

  const getReceivedOrders = async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const user = requireStudentOrAdmin(request);
      const orders = odishaStore.getOrdersBySeller(user.id);
      return {
        success: true,
        data: orders,
        count: orders.length,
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

  const getOrderById = async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      requireStudentOrAdmin(request);
      const { orderId } = request.params as { orderId: string };
      const order = odishaStore.getOrderById(orderId);

      if (!order) {
        return reply.status(404).send({
          success: false,
          message: 'Order not found',
          timestamp: new Date().toISOString()
        });
      }

      return {
        success: true,
        data: order,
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

  const updateOrderStatus = async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const user = requireStudentOrAdmin(request);
      const { id, orderId } = request.params as any;
      const targetId = id || orderId;
      const { status } = (request.body as any) || {};

      const updated = odishaStore.updateOrderStatus(targetId, status);
      if (!updated) {
        return reply.status(404).send({
          success: false,
          message: 'Order not found.',
          timestamp: new Date().toISOString()
        });
      }

      odishaStore.addAuditLog(user.id, user.email, 'ORDER_STATUS_UPDATED', updated.id, `Status updated to ${status}`);

      return {
        success: true,
        message: 'Order status updated.',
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

  const cancelOrder = async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const user = requireStudentOrAdmin(request);
      const { orderId } = request.params as { orderId: string };
      const updated = odishaStore.updateOrderStatus(orderId, 'CANCELLED');

      if (!updated) {
        return reply.status(404).send({
          success: false,
          message: 'Order not found',
          timestamp: new Date().toISOString()
        });
      }

      odishaStore.addAuditLog(user.id, user.email, 'ORDER_CANCELLED', updated.id);

      return {
        success: true,
        message: 'Order cancelled successfully',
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

  const returnOrder = async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const user = requireStudentOrAdmin(request);
      const { orderId } = request.params as { orderId: string };
      const body = (request.body as any) || {};

      const updated = odishaStore.updateOrderStatus(orderId, 'RETURN_REQUESTED');
      odishaStore.addAuditLog(user.id, user.email, 'ORDER_RETURN_REQUESTED', orderId, body.reason);

      return {
        success: true,
        message: 'Return request submitted successfully',
        data: {
          orderId,
          status: 'RETURN_REQUESTED',
          reason: body.reason || 'General Return'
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

  fastify.post('/api/v1/orders', createOrder);
  fastify.post('/api/v1/odisha/orders', createOrder);
  fastify.post('/api/v1/orders/checkout', createOrder);
  fastify.post('/api/v1/odisha/orders/checkout', createOrder);

  fastify.get('/api/v1/orders/my-orders', getMyOrders);
  fastify.get('/api/v1/odisha/orders/my-orders', getMyOrders);
  fastify.get('/api/v1/orders', getMyOrders);
  fastify.get('/api/v1/odisha/orders', getMyOrders);

  fastify.get('/api/v1/orders/received-orders', getReceivedOrders);
  fastify.get('/api/v1/odisha/orders/received-orders', getReceivedOrders);

  fastify.get('/api/v1/orders/:orderId', getOrderById);
  fastify.get('/api/v1/odisha/orders/:orderId', getOrderById);

  fastify.patch('/api/v1/orders/:id/status', updateOrderStatus);
  fastify.patch('/api/v1/odisha/orders/:id/status', updateOrderStatus);

  fastify.post('/api/v1/orders/:orderId/cancel', cancelOrder);
  fastify.post('/api/v1/odisha/orders/:orderId/cancel', cancelOrder);

  fastify.post('/api/v1/orders/:orderId/return', returnOrder);
  fastify.post('/api/v1/odisha/orders/:orderId/return', returnOrder);
}
