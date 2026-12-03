export interface ListingImageRecord {
  id: string;
  url: string;
  isPrimary: boolean;
  order: number;
}

export interface ListingRecord {
  id: string;
  sellerId: string;
  sellerName: string;
  sellerEmail: string;
  sellerPhone?: string;
  sellerVerificationStatus?: string;
  title: string;
  description: string;
  price: number;
  isNegotiable: boolean;
  condition: string;
  categoryId: string;
  categoryName: string;
  subcategoryId?: string;
  stateCode: string;
  district: string;
  city: string;
  institutionId?: string;
  institutionName?: string;
  meetingArea: string;
  status: string; // "ACTIVE" | "PENDING_MODERATION" | "RESERVED" | "SOLD" | "PAUSED" | "REJECTED"
  images: ListingImageRecord[];
  viewCount?: number;
  moderationNotes?: string;
  isFavoritedByMe?: boolean;
  sellerOtherListings?: ListingRecord[];
  isSponsored?: boolean;
  boostPlanId?: string;
  boostPlanLabel?: string;
  boostAmountPaid?: number;
  boostStartedAt?: string;
  boostExpiresAt?: string;
  listingFeePaid?: number;
  listingFeeSlabName?: string;
  nonRefundableAccepted?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ListingFeeSlabRecord {
  id: string;
  name: string;
  minPrice: number;
  maxPrice: number;
  fee: number;
  isActive: boolean;
  description: string;
  updatedAt: string;
}

export interface BoostPlanRecord {
  id: string;
  name: string;
  durationHours: number;
  durationLabel: string;
  price: number;
  isActive: boolean;
  isRefundable: false;
  badgeText: string;
  description: string;
  updatedAt: string;
}

export interface FeeTransactionRecord {
  id: string;
  txnNumber: string;
  listingId: string;
  listingTitle: string;
  sellerId: string;
  sellerName: string;
  sellerEmail: string;
  sellerCollege?: string;
  productPrice: number;
  slabId: string;
  slabName: string;
  feeCharged: number;
  paymentMethod: string;
  isRefundable: false;
  status: 'PAID_NON_REFUNDABLE' | 'WAIVED';
  paidAt: string;
}

export interface BoostTransactionRecord {
  id: string;
  txnNumber: string;
  listingId: string;
  listingTitle: string;
  sellerId: string;
  sellerName: string;
  sellerEmail: string;
  planId: string;
  planName: string;
  durationHours: number;
  amountPaid: number;
  paymentMethod: string;
  isRefundable: false;
  status: 'PAID_NON_REFUNDABLE';
  startedAt: string;
  expiresAt: string;
  paidAt: string;
}

export interface OrderItemRecord {
  id: string;
  productId: string;
  title: string;
  price: number;
  quantity: number;
  imageUrl?: string;
  sellerId: string;
  sellerName?: string;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  buyerId: string;
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string;
  totalAmount: number;
  paymentMethod: string;
  paymentStatus: string;
  orderStatus: string;
  pickupPoint: string;
  institutionName?: string;
  notes?: string;
  items: OrderItemRecord[];
  createdAt: string;
  updatedAt: string;
}

export interface FavoriteRecord {
  id: string;
  userId: string;
  listingId: string;
  createdAt: string;
}

export interface MessageRecord {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  content: string;
  isRead: boolean;
  createdAt: string;
}

export interface ConversationRecord {
  id: string;
  listingId: string;
  listingTitle: string;
  listingPrice: number;
  listingImage?: string;
  buyerId: string;
  buyerName: string;
  buyerPhone?: string;
  sellerId: string;
  sellerName: string;
  sellerPhone?: string;
  lastMessageSnippet?: string;
  lastMessageTimestamp?: string;
  unreadCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface StudentProfileRecord {
  id: string;
  globalUserId: string;
  studentName: string;
  studentEmail: string;
  studentPhone?: string;
  institutionId?: string;
  institutionName?: string;
  enrollmentNumber?: string;
  degree?: string;
  yearOfStudy?: number;
  verificationStatus: string;
  idCardUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface VerificationRequestRecord {
  id: string;
  studentId: string;
  globalUserId: string;
  studentName: string;
  studentEmail: string;
  studentPhone?: string;
  institutionName: string;
  enrollmentNumber: string;
  idCardUrl: string;
  status: string; // "PENDING" | "VERIFIED" | "REJECTED"
  reviewedBy?: string;
  reviewNotes?: string;
  submittedAt: string;
  reviewedAt?: string;
}

export interface ReportRecord {
  id: string;
  reporterId: string;
  reporterName: string;
  targetType: string;
  targetId: string;
  reason: string;
  details?: string;
  status: string;
  actionTaken?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CartItemRecord {
  id: string;
  userId: string;
  productId: string;
  quantity: number;
  createdAt: string;
}

export interface OdishaStateAuditRecord {
  id: string;
  userId?: string;
  userEmail?: string;
  action: string;
  targetId?: string;
  notes?: string;
  timestamp: string;
}

export interface OdishaDatabaseSchema {
  listings: ListingRecord[];
  favorites: FavoriteRecord[];
  conversations: ConversationRecord[];
  messages: MessageRecord[];
  studentProfiles: StudentProfileRecord[];
  verificationRequests: VerificationRequestRecord[];
  reports: ReportRecord[];
  auditLogs: OdishaStateAuditRecord[];
  orders: OrderRecord[];
  cartItems?: CartItemRecord[];
  listingFeeSlabs?: ListingFeeSlabRecord[];
  boostPlans?: BoostPlanRecord[];
  feeTransactions?: FeeTransactionRecord[];
  boostTransactions?: BoostTransactionRecord[];
}

export interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  data?: T;
  error?: any;
  count?: number;
  timestamp: string;
}
