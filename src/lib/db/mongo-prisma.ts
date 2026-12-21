import { getCloudflareContext } from '@opennextjs/cloudflare';
import {
  MongoClient,
  ObjectId,
  type ClientSession,
  type Collection,
  type Db,
  type Document,
  type Filter,
  type Sort,
} from 'mongodb';
import { PrismaClientKnownRequestError } from '@/lib/db-types';

type RelationType = 'belongsTo' | 'hasMany';

interface RelationDef {
  type: RelationType;
  targetModel: ModelName;
  localField: string;
  foreignField: string;
}

interface ModelMeta {
  collection: string;
  objectIdFields: Set<string>;
  defaults: () => Record<string, unknown>;
  hasUpdatedAt?: boolean;
  relations: Record<string, RelationDef>;
  cascadeDeletes?: Array<{ model: ModelName; foreignField: string }>;
}

export type ModelName =
  | 'user'
  | 'session'
  | 'account'
  | 'verification'
  | 'address'
  | 'category'
  | 'product'
  | 'productVariant'
  | 'productImage'
  | 'order'
  | 'orderItem'
  | 'payment'
  | 'refund'
  | 'orderStatusHistory'
  | 'coupon'
  | 'couponRedemption'
  | 'contactMessage'
  | 'customOrderRequest'
  | 'newsletterSubscriber'
  | 'activityEvent'
  | 'auditLog'
  | 'siteSettings'
  | 'passwordResetOtp'
  | 'emailVerificationOtp'
  | 'rateLimit'
  | 'cartItem'
  | 'wishlistItem';

