import { getCloudflareContext } from '@opennextjs/cloudflare';
import { PrismaClientKnownRequestError } from '@/lib/db-types';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyRecord = Record<string, any>;

interface D1PreparedStatementLike {
  bind(...values: unknown[]): D1PreparedStatementLike;
  first<T = AnyRecord>(): Promise<T | null>;
  all<T = AnyRecord>(): Promise<{ results: T[] }>;
  run(): Promise<{ meta?: { changes?: number } }>;
}

interface D1DatabaseLike {
  prepare(query: string): D1PreparedStatementLike;
}

type RelationType = 'belongsTo' | 'hasMany';

interface RelationDef {
  type: RelationType;
  targetModel: ModelName;
  localField: string;
  foreignField: string;
}

interface ModelMeta {
  table: string;
  boolFields: Set<string>;
  dateFields: Set<string>;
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
    table: 'User',
    boolFields: new Set(['emailVerified', 'isActive']),
    dateFields: new Set(['createdAt', 'updatedAt']),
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
    table: 'Session',
    boolFields: new Set(),
    dateFields: new Set(['expiresAt', 'createdAt', 'updatedAt']),
    hasUpdatedAt: true,
    defaults: () => ({}),
    relations: {
      user: { type: 'belongsTo', targetModel: 'user', localField: 'userId', foreignField: 'id' },
    },
  },
  account: {
    table: 'Account',
    boolFields: new Set(),
    dateFields: new Set(['accessTokenExpiresAt', 'refreshTokenExpiresAt', 'createdAt', 'updatedAt']),
    hasUpdatedAt: true,
    defaults: () => ({}),
    relations: {
      user: { type: 'belongsTo', targetModel: 'user', localField: 'userId', foreignField: 'id' },
    },
  },
  verification: {
    table: 'Verification',
    boolFields: new Set(),
    dateFields: new Set(['expiresAt', 'createdAt', 'updatedAt']),
    hasUpdatedAt: true,
    defaults: () => ({}),
    relations: {},
  },
  address: {
    table: 'Address',
    boolFields: new Set(['isDefault']),
    dateFields: new Set(['createdAt', 'updatedAt']),
    hasUpdatedAt: true,
    defaults: () => ({ isDefault: false }),
    relations: {
      user: { type: 'belongsTo', targetModel: 'user', localField: 'userId', foreignField: 'id' },
    },
  },
  category: {
    table: 'Category',
    boolFields: new Set(['isActive']),
    dateFields: new Set(['createdAt']),
    defaults: () => ({ displayOrder: 0, isActive: true }),
    relations: {
      products: { type: 'hasMany', targetModel: 'product', localField: 'id', foreignField: 'categoryId' },
    },
  },
  product: {
    table: 'Product',
    boolFields: new Set(['featured']),
    dateFields: new Set(['createdAt', 'updatedAt']),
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
    table: 'ProductVariant',
    boolFields: new Set(['isDefault']),
    dateFields: new Set(['createdAt']),
    defaults: () => ({ stock: 0, isDefault: false }),
    relations: {
      product: { type: 'belongsTo', targetModel: 'product', localField: 'productId', foreignField: 'id' },
      orderItems: { type: 'hasMany', targetModel: 'orderItem', localField: 'id', foreignField: 'variantId' },
      cartItems: { type: 'hasMany', targetModel: 'cartItem', localField: 'id', foreignField: 'variantId' },
    },
  },
  productImage: {
    table: 'ProductImage',
    boolFields: new Set(['isPrimary']),
    dateFields: new Set(['createdAt']),
    defaults: () => ({ displayOrder: 0, isPrimary: false }),
    relations: {
      product: { type: 'belongsTo', targetModel: 'product', localField: 'productId', foreignField: 'id' },
    },
  },
  order: {
    table: 'Order',
    boolFields: new Set(),
    dateFields: new Set(['createdAt', 'updatedAt']),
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
    table: 'OrderItem',
    boolFields: new Set(),
    dateFields: new Set(),
    defaults: () => ({}),
    relations: {
      order: { type: 'belongsTo', targetModel: 'order', localField: 'orderId', foreignField: 'id' },
      product: { type: 'belongsTo', targetModel: 'product', localField: 'productId', foreignField: 'id' },
      variant: { type: 'belongsTo', targetModel: 'productVariant', localField: 'variantId', foreignField: 'id' },
    },
  },
  payment: {
    table: 'Payment',
    boolFields: new Set(),
    dateFields: new Set(['createdAt', 'updatedAt']),
    hasUpdatedAt: true,
    defaults: () => ({ provider: 'razorpay', fee: 0, status: 'CREATED' }),
    relations: {
      order: { type: 'belongsTo', targetModel: 'order', localField: 'orderId', foreignField: 'id' },
    },
  },
  refund: {
    table: 'Refund',
    boolFields: new Set(),
    dateFields: new Set(['createdAt']),
    defaults: () => ({ status: 'SUCCESS' }),
    relations: {
      order: { type: 'belongsTo', targetModel: 'order', localField: 'orderId', foreignField: 'id' },
    },
  },
  orderStatusHistory: {
    table: 'OrderStatusHistory',
    boolFields: new Set(),
    dateFields: new Set(['createdAt']),
    defaults: () => ({ changedBy: 'SYSTEM' }),
    relations: {
      order: { type: 'belongsTo', targetModel: 'order', localField: 'orderId', foreignField: 'id' },
    },
  },
  coupon: {
    table: 'Coupon',
    boolFields: new Set(['isActive']),
    dateFields: new Set(['expiresAt', 'createdAt']),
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
    table: 'CouponRedemption',
    boolFields: new Set(),
    dateFields: new Set(['createdAt']),
    defaults: () => ({}),
    relations: {
      coupon: { type: 'belongsTo', targetModel: 'coupon', localField: 'couponId', foreignField: 'id' },
      order: { type: 'belongsTo', targetModel: 'order', localField: 'orderId', foreignField: 'id' },
      user: { type: 'belongsTo', targetModel: 'user', localField: 'userId', foreignField: 'id' },
    },
  },
  contactMessage: {
    table: 'ContactMessage',
    boolFields: new Set(),
    dateFields: new Set(['createdAt']),
    defaults: () => ({ status: 'NEW' }),
    relations: {},
  },
  customOrderRequest: {
    table: 'CustomOrderRequest',
    boolFields: new Set(),
    dateFields: new Set(['createdAt']),
    defaults: () => ({ status: 'NEW' }),
    relations: {},
  },
  newsletterSubscriber: {
    table: 'NewsletterSubscriber',
    boolFields: new Set(['isActive']),
    dateFields: new Set(['createdAt']),
    defaults: () => ({ isActive: true }),
    relations: {},
  },
  activityEvent: {
    table: 'ActivityEvent',
    boolFields: new Set(),
    dateFields: new Set(['createdAt']),
    defaults: () => ({}),
    relations: {
      user: { type: 'belongsTo', targetModel: 'user', localField: 'userId', foreignField: 'id' },
    },
  },
  auditLog: {
    table: 'AuditLog',
    boolFields: new Set(),
    dateFields: new Set(['createdAt']),
    defaults: () => ({}),
    relations: {},
  },
  siteSettings: {
    table: 'SiteSettings',
    boolFields: new Set(['gstEnabled', 'codEnabled', 'announcementBarActive']),
    dateFields: new Set(['updatedAt']),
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
    table: 'PasswordResetOtp',
    boolFields: new Set(['used']),
    dateFields: new Set(['expiresAt', 'createdAt']),
    defaults: () => ({ attempts: 0, used: false }),
    relations: {},
  },
  emailVerificationOtp: {
    table: 'EmailVerificationOtp',
    boolFields: new Set(['used']),
    dateFields: new Set(['expiresAt', 'createdAt']),
    defaults: () => ({ attempts: 0, used: false }),
    relations: {},
  },
  rateLimit: {
    table: 'RateLimit',
    boolFields: new Set(),
    dateFields: new Set(['resetAt', 'createdAt', 'updatedAt']),
    hasUpdatedAt: true,
    defaults: () => ({ count: 1 }),
    relations: {},
  },
  cartItem: {
    table: 'CartItem',
    boolFields: new Set(),
    dateFields: new Set(['createdAt', 'updatedAt']),
    hasUpdatedAt: true,
    defaults: () => ({ quantity: 1 }),
    relations: {
      user: { type: 'belongsTo', targetModel: 'user', localField: 'userId', foreignField: 'id' },
      product: { type: 'belongsTo', targetModel: 'product', localField: 'productId', foreignField: 'id' },
      variant: { type: 'belongsTo', targetModel: 'productVariant', localField: 'variantId', foreignField: 'id' },
    },
  },
  wishlistItem: {
    table: 'WishlistItem',
    boolFields: new Set(),
    dateFields: new Set(['createdAt']),
    defaults: () => ({}),
    relations: {
      user: { type: 'belongsTo', targetModel: 'user', localField: 'userId', foreignField: 'id' },
      product: { type: 'belongsTo', targetModel: 'product', localField: 'productId', foreignField: 'id' },
    },
  },
};

