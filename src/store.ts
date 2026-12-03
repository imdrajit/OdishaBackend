import fs from 'fs';
import path from 'path';
import { config } from './config.js';
import { getDemoProducts } from './data/demoProducts.js';
import {
  OdishaDatabaseSchema,
  ListingRecord,
  OrderRecord,
  OrderItemRecord,
  FavoriteRecord,
  ConversationRecord,
  MessageRecord,
  StudentProfileRecord,
  VerificationRequestRecord,
  ReportRecord,
  CartItemRecord,
  OdishaStateAuditRecord,
  ListingFeeSlabRecord,
  BoostPlanRecord,
  FeeTransactionRecord,
  BoostTransactionRecord
} from './types.js';
import { mongoCommerceService } from './mongo.js';

export class OdishaStore {
  private data: OdishaDatabaseSchema = {
    listings: [],
    favorites: [],
    conversations: [],
    messages: [],
    studentProfiles: [],
    verificationRequests: [],
    reports: [],
    auditLogs: [],
    orders: [],
    cartItems: [],
    listingFeeSlabs: [],
    boostPlans: [],
    feeTransactions: [],
    boostTransactions: []
  };

  private filePath: string;

  constructor() {
    this.filePath = config.dataFile;
    this.init();
  }

  private getDefaultFeeSlabs(): ListingFeeSlabRecord[] {
    const now = new Date().toISOString();
    return [
      { id: 'slab_1', name: '₹1 – ₹100', minPrice: 0, maxPrice: 100, fee: 4, isActive: true, description: '₹4 listing fee for items priced ₹1–₹100', updatedAt: now },
      { id: 'slab_2', name: '₹101 – ₹300', minPrice: 101, maxPrice: 300, fee: 9, isActive: true, description: '₹9 listing fee for items priced ₹101–₹300', updatedAt: now },
      { id: 'slab_3', name: '₹301 – ₹500', minPrice: 301, maxPrice: 500, fee: 14, isActive: true, description: '₹14 listing fee for items priced ₹301–₹500', updatedAt: now },
      { id: 'slab_4', name: '₹501 – ₹1,000', minPrice: 501, maxPrice: 1000, fee: 19, isActive: true, description: '₹19 listing fee for items priced ₹501–₹1,000', updatedAt: now },
      { id: 'slab_5', name: '₹1,001 – ₹2,000', minPrice: 1001, maxPrice: 2000, fee: 24, isActive: true, description: '₹24 listing fee for items priced ₹1,001–₹2,000', updatedAt: now },
      { id: 'slab_6', name: '₹2,001 – ₹3,000', minPrice: 2001, maxPrice: 3000, fee: 29, isActive: true, description: '₹29 listing fee for items priced ₹2,001–₹3,000', updatedAt: now },
      { id: 'slab_7', name: '₹3,001 – ₹5,000', minPrice: 3001, maxPrice: 5000, fee: 39, isActive: true, description: '₹39 listing fee for items priced ₹3,001–₹5,000', updatedAt: now },
      { id: 'slab_8', name: '₹5,001 – ₹7,500', minPrice: 5001, maxPrice: 7500, fee: 49, isActive: true, description: '₹49 listing fee for items priced ₹5,001–₹7,500', updatedAt: now },
      { id: 'slab_9', name: '₹7,501 – ₹10,000', minPrice: 7501, maxPrice: 10000, fee: 59, isActive: true, description: '₹59 listing fee for items priced ₹7,501–₹10,000', updatedAt: now },
      { id: 'slab_10', name: '₹10,001 – ₹15,000', minPrice: 10001, maxPrice: 15000, fee: 69, isActive: true, description: '₹69 listing fee for items priced ₹10,001–₹15,000', updatedAt: now },
      { id: 'slab_11', name: '₹15,001 – ₹20,000', minPrice: 15001, maxPrice: 20000, fee: 79, isActive: true, description: '₹79 listing fee for items priced ₹15,001–₹20,000', updatedAt: now },
      { id: 'slab_12', name: '₹20,001 – ₹30,000', minPrice: 20001, maxPrice: 30000, fee: 99, isActive: true, description: '₹99 listing fee for items priced ₹20,001–₹30,000', updatedAt: now },
      { id: 'slab_13', name: '₹30,001 – ₹50,000', minPrice: 30001, maxPrice: 50000, fee: 129, isActive: true, description: '₹129 listing fee for items priced ₹30,001–₹50,000', updatedAt: now },
      { id: 'slab_14', name: '₹50,001 – ₹1,00,000', minPrice: 50001, maxPrice: 100000, fee: 199, isActive: true, description: '₹199 listing fee for items priced ₹50,001–₹1,00,000', updatedAt: now },
      { id: 'slab_15', name: 'Above ₹1,00,000', minPrice: 100001, maxPrice: 99999999, fee: 299, isActive: true, description: '₹299 listing fee for items priced above ₹1,00,000', updatedAt: now }
    ];
  }

