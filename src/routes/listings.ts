import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { odishaStore } from '../store.js';
import { authenticate, requireStudentOrAdmin } from '../auth.js';
import { MARKETPLACE_CATEGORIES } from '../data/categories.js';
import { ListingImageRecord } from '../types.js';

export async function listingRoutes(fastify: FastifyInstance) {
  // Get listings
  const getListings = async (request: FastifyRequest, reply: FastifyReply) => {
    const query = (request.query as any) || {};
    const listings = odishaStore.getListings(query);

    const user = authenticate(request);
    const currentUserId = user ? user.id : null;

    for (const item of listings) {
      item.isFavoritedByMe = currentUserId ? odishaStore.isListingFavorited(currentUserId, item.id) : false;
    }

    return {
      success: true,
      data: listings,
      count: listings.length,
      timestamp: new Date().toISOString()
    };
  };

  // Get listing details
  const getListingById = async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = request.params as { id: string };
    const listing = odishaStore.getListingById(id);

    if (!listing) {
      return reply.status(404).send({
        success: false,
        message: `Listing with ID '${id}' was not found in Odisha marketplace.`,
        timestamp: new Date().toISOString()
      });
    }

    odishaStore.incrementListingView(id);
    listing.viewCount = (listing.viewCount || 0) + 1;

    const user = authenticate(request);
    const currentUserId = user ? user.id : null;
    listing.isFavoritedByMe = currentUserId ? odishaStore.isListingFavorited(currentUserId, listing.id) : false;

    // Fetch up to 4 other listings by seller
    const otherListings = odishaStore.getListings({ sellerId: listing.sellerId })
      .filter(l => l.id !== listing.id)
      .slice(0, 4);
    listing.sellerOtherListings = otherListings;

    return {
      success: true,
      data: listing,
      timestamp: new Date().toISOString()
    };
  };

  // Create listing
  const createListing = async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const user = requireStudentOrAdmin(request);
      const body = (request.body as any) || {};

      const {
        title,
        description,
        price,
        isNegotiable = false,
        condition = 'GOOD',
        categoryId,
        subcategoryId,
        district,
        city,
        institutionId,
        institutionName,
        meetingArea,
        sellerPhone,
        sellerName: customSellerName,
        boostPlanId,
        paymentMethod = 'UPI',
        nonRefundableAccepted = true,
        images
      } = body;

      if (!title || !description || price === undefined || !categoryId || !district || !city) {
        return reply.status(400).send({
          success: false,
          message: 'Missing required listing fields: title, description, price, category, district, city.',
          timestamp: new Date().toISOString()
        });
      }

      const numPrice = Number(price);
      if (isNaN(numPrice) || numPrice < 0) {
        return reply.status(400).send({
          success: false,
          message: 'Price must be a valid positive number.',
          timestamp: new Date().toISOString()
        });
      }

      if (boostPlanId && !nonRefundableAccepted) {
        return reply.status(400).send({
          success: false,
          message: 'Please accept the non-refundable policy before activating a Sponsored Boost plan.',
          timestamp: new Date().toISOString()
        });
      }

      const category = MARKETPLACE_CATEGORIES.find(c => c.id.toLowerCase() === categoryId.toLowerCase());
      const categoryName = category ? category.name : 'Other Student Essentials';

      const profile = odishaStore.getStudentProfile(user.id);
      const verificationStatus = profile ? profile.verificationStatus : 'UNVERIFIED';

      const formattedImages: ListingImageRecord[] = [];
      if (Array.isArray(images) && images.length > 0) {
        images.forEach((item, idx) => {
          const url = typeof item === 'string' ? item : (item && item.url ? item.url : '');
          if (url) {
            formattedImages.push({
              id: `img-${Date.now()}-${idx}`,
              url,
              isPrimary: idx === 0,
              order: idx
            });
          }
        });
      }

      const sellerName = (customSellerName && String(customSellerName).trim())
        ? String(customSellerName).trim()
        : (user.email && user.email.includes('@') ? user.email.split('@')[0] : 'Student Seller');

      const resolvedPhone = (sellerPhone && String(sellerPhone).trim()) || profile?.studentPhone || undefined;

      // Calculate managed price-range listing fee
      const feeInfo = odishaStore.calculateListingFee(numPrice);

      let newListing = odishaStore.createListing({
        sellerId: user.id,
        sellerName,
        sellerEmail: user.email,
        sellerPhone: resolvedPhone,
        sellerVerificationStatus: verificationStatus,
        title: title.trim(),
        description: description.trim(),
        price: numPrice,
        isNegotiable: Boolean(isNegotiable),
        condition,
        categoryId,
        categoryName,
        subcategoryId,
        stateCode: 'OD',
        district,
        city,
        institutionId,
        institutionName,
        meetingArea: meetingArea && meetingArea.trim() ? meetingArea.trim() : `${institutionName || city} Campus Area`,
        status: 'ACTIVE',
        images: formattedImages,
        listingFeePaid: feeInfo.fee,
        listingFeeSlabName: feeInfo.slabName,
        nonRefundableAccepted: Boolean(nonRefundableAccepted)
      });

      const feeTransaction = odishaStore.recordFeeTransaction({
        listingId: newListing.id,
        listingTitle: newListing.title,
        sellerId: user.id,
        sellerName,
        sellerEmail: user.email,
        sellerCollege: institutionName,
        productPrice: numPrice,
        slabId: feeInfo.slabId,
        slabName: feeInfo.slabName,
        feeCharged: feeInfo.fee,
        paymentMethod,
        status: feeInfo.fee > 0 ? 'PAID_NON_REFUNDABLE' : 'WAIVED'
      });

      let boostTransaction = null;
      if (boostPlanId) {
        const boostRes = odishaStore.activateListingBoost(newListing.id, boostPlanId, paymentMethod);
        if (boostRes) {
          newListing = boostRes.listing;
          boostTransaction = boostRes.transaction;
        }
      }

      odishaStore.addAuditLog(user.id, user.email, 'LISTING_CREATED', newListing.id, `Created listing ${newListing.title} (Fee: ₹${feeInfo.fee}${boostTransaction ? `, Boost: ₹${boostTransaction.amountPaid}` : ''})`);

      return reply.status(201).send({
        success: true,
        message: 'Listing published successfully in Odisha student marketplace!',
        data: newListing,
        receipt: {
          feeTransaction,
          boostTransaction,
          totalPaid: feeInfo.fee + (boostTransaction?.amountPaid || 0),
          isRefundable: false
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

  // Update listing
  const updateListing = async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const user = requireStudentOrAdmin(request);
      const { id } = request.params as { id: string };
      const body = (request.body as any) || {};

      const existing = odishaStore.getListingById(id);
      if (!existing) {
        return reply.status(404).send({
          success: false,
          message: 'Listing not found',
          timestamp: new Date().toISOString()
        });
      }

      if (existing.sellerId !== user.id && user.role !== 'STATE_ADMIN' && user.role !== 'SUPER_ADMIN') {
        return reply.status(403).send({
          success: false,
          message: 'You can only edit your own listings',
          timestamp: new Date().toISOString()
        });
      }

      const updated = odishaStore.updateListing(id, l => {
        if (body.title) l.title = body.title.trim();
        if (body.description) l.description = body.description.trim();
        if (body.price !== undefined) l.price = Number(body.price);
        if (body.isNegotiable !== undefined) l.isNegotiable = Boolean(body.isNegotiable);
        if (body.condition) l.condition = body.condition;
        if (body.status) l.status = body.status;
        if (body.meetingArea) l.meetingArea = body.meetingArea;
      });

      return {
        success: true,
        message: 'Listing updated successfully',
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

  // Delete listing
  const deleteListing = async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const user = requireStudentOrAdmin(request);
      const { id } = request.params as { id: string };

      const existing = odishaStore.getListingById(id);
      if (!existing) {
        return reply.status(404).send({
          success: false,
          message: 'Listing not found',
          timestamp: new Date().toISOString()
        });
      }

      if (existing.sellerId !== user.id && user.role !== 'STATE_ADMIN' && user.role !== 'SUPER_ADMIN') {
        return reply.status(403).send({
          success: false,
          message: 'You can only delete your own listings',
          timestamp: new Date().toISOString()
        });
      }

      odishaStore.deleteListing(id);
      return {
        success: true,
        message: 'Listing removed from marketplace',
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

  // Get current user's listings (all statuses)
  const getMyListings = async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const user = requireStudentOrAdmin(request);
      const statuses = ['ACTIVE', 'PENDING_MODERATION', 'RESERVED', 'SOLD', 'PAUSED', 'REJECTED'];
      const results = statuses.flatMap(st => odishaStore.getListings({ sellerId: user.id, status: st }));
      results.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

      return {
        success: true,
        data: results,
        count: results.length,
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

  // Register both /api/v1/listings and /api/v1/odisha/listings
  fastify.get('/api/v1/listings', getListings);
  fastify.get('/api/v1/odisha/listings', getListings);

  fastify.get('/api/v1/my-listings', getMyListings);
  fastify.get('/api/v1/odisha/my-listings', getMyListings);

  fastify.get('/api/v1/listings/:id', getListingById);
  fastify.get('/api/v1/odisha/listings/:id', getListingById);

  fastify.post('/api/v1/listings', createListing);
  fastify.post('/api/v1/odisha/listings', createListing);

  fastify.put('/api/v1/listings/:id', updateListing);
  fastify.put('/api/v1/odisha/listings/:id', updateListing);
  fastify.patch('/api/v1/listings/:id', updateListing);
  fastify.patch('/api/v1/odisha/listings/:id', updateListing);
  fastify.patch('/api/v1/listings/:id/status', updateListing);
  fastify.patch('/api/v1/odisha/listings/:id/status', updateListing);

  fastify.delete('/api/v1/listings/:id', deleteListing);
  fastify.delete('/api/v1/odisha/listings/:id', deleteListing);
}