const MODELS: Record<ModelName, ModelMeta> = {
  user: {
    collection: 'User',
    objectIdFields: new Set(['id']),
    hasUpdatedAt: true,
    defaults: () => ({ emailVerified: false, role: 'CUSTOMER', isActive: true }),
    relations: {
      sessions: { type: 'hasMany', targetModel: 'session', localField: 'id', foreignField: 'userId' },
      accounts: { type: 'hasMany', targetModel: 'account', localField: 'id', foreignField: 'userId' },
      addresses: { type: 'hasMany', targetModel: 'address', localField: 'id', foreignField: 'userId' },
      orders: { type: 'hasMany', targetModel: 'order', localField: 'id', foreignField: 'userId' },
      couponRedemptions: { type: 'hasMany', targetModel: 'couponRedemption', localField: 'id', foreignField: 'userId' },
      activityEvents: { type: 'hasMany', targetModel: 'activityEvent', localField: 'id', foreignField: 'userId' },
      cartItems: { type: 'hasMany', targetModel: 'cartItem', localField: 'id', foreignField: 'userId' },
      wishlistItems: { type: 'hasMany', targetModel: 'wishlistItem', localField: 'id', foreignField: 'userId' },
    },
    cascadeDeletes: [
      { model: 'session', foreignField: 'userId' },
      { model: 'account', foreignField: 'userId' },
      { model: 'address', foreignField: 'userId' },
      { model: 'cartItem', foreignField: 'userId' },
      { model: 'wishlistItem', foreignField: 'userId' },
    ],
  },
  session: {
    collection: 'Session',
    objectIdFields: new Set(['id', 'userId']),
    hasUpdatedAt: true,
    defaults: () => ({}),
    relations: {
      user: { type: 'belongsTo', targetModel: 'user', localField: 'userId', foreignField: 'id' },
    },
  },
  account: {
    collection: 'Account',
    objectIdFields: new Set(['id', 'userId']),
    hasUpdatedAt: true,
    defaults: () => ({}),
    relations: {
      user: { type: 'belongsTo', targetModel: 'user', localField: 'userId', foreignField: 'id' },
    },
  },
  verification: {
    collection: 'Verification',
    objectIdFields: new Set(['id']),
    hasUpdatedAt: true,
    defaults: () => ({}),
    relations: {},
  },
  address: {
    collection: 'Address',
    objectIdFields: new Set(['id', 'userId']),
    hasUpdatedAt: true,
    defaults: () => ({ isDefault: false }),
    relations: {
      user: { type: 'belongsTo', targetModel: 'user', localField: 'userId', foreignField: 'id' },
    },
  },
  category: {
    collection: 'Category',
    objectIdFields: new Set(['id']),
    defaults: () => ({ displayOrder: 0, isActive: true }),
    relations: {
      products: { type: 'hasMany', targetModel: 'product', localField: 'id', foreignField: 'categoryId' },
    },
  },
  product: {
    collection: 'Product',
    objectIdFields: new Set(['id', 'categoryId']),
    hasUpdatedAt: true,
    defaults: () => ({ featured: false, status: 'ACTIVE', defaultPrice: 0 }),
    relations: {
      category: { type: 'belongsTo', targetModel: 'category', localField: 'categoryId', foreignField: 'id' },
      variants: { type: 'hasMany', targetModel: 'productVariant', localField: 'id', foreignField: 'productId' },
      images: { type: 'hasMany', targetModel: 'productImage', localField: 'id', foreignField: 'productId' },
      orderItems: { type: 'hasMany', targetModel: 'orderItem', localField: 'id', foreignField: 'productId' },
      cartItems: { type: 'hasMany', targetModel: 'cartItem', localField: 'id', foreignField: 'productId' },
      wishlistItems: { type: 'hasMany', targetModel: 'wishlistItem', localField: 'id', foreignField: 'productId' },
    },
    cascadeDeletes: [
      { model: 'productVariant', foreignField: 'productId' },
      { model: 'productImage', foreignField: 'productId' },
    ],
  },
  productVariant: {
    collection: 'ProductVariant',
    objectIdFields: new Set(['id', 'productId']),
    defaults: () => ({ stock: 0, isDefault: false }),
    relations: {
      product: { type: 'belongsTo', targetModel: 'product', localField: 'productId', foreignField: 'id' },
      orderItems: { type: 'hasMany', targetModel: 'orderItem', localField: 'id', foreignField: 'variantId' },
      cartItems: { type: 'hasMany', targetModel: 'cartItem', localField: 'id', foreignField: 'variantId' },
    },
  },
  productImage: {
    collection: 'ProductImage',
    objectIdFields: new Set(['id', 'productId']),
    defaults: () => ({ displayOrder: 0, isPrimary: false }),
    relations: {
      product: { type: 'belongsTo', targetModel: 'product', localField: 'productId', foreignField: 'id' },
    },
  },
  order: {
    collection: 'Order',
    objectIdFields: new Set(['id', 'userId']),
    hasUpdatedAt: true,
    defaults: () => ({
      discount: 0,
      shippingFee: 0,
      tax: 0,
      status: 'PLACED',
      paymentMethod: 'ONLINE',
      paymentStatus: 'CREATED',
    }),
    relations: {
      user: { type: 'belongsTo', targetModel: 'user', localField: 'userId', foreignField: 'id' },
      items: { type: 'hasMany', targetModel: 'orderItem', localField: 'id', foreignField: 'orderId' },
      payments: { type: 'hasMany', targetModel: 'payment', localField: 'id', foreignField: 'orderId' },
      refunds: { type: 'hasMany', targetModel: 'refund', localField: 'id', foreignField: 'orderId' },
      statusHistory: { type: 'hasMany', targetModel: 'orderStatusHistory', localField: 'id', foreignField: 'orderId' },
      couponRedemptions: { type: 'hasMany', targetModel: 'couponRedemption', localField: 'id', foreignField: 'orderId' },
    },
    cascadeDeletes: [
      { model: 'orderItem', foreignField: 'orderId' },
      { model: 'payment', foreignField: 'orderId' },
      { model: 'refund', foreignField: 'orderId' },
      { model: 'orderStatusHistory', foreignField: 'orderId' },
    ],
  },
  orderItem: {
    collection: 'OrderItem',
    objectIdFields: new Set(['id', 'orderId', 'productId', 'variantId']),
    defaults: () => ({}),
    relations: {
      order: { type: 'belongsTo', targetModel: 'order', localField: 'orderId', foreignField: 'id' },
      product: { type: 'belongsTo', targetModel: 'product', localField: 'productId', foreignField: 'id' },
      variant: { type: 'belongsTo', targetModel: 'productVariant', localField: 'variantId', foreignField: 'id' },
    },
  },
  payment: {
    collection: 'Payment',
    objectIdFields: new Set(['id', 'orderId']),
    hasUpdatedAt: true,
    defaults: () => ({ provider: 'razorpay', fee: 0, status: 'CREATED' }),
    relations: {
      order: { type: 'belongsTo', targetModel: 'order', localField: 'orderId', foreignField: 'id' },
    },
  },
  refund: {
    collection: 'Refund',
    objectIdFields: new Set(['id', 'orderId']),
    defaults: () => ({ status: 'SUCCESS' }),
    relations: {
      order: { type: 'belongsTo', targetModel: 'order', localField: 'orderId', foreignField: 'id' },
    },
  },
  orderStatusHistory: {
    collection: 'OrderStatusHistory',
    objectIdFields: new Set(['id', 'orderId']),
    defaults: () => ({ changedBy: 'SYSTEM' }),
    relations: {
      order: { type: 'belongsTo', targetModel: 'order', localField: 'orderId', foreignField: 'id' },
    },
  },
  coupon: {
    collection: 'Coupon',
    objectIdFields: new Set(['id']),
    defaults: () => ({
      discountType: 'PERCENT',
      minOrderValue: 0,
      usageCount: 0,
      isActive: true,
    }),
    relations: {
      redemptions: { type: 'hasMany', targetModel: 'couponRedemption', localField: 'id', foreignField: 'couponId' },
    },
  },
  couponRedemption: {
    collection: 'CouponRedemption',
    objectIdFields: new Set(['id', 'couponId', 'orderId', 'userId']),
    defaults: () => ({}),
    relations: {
      coupon: { type: 'belongsTo', targetModel: 'coupon', localField: 'couponId', foreignField: 'id' },
      order: { type: 'belongsTo', targetModel: 'order', localField: 'orderId', foreignField: 'id' },
      user: { type: 'belongsTo', targetModel: 'user', localField: 'userId', foreignField: 'id' },
    },
  },
  contactMessage: {
    collection: 'ContactMessage',
    objectIdFields: new Set(['id']),
    defaults: () => ({ status: 'NEW' }),
    relations: {},
  },
  customOrderRequest: {
    collection: 'CustomOrderRequest',
    objectIdFields: new Set(['id']),
    defaults: () => ({ status: 'NEW' }),
    relations: {},
  },
  newsletterSubscriber: {
    collection: 'NewsletterSubscriber',
    objectIdFields: new Set(['id']),
    defaults: () => ({ isActive: true }),
    relations: {},
  },
  activityEvent: {
    collection: 'ActivityEvent',
    objectIdFields: new Set(['id', 'userId']),
    defaults: () => ({}),
    relations: {
      user: { type: 'belongsTo', targetModel: 'user', localField: 'userId', foreignField: 'id' },
    },
  },
  auditLog: {
    collection: 'AuditLog',
    objectIdFields: new Set(['id']),
    defaults: () => ({}),
    relations: {},
  },
  siteSettings: {
    collection: 'SiteSettings',
    objectIdFields: new Set(['id']),
    hasUpdatedAt: true,
    defaults: () => ({
      key: 'default',
      businessName: 'KC Art',
      address: 'Lal Bazar, Lakhotiya wali gali, Nathdwara, Rajasthan 313301',
      phone: '9079901405',
      email: 'kcartworks@gmail.com',
      openingHours: 'Monday to Sunday: 9:00 AM to 8:30 PM',
      freeShippingThreshold: 0,
      standardShippingCharge: 19900,
      gstEnabled: true,
      gstRatePercent: 12,
      codEnabled: true,
      paymentModeDisplay: 'Razorpay Secure (UPI, Cards, Netbanking)',
      announcementBarActive: false,
    }),
    relations: {},
  },
  passwordResetOtp: {
    collection: 'PasswordResetOtp',
    objectIdFields: new Set(['id']),
    defaults: () => ({ attempts: 0, used: false }),
    relations: {},
  },
  emailVerificationOtp: {
    collection: 'EmailVerificationOtp',
    objectIdFields: new Set(['id']),
    defaults: () => ({ attempts: 0, used: false }),
    relations: {},
  },
  rateLimit: {
    collection: 'RateLimit',
    objectIdFields: new Set(['id']),
    hasUpdatedAt: true,
    defaults: () => ({ count: 1 }),
    relations: {},
  },
  cartItem: {
    collection: 'CartItem',
    objectIdFields: new Set(['id', 'userId', 'productId', 'variantId']),
    hasUpdatedAt: true,
    defaults: () => ({ quantity: 1 }),
    relations: {
      user: { type: 'belongsTo', targetModel: 'user', localField: 'userId', foreignField: 'id' },
      product: { type: 'belongsTo', targetModel: 'product', localField: 'productId', foreignField: 'id' },
      variant: { type: 'belongsTo', targetModel: 'productVariant', localField: 'variantId', foreignField: 'id' },
    },
  },
  wishlistItem: {
    collection: 'WishlistItem',
    objectIdFields: new Set(['id', 'userId', 'productId']),
    defaults: () => ({}),
    relations: {
      user: { type: 'belongsTo', targetModel: 'user', localField: 'userId', foreignField: 'id' },
      product: { type: 'belongsTo', targetModel: 'product', localField: 'productId', foreignField: 'id' },
    },
  },
};