function getD1Database(): D1DatabaseLike {
  try {
    const env = getCloudflareContext()?.env as { DB?: D1DatabaseLike } | undefined;
    if (env?.DB) {
      return env.DB;
    }
  } catch {
    // Ignore outside Cloudflare request context
  }
  throw new Error('Cloudflare D1 binding (DB) is not available in this runtime.');
}

function generateId(): string {
  const bytes = new Uint8Array(12);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function mapD1Error(err: unknown): never {
  if (err instanceof PrismaClientKnownRequestError) {
    throw err;
  }
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('UNIQUE constraint failed')) {
    throw new PrismaClientKnownRequestError(msg, { code: 'P2002' });
  }
  throw err;
}

function toSqlParam(val: unknown): unknown {
  if (val === undefined || val === null) return null;
  if (typeof val === 'boolean') return val ? 1 : 0;
  if (val instanceof Date) return val.toISOString();
  return val;
}

function normalizeRow(modelName: ModelName, row: AnyRecord | null): AnyRecord | null {
  if (!row) return null;
  const meta = MODELS[modelName];
  const out: AnyRecord = {};
  for (const [k, v] of Object.entries(row)) {
    if (v === null || v === undefined) {
      out[k] = v;
    } else if (meta.boolFields.has(k)) {
      out[k] = Boolean(v);
    } else if (meta.dateFields.has(k)) {
      out[k] = v instanceof Date ? v : new Date(String(v));
    } else {
      out[k] = v;
    }
  }
  return out;
}