  private getDefaultBoostPlans(): BoostPlanRecord[] {
    const now = new Date().toISOString();
    return [
      { id: 'boost_24h', name: '24 Hours Boost', durationHours: 24, durationLabel: '24 Hours', price: 9, isActive: true, isRefundable: false, badgeText: 'Sponsored • 24h', description: 'Top placement & Sponsored badge for 24 hours. Strictly non-refundable.', updatedAt: now },
      { id: 'boost_3d', name: '3 Days Boost', durationHours: 72, durationLabel: '3 Days', price: 19, isActive: true, isRefundable: false, badgeText: 'Sponsored • 3d', description: 'Priority feed placement & Sponsored badge for 3 days. Strictly non-refundable.', updatedAt: now },
      { id: 'boost_5d', name: '5 Days Boost', durationHours: 120, durationLabel: '5 Days', price: 39, isActive: true, isRefundable: false, badgeText: 'Sponsored • 5d', description: 'Maximum campus visibility & Sponsored spotlight for 5 days. Strictly non-refundable.', updatedAt: now }
    ];
  }

  private ensureBusinessDefaults() {
    let changed = false;
    if (
      !Array.isArray(this.data.listingFeeSlabs) ||
      this.data.listingFeeSlabs.length === 0 ||
      (this.data.listingFeeSlabs.length === 6 && this.data.listingFeeSlabs[0]?.fee === 5)
    ) {
      this.data.listingFeeSlabs = this.getDefaultFeeSlabs();
      changed = true;
    }
    if (!Array.isArray(this.data.boostPlans) || this.data.boostPlans.length === 0) {
      this.data.boostPlans = this.getDefaultBoostPlans();
      changed = true;
    }
    if (!Array.isArray(this.data.feeTransactions)) {
      this.data.feeTransactions = [];
      changed = true;
    }
    if (!Array.isArray(this.data.boostTransactions)) {
      this.data.boostTransactions = [];
      changed = true;
    }
    if (changed) {
      this.save();
    }
  }

  private init() {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    if (fs.existsSync(this.filePath)) {
      try {
        const raw = fs.readFileSync(this.filePath, 'utf-8');
        this.data = JSON.parse(raw);
        if (!this.data.cartItems) this.data.cartItems = [];
        this.ensureBusinessDefaults();
        console.log(`[OdishaStore] Loaded Odisha database from ${this.filePath} (${this.data.listings.length} listings)`);
      } catch (e: any) {
        console.error(`[OdishaStore] Error parsing ${this.filePath}: ${e.message}`);
        this.data = this.getSeedData();
        this.save();
      }
    } else if (fs.existsSync(config.legacyDbFile)) {
      try {
        const raw = fs.readFileSync(config.legacyDbFile, 'utf-8');
        this.data = JSON.parse(raw);
        if (!this.data.cartItems) this.data.cartItems = [];
        this.ensureBusinessDefaults();
        this.save();
        console.log(`[OdishaStore] Migrated database from ${config.legacyDbFile}`);
      } catch {
        this.data = this.getSeedData();
        this.save();
      }
    } else {
      this.data = this.getSeedData();
      this.save();
    }
    this.ensureDemoProducts();
  }

  private ensureDemoProducts() {
    const now = new Date().toISOString();
    const demoProducts = getDemoProducts(now);
    let changed = false;
    for (const prod of demoProducts) {
      if (!this.data.listings.some(l => l.id === prod.id)) {
        this.data.listings.push(prod);
        changed = true;
      }
    }
    if (changed) {
      this.save();
      console.log(`[OdishaStore] Ensured ${demoProducts.length} demonstration products`);
    }
  }