const globalForMongo = globalThis as unknown as {
  __mongoClient?: MongoClient;
  __mongoUri?: string;
};

const requestScopedClients = new WeakMap<object, MongoClient>();

function createClient(uri: string): MongoClient {
  return new MongoClient(uri, {
    minPoolSize: 0,
    maxPoolSize: 2,
    heartbeatFrequencyMS: 30000,
    serverSelectionTimeoutMS: 5000,
    connectTimeoutMS: 5000,
  });
}

export function getMongoClient(): MongoClient {
  const uri = process.env.DATABASE_URL?.trim();
  if (!uri) {
    throw new Error('DATABASE_URL environment variable is not configured.');
  }

  // On Cloudflare Workers, TCP/TLS sockets cannot be shared across request I/O contexts.
  // Scope the MongoClient instance to the current request's ExecutionContext via WeakMap.
  try {
    const cfCtx = getCloudflareContext()?.ctx;
    if (cfCtx && typeof cfCtx === 'object') {
      let reqClient = requestScopedClients.get(cfCtx);
      if (!reqClient) {
        reqClient = createClient(uri);
        requestScopedClients.set(cfCtx, reqClient);
      }
      return reqClient;
    }
  } catch {
    // Not inside a Cloudflare Workers request context (local Node/Vitest)
  }

  if (!globalForMongo.__mongoClient || globalForMongo.__mongoUri !== uri) {
    globalForMongo.__mongoClient = createClient(uri);
    globalForMongo.__mongoUri = uri;
  }
  return globalForMongo.__mongoClient;
}

export async function getMongoDb(): Promise<Db> {
  const client = getMongoClient();
  // Calling db() without arguments uses the database name from the connection string
  return client.db();
}

function toObjectId(val: unknown): ObjectId {
  if (val instanceof ObjectId) return val;
  if (typeof val === 'string' && ObjectId.isValid(val) && /^[0-9a-fA-F]{24}$/.test(val)) {
    return new ObjectId(val);
  }
  throw new PrismaClientKnownRequestError(`Malformed ObjectId: ${String(val)}`, {
    code: 'P2023',
  });
}

function mapMongoError(err: unknown): never {
  if (err instanceof PrismaClientKnownRequestError) {
    throw err;
  }
  if (typeof err === 'object' && err !== null) {
    const code = (err as { code?: unknown }).code;
    if (code === 11000) {
      throw new PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        meta: { target: (err as { keyPattern?: unknown }).keyPattern },
      });
    }
  }
  throw err;
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeDoc(doc: Document | null): Record<string, unknown> | null {
  if (!doc) return null;
  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(doc)) {
    if (key === '_id') {
      out.id = val instanceof ObjectId ? val.toHexString() : String(val);
    } else if (val instanceof ObjectId) {
      out[key] = val.toHexString();
    } else {
      out[key] = val;
    }
  }
  return out;
}

function coerceFieldValue(meta: ModelMeta, field: string, value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (meta.objectIdFields.has(field)) {
    return toObjectId(value);
  }
  return value;
}

