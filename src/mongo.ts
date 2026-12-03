import { MongoClient, Db } from 'mongodb';
import { config } from './config.js';
import { ListingRecord, OrderRecord, MessageRecord } from './types.js';

export class MongoCommerceService {
  private client: MongoClient | null = null;
  private db: Db | null = null;
  private connected: boolean = false;

  constructor() {
    this.init();
  }

  private async init() {
    if (!config.mongodbEnabled) {
      console.log('[MongoDB Commerce] MongoDB integration disabled by configuration.');
      return;
    }

    // Check if placeholder password
    if (config.mongodbUri.includes('<db_password>')) {
      console.log('[MongoDB Commerce] Remote MongoDB currently offline (password placeholder). Operating in resilient hybrid fallback mode.');
      return;
    }

    try {
      console.log(`[MongoDB Commerce] Initializing MongoDB connection for Selling & Buying data plane...`);
      this.client = new MongoClient(config.mongodbUri, {
        serverSelectionTimeoutMS: 2000,
        connectTimeoutMS: 2000
      });
      await this.client.connect();
      this.db = this.client.db(config.mongodbDatabase);
      await this.db.command({ ping: 1 });
      this.connected = true;
      console.log(`[MongoDB Commerce] Successfully connected to MongoDB database '${config.mongodbDatabase}'. Selling & Buying collections ready.`);
    } catch (e: any) {
      this.connected = false;
      console.log(`[MongoDB Commerce] Remote MongoDB currently offline (${e.message}). Operating in resilient hybrid fallback mode.`);
    }
  }

  public isConnected(): boolean {
    return this.connected;
  }

  public async syncSellingListing(listing: ListingRecord) {
    if (!this.connected || !this.db) return;
    try {
      const col = this.db.collection('selling_listings');
      await col.replaceOne({ _id: listing.id as any }, { _id: listing.id as any, ...listing }, { upsert: true });
    } catch (e: any) {
      console.warn(`[MongoDB Commerce] Error saving selling listing: ${e.message}`);
    }
  }

  public async deleteSellingListing(listingId: string) {
    if (!this.connected || !this.db) return;
    try {
      const col = this.db.collection('selling_listings');
      await col.deleteOne({ _id: listingId as any });
    } catch (e: any) {
      console.warn(`[MongoDB Commerce] Error deleting selling listing: ${e.message}`);
    }
  }

  public async syncBuyingOrder(order: OrderRecord) {
    if (!this.connected || !this.db) return;
    try {
      const col = this.db.collection('buying_orders');
      await col.replaceOne({ _id: order.id as any }, { _id: order.id as any, ...order }, { upsert: true });
    } catch (e: any) {
      console.warn(`[MongoDB Commerce] Error saving buying order: ${e.message}`);
    }
  }

  public async syncCommerceMessage(message: MessageRecord) {
    if (!this.connected || !this.db) return;
    try {
      const col = this.db.collection('commerce_messages');
      await col.replaceOne({ _id: message.id as any }, { _id: message.id as any, ...message }, { upsert: true });
    } catch (e: any) {
      console.warn(`[MongoDB Commerce] Error saving commerce message: ${e.message}`);
    }
  }

  public getStatus() {
    return {
      connected: this.connected,
      database: config.mongodbDatabase,
      uri: config.mongodbUri.replace(/:\/\/.*@/, '://***:***@'),
      sellingCollection: 'selling_listings',
      buyingCollection: 'buying_orders',
      negotiationsCollection: 'commerce_messages'
    };
  }
}

export const mongoCommerceService = new MongoCommerceService();