  public save() {
    try {
      fs.writeFileSync(this.filePath, JSON.stringify(this.data, null, 2), 'utf-8');
    } catch (e: any) {
      console.error(`[OdishaStore] Save failed: ${e.message}`);
    }
  }

  private getSeedData(): OdishaDatabaseSchema {
    return {
      listings: [],
      favorites: [],
      conversations: [],
      messages: [],
      studentProfiles: [],
      verificationRequests: [],
      reports: [],
      auditLogs: [],
      orders: [],
      cartItems: [],
      listingFeeSlabs: this.getDefaultFeeSlabs(),
      boostPlans: this.getDefaultBoostPlans(),
      feeTransactions: [],
      boostTransactions: []
    };
  }

  private normalizeBoostState(item: ListingRecord): boolean {
    if (!item.isSponsored || !item.boostExpiresAt) {
      return false;
    }
    const expiresMs = new Date(item.boostExpiresAt).getTime();
    if (isNaN(expiresMs) || expiresMs <= Date.now()) {
      item.isSponsored = false;
      return false;
    }
    return true;
  }

  // --- Listings ---
  public getListings(filters: Record<string, any> = {}): ListingRecord[] {
    let changedBoost = false;
    for (const item of this.data.listings) {
      if (item.isSponsored && !this.normalizeBoostStatusCheck(item)) {
        item.isSponsored = false;
        changedBoost = true;
      }
    }
    if (changedBoost) {
      this.save();
    }

    return this.data.listings.filter(item => {
      if (filters.status && item.status !== filters.status) return false;
      if (!filters.status && item.status !== 'ACTIVE') return false;
      if (filters.sponsoredOnly && !item.isSponsored) return false;

      if (filters.search) {
        const q = String(filters.search).toLowerCase();
        const matchTitle = item.title && item.title.toLowerCase().includes(q);
        const matchDesc = item.description && item.description.toLowerCase().includes(q);
        const matchInst = item.institutionName && item.institutionName.toLowerCase().includes(q);
        const matchCity = item.city && item.city.toLowerCase().includes(q);
        if (!matchTitle && !matchDesc && !matchInst && !matchCity) return false;
      }

      if (filters.categoryId && item.categoryId !== filters.categoryId) return false;
      if (filters.district && item.district.toLowerCase() !== String(filters.district).toLowerCase()) return false;
      if (filters.city && item.city.toLowerCase() !== String(filters.city).toLowerCase()) return false;
      if (filters.institutionId && item.institutionId !== filters.institutionId) return false;
      if (filters.condition && item.condition.toUpperCase() !== String(filters.condition).toUpperCase()) return false;
      if (filters.sellerId && item.sellerId !== filters.sellerId) return false;
      if (filters.minPrice !== undefined && item.price < Number(filters.minPrice)) return false;
      if (filters.maxPrice !== undefined && item.price > Number(filters.maxPrice)) return false;

      return true;
    }).sort((a, b) => {
      if (filters.sortBy === 'price_asc') return a.price - b.price;
      if (filters.sortBy === 'price_desc') return b.price - a.price;
      if (filters.sortBy === 'views') return (b.viewCount || 0) - (a.viewCount || 0);
      // Default ('newest'): Sponsored listings pinned to top, then newest
      const aBoost = a.isSponsored ? 1 : 0;
      const bBoost = b.isSponsored ? 1 : 0;
      if (bBoost !== aBoost) return bBoost - aBoost;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }

  private normalizeBoostStatusCheck(item: ListingRecord): boolean {
    if (!item.isSponsored || !item.boostExpiresAt) return false;
    const expiresMs = new Date(item.boostExpiresAt).getTime();
    return !isNaN(expiresMs) && expiresMs > Date.now();
  }

  public getListingById(id: string): ListingRecord | undefined {
    const item = this.data.listings.find(l => l.id === id);
    if (item && item.isSponsored && !this.normalizeBoostStatusCheck(item)) {
      item.isSponsored = false;
      this.save();
    }
    return item;
  }

  public createListing(listingData: Omit<ListingRecord, 'id' | 'createdAt' | 'updatedAt'>): ListingRecord {
    const now = new Date().toISOString();
    const newListing: ListingRecord = {
      ...listingData,
      id: `list-od-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      viewCount: 0,
      createdAt: now,
      updatedAt: now
    };
    this.data.listings.unshift(newListing);
    this.save();
    mongoCommerceService.syncSellingListing(newListing);
    return newListing;
  }

  public updateListing(id: string, updater: (l: ListingRecord) => void): ListingRecord | null {
    const listing = this.getListingById(id);
    if (!listing) return null;
    updater(listing);
    listing.updatedAt = new Date().toISOString();
    this.save();
    mongoCommerceService.syncSellingListing(listing);
    return listing;
  }

  public deleteListing(id: string): boolean {
    const idx = this.data.listings.findIndex(l => l.id === id);
    if (idx === -1) return false;
    this.data.listings.splice(idx, 1);
    this.save();
    mongoCommerceService.deleteSellingListing(id);
    return true;
  }

  public incrementListingView(id: string) {
    const listing = this.getListingById(id);
    if (listing) {
      listing.viewCount = (listing.viewCount || 0) + 1;
      this.save();
    }
  }

  // --- Favorites ---
  public isListingFavorited(userId: string, listingId: string): boolean {
    return this.data.favorites.some(f => f.userId === userId && f.listingId === listingId);
  }

  public toggleFavorite(userId: string, listingId: string): boolean {
    const idx = this.data.favorites.findIndex(f => f.userId === userId && f.listingId === listingId);
    if (idx >= 0) {
      this.data.favorites.splice(idx, 1);
      this.save();
      return false;
    } else {
      this.data.favorites.push({
        id: `fav-${Date.now()}`,
        userId,
        listingId,
        createdAt: new Date().toISOString()
      });
      this.save();
      return true;
    }
  }

  public getUserFavorites(userId: string): ListingRecord[] {
    const favListingIds = new Set(this.data.favorites.filter(f => f.userId === userId).map(f => f.listingId));
    return this.data.listings.filter(l => favListingIds.has(l.id));
  }

  // --- Orders ---
  public createOrder(orderData: Omit<OrderRecord, 'id' | 'orderNumber' | 'createdAt' | 'updatedAt' | 'paymentStatus' | 'orderStatus'>): OrderRecord {
    const now = new Date().toISOString();
    const orderNumber = `ORD-OD-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 900 + 100)}`;
    const newOrder: OrderRecord = {
      ...orderData,
      id: `ord-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      orderNumber,
      paymentStatus: orderData.paymentMethod === 'ONLINE_UPI' ? 'PAID' : 'PENDING',
      orderStatus: 'CONFIRMED',
      createdAt: now,
      updatedAt: now
    };
    this.data.orders.unshift(newOrder);
    this.save();
    mongoCommerceService.syncBuyingOrder(newOrder);
    return newOrder;
  }