async function buildMongoFilter(
  db: Db,
  modelName: ModelName,
  where: Record<string, unknown> | undefined,
  session?: ClientSession
): Promise<Filter<Document>> {
  if (!where || Object.keys(where).length === 0) return {};

  const meta = MODELS[modelName];
  const conditions: Filter<Document>[] = [];

  for (const [rawKey, rawVal] of Object.entries(where)) {
    if (rawVal === undefined) continue;

    if (rawKey === 'AND') {
      const list = Array.isArray(rawVal) ? rawVal : [rawVal];
      for (const item of list) {
        const sub = await buildMongoFilter(db, modelName, item as Record<string, unknown>, session);
        if (Object.keys(sub).length > 0) conditions.push(sub);
      }
      continue;
    }

    if (rawKey === 'OR') {
      const list = Array.isArray(rawVal) ? rawVal : [rawVal];
      const orClauses = await Promise.all(
        list.map((item) => buildMongoFilter(db, modelName, item as Record<string, unknown>, session))
      );
      if (orClauses.length > 0) conditions.push({ $or: orClauses });
      continue;
    }

    if (rawKey === 'NOT') {
      const list = Array.isArray(rawVal) ? rawVal : [rawVal];
      for (const item of list) {
        const sub = await buildMongoFilter(db, modelName, item as Record<string, unknown>, session);
        if (Object.keys(sub).length > 0) conditions.push({ $nor: [sub] });
      }
      continue;
    }

    // Compound unique key like userId_variantId: { userId: '...', variantId: '...' }
    if (
      rawKey.includes('_') &&
      typeof rawVal === 'object' &&
      rawVal !== null &&
      !(rawVal instanceof Date) &&
      !(rawVal instanceof ObjectId) &&
      !meta.relations[rawKey]
    ) {
      const parts = rawKey.split('_');
      const valObj = rawVal as Record<string, unknown>;
      if (parts.length === 2 && parts[0] in valObj && parts[1] in valObj) {
        const sub = await buildMongoFilter(db, modelName, valObj, session);
        conditions.push(sub);
        continue;
      }
    }

    // Relation filter (e.g., product: { status: 'ACTIVE' } or items: { some: ... })
    const rel = meta.relations[rawKey];
    if (rel) {
      if (rel.type === 'belongsTo') {
        if (rawVal === null) {
          conditions.push({ [rel.localField]: null });
        } else if (typeof rawVal === 'object') {
          const targetWhere =
            'is' in (rawVal as Record<string, unknown>)
              ? ((rawVal as Record<string, unknown>).is as Record<string, unknown> | null)
              : (rawVal as Record<string, unknown>);
          if (targetWhere === null) {
            conditions.push({ [rel.localField]: null });
          } else {
            const targetFilter = await buildMongoFilter(db, rel.targetModel, targetWhere, session);
            const targetCol = db.collection(MODELS[rel.targetModel].collection);
            const fkField = rel.foreignField === 'id' ? '_id' : rel.foreignField;
            const matching = await targetCol
              .find(targetFilter, { projection: { [fkField]: 1 }, session })
              .toArray();
            const ids = matching.map((d) => d[fkField]);
            conditions.push({ [rel.localField === 'id' ? '_id' : rel.localField]: { $in: ids } });
          }
        }
      } else if (rel.type === 'hasMany' && typeof rawVal === 'object' && rawVal !== null) {
        const relObj = rawVal as Record<string, unknown>;
        const targetCol = db.collection(MODELS[rel.targetModel].collection);
        const fkField = rel.foreignField === 'id' ? '_id' : rel.foreignField;
        const localDbField = rel.localField === 'id' ? '_id' : rel.localField;
        if (relObj.some && typeof relObj.some === 'object') {
          const targetFilter = await buildMongoFilter(
            db,
            rel.targetModel,
            relObj.some as Record<string, unknown>,
            session
          );
          const matching = await targetCol
            .find(targetFilter, { projection: { [fkField]: 1 }, session })
            .toArray();
          const ids = matching.map((d) => d[fkField]);
          conditions.push({ [localDbField]: { $in: ids } });
        } else if (relObj.none && typeof relObj.none === 'object') {
          const targetFilter = await buildMongoFilter(
            db,
            rel.targetModel,
            relObj.none as Record<string, unknown>,
            session
          );
          const matching = await targetCol
            .find(targetFilter, { projection: { [fkField]: 1 }, session })
            .toArray();
          const ids = matching.map((d) => d[fkField]);
          conditions.push({ [localDbField]: { $nin: ids } });
        }
      }
      continue;
    }

    const dbField = rawKey === 'id' ? '_id' : rawKey;

    if (
      rawVal === null ||
      typeof rawVal !== 'object' ||
      rawVal instanceof Date ||
      rawVal instanceof ObjectId
    ) {
      conditions.push({ [dbField]: coerceFieldValue(meta, rawKey, rawVal) });
      continue;
    }

    // Operator object: { in, notIn, not, lt, lte, gt, gte, contains, startsWith, endsWith, equals, mode }
    const ops = rawVal as Record<string, unknown>;
    const fieldExpr: Record<string, unknown> = {};
    const modeFlag = ops.mode === 'insensitive' ? 'i' : '';

    if ('equals' in ops) {
      fieldExpr.$eq = coerceFieldValue(meta, rawKey, ops.equals);
    }
    if ('not' in ops) {
      if (ops.not !== null && typeof ops.not === 'object' && !(ops.not instanceof Date)) {
        // e.g. not: { ... }
        fieldExpr.$ne = ops.not;
      } else {
        fieldExpr.$ne = coerceFieldValue(meta, rawKey, ops.not);
      }
    }
    if ('in' in ops && Array.isArray(ops.in)) {
      fieldExpr.$in = ops.in.map((v) => coerceFieldValue(meta, rawKey, v));
    }
    if ('notIn' in ops && Array.isArray(ops.notIn)) {
      fieldExpr.$nin = ops.notIn.map((v) => coerceFieldValue(meta, rawKey, v));
    }
    if ('lt' in ops) fieldExpr.$lt = coerceFieldValue(meta, rawKey, ops.lt);
    if ('lte' in ops) fieldExpr.$lte = coerceFieldValue(meta, rawKey, ops.lte);
    if ('gt' in ops) fieldExpr.$gt = coerceFieldValue(meta, rawKey, ops.gt);
    if ('gte' in ops) fieldExpr.$gte = coerceFieldValue(meta, rawKey, ops.gte);
    if ('contains' in ops && typeof ops.contains === 'string') {
      fieldExpr.$regex = new RegExp(escapeRegex(ops.contains), modeFlag);
    }
    if ('startsWith' in ops && typeof ops.startsWith === 'string') {
      fieldExpr.$regex = new RegExp(`^${escapeRegex(ops.startsWith)}`, modeFlag);
    }
    if ('endsWith' in ops && typeof ops.endsWith === 'string') {
      fieldExpr.$regex = new RegExp(`${escapeRegex(ops.endsWith)}$`, modeFlag);
    }

    if (Object.keys(fieldExpr).length > 0) {
      conditions.push({ [dbField]: fieldExpr });
    }
  }

  if (conditions.length === 0) return {};
  if (conditions.length === 1) return conditions[0];
  return { $and: conditions };
}

