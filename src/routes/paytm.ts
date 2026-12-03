import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import https from 'node:https';
import PaytmChecksum from 'paytmchecksum';
import { config } from '../config.js';
import { odishaStore } from '../store.js';
import { requireStudentOrAdmin } from '../auth.js';

function getPaytmHost(): string {
  return config.paytm.env === 'production'
    ? 'securegw.paytm.in'
    : 'securegw-stage.paytm.in';
}

function postJsonToPaytm(host: string, path: string, body: Record<string, any>): Promise<any> {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify(body);
    const options: https.RequestOptions = {
      hostname: host,
      port: 443,
      path,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload)
      }
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (err) {
          reject(new Error(`Invalid JSON from Paytm: ${data.slice(0, 200)}`));
        }
      });
    });

    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

async function fetchPaytmTransactionStatus(paytmOrderId: string) {
  const { mid, mkey } = config.paytm;
  const body = { mid, orderId: paytmOrderId };
  const signature = await PaytmChecksum.generateSignature(JSON.stringify(body), mkey);
  const payload = { body, head: { signature } };
  return postJsonToPaytm(getPaytmHost(), '/v3/order/status', payload);
}

export async function paytmRoutes(fastify: FastifyInstance) {
  // Public status check (never exposes MID or MKEY)
  fastify.get('/api/v1/payments/paytm/status', async () => {
    const configured = Boolean(config.paytm.mid && config.paytm.mkey);
    return {
      success: true,
      data: {
        configured,
        env: config.paytm.env,
        website: config.paytm.website
      },
      timestamp: new Date().toISOString()
    };
  });

  // Initiate Paytm Transaction Token
  fastify.post('/api/v1/payments/paytm/initiate', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const user = requireStudentOrAdmin(request);
      const { orderId } = (request.body as any) || {};

      if (!config.paytm.mid || !config.paytm.mkey) {
        return reply.status(503).send({
          success: false,
          configured: false,
          message: 'Paytm Payment Gateway credentials (PAYTM_MID, PAYTM_MKEY) are not configured on the server.',
          timestamp: new Date().toISOString()
        });
      }

      if (!orderId) {
        return reply.status(400).send({
          success: false,
          message: 'orderId is required',
          timestamp: new Date().toISOString()
        });
      }

      const order = odishaStore.getOrderById(orderId);
      if (!order || order.buyerId !== user.id) {
        return reply.status(404).send({
          success: false,
          message: 'Order not found',
          timestamp: new Date().toISOString()
        });
      }

      if (order.orderStatus === 'PAID' || order.orderStatus === 'CONFIRMED') {
        return reply.status(409).send({
          success: false,
          message: 'Order has already been paid',
          timestamp: new Date().toISOString()
        });
      }

      const paytmOrderId = `STWAPY_${order.orderNumber}_${Date.now()}`;
      const amountValue = Number(order.totalAmount || 0).toFixed(2);
      const host = getPaytmHost();

      const paytmParams = {
        body: {
          requestType: 'Payment',
          mid: config.paytm.mid,
          websiteName: config.paytm.website,
          orderId: paytmOrderId,
          callbackUrl: config.paytm.callbackUrl,
          txnAmount: {
            value: amountValue,
            currency: 'INR'
          },
          userInfo: {
            custId: user.id,
            email: user.email,
            mobile: order.buyerPhone || undefined
          }
        }
      };

      const checksum = await PaytmChecksum.generateSignature(
        JSON.stringify(paytmParams.body),
        config.paytm.mkey
      );

      const response = await postJsonToPaytm(
        host,
        `/theia/api/v1/initiateTransaction?mid=${encodeURIComponent(config.paytm.mid)}&orderId=${encodeURIComponent(paytmOrderId)}`,
        {
          body: paytmParams.body,
          head: { signature: checksum }
        }
      );

      const txnToken = response?.body?.txnToken;
      if (!txnToken) {
        return reply.status(502).send({
          success: false,
          message: response?.body?.resultInfo?.resultMsg || 'Failed to generate Paytm transaction token',
          timestamp: new Date().toISOString()
        });
      }

      odishaStore.updateOrderStatus(order.id, 'PAYMENT_PENDING');
      odishaStore.addAuditLog(user.id, user.email, 'PAYTM_INITIATED', order.id, `Paytm orderId=${paytmOrderId}`);

      return {
        success: true,
        data: {
          txnToken,
          orderId: paytmOrderId,
          internalOrderId: order.id,
          amount: amountValue,
          mid: config.paytm.mid,
          host: `https://${host}`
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
  });

  // Paytm Callback Handler (verifies checksum + calls Paytm /v3/order/status)
  fastify.post('/api/v1/payments/paytm/callback', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      if (!config.paytm.mid || !config.paytm.mkey) {
        return reply.status(503).send({
          success: false,
          message: 'Paytm credentials not configured'
        });
      }

      const body = (request.body as Record<string, any>) || {};
      const receivedChecksum = body.CHECKSUMHASH;
      const paytmOrderId = body.ORDERID;

      if (!receivedChecksum || !paytmOrderId) {
        return reply.status(400).send({
          success: false,
          message: 'Missing CHECKSUMHASH or ORDERID'
        });
      }

      const paramsToVerify: Record<string, string> = {};
      for (const [k, v] of Object.entries(body)) {
        if (k !== 'CHECKSUMHASH' && v !== undefined && v !== null) {
          paramsToVerify[k] = String(v);
        }
      }

      const isValidChecksum = PaytmChecksum.verifySignature(
        paramsToVerify,
        config.paytm.mkey,
        receivedChecksum
      );

      if (!isValidChecksum) {
        return reply.status(400).send({
          success: false,
          message: 'Invalid Paytm checksum signature'
        });
      }

      // Always verify with official Paytm Transaction Status API
      const statusResponse = await fetchPaytmTransactionStatus(paytmOrderId);
      const txnStatus = statusResponse?.body?.resultInfo?.resultStatus || 'TXN_FAILURE';
      const txnId = statusResponse?.body?.txnId || body.TXNID || '';

      // Extract internal order number if formatted as STWAPY_<orderNumber>_<ts>
      const parts = String(paytmOrderId).split('_');
      const orderNumber = parts.length >= 2 ? parts[1] : '';
      const order = odishaStore.getOrderById(paytmOrderId) || (orderNumber ? odishaStore.getOrderById(orderNumber) : undefined);

      let mappedStatus = 'PAYMENT_FAILED';
      if (txnStatus === 'TXN_SUCCESS') {
        mappedStatus = 'PAID';
      } else if (txnStatus === 'PENDING') {
        mappedStatus = 'PAYMENT_PENDING';
      } else if (String(body.RESPCODE) === '141' || String(body.STATUS) === 'TXN_CANCELLED') {
        mappedStatus = 'CANCELLED';
      }

      if (order && order.orderStatus !== 'PAID') {
        odishaStore.updateOrderStatus(order.id, mappedStatus);
        odishaStore.addAuditLog(order.buyerId, order.buyerEmail, 'PAYTM_CALLBACK', order.id, `${mappedStatus}: ${txnId}`);
      }

      const accept = request.headers.accept || '';
      if (accept.includes('application/json')) {
        return {
          success: txnStatus === 'TXN_SUCCESS',
          data: {
            paytmOrderId,
            internalOrderId: order?.id || null,
            txnStatus,
            mappedStatus,
            txnId
          },
          timestamp: new Date().toISOString()
        };
      }

      const redirectUrl = `${config.paytm.frontendUrl}/checkout?orderId=${encodeURIComponent(order?.id || paytmOrderId)}&paymentStatus=${encodeURIComponent(mappedStatus)}`;
      return reply.redirect(redirectUrl);
    } catch (err: any) {
      return reply.status(500).send({
        success: false,
        message: err.message,
        timestamp: new Date().toISOString()
      });
    }
  });

  // Manual Transaction Status Verification
  fastify.post('/api/v1/payments/paytm/verify', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      requireStudentOrAdmin(request);
      const { paytmOrderId } = (request.body as any) || {};
      if (!paytmOrderId) {
        return reply.status(400).send({ success: false, message: 'paytmOrderId is required' });
      }
      if (!config.paytm.mid || !config.paytm.mkey) {
        return reply.status(503).send({ success: false, message: 'Paytm credentials not configured' });
      }
      const statusResponse = await fetchPaytmTransactionStatus(paytmOrderId);
      return {
        success: true,
        data: statusResponse?.body || statusResponse,
        timestamp: new Date().toISOString()
      };
    } catch (err: any) {
      return reply.status(err.statusCode || 500).send({
        success: false,
        message: err.message,
        timestamp: new Date().toISOString()
      });
    }
  });
}
