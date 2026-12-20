import type {
  Prisma as PrismaTypes,
  PrismaClient as PrismaClientType,
  ContactMessage as ContactMessageType,
  CustomOrderRequest as CustomOrderRequestType,
} from '@prisma/client';

export const Role = {
  CUSTOMER: 'CUSTOMER',
  STAFF: 'STAFF',
  OWNER: 'OWNER',
} as const;
export type Role = (typeof Role)[keyof typeof Role];

export const ProductStatus = {
  DRAFT: 'DRAFT',
  ACTIVE: 'ACTIVE',
  ARCHIVED: 'ARCHIVED',
} as const;
export type ProductStatus = (typeof ProductStatus)[keyof typeof ProductStatus];

export const OrderStatus = {
  PLACED: 'PLACED',
  CONFIRMED: 'CONFIRMED',
  PACKED: 'PACKED',
  SHIPPED: 'SHIPPED',
  DELIVERED: 'DELIVERED',
  CANCELLED: 'CANCELLED',
  RETURNED: 'RETURNED',
} as const;
export type OrderStatus = (typeof OrderStatus)[keyof typeof OrderStatus];

export const PaymentMethod = {
  ONLINE: 'ONLINE',
  COD: 'COD',
} as const;
export type PaymentMethod = (typeof PaymentMethod)[keyof typeof PaymentMethod];

export const PaymentStatus = {
  CREATED: 'CREATED',
  PENDING: 'PENDING',
  AUTHORIZED: 'AUTHORIZED',
  PAID: 'PAID',
  FAILED: 'FAILED',
  CANCELLED: 'CANCELLED',
  REFUNDED: 'REFUNDED',
  PARTIALLY_REFUNDED: 'PARTIALLY_REFUNDED',
} as const;
export type PaymentStatus = (typeof PaymentStatus)[keyof typeof PaymentStatus];

export const CouponDiscountType = {
  PERCENT: 'PERCENT',
  FLAT: 'FLAT',
} as const;
export type CouponDiscountType = (typeof CouponDiscountType)[keyof typeof CouponDiscountType];

export const InquiryStatus = {
  NEW: 'NEW',
  IN_PROGRESS: 'IN_PROGRESS',
  CLOSED: 'CLOSED',
} as const;
export type InquiryStatus = (typeof InquiryStatus)[keyof typeof InquiryStatus];

export class PrismaClientKnownRequestError extends Error {
  code: string;
  meta?: Record<string, unknown>;
  clientVersion: string;

  static [Symbol.hasInstance](instance: unknown): boolean {
    if (typeof instance !== 'object' || instance === null) return false;
    if (Object.getPrototypeOf(instance) === PrismaClientKnownRequestError.prototype) return true;
    const candidate = instance as { name?: unknown; code?: unknown };
    return candidate.name === 'PrismaClientKnownRequestError' && typeof candidate.code === 'string';
  }

  constructor(
    message: string,
    opts: { code: string; clientVersion?: string; meta?: Record<string, unknown> }
  ) {
    super(message);
    this.name = 'PrismaClientKnownRequestError';
    this.code = opts.code;
    this.meta = opts.meta;
    this.clientVersion = opts.clientVersion ?? 'mongodb-driver';
  }
}

export const Prisma = {
  PrismaClientKnownRequestError,
} as const;

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace Prisma {
  export type PrismaClientKnownRequestError = InstanceType<
    typeof import('./db-types').PrismaClientKnownRequestError
  >;
  export type TransactionClient = PrismaTypes.TransactionClient;
  export type ProductWhereInput = PrismaTypes.ProductWhereInput;
  export type ProductVariantWhereInput = PrismaTypes.ProductVariantWhereInput;
  export type ProductOrderByWithRelationInput = PrismaTypes.ProductOrderByWithRelationInput;
  export type IntFilter = PrismaTypes.IntFilter;
  export type OrderWhereInput = PrismaTypes.OrderWhereInput;
  export type UserWhereInput = PrismaTypes.UserWhereInput;
  export type AuditLogWhereInput = PrismaTypes.AuditLogWhereInput;
  export type CategoryWhereInput = PrismaTypes.CategoryWhereInput;
  export type CouponWhereInput = PrismaTypes.CouponWhereInput;
  export type SortOrder = PrismaTypes.SortOrder;
}

export type PrismaClient = PrismaClientType;
export type ContactMessage = ContactMessageType;
export type CustomOrderRequest = CustomOrderRequestType;