function quoteIdent(name: string): string {
  if (!/^[a-zA-Z0-9_]+$/.test(name)) {
    throw new Error(`Invalid SQL identifier: ${name}`);
  }
  return `"${name}"`;
}

function buildSqlWhere(
  modelName: ModelName,
  where: Record<string, unknown> | undefined,
  params: unknown[]
): string {
  if (!where || Object.keys(where).length === 0) return '';

  const meta = MODELS[modelName];
  const clauses: string[] = [];

  for (const [rawKey, rawVal] of Object.entries(where)) {
    if (rawVal === undefined) continue;

    if (rawKey === 'AND') {
      const list = Array.isArray(rawVal) ? rawVal : [rawVal];
      const subClauses = list
        .map((item) => buildSqlWhere(modelName, item as Record<string, unknown>, params))
        .filter(Boolean);
      if (subClauses.length > 0) clauses.push(`(${subClauses.join(' AND ')})`);
      continue;
    }

    if (rawKey === 'OR') {
      const list = Array.isArray(rawVal) ? rawVal : [rawVal];
      const subClauses = list
        .map((item) => buildSqlWhere(modelName, item as Record<string, unknown>, params))
        .filter(Boolean);
      if (subClauses.length > 0) clauses.push(`(${subClauses.join(' OR ')})`);
      continue;
    }

    if (rawKey === 'NOT') {
      const list = Array.isArray(rawVal) ? rawVal : [rawVal];
      for (const item of list) {
        const sub = buildSqlWhere(modelName, item as Record<string, unknown>, params);
        if (sub) clauses.push(`NOT (${sub})`);
      }
      continue;
    }

    // Compound unique key like userId_variantId: { userId, variantId }
    if (
      rawKey.includes('_') &&
      typeof rawVal === 'object' &&
      rawVal !== null &&
      !(rawVal instanceof Date) &&
      !meta.relations[rawKey]
    ) {
      const parts = rawKey.split('_');
      const valObj = rawVal as Record<string, unknown>;
      if (parts.length === 2 && parts[0] in valObj && parts[1] in valObj) {
        const sub = buildSqlWhere(modelName, valObj, params);
        if (sub) clauses.push(sub);
        continue;
      }
    }

    const rel = meta.relations[rawKey];
    if (rel) {
      const targetMeta = MODELS[rel.targetModel];
      const targetTable = quoteIdent(targetMeta.table);
      const localCol = quoteIdent(rel.localField);
      const foreignCol = quoteIdent(rel.foreignField);

      if (rel.type === 'belongsTo') {
        if (rawVal === null) {
          clauses.push(`${localCol} IS NULL`);
        } else if (typeof rawVal === 'object') {
          const targetWhere =
            'is' in (rawVal as Record<string, unknown>)
              ? ((rawVal as Record<string, unknown>).is as Record<string, unknown> | null)
              : (rawVal as Record<string, unknown>);
          if (targetWhere === null) {
            clauses.push(`${localCol} IS NULL`);
          } else {
            const subWhere = buildSqlWhere(rel.targetModel, targetWhere, params);
            clauses.push(
              `${localCol} IN (SELECT ${foreignCol} FROM ${targetTable}${subWhere ? ` WHERE ${subWhere}` : ''})`
            );
          }
        }
      } else if (rel.type === 'hasMany' && typeof rawVal === 'object' && rawVal !== null) {
        const relObj = rawVal as Record<string, unknown>;
        if (relObj.some && typeof relObj.some === 'object') {
          const subWhere = buildSqlWhere(rel.targetModel, relObj.some as Record<string, unknown>, params);
          clauses.push(
            `${localCol} IN (SELECT ${foreignCol} FROM ${targetTable}${subWhere ? ` WHERE ${subWhere}` : ''})`
          );
        } else if (relObj.none && typeof relObj.none === 'object') {
          const subWhere = buildSqlWhere(rel.targetModel, relObj.none as Record<string, unknown>, params);
          clauses.push(
            `${localCol} NOT IN (SELECT ${foreignCol} FROM ${targetTable}${subWhere ? ` WHERE ${subWhere}` : ''})`
          );
        }
      }
      continue;
    }

    const col = quoteIdent(rawKey);

    if (rawVal === null) {
      clauses.push(`${col} IS NULL`);
      continue;
    }

    if (typeof rawVal !== 'object' || rawVal instanceof Date) {
      clauses.push(`${col} = ?`);
      params.push(toSqlParam(rawVal));
      continue;
    }

    const ops = rawVal as Record<string, unknown>;
    if ('equals' in ops) {
      if (ops.equals === null) {
        clauses.push(`${col} IS NULL`);
      } else {
        clauses.push(`${col} = ?`);
        params.push(toSqlParam(ops.equals));
      }
    }
    if ('not' in ops) {
      if (ops.not === null) {
        clauses.push(`${col} IS NOT NULL`);
      } else {
        clauses.push(`(${col} IS NULL OR ${col} != ?)`);
        params.push(toSqlParam(ops.not));
      }
    }
    if ('in' in ops && Array.isArray(ops.in)) {
      if (ops.in.length === 0) {
        clauses.push('1 = 0');
      } else {
        const placeholders = ops.in.map(() => '?').join(', ');
        clauses.push(`${col} IN (${placeholders})`);
        for (const v of ops.in) params.push(toSqlParam(v));
      }
    }
    if ('notIn' in ops && Array.isArray(ops.notIn)) {
      if (ops.notIn.length > 0) {
        const placeholders = ops.notIn.map(() => '?').join(', ');
        clauses.push(`(${col} IS NULL OR ${col} NOT IN (${placeholders}))`);
        for (const v of ops.notIn) params.push(toSqlParam(v));
      }
    }
    if ('lt' in ops) {
      clauses.push(`${col} < ?`);
      params.push(toSqlParam(ops.lt));
    }
    if ('lte' in ops) {
      clauses.push(`${col} <= ?`);
      params.push(toSqlParam(ops.lte));
    }
    if ('gt' in ops) {
      clauses.push(`${col} > ?`);
      params.push(toSqlParam(ops.gt));
    }
    if ('gte' in ops) {
      clauses.push(`${col} >= ?`);
      params.push(toSqlParam(ops.gte));
    }
    if ('contains' in ops && typeof ops.contains === 'string') {
      clauses.push(`LOWER(${col}) LIKE LOWER(?)`);
      params.push(`%${ops.contains}%`);
    }
    if ('startsWith' in ops && typeof ops.startsWith === 'string') {
      clauses.push(`LOWER(${col}) LIKE LOWER(?)`);
      params.push(`${ops.startsWith}%`);
    }
    if ('endsWith' in ops && typeof ops.endsWith === 'string') {
      clauses.push(`LOWER(${col}) LIKE LOWER(?)`);
      params.push(`%${ops.endsWith}`);
    }
  }

  return clauses.join(' AND ');
}