  public getOrdersByBuyer(buyerId: string): OrderRecord[] {
    return this.data.orders.filter(o => o.buyerId === buyerId);
  }

  public getOrdersBySeller(sellerId: string): OrderRecord[] {
    return this.data.orders.filter(o => o.items.some(item => item.sellerId === sellerId));
  }

  public getOrderById(orderId: string): OrderRecord | undefined {
    return this.data.orders.find(o => o.id === orderId || o.orderNumber === orderId);
  }

  public updateOrderStatus(orderId: string, status: string): OrderRecord | null {
    const order = this.getOrderById(orderId);
    if (!order) return null;
    order.orderStatus = status;
    order.updatedAt = new Date().toISOString();
    this.save();
    mongoCommerceService.syncBuyingOrder(order);
    return order;
  }

  // --- Cart ---
  public getCart(userId: string): CartItemRecord[] {
    if (!this.data.cartItems) this.data.cartItems = [];
    return this.data.cartItems.filter(c => c.userId === userId);
  }

  public addToCart(userId: string, productId: string, quantity: number = 1): CartItemRecord {
    if (!this.data.cartItems) this.data.cartItems = [];
    let item = this.data.cartItems.find(c => c.userId === userId && c.productId === productId);
    if (item) {
      item.quantity += quantity;
    } else {
      item = {
        id: `cart-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        userId,
        productId,
        quantity,
        createdAt: new Date().toISOString()
      };
      this.data.cartItems.push(item);
    }
    this.save();
    return item;
  }

  public updateCartQuantity(itemId: string, quantity: number): boolean {
    if (!this.data.cartItems) return false;
    const item = this.data.cartItems.find(c => c.id === itemId);
    if (!item) return false;
    if (quantity <= 0) {
      this.data.cartItems = this.data.cartItems.filter(c => c.id !== itemId);
    } else {
      item.quantity = quantity;
    }
    this.save();
    return true;
  }

  public removeFromCart(itemId: string): boolean {
    if (!this.data.cartItems) return false;
    const initialLen = this.data.cartItems.length;
    this.data.cartItems = this.data.cartItems.filter(c => c.id !== itemId);
    this.save();
    return this.data.cartItems.length < initialLen;
  }

  // --- Conversations & Messages ---
  public getConversationsForUser(userId: string): ConversationRecord[] {
    return this.data.conversations.filter(c => c.buyerId === userId || c.sellerId === userId);
  }

  public getOrCreateConversation(listingId: string, buyerId: string, buyerName: string, buyerPhone?: string): ConversationRecord {
    let conv = this.data.conversations.find(c => c.listingId === listingId && c.buyerId === buyerId);
    const listing = this.getListingById(listingId);
    if (conv) {
      if (listing?.sellerPhone && !conv.sellerPhone) {
        conv.sellerPhone = listing.sellerPhone;
        this.save();
      }
      return conv;
    }

    const now = new Date().toISOString();
    conv = {
      id: `conv-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      listingId,
      listingTitle: listing ? listing.title : 'Marketplace Item',
      listingPrice: listing ? listing.price : 0,
      listingImage: listing && listing.images.length > 0 ? listing.images[0].url : undefined,
      buyerId,
      buyerName,
      buyerPhone,
      sellerId: listing ? listing.sellerId : 'unknown',
      sellerName: listing ? listing.sellerName : 'Seller',
      sellerPhone: listing?.sellerPhone,
      unreadCount: 0,
      createdAt: now,
      updatedAt: now
    };
    this.data.conversations.unshift(conv);
    this.save();
    return conv;
  }

  public getMessagesForConversation(conversationId: string): MessageRecord[] {
    return this.data.messages.filter(m => m.conversationId === conversationId);
  }

  public addMessage(conversationId: string, senderId: string, senderName: string, content: string): MessageRecord {
    const now = new Date().toISOString();
    const msg: MessageRecord = {
      id: `msg-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      conversationId,
      senderId,
      senderName,
      content,
      isRead: false,
      createdAt: now
    };
    this.data.messages.push(msg);

    const conv = this.data.conversations.find(c => c.id === conversationId);
    if (conv) {
      conv.lastMessageSnippet = content;
      conv.lastMessageTimestamp = now;
      conv.updatedAt = now;
    }

    this.save();
    mongoCommerceService.syncCommerceMessage(msg);
    return msg;
  }

  public markMessagesRead(conversationId: string, currentUserId: string) {
    let updated = false;
    for (const m of this.data.messages) {
      if (m.conversationId === conversationId && m.senderId !== currentUserId && !m.isRead) {
        m.isRead = true;
        updated = true;
      }
    }
    if (updated) this.save();
  }

  // --- Student Profiles & Verifications ---
  public getStudentProfile(userId: string): StudentProfileRecord | undefined {
    return this.data.studentProfiles.find(p => p.globalUserId === userId || p.id === userId);
  }

  public submitVerificationRequest(reqData: Omit<VerificationRequestRecord, 'id' | 'submittedAt' | 'status'>): VerificationRequestRecord {
    const now = new Date().toISOString();
    const req: VerificationRequestRecord = {
      ...reqData,
      id: `verif-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      status: 'PENDING',
      submittedAt: now
    };
    this.data.verificationRequests.unshift(req);

    let profile = this.getStudentProfile(reqData.globalUserId);
    if (profile) {
      profile.verificationStatus = 'PENDING';
      profile.institutionName = reqData.institutionName;
      profile.enrollmentNumber = reqData.enrollmentNumber;
      profile.idCardUrl = reqData.idCardUrl;
      profile.updatedAt = now;
    } else {
      profile = {
        id: `sp-${Date.now()}`,
        globalUserId: reqData.globalUserId,
        studentName: reqData.studentName,
        studentEmail: reqData.studentEmail,
        studentPhone: reqData.studentPhone,
        institutionName: reqData.institutionName,
        enrollmentNumber: reqData.enrollmentNumber,
        verificationStatus: 'PENDING',
        idCardUrl: reqData.idCardUrl,
        createdAt: now,
        updatedAt: now
      };
      this.data.studentProfiles.push(profile);
    }

    this.save();
    return req;
  }

  public getPendingVerificationRequests(): VerificationRequestRecord[] {
    return this.data.verificationRequests.filter(r => r.status === 'PENDING');
  }

  public reviewVerification(id: string, status: string, reviewerEmail: string, notes?: string): VerificationRequestRecord | null {
    const req = this.data.verificationRequests.find(r => r.id === id);
    if (!req) return null;
    req.status = status;
    req.reviewedBy = reviewerEmail;
    req.reviewNotes = notes;
    req.reviewedAt = new Date().toISOString();

    const profile = this.getStudentProfile(req.globalUserId);
    if (profile) {
      profile.verificationStatus = status;
      profile.updatedAt = new Date().toISOString();
    }

    this.save();
    return req;
  }

  // --- Reports ---
  public createReport(reportData: Omit<ReportRecord, 'id' | 'createdAt' | 'updatedAt' | 'status'>): ReportRecord {
    const now = new Date().toISOString();
    const report: ReportRecord = {
      ...reportData,
      id: `rep-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      status: 'PENDING',
      createdAt: now,
      updatedAt: now
    };
    this.data.reports.unshift(report);
    this.save();
    return report;
  }

  public getReports(status?: string): ReportRecord[] {
    if (status) {
      return this.data.reports.filter(r => r.status.toLowerCase() === status.toLowerCase());
    }
    return [...this.data.reports];
  }

  public resolveReport(id: string, actionTaken: string): ReportRecord | null {
    const report = this.data.reports.find(r => r.id === id);
    if (!report) return null;
    report.status = 'RESOLVED';
    report.actionTaken = actionTaken;
    report.updatedAt = new Date().toISOString();
    this.save();
    return report;
  }

  // --- Audit Logs ---
  public addAuditLog(userId?: string, userEmail?: string, action: string = '', targetId?: string, notes?: string) {
    this.data.auditLogs.unshift({
      id: `audit-od-${Date.now()}`,
      userId,
      userEmail,
      action,
      targetId,
      notes,
      timestamp: new Date().toISOString()
    });
    if (this.data.auditLogs.length > 500) {
      this.data.auditLogs = this.data.auditLogs.slice(0, 500);
    }
    this.save();
  }

  // --- First 3 Free Listings Entitlement ---
  public getFreeListingStatus(userId: string) {
    const storeAny = this.data as any;
    if (!storeAny.freeListingUsage) {
      storeAny.freeListingUsage = {};
    }
    const record = storeAny.freeListingUsage[userId] || { used: 0, paidCompleted: 0, history: [] };
    const total = 3;
    const used = Math.min(total, Number(record.used || 0));
    const remaining = Math.max(0, total - used);
    return {
      freeListingsTotal: total,
      freeListingsUsed: used,
      freeListingsRemaining: remaining,
      paidListingsCompleted: Number(record.paidCompleted || 0),
      history: Array.isArray(record.history) ? record.history : []
    };
  }

  public recordListingPublication(userId: string, listingId: string, isPaid: boolean) {
    const storeAny = this.data as any;
    if (!storeAny.freeListingUsage) {
      storeAny.freeListingUsage = {};
    }
    if (!storeAny.freeListingUsage[userId]) {
      storeAny.freeListingUsage[userId] = { used: 0, paidCompleted: 0, history: [] };
    }
    const rec = storeAny.freeListingUsage[userId];
    if (isPaid) {
      rec.paidCompleted = Number(rec.paidCompleted || 0) + 1;
      rec.history.push({ listingId, type: 'PAID', timestamp: new Date().toISOString() });
    } else if (Number(rec.used || 0) < 3) {
      rec.used = Number(rec.used || 0) + 1;
      rec.history.push({ listingId, type: 'FREE', timestamp: new Date().toISOString() });
    }
    this.save();
    return this.getFreeListingStatus(userId);
  }

  // --- Business Model: Price-Range Listing Fee Slabs & Non-Refundable Sponsored Boosts ---
  public getFeeSlabs(activeOnly = false): ListingFeeSlabRecord[] {
    this.ensureBusinessDefaults();
    const list = [...(this.data.listingFeeSlabs || [])].sort((a, b) => a.minPrice - b.minPrice);
    return activeOnly ? list.filter(s => s.isActive) : list;
  }

  public calculateListingFee(price: number): { fee: number; slabId: string; slabName: string } {
    const numPrice = Math.max(0, Number(price) || 0);
    const activeSlabs = this.getFeeSlabs(true);
    const matched = activeSlabs.find(s => numPrice >= s.minPrice && numPrice <= s.maxPrice);
    if (matched) {
      return { fee: matched.fee, slabId: matched.id, slabName: matched.name };
    }
    if (activeSlabs.length > 0) {
      const highest = activeSlabs[activeSlabs.length - 1];
      if (numPrice > highest.maxPrice) {
        return { fee: highest.fee, slabId: highest.id, slabName: highest.name };
      }
    }
    return { fee: 0, slabId: 'free', slabName: 'Free Tier' };
  }

  public createFeeSlab(slabData: Omit<ListingFeeSlabRecord, 'id' | 'updatedAt'>): ListingFeeSlabRecord {
    this.ensureBusinessDefaults();
    const newSlab: ListingFeeSlabRecord = {
      ...slabData,
      id: `slab_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`,
      updatedAt: new Date().toISOString()
    };
    this.data.listingFeeSlabs!.push(newSlab);
    this.data.listingFeeSlabs!.sort((a, b) => a.minPrice - b.minPrice);
    this.save();
    return newSlab;
  }

  public updateFeeSlab(id: string, updates: Partial<ListingFeeSlabRecord>): ListingFeeSlabRecord | null {
    this.ensureBusinessDefaults();
    const slab = this.data.listingFeeSlabs!.find(s => s.id === id);
    if (!slab) return null;
    if (updates.name !== undefined) slab.name = updates.name;
    if (updates.minPrice !== undefined) slab.minPrice = Number(updates.minPrice);
    if (updates.maxPrice !== undefined) slab.maxPrice = Number(updates.maxPrice);
    if (updates.fee !== undefined) slab.fee = Number(updates.fee);
    if (updates.isActive !== undefined) slab.isActive = Boolean(updates.isActive);
    if (updates.description !== undefined) slab.description = updates.description;
    slab.updatedAt = new Date().toISOString();
    this.data.listingFeeSlabs!.sort((a, b) => a.minPrice - b.minPrice);
    this.save();
    return slab;
  }

  public deleteFeeSlab(id: string): boolean {
    this.ensureBusinessDefaults();
    const prevLen = this.data.listingFeeSlabs!.length;
    this.data.listingFeeSlabs = this.data.listingFeeSlabs!.filter(s => s.id !== id);
    if (this.data.listingFeeSlabs.length < prevLen) {
      this.save();
      return true;
    }
    return false;
  }

  public resetDefaultFeeSlabs(): ListingFeeSlabRecord[] {
    this.data.listingFeeSlabs = this.getDefaultFeeSlabs();
    this.save();
    return this.getFeeSlabs();
  }

  public getBoostPlans(activeOnly = false): BoostPlanRecord[] {
    this.ensureBusinessDefaults();
    const plans = [...(this.data.boostPlans || [])].sort((a, b) => a.durationHours - b.durationHours);
    return activeOnly ? plans.filter(p => p.isActive) : plans;
  }

  public updateBoostPlan(id: string, updates: Partial<BoostPlanRecord>): BoostPlanRecord | null {
    this.ensureBusinessDefaults();
    const plan = this.data.boostPlans!.find(p => p.id === id);
    if (!plan) return null;
    if (updates.name !== undefined) plan.name = updates.name;
    if (updates.price !== undefined) plan.price = Number(updates.price);
    if (updates.durationHours !== undefined) plan.durationHours = Number(updates.durationHours);
    if (updates.durationLabel !== undefined) plan.durationLabel = updates.durationLabel;
    if (updates.isActive !== undefined) plan.isActive = Boolean(updates.isActive);
    if (updates.description !== undefined) plan.description = updates.description;
    plan.isRefundable = false; // Business rule: strictly non-refundable
    plan.updatedAt = new Date().toISOString();
    this.save();
    return plan;
  }

  public recordFeeTransaction(tx: Omit<FeeTransactionRecord, 'id' | 'txnNumber' | 'isRefundable' | 'paidAt'>): FeeTransactionRecord {
    this.ensureBusinessDefaults();
    const record: FeeTransactionRecord = {
      ...tx,
      id: `txn_fee_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`,
      txnNumber: `STW-FEE-${Math.floor(100000 + Math.random() * 900000)}`,
      isRefundable: false,
      paidAt: new Date().toISOString()
    };
    this.data.feeTransactions!.unshift(record);
    this.save();
    return record;
  }

  public activateListingBoost(
    listingId: string,
    planId: string,
    paymentMethod: string = 'UPI'
  ): { listing: ListingRecord; transaction: BoostTransactionRecord } | null {
    this.ensureBusinessDefaults();
    const listing = this.getListingById(listingId);
    const plan = this.data.boostPlans!.find(p => p.id === planId && p.isActive);
    if (!listing || !plan) return null;

    const nowMs = Date.now();
    // If already boosted and active, extend from current expiry; otherwise start from now
    const currentExpiryMs = listing.isSponsored && listing.boostExpiresAt
      ? new Date(listing.boostExpiresAt).getTime()
      : 0;
    const baseStartMs = currentExpiryMs > nowMs ? currentExpiryMs : nowMs;
    const expiresAt = new Date(baseStartMs + plan.durationHours * 3600 * 1000).toISOString();
    const startedAt = listing.isSponsored && listing.boostStartedAt && currentExpiryMs > nowMs
      ? listing.boostStartedAt
      : new Date(nowMs).toISOString();

    listing.isSponsored = true;
    listing.boostPlanId = plan.id;
    listing.boostPlanLabel = plan.badgeText || plan.name;
    listing.boostAmountPaid = (listing.boostAmountPaid || 0) + plan.price;
    listing.boostStartedAt = startedAt;
    listing.boostExpiresAt = expiresAt;
    listing.nonRefundableAccepted = true;
    listing.updatedAt = new Date(nowMs).toISOString();

    const transaction: BoostTransactionRecord = {
      id: `txn_boost_${nowMs}_${Math.random().toString(36).substring(2, 5)}`,
      txnNumber: `STW-BST-${Math.floor(100000 + Math.random() * 900000)}`,
      listingId: listing.id,
      listingTitle: listing.title,
      sellerId: listing.sellerId,
      sellerName: listing.sellerName,
      sellerEmail: listing.sellerEmail,
      planId: plan.id,
      planName: plan.name,
      durationHours: plan.durationHours,
      amountPaid: plan.price,
      paymentMethod,
      isRefundable: false,
      status: 'PAID_NON_REFUNDABLE',
      startedAt,
      expiresAt,
      paidAt: new Date(nowMs).toISOString()
    };

    this.data.boostTransactions!.unshift(transaction);
    this.save();
    mongoCommerceService.syncSellingListing(listing);

    return { listing, transaction };
  }

  public getFeeTransactions(): FeeTransactionRecord[] {
    this.ensureBusinessDefaults();
    return [...(this.data.feeTransactions || [])];
  }

  public getBoostTransactions(): BoostTransactionRecord[] {
    this.ensureBusinessDefaults();
    return [...(this.data.boostTransactions || [])];
  }

  // --- Analytics ---
  public getOdishaAnalytics() {
    const activeListings = this.data.listings.filter(l => l.status === 'ACTIVE').length;
    const sponsoredListings = this.data.listings.filter(l => l.status === 'ACTIVE' && l.isSponsored && this.normalizeBoostStatusCheck(l)).length;
    const pendingListings = this.data.listings.filter(l => l.status === 'PENDING_MODERATION').length;
    const pendingVerifications = this.data.verificationRequests.filter(r => r.status === 'PENDING').length;
    const totalListingFeeRevenue = (this.data.feeTransactions || []).reduce((acc, t) => acc + (t.feeCharged || 0), 0);
    const totalBoostRevenue = (this.data.boostTransactions || []).reduce((acc, t) => acc + (t.amountPaid || 0), 0);

    return {
      stateCode: 'OD',
      stateName: 'Odisha',
      activeListings,
      sponsoredListings,
      pendingListings,
      pendingVerifications,
      totalListingFeeRevenue,
      totalBoostRevenue,
      totalPlatformRevenue: totalListingFeeRevenue + totalBoostRevenue,
      totalReports: this.data.reports.filter(r => r.status === 'PENDING').length
    };
  }
}

export const odishaStore = new OdishaStore();