function buildMongoSort(orderBy: unknown): Sort | undefined {
  if (!orderBy) return undefined;
  const items = Array.isArray(orderBy) ? orderBy : [orderBy];
  const sort: Record<string, 1 | -1> = {};
  for (const item of items) {
    if (!item || typeof item !== 'object') continue;
    for (const [k, v] of Object.entries(item as Record<string, unknown>)) {
      if (v === 'asc' || v === 'desc') {
        sort[k === 'id' ? '_id' : k] = v === 'asc' ? 1 : -1;
      }
    }
  }
  return Object.keys(sort).length > 0 ? sort : undefined;
}

function applySelect(
  record: Record<string, unknown>,
  select: Record<string, unknown> | undefined
): Record<string, unknown> {
  if (!select) return record;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(select)) {
    if (v) {
      out[k] = record[k];
    }
  }
  return out;
}

async function resolveRelations(
  db: Db,
  modelName: ModelName,
  records: Record<string, unknown>[],
  includeOrSelect: Record<string, unknown> | undefined,
  isSelect: boolean,
  session?: ClientSession
): Promise<Record<string, unknown>[]> {
  if (!records.length || !includeOrSelect) return records;

  const meta = MODELS[modelName];
  const relationEntries = Object.entries(includeOrSelect).filter(
    ([key, val]) => Boolean(val) && Boolean(meta.relations[key])
  );

  await Promise.all([
    ...relationEntries.map(async ([relKey, relSpec]) => {
      const rel = meta.relations[relKey];
      const relOpts = typeof relSpec === 'object' && relSpec !== null ? (relSpec as Record<string, unknown>) : {};
      const targetMeta = MODELS[rel.targetModel];
      const targetCol = db.collection(targetMeta.collection);

      if (rel.type === 'belongsTo') {
        const fkValues = Array.from(
          new Set(records.map((r) => r[rel.localField]).filter((v) => v !== null && v !== undefined))
        );
        let relatedMap = new Map<string, Record<string, unknown>>();
        if (fkValues.length > 0) {
          const dbFk = rel.foreignField === 'id' ? '_id' : rel.foreignField;
          const coerced = fkValues.map((v) => coerceFieldValue(targetMeta, rel.foreignField, v));
          const rawDocs = await targetCol
            .find({ [dbFk]: { $in: coerced } }, { session })
            .toArray();
          let normalized = rawDocs.map((d) => normalizeDoc(d)!);
          if (relOpts.include || relOpts.select) {
            const nestedSpec = (relOpts.include || relOpts.select) as Record<string, unknown>;
            normalized = await resolveRelations(
              db,
              rel.targetModel,
              normalized,
              nestedSpec,
              false,
              session
            );
          }
          relatedMap = new Map(
            normalized.map((n) => [
              String(n[rel.foreignField]),
              relOpts.select ? applySelect(n, relOpts.select as Record<string, unknown>) : n,
            ])
          );
        }
        for (const rec of records) {
          const fk = rec[rel.localField];
          rec[relKey] = fk != null ? relatedMap.get(String(fk)) ?? null : null;
        }
      } else if (rel.type === 'hasMany') {
        const localValues = Array.from(
          new Set(records.map((r) => r[rel.localField]).filter((v) => v !== null && v !== undefined))
        );
        const grouped = new Map<string, Record<string, unknown>[]>();
        if (localValues.length > 0) {
          const dbFk = rel.foreignField === 'id' ? '_id' : rel.foreignField;
          const coerced = localValues.map((v) => coerceFieldValue(targetMeta, rel.foreignField, v));
          const extraWhere = await buildMongoFilter(
            db,
            rel.targetModel,
            relOpts.where as Record<string, unknown> | undefined,
            session
          );
          const queryFilter: Filter<Document> =
            Object.keys(extraWhere).length > 0
              ? { $and: [{ [dbFk]: { $in: coerced } }, extraWhere] }
              : { [dbFk]: { $in: coerced } };

          const cursor = targetCol.find(queryFilter, { session });
          const sort = buildMongoSort(relOpts.orderBy);
          if (sort) cursor.sort(sort);
          const rawDocs = await cursor.toArray();
          let normalized = rawDocs.map((d) => normalizeDoc(d)!);
          if (relOpts.include || relOpts.select) {
            const nestedSpec = (relOpts.include || relOpts.select) as Record<string, unknown>;
            normalized = await resolveRelations(
              db,
              rel.targetModel,
              normalized,
              nestedSpec,
              false,
              session
            );
          }
          for (const item of normalized) {
            const key = String(item[rel.foreignField]);
            const arr = grouped.get(key) ?? [];
            arr.push(relOpts.select ? applySelect(item, relOpts.select as Record<string, unknown>) : item);
            grouped.set(key, arr);
          }
        }
        for (const rec of records) {
          const lv = rec[rel.localField];
          const items = lv != null ? grouped.get(String(lv)) ?? [] : [];
          rec[relKey] = typeof relOpts.take === 'number' ? items.slice(0, relOpts.take) : items;
        }
      }
    }),
    (async () => {
      const countSpec = includeOrSelect._count;
      if (!countSpec || typeof countSpec !== 'object') return;
      const selectCounts = (countSpec as { select?: Record<string, unknown> }).select;
      if (!selectCounts || typeof selectCounts !== 'object') return;

      for (const rec of records) {
        if (!rec._count || typeof rec._count !== 'object') {
          rec._count = {};
        }
      }

      await Promise.all(
        Object.entries(selectCounts).map(async ([relKey, relCountOpt]) => {
          if (!relCountOpt) return;
          const rel = meta.relations[relKey];
          if (!rel) return;

          const targetMeta = MODELS[rel.targetModel];
          const targetCol = db.collection(targetMeta.collection);
          const localValues = Array.from(
            new Set(records.map((r) => r[rel.localField]).filter((v) => v !== null && v !== undefined))
          );

          const countsByKey = new Map<string, number>();
          if (localValues.length > 0) {
            const dbFk = rel.foreignField === 'id' ? '_id' : rel.foreignField;
            const coerced = localValues.map((v) => coerceFieldValue(targetMeta, rel.foreignField, v));
            const whereOpt =
              typeof relCountOpt === 'object' && relCountOpt !== null
                ? ((relCountOpt as { where?: Record<string, unknown> }).where)
                : undefined;
            const extraWhere = await buildMongoFilter(db, rel.targetModel, whereOpt, session);
            const matchFilter: Filter<Document> =
              Object.keys(extraWhere).length > 0
                ? { $and: [{ [dbFk]: { $in: coerced } }, extraWhere] }
                : { [dbFk]: { $in: coerced } };

            const rows = await targetCol
              .aggregate(
                [
                  { $match: matchFilter },
                  { $group: { _id: `$${dbFk}`, count: { $sum: 1 } } },
                ],
                { session }
              )
              .toArray();

            for (const row of rows) {
              const k = row._id instanceof ObjectId ? row._id.toHexString() : String(row._id);
              countsByKey.set(k, typeof row.count === 'number' ? row.count : 0);
            }
          }

          for (const rec of records) {
            const lv = rec[rel.localField];
            (rec._count as Record<string, number>)[relKey] =
              lv != null ? countsByKey.get(String(lv)) ?? 0 : 0;
          }
        })
      );
    })(),
  ]);

  if (isSelect) {
    return records.map((r) => applySelect(r, includeOrSelect));
  }
  return records;
}