function buildSqlOrderBy(orderBy: unknown): string {
  if (!orderBy) return '';
  const items = Array.isArray(orderBy) ? orderBy : [orderBy];
  const parts: string[] = [];
  for (const item of items) {
    if (!item || typeof item !== 'object') continue;
    for (const [k, v] of Object.entries(item as Record<string, unknown>)) {
      if (v === 'asc' || v === 'desc') {
        parts.push(`${quoteIdent(k)} ${v === 'asc' ? 'ASC' : 'DESC'}`);
      }
    }
  }
  return parts.length > 0 ? ` ORDER BY ${parts.join(', ')}` : '';
}

function applySelect(
  record: AnyRecord,
  select: Record<string, unknown> | undefined
): AnyRecord {
  if (!select) return record;
  const out: AnyRecord = {};
  for (const [k, v] of Object.entries(select)) {
    if (v) out[k] = record[k];
  }
  return out;
}

async function resolveRelations(
  db: D1DatabaseLike,
  modelName: ModelName,
  records: AnyRecord[],
  includeOrSelect: Record<string, unknown> | undefined,
  isSelect: boolean
): Promise<AnyRecord[]> {
  if (!records.length || !includeOrSelect) return records;

  const meta = MODELS[modelName];
  const relationEntries = Object.entries(includeOrSelect).filter(
    ([key, val]) => Boolean(val) && Boolean(meta.relations[key])
  );

  await Promise.all([
    ...relationEntries.map(async ([relKey, relSpec]) => {
      const rel = meta.relations[relKey];
      const relOpts =
        typeof relSpec === 'object' && relSpec !== null
          ? (relSpec as Record<string, unknown>)
          : {};
      const targetMeta = MODELS[rel.targetModel];
      const targetTable = quoteIdent(targetMeta.table);
      const fkCol = quoteIdent(rel.foreignField);

      if (rel.type === 'belongsTo') {
        const fkValues = Array.from(
          new Set(records.map((r) => r[rel.localField]).filter((v) => v !== null && v !== undefined))
        );
        let relatedMap = new Map<string, AnyRecord>();
        if (fkValues.length > 0) {
          const placeholders = fkValues.map(() => '?').join(', ');
          const sql = `SELECT * FROM ${targetTable} WHERE ${fkCol} IN (${placeholders})`;
          const { results } = await db.prepare(sql).bind(...fkValues.map(toSqlParam)).all();
          let normalized = results.map((d) => normalizeRow(rel.targetModel, d)!);
          if (relOpts.include || relOpts.select) {
            const nestedSpec = (relOpts.include || relOpts.select) as Record<string, unknown>;
            normalized = await resolveRelations(db, rel.targetModel, normalized, nestedSpec, false);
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
        const grouped = new Map<string, AnyRecord[]>();
        if (localValues.length > 0) {
          const params: unknown[] = localValues.map(toSqlParam);
          const placeholders = localValues.map(() => '?').join(', ');
          const extraWhere = buildSqlWhere(
            rel.targetModel,
            relOpts.where as Record<string, unknown> | undefined,
            params
          );
          const whereClause = `${fkCol} IN (${placeholders})${extraWhere ? ` AND (${extraWhere})` : ''}`;
          const orderClause = buildSqlOrderBy(relOpts.orderBy);
          const sql = `SELECT * FROM ${targetTable} WHERE ${whereClause}${orderClause}`;
          const { results } = await db.prepare(sql).bind(...params).all();
          let normalized = results.map((d) => normalizeRow(rel.targetModel, d)!);
          if (relOpts.include || relOpts.select) {
            const nestedSpec = (relOpts.include || relOpts.select) as Record<string, unknown>;
            normalized = await resolveRelations(db, rel.targetModel, normalized, nestedSpec, false);
          }
          for (const item of normalized) {
            const key = String(item[rel.foreignField]);
            const arr = grouped.get(key) ?? [];
            arr.push(
              relOpts.select ? applySelect(item, relOpts.select as Record<string, unknown>) : item
            );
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
          const targetTable = quoteIdent(targetMeta.table);
          const fkCol = quoteIdent(rel.foreignField);
          const localValues = Array.from(
            new Set(records.map((r) => r[rel.localField]).filter((v) => v !== null && v !== undefined))
          );

          const countsByKey = new Map<string, number>();
          if (localValues.length > 0) {
            const params: unknown[] = localValues.map(toSqlParam);
            const placeholders = localValues.map(() => '?').join(', ');
            const whereOpt =
              typeof relCountOpt === 'object' && relCountOpt !== null
                ? ((relCountOpt as { where?: Record<string, unknown> }).where)
                : undefined;
            const extraWhere = buildSqlWhere(rel.targetModel, whereOpt, params);
            const sql = `SELECT ${fkCol} as __fk, COUNT(*) as __cnt FROM ${targetTable} WHERE ${fkCol} IN (${placeholders})${extraWhere ? ` AND (${extraWhere})` : ''} GROUP BY ${fkCol}`;
            const { results } = await db.prepare(sql).bind(...params).all();
            for (const row of results) {
              countsByKey.set(String(row.__fk), Number(row.__cnt ?? 0));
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

function prepareInsertRow(
  modelName: ModelName,
  data: Record<string, unknown>
): { row: AnyRecord; nestedCreates: Array<{ rel: RelationDef; items: Record<string, unknown>[] }> } {
  const meta = MODELS[modelName];
  const now = new Date();
  const row: AnyRecord = {
    id: data.id ? String(data.id) : generateId(),
    ...meta.defaults(),
    createdAt: data.createdAt ?? now,
  };
  if (meta.hasUpdatedAt) {
    row.updatedAt = data.updatedAt ?? now;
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
            row[rel.localField] = connectObj.id;
          }
        }
      }
      continue;
    }
    row[key] = val;
  }

  return { row, nestedCreates };
}

function buildSqlUpdateSet(
  modelName: ModelName,
  data: Record<string, unknown>,
  params: unknown[]
): string {
  const meta = MODELS[modelName];
  const assignments: string[] = [];

  if (meta.hasUpdatedAt) {
    assignments.push(`${quoteIdent('updatedAt')} = ?`);
    params.push(new Date().toISOString());
  }

  for (const [key, val] of Object.entries(data)) {
    if (key === 'id' || val === undefined) continue;
    if (meta.relations[key]) continue;

    const col = quoteIdent(key);
    if (val && typeof val === 'object' && !(val instanceof Date)) {
      const op = val as Record<string, unknown>;
      if (typeof op.increment === 'number') {
        assignments.push(`${col} = ${col} + ?`);
        params.push(op.increment);
        continue;
      }
      if (typeof op.decrement === 'number') {
        assignments.push(`${col} = ${col} - ?`);
        params.push(op.decrement);
        continue;
      }
      if ('set' in op) {
        assignments.push(`${col} = ?`);
        params.push(toSqlParam(op.set));
        continue;
      }
    }

    assignments.push(`${col} = ?`);
    params.push(toSqlParam(val));
  }

  return assignments.join(', ');
}

function createModelDelegate(modelName: ModelName) {
  const meta = MODELS[modelName];
  const table = quoteIdent(meta.table);

  const hydrate = async (
    db: D1DatabaseLike,
    rows: AnyRecord[],
    args?: { include?: Record<string, unknown>; select?: Record<string, unknown> }
  ) => {
    const normalized = rows.map((d) => normalizeRow(modelName, d)!);
    if (!args?.include && !args?.select) return normalized;
    const spec = (args.include || args.select) as Record<string, unknown>;
    return resolveRelations(db, modelName, normalized, spec, Boolean(args.select));
  };

  return {
    async findUnique(args: {
      where: Record<string, unknown>;
      include?: Record<string, unknown>;
      select?: Record<string, unknown>;
    }): Promise<AnyRecord | null> {
      try {
        const db = getD1Database();
        const params: unknown[] = [];
        const whereSql = buildSqlWhere(modelName, args.where, params);
        const sql = `SELECT * FROM ${table}${whereSql ? ` WHERE ${whereSql}` : ''} LIMIT 1`;
        const row = await db.prepare(sql).bind(...params).first();
        if (!row) return null;
        const [result] = await hydrate(db, [row], args);
        return result ?? null;
      } catch (err) {
        return mapD1Error(err);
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
        const db = getD1Database();
        const params: unknown[] = [];
        const whereSql = buildSqlWhere(modelName, args.where, params);
        const orderSql = buildSqlOrderBy(args.orderBy);
        const offsetSql = args.skip ? ` OFFSET ${Number(args.skip)}` : '';
        const sql = `SELECT * FROM ${table}${whereSql ? ` WHERE ${whereSql}` : ''}${orderSql} LIMIT 1${offsetSql}`;
        const row = await db.prepare(sql).bind(...params).first();
        if (!row) return null;
        const [result] = await hydrate(db, [row], args);
        return result ?? null;
      } catch (err) {
        return mapD1Error(err);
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
        const db = getD1Database();
        const params: unknown[] = [];
        const whereSql = buildSqlWhere(modelName, args.where, params);
        const orderSql = buildSqlOrderBy(args.orderBy);
        const limitSql = typeof args.take === 'number' ? ` LIMIT ${Number(args.take)}` : '';
        const offsetSql = args.skip
          ? `${typeof args.take === 'number' ? '' : ' LIMIT -1'} OFFSET ${Number(args.skip)}`
          : '';
        const sql = `SELECT * FROM ${table}${whereSql ? ` WHERE ${whereSql}` : ''}${orderSql}${limitSql}${offsetSql}`;
        const { results } = await db.prepare(sql).bind(...params).all();
        return await hydrate(db, results, args);
      } catch (err) {
        return mapD1Error(err);
      }
    },

    async create(args: {
      data: Record<string, unknown>;
      include?: Record<string, unknown>;
      select?: Record<string, unknown>;
    }): Promise<AnyRecord> {
      try {
        const db = getD1Database();
        const { row, nestedCreates } = prepareInsertRow(modelName, args.data);
        const keys = Object.keys(row);
        const colsSql = keys.map(quoteIdent).join(', ');
        const placeholders = keys.map(() => '?').join(', ');
        const params = keys.map((k) => toSqlParam(row[k]));

        await db
          .prepare(`INSERT INTO ${table} (${colsSql}) VALUES (${placeholders})`)
          .bind(...params)
          .run();

        for (const { rel, items } of nestedCreates) {
          const childTable = quoteIdent(MODELS[rel.targetModel].table);
          for (const item of items) {
            const childData = { ...item, [rel.foreignField]: row.id };
            const { row: childRow } = prepareInsertRow(rel.targetModel, childData);
            const cKeys = Object.keys(childRow);
            const cCols = cKeys.map(quoteIdent).join(', ');
            const cPlaceholders = cKeys.map(() => '?').join(', ');
            const cParams = cKeys.map((k) => toSqlParam(childRow[k]));
            await db
              .prepare(`INSERT INTO ${childTable} (${cCols}) VALUES (${cPlaceholders})`)
              .bind(...cParams)
              .run();
          }
        }

        const [result] = await hydrate(db, [row], args);
        return result;
      } catch (err) {
        return mapD1Error(err);
      }
    },

    async update(args: {
      where: Record<string, unknown>;
      data: Record<string, unknown>;
      include?: Record<string, unknown>;
      select?: Record<string, unknown>;
    }): Promise<AnyRecord> {
      try {
        const db = getD1Database();
        const params: unknown[] = [];
        const setSql = buildSqlUpdateSet(modelName, args.data, params);
        const whereSql = buildSqlWhere(modelName, args.where, params);
        const sql = `UPDATE ${table} SET ${setSql}${whereSql ? ` WHERE ${whereSql}` : ''} RETURNING *`;
        const updated = await db.prepare(sql).bind(...params).first();
        if (!updated) {
          throw new PrismaClientKnownRequestError(`Record to update not found in ${modelName}`, {
            code: 'P2025',
          });
        }
        const [result] = await hydrate(db, [updated], args);
        return result;
      } catch (err) {
        return mapD1Error(err);
      }
    },

    async updateMany(args: {
      where?: Record<string, unknown>;
      data: Record<string, unknown>;
    }) {
      try {
        const db = getD1Database();
        const params: unknown[] = [];
        const setSql = buildSqlUpdateSet(modelName, args.data, params);
        const whereSql = buildSqlWhere(modelName, args.where, params);
        const sql = `UPDATE ${table} SET ${setSql}${whereSql ? ` WHERE ${whereSql}` : ''}`;
        const res = await db.prepare(sql).bind(...params).run();
        return { count: res.meta?.changes ?? 0 };
      } catch (err) {
        return mapD1Error(err);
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
        return mapD1Error(err);
      }
    },

    async delete(args: {
      where: Record<string, unknown>;
      select?: Record<string, unknown>;
    }): Promise<AnyRecord> {
      try {
        const db = getD1Database();
        const params: unknown[] = [];
        const whereSql = buildSqlWhere(modelName, args.where, params);
        const existing = await db
          .prepare(`SELECT * FROM ${table}${whereSql ? ` WHERE ${whereSql}` : ''} LIMIT 1`)
          .bind(...params)
          .first();
        if (!existing) {
          throw new PrismaClientKnownRequestError(`Record to delete not found in ${modelName}`, {
            code: 'P2025',
          });
        }

        if (meta.cascadeDeletes?.length) {
          for (const child of meta.cascadeDeletes) {
            const childTable = quoteIdent(MODELS[child.model].table);
            await db
              .prepare(`DELETE FROM ${childTable} WHERE ${quoteIdent(child.foreignField)} = ?`)
              .bind(existing.id)
              .run();
          }
        }

        await db.prepare(`DELETE FROM ${table} WHERE "id" = ?`).bind(existing.id).run();
        const [result] = await hydrate(db, [existing], args);
        return result;
      } catch (err) {
        return mapD1Error(err);
      }
    },

    async deleteMany(args: { where?: Record<string, unknown> } = {}) {
      try {
        const db = getD1Database();
        const params: unknown[] = [];
        const whereSql = buildSqlWhere(modelName, args.where, params);
        const res = await db
          .prepare(`DELETE FROM ${table}${whereSql ? ` WHERE ${whereSql}` : ''}`)
          .bind(...params)
          .run();
        return { count: res.meta?.changes ?? 0 };
      } catch (err) {
        return mapD1Error(err);
      }
    },

    async count(args: { where?: Record<string, unknown> } = {}) {
      try {
        const db = getD1Database();
        const params: unknown[] = [];
        const whereSql = buildSqlWhere(modelName, args.where, params);
        const row = await db
          .prepare(`SELECT COUNT(*) as __cnt FROM ${table}${whereSql ? ` WHERE ${whereSql}` : ''}`)
          .bind(...params)
          .first<{ __cnt: number }>();
        return Number(row?.__cnt ?? 0);
      } catch (err) {
        return mapD1Error(err);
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
        const db = getD1Database();
        const selectExprs: string[] = [];
        if (args._sum) {
          for (const [f, enabled] of Object.entries(args._sum)) {
            if (enabled) selectExprs.push(`SUM(${quoteIdent(f)}) as sum_${f}`);
          }
        }
        if (args._avg) {
          for (const [f, enabled] of Object.entries(args._avg)) {
            if (enabled) selectExprs.push(`AVG(${quoteIdent(f)}) as avg_${f}`);
          }
        }
        if (args._min) {
          for (const [f, enabled] of Object.entries(args._min)) {
            if (enabled) selectExprs.push(`MIN(${quoteIdent(f)}) as min_${f}`);
          }
        }
        if (args._max) {
          for (const [f, enabled] of Object.entries(args._max)) {
            if (enabled) selectExprs.push(`MAX(${quoteIdent(f)}) as max_${f}`);
          }
        }
        if (args._count) {
          selectExprs.push('COUNT(*) as __count');
        }
        if (selectExprs.length === 0) selectExprs.push('COUNT(*) as __count');

        const params: unknown[] = [];
        const whereSql = buildSqlWhere(modelName, args.where, params);
        const row =
          (await db
            .prepare(
              `SELECT ${selectExprs.join(', ')} FROM ${table}${whereSql ? ` WHERE ${whereSql}` : ''}`
            )
            .bind(...params)
            .first()) ?? {};

        const out: AnyRecord = {};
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
        return mapD1Error(err);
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
        const db = getD1Database();
        const params: unknown[] = [];
        const whereSql = buildSqlWhere(modelName, args.where, params);
        const groupCols = args.by.map(quoteIdent).join(', ');
        let orderSql = '';
        if (args.orderBy && typeof args.orderBy === 'object') {
          const ob = args.orderBy as Record<string, unknown>;
          if (ob._count && typeof ob._count === 'object') {
            const firstDir = Object.values(ob._count as Record<string, string>)[0];
            orderSql = ` ORDER BY __count ${firstDir === 'asc' ? 'ASC' : 'DESC'}`;
          }
        }
        const limitSql = typeof args.take === 'number' ? ` LIMIT ${Number(args.take)}` : '';
        const sql = `SELECT ${groupCols}, COUNT(*) as __count FROM ${table}${whereSql ? ` WHERE ${whereSql}` : ''} GROUP BY ${groupCols}${orderSql}${limitSql}`;
        const { results } = await db.prepare(sql).bind(...params).all();

        return results.map((r) => {
          const out: AnyRecord = {};
          for (const col of args.by) out[col] = r[col];
          if (args._count === true) {
            out._count = Number(r.__count ?? 0);
          } else if (args._count && typeof args._count === 'object') {
            const countObj: Record<string, number> = {};
            for (const k of Object.keys(args._count)) {
              countObj[k] = Number(r.__count ?? 0);
            }
            out._count = countObj;
          }
          return out;
        });
      } catch (err) {
        return mapD1Error(err);
      }
    },
  };
}

function buildD1Client(): AnyRecord {
  const delegates: AnyRecord = {};
  for (const name of Object.keys(MODELS) as ModelName[]) {
    delegates[name] = createModelDelegate(name);
  }

  return {
    ...delegates,
    async $transaction<T>(
      arg: ((tx: AnyRecord) => Promise<T>) | Array<Promise<unknown>>
    ): Promise<T> {
      if (Array.isArray(arg)) {
        return (await Promise.all(arg)) as unknown as T;
      }
      return await arg(buildD1Client());
    },
    async $disconnect(): Promise<void> {
      // D1 binding requires no disconnect
    },
  };
}

export type D1PrismaClient = ReturnType<typeof buildD1Client>;

export function createD1PrismaClient(): D1PrismaClient {
  return buildD1Client();
}