function prepareInsertDoc(
  modelName: ModelName,
  data: Record<string, unknown>
): { doc: Document; nestedCreates: Array<{ rel: RelationDef; items: Record<string, unknown>[] }> } {
  const meta = MODELS[modelName];
  const now = new Date();
  const doc: Document = {
    _id: data.id ? toObjectId(data.id) : new ObjectId(),
    ...meta.defaults(),
    createdAt: data.createdAt ?? now,
  };
  if (meta.hasUpdatedAt) {
    doc.updatedAt = data.updatedAt ?? now;
  }

  const nestedCreates: Array<{ rel: RelationDef; items: Record<string, unknown>[] }> = [];

  for (const [key, val] of Object.entries(data)) {
    if (key === 'id' || val === undefined) continue;
    const rel = meta.relations[key];
    if (rel) {
      if (val && typeof val === 'object') {
        const relObj = val as Record<string, unknown>;
        if ('create' in relObj && relObj.create) {
          const items = Array.isArray(relObj.create)
            ? (relObj.create as Record<string, unknown>[])
            : [relObj.create as Record<string, unknown>];
          nestedCreates.push({ rel, items });
        } else if ('connect' in relObj && relObj.connect && rel.type === 'belongsTo') {
          const connectObj = relObj.connect as Record<string, unknown>;
          if ('id' in connectObj) {
            doc[rel.localField] = coerceFieldValue(meta, rel.localField, connectObj.id);
          }
        }
      }
      continue;
    }
    doc[key] = coerceFieldValue(meta, key, val);
  }

  return { doc, nestedCreates };
}

function buildUpdatePayload(
  modelName: ModelName,
  data: Record<string, unknown>
): { $set: Document; $inc: Document } {
  const meta = MODELS[modelName];
  const $set: Document = {};
  const $inc: Document = {};

  if (meta.hasUpdatedAt) {
    $set.updatedAt = new Date();
  }

  for (const [key, val] of Object.entries(data)) {
    if (key === 'id' || val === undefined) continue;
    if (meta.relations[key]) continue;

    if (val && typeof val === 'object' && !(val instanceof Date) && !(val instanceof ObjectId)) {
      const op = val as Record<string, unknown>;
      if (typeof op.increment === 'number') {
        $inc[key] = op.increment;
        continue;
      }
      if (typeof op.decrement === 'number') {
        $inc[key] = -op.decrement;
        continue;
      }
      if ('set' in op) {
        $set[key] = coerceFieldValue(meta, key, op.set);
        continue;
      }
    }

    $set[key] = coerceFieldValue(meta, key, val);
  }

  return { $set, $inc };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyRecord = Record<string, any>;

function createModelDelegate(modelName: ModelName, session?: ClientSession) {
  const meta = MODELS[modelName];

  const getCol = async (): Promise<Collection<Document>> => {
    const db = await getMongoDb();
    return db.collection(meta.collection);
  };

  const hydrate = async (
    docs: Document[],
    args?: { include?: Record<string, unknown>; select?: Record<string, unknown> }
  ) => {
    const normalized = docs.map((d) => normalizeDoc(d)!);
    if (!args?.include && !args?.select) return normalized;
    const db = await getMongoDb();
    const spec = (args.include || args.select) as Record<string, unknown>;
    return resolveRelations(db, modelName, normalized, spec, Boolean(args.select), session);
  };

  return {
    async findUnique(args: {
      where: Record<string, unknown>;
      include?: Record<string, unknown>;
      select?: Record<string, unknown>;
    }): Promise<AnyRecord | null> {
      try {
        const db = await getMongoDb();
        const filter = await buildMongoFilter(db, modelName, args.where, session);
        const doc = await db.collection(meta.collection).findOne(filter, { session });
        if (!doc) return null;
        const [result] = await hydrate([doc], args);
        return result ?? null;
      } catch (err) {
        return mapMongoError(err);
      }
    },

    async findFirst(args: {
      where?: Record<string, unknown>;
      orderBy?: unknown;
      skip?: number;
      include?: Record<string, unknown>;
      select?: Record<string, unknown>;
    } = {}): Promise<AnyRecord | null> {
      try {
        const db = await getMongoDb();
        const filter = await buildMongoFilter(db, modelName, args.where, session);
        const cursor = db.collection(meta.collection).find(filter, { session });
        const sort = buildMongoSort(args.orderBy);
        if (sort) cursor.sort(sort);
        if (args.skip) cursor.skip(args.skip);
        cursor.limit(1);
        const docs = await cursor.toArray();
        if (!docs.length) return null;
        const [result] = await hydrate(docs, args);
        return result ?? null;
      } catch (err) {
        return mapMongoError(err);
      }
    },

    async findMany(args: {
      where?: Record<string, unknown>;
      orderBy?: unknown;
      skip?: number;
      take?: number;
      include?: Record<string, unknown>;
      select?: Record<string, unknown>;
    } = {}): Promise<AnyRecord[]> {
      try {
        const db = await getMongoDb();
        const filter = await buildMongoFilter(db, modelName, args.where, session);
        const cursor = db.collection(meta.collection).find(filter, { session });
        const sort = buildMongoSort(args.orderBy);
        if (sort) cursor.sort(sort);
        if (args.skip) cursor.skip(args.skip);
        if (typeof args.take === 'number') cursor.limit(args.take);
        const docs = await cursor.toArray();
        return await hydrate(docs, args);
      } catch (err) {
        return mapMongoError(err);
      }
    },

    async create(args: {
      data: Record<string, unknown>;
      include?: Record<string, unknown>;
      select?: Record<string, unknown>;
    }): Promise<AnyRecord> {
      try {
        const db = await getMongoDb();
        const col = db.collection(meta.collection);
        const { doc, nestedCreates } = prepareInsertDoc(modelName, args.data);
        await col.insertOne(doc, { session });

        for (const { rel, items } of nestedCreates) {
          const targetCol = db.collection(MODELS[rel.targetModel].collection);
          for (const item of items) {
            const childData = {
              ...item,
              [rel.foreignField]: doc._id instanceof ObjectId ? doc._id.toHexString() : doc._id,
            };
            const { doc: childDoc } = prepareInsertDoc(rel.targetModel, childData);
            await targetCol.insertOne(childDoc, { session });
          }
        }

        const [result] = await hydrate([doc], args);
        return result;
      } catch (err) {
        return mapMongoError(err);
      }
    },

    async update(args: {
      where: Record<string, unknown>;
      data: Record<string, unknown>;
      include?: Record<string, unknown>;
      select?: Record<string, unknown>;
    }): Promise<AnyRecord> {
      try {
        const db = await getMongoDb();
        const col = db.collection(meta.collection);
        const filter = await buildMongoFilter(db, modelName, args.where, session);
        const { $set, $inc } = buildUpdatePayload(modelName, args.data);
        const updateOp: Document = {};
        if (Object.keys($set).length > 0) updateOp.$set = $set;
        if (Object.keys($inc).length > 0) updateOp.$inc = $inc;

        const updated = await col.findOneAndUpdate(filter, updateOp, {
          returnDocument: 'after',
          session,
        });
        if (!updated) {
          throw new PrismaClientKnownRequestError(`Record to update not found in ${modelName}`, {
            code: 'P2025',
          });
        }
        const [result] = await hydrate([updated], args);
        return result;
      } catch (err) {
        return mapMongoError(err);
      }
    },

    async updateMany(args: {
      where?: Record<string, unknown>;
      data: Record<string, unknown>;
    }) {
      try {
        const db = await getMongoDb();
        const col = db.collection(meta.collection);
        const filter = await buildMongoFilter(db, modelName, args.where, session);
        const { $set, $inc } = buildUpdatePayload(modelName, args.data);
        const updateOp: Document = {};
        if (Object.keys($set).length > 0) updateOp.$set = $set;
        if (Object.keys($inc).length > 0) updateOp.$inc = $inc;
        const res = await col.updateMany(filter, updateOp, { session });
        return { count: res.modifiedCount };
      } catch (err) {
        return mapMongoError(err);
      }
    },

    async upsert(args: {
      where: Record<string, unknown>;
      create: Record<string, unknown>;
      update: Record<string, unknown>;
      include?: Record<string, unknown>;
      select?: Record<string, unknown>;
    }): Promise<AnyRecord> {
      try {
        const existing = await this.findUnique({ where: args.where });
        if (existing) {
          return await this.update({
            where: args.where,
            data: args.update,
            include: args.include,
            select: args.select,
          });
        }
        return await this.create({
          data: args.create,
          include: args.include,
          select: args.select,
        });
      } catch (err) {
        return mapMongoError(err);
      }
    },

    async delete(args: {
      where: Record<string, unknown>;
      select?: Record<string, unknown>;
    }): Promise<AnyRecord> {
      try {
        const db = await getMongoDb();
        const col = db.collection(meta.collection);
        const filter = await buildMongoFilter(db, modelName, args.where, session);
        const deleted = await col.findOneAndDelete(filter, { session });
        if (!deleted) {
          throw new PrismaClientKnownRequestError(`Record to delete not found in ${modelName}`, {
            code: 'P2025',
          });
        }

        if (meta.cascadeDeletes?.length) {
          for (const child of meta.cascadeDeletes) {
            const childCol = db.collection(MODELS[child.model].collection);
            await childCol.deleteMany({ [child.foreignField]: deleted._id }, { session });
          }
        }

        const [result] = await hydrate([deleted], args);
        return result;
      } catch (err) {
        return mapMongoError(err);
      }
    },

    async deleteMany(args: { where?: Record<string, unknown> } = {}) {
      try {
        const db = await getMongoDb();
        const col = db.collection(meta.collection);
        const filter = await buildMongoFilter(db, modelName, args.where, session);
        const res = await col.deleteMany(filter, { session });
        return { count: res.deletedCount };
      } catch (err) {
        return mapMongoError(err);
      }
    },

    async count(args: { where?: Record<string, unknown> } = {}) {
      try {
        const db = await getMongoDb();
        const col = db.collection(meta.collection);
        const filter = await buildMongoFilter(db, modelName, args.where, session);
        return await col.countDocuments(filter, { session });
      } catch (err) {
        return mapMongoError(err);
      }
    },

    async aggregate(args: {
      where?: Record<string, unknown>;
      _sum?: Record<string, boolean>;
      _count?: boolean | Record<string, boolean>;
      _avg?: Record<string, boolean>;
      _min?: Record<string, boolean>;
      _max?: Record<string, boolean>;
    } = {}): Promise<AnyRecord> {
      try {
        const db = await getMongoDb();
        const col = await getCol();
        const filter = await buildMongoFilter(db, modelName, args.where, session);
        const groupStage: Record<string, unknown> = { _id: null };

        if (args._sum) {
          for (const [f, enabled] of Object.entries(args._sum)) {
            if (enabled) groupStage[`sum_${f}`] = { $sum: `$${f}` };
          }
        }
        if (args._avg) {
          for (const [f, enabled] of Object.entries(args._avg)) {
            if (enabled) groupStage[`avg_${f}`] = { $avg: `$${f}` };
          }
        }
        if (args._min) {
          for (const [f, enabled] of Object.entries(args._min)) {
            if (enabled) groupStage[`min_${f}`] = { $min: `$${f}` };
          }
        }
        if (args._max) {
          for (const [f, enabled] of Object.entries(args._max)) {
            if (enabled) groupStage[`max_${f}`] = { $max: `$${f}` };
          }
        }
        if (args._count) {
          groupStage.__count = { $sum: 1 };
        }

        const pipeline: Document[] = [];
        if (Object.keys(filter).length > 0) pipeline.push({ $match: filter });
        pipeline.push({ $group: groupStage });

        const rows = await col.aggregate(pipeline, { session }).toArray();
        const row = rows[0] ?? {};
        const out: Record<string, unknown> = {};

        if (args._sum) {
          const sumObj: Record<string, number | null> = {};
          for (const f of Object.keys(args._sum)) {
            sumObj[f] = typeof row[`sum_${f}`] === 'number' ? (row[`sum_${f}`] as number) : null;
          }
          out._sum = sumObj;
        }
        if (args._avg) {
          const avgObj: Record<string, number | null> = {};
          for (const f of Object.keys(args._avg)) {
            avgObj[f] = typeof row[`avg_${f}`] === 'number' ? (row[`avg_${f}`] as number) : null;
          }
          out._avg = avgObj;
        }
        if (args._min) {
          const minObj: Record<string, unknown> = {};
          for (const f of Object.keys(args._min)) {
            minObj[f] = row[`min_${f}`] ?? null;
          }
          out._min = minObj;
        }
        if (args._max) {
          const maxObj: Record<string, unknown> = {};
          for (const f of Object.keys(args._max)) {
            maxObj[f] = row[`max_${f}`] ?? null;
          }
          out._max = maxObj;
        }
        if (args._count === true) {
          out._count = typeof row.__count === 'number' ? row.__count : 0;
        }
        return out;
      } catch (err) {
        return mapMongoError(err);
      }
    },

    async groupBy(args: {
      by: string[];
      where?: Record<string, unknown>;
      _count?: Record<string, boolean> | boolean;
      orderBy?: unknown;
      take?: number;
    }): Promise<AnyRecord[]> {
      try {
        const db = await getMongoDb();
        const col = await getCol();
        const filter = await buildMongoFilter(db, modelName, args.where, session);
        const idObj: Record<string, string> = {};
        for (const field of args.by) {
          idObj[field] = `$${field === 'id' ? '_id' : field}`;
        }
        const pipeline: Document[] = [];
        if (Object.keys(filter).length > 0) pipeline.push({ $match: filter });
        pipeline.push({
          $group: {
            _id: idObj,
            __count: { $sum: 1 },
          },
        });
        if (args.orderBy && typeof args.orderBy === 'object') {
          const ob = args.orderBy as Record<string, unknown>;
          if (ob._count && typeof ob._count === 'object') {
            const firstDir = Object.values(ob._count as Record<string, string>)[0];
            pipeline.push({ $sort: { __count: firstDir === 'asc' ? 1 : -1 } });
          }
        }
        if (typeof args.take === 'number') {
          pipeline.push({ $limit: args.take });
        }
        const rows = await col.aggregate(pipeline, { session }).toArray();
        return rows.map((r) => {
          const out: Record<string, unknown> = { ...(r._id as Record<string, unknown>) };
          if (args._count === true) {
            out._count = r.__count;
          } else if (args._count && typeof args._count === 'object') {
            const countObj: Record<string, number> = {};
            for (const k of Object.keys(args._count)) {
              countObj[k] = r.__count as number;
            }
            out._count = countObj;
          }
          return out;
        });
      } catch (err) {
        return mapMongoError(err);
      }
    },
  };
}

function buildClient(session?: ClientSession): AnyRecord {
  const delegates: AnyRecord = {};
  for (const name of Object.keys(MODELS) as ModelName[]) {
    delegates[name] = createModelDelegate(name, session);
  }

  return {
    ...delegates,
    async $transaction<T>(
      arg: ((tx: AnyRecord) => Promise<T>) | Array<Promise<unknown>>
    ): Promise<T> {
      if (Array.isArray(arg)) {
        return (await Promise.all(arg)) as unknown as T;
      }
      const client = getMongoClient();
      const txSession = client.startSession();
      try {
        let result!: T;
        await txSession.withTransaction(async () => {
          const txClient = buildClient(txSession);
          result = await arg(txClient);
        });
        return result;
      } finally {
        await txSession.endSession();
      }
    },
    async $disconnect(): Promise<void> {
      if (globalForMongo.__mongoClient) {
        await globalForMongo.__mongoClient.close();
        globalForMongo.__mongoClient = undefined;
      }
    },
  };
}

export type MongoPrismaClient = ReturnType<typeof buildClient>;

export function createMongoPrismaClient(): MongoPrismaClient {
  return buildClient();
}
