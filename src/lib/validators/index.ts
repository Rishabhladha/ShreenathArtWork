import { z } from 'zod';

function isSafeHttpOrUploadUrl(value: string, allowRelativeRoot: boolean): boolean {
  if (!value) return true;
  if (allowRelativeRoot) {
    if (value.startsWith('/') && !value.startsWith('//') && !value.includes('..')) {
      return true;
    }
  } else if (value.startsWith('/uploads/') && !value.includes('..')) {
    return true;
  }
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export const newsletterSchema = z.object({
  email: z.string().trim().max(254, 'Email address is too long').email('Please enter a valid email address'),
});

export const contactSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120, 'Name is too long'),
  email: z.string().trim().max(254, 'Email is too long').email('Please enter a valid email address'),
  phone: z.string().trim().regex(/^[0-9+ -]{10,15}$/, 'Please enter a valid phone number').optional().or(z.literal('')),
  subject: z.string().trim().min(3, 'Subject must be at least 3 characters').max(200, 'Subject is too long'),
  message: z.string().trim().min(10, 'Message must be at least 10 characters').max(5000, 'Message is too long'),
});

export const customOrderSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120, 'Name is too long'),
  email: z.string().trim().max(254, 'Email is too long').email('Please enter a valid email address'),
  phone: z
    .string()
    .trim()
    .max(25, 'Phone number is too long')
    .refine((val) => val.replace(/\D/g, '').length >= 10, 'Please enter a valid 10-digit phone number'),
  medium: z.string().trim().max(120).optional(),
  dimensions: z.string().trim().max(120).optional(),
  budget: z.string().trim().max(120).optional(),
  description: z.string().trim().min(15, 'Please describe your artwork request in detail (at least 15 characters)').max(5000, 'Description is too long'),
  referenceImageUrl: z
    .string()
    .trim()
    .max(2048, 'Reference image URL is too long')
    .refine(
      (val) => isSafeHttpOrUploadUrl(val, false),
      'Please enter a valid http(s) URL or uploaded image path'
    )
    .optional()
    .or(z.literal('')),
});

export const couponApplySchema = z.object({
  code: z.string().trim().min(2, 'Coupon code is too short').max(64, 'Coupon code is too long').toUpperCase(),
  subtotal: z.number().int().nonnegative(),
});

export const checkoutItemSchema = z.object({
  productId: z.string().trim().min(1, 'Product ID required').max(64),
  variantId: z.string().trim().min(1, 'Variant ID required').max(64),
  quantity: z.number().int().positive('Quantity must be greater than zero').max(99, 'Quantity exceeds maximum limit'),
});

export const checkoutItemsSchema = z
  .array(checkoutItemSchema)
  .min(1, 'Cart is empty')
  .max(50, 'Too many items in cart');

export const checkoutAddressSchema = z.object({
  customerName: z.string().trim().min(2, 'Full name is required').max(120, 'Name is too long'),
  customerEmail: z.string().trim().max(254, 'Email is too long').email('Valid email is required'),
  customerPhone: z
    .string()
    .trim()
    .max(20, 'Phone number is too long')
    .refine((val) => /^[0-9+\-\s()]+$/.test(val), 'Valid 10-digit mobile number required')
    .transform((val) => val.replace(/\D/g, '').slice(-10))
    .refine((val) => /^\d{10}$/.test(val), 'Valid 10-digit mobile number required'),
  addressLine1: z.string().trim().min(4, 'Address line 1 is required').max(250, 'Address line 1 is too long'),
  addressLine2: z.string().trim().max(200).optional().nullable().or(z.literal('')),
  landmark: z.string().trim().max(150).optional().nullable().or(z.literal('')),
  city: z.string().trim().min(2, 'City is required').max(100, 'City is too long'),
  state: z.string().trim().min(2, 'State is required').max(100, 'State is too long'),
  postalCode: z
    .string()
    .trim()
    .max(10, 'Invalid PIN code')
    .refine((val) => /^[0-9\s-]+$/.test(val), 'Valid 6-digit Indian PIN code required')
    .transform((val) => val.replace(/\D/g, ''))
    .refine((val) => /^\d{6}$/.test(val), 'Valid 6-digit Indian PIN code required'),
  orderNotes: z.string().trim().max(500).optional().nullable().or(z.literal('')),
  paymentMethod: z.enum(['ONLINE', 'COD']),
  couponCode: z.string().trim().max(64).toUpperCase().optional().nullable().or(z.literal('')),
  agreeToTerms: z.boolean().optional().default(true),
});

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120, 'Name is too long'),
  email: z.string().trim().max(254, 'Email is too long').email('Valid email is required'),
  phone: z
    .string()
    .trim()
    .transform((val) => {
      if (!val) return '';
      const digits = val.replace(/\D/g, '');
      if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
      if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
      return digits;
    })
    .refine(
      (val) => val === '' || /^[6-9]\d{9}$/.test(val),
      'Valid 10-digit mobile number required'
    )
    .optional()
    .or(z.literal('')),
  password: z.string().min(8, 'Password must be at least 8 characters').max(72, 'Password cannot exceed 72 characters'),
});

export const profileUpdateSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  phone: z
    .string()
    .trim()
    .transform((val) => val.replace(/\D/g, '').slice(-10))
    .refine(
      (val) => val === '' || /^[6-9]\d{9}$/.test(val),
      'Please enter a valid 10-digit Indian mobile number'
    )
    .optional()
    .default(''),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email('Valid email is required')),
});

export const resetPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email('Valid email is required')),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Please enter a valid 6-digit numeric verification code'),
  newPassword: z.string().min(8, 'Password must be at least 8 characters').max(72, 'Password cannot exceed 72 characters'),
});

export const productVariantSchema = z.object({
  id: z.string().optional(),
  size: z.string().min(1, 'Size is required'),
  frame: z.string().min(1, 'Frame option is required'),
  price: z.number().int().positive('Price must be greater than zero'),
  mrp: z.number().int().positive().optional().nullable(),
  sku: z.string().min(2, 'SKU is required'),
  stock: z.number().int().min(0, 'Stock cannot be negative'),
  isDefault: z.boolean().default(false),
});

export const productSchema = z.object({
  title: z.string().min(3, 'Title is required'),
  slug: z.string().min(3, 'Slug is required'),
  description: z.string().min(10, 'Description is required'),
  categoryId: z.string().min(1, 'Category is required'),
  medium: z.string().min(2, 'Medium is required'),
  dimensions: z.string().min(2, 'Dimensions are required'),
  careInstructions: z.string().optional(),
  tags: z.string().optional(),
  featured: z.boolean().default(false),
  status: z.enum(['DRAFT', 'ACTIVE', 'ARCHIVED']),
  seoTitle: z.string().optional(),
  seoDescription: z.string().optional(),
  images: z.array(
    z.object({
      id: z.string().optional(),
      url: z
        .string()
        .trim()
        .min(1)
        .max(2048, 'Image URL is too long')
        .refine(
          (val) => isSafeHttpOrUploadUrl(val, true),
          'Image URL must be an http(s) URL or a relative path'
        ),
      altText: z.string(),
      displayOrder: z.number().int().default(0),
      isPrimary: z.boolean().default(false),
    })
  ).default([]),
  variants: z.array(productVariantSchema).min(1, 'At least one variant is required'),
});

export const couponSchema = z
  .object({
    code: z.string().trim().min(2).toUpperCase(),
    description: z.string().optional(),
    discountType: z.enum(['PERCENT', 'FLAT']),
    discountValue: z.number().int().positive('Discount value must be positive'),
    minOrderValue: z.number().int().nonnegative().default(0),
    maxDiscount: z.number().int().positive().optional().nullable(),
    usageLimit: z.number().int().positive().optional().nullable(),
    expiresAt: z
      .string()
      .refine((val) => !val || !Number.isNaN(Date.parse(val)), 'Invalid expiration date')
      .optional()
      .nullable(),
    isActive: z.boolean().default(true),
  })
  .superRefine((data, ctx) => {
    if (data.discountType === 'PERCENT' && data.discountValue > 100) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['discountValue'],
        message: 'Percentage discount cannot exceed 100%',
      });
    }
  });

export const adminInventoryAdjustSchema = z.object({
  variantId: z.string().trim().min(1, 'Variant ID is required'),
  newStock: z.coerce.number().int('Stock must be a whole number').min(0, 'Stock cannot be negative'),
  reason: z.string().trim().max(300).optional(),
});

export const adminEnquiryUpdateSchema = z.object({
  type: z.enum(['custom_order', 'contact']),
  id: z.string().trim().min(1, 'Enquiry ID is required'),
  status: z.enum(['NEW', 'IN_PROGRESS', 'CLOSED']),
  adminReplyNotes: z.string().max(2000).optional().nullable(),
});

export const adminCategoryCreateSchema = z.object({
  name: z.string().trim().min(2, 'Category name is required').max(80),
  slug: z
    .string()
    .trim()
    .min(2, 'Slug is required')
    .max(80)
    .toLowerCase(),
  description: z.string().trim().max(500).optional().nullable(),
  displayOrder: z.coerce.number().int().min(0).default(0),
});

export const orderStatusUpdateSchema = z.object({
  status: z.enum(['PLACED', 'CONFIRMED', 'PACKED', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'RETURNED']),
  note: z.string().trim().max(1000).optional().nullable(),
  courierName: z.string().trim().max(120).optional().nullable(),
  trackingNumber: z.string().trim().max(120).optional().nullable(),
});

export const siteSettingsSchema = z.object({
  businessName: z.string().trim().min(2, 'Business name is required').max(120),
  address: z.string().trim().min(5, 'Address is required').max(500),
  phone: z.string().trim().min(7, 'Phone number is required').max(25),
  email: z.string().trim().toLowerCase().pipe(z.email('Please enter a valid email address')),
  openingHours: z.string().trim().min(2, 'Opening hours are required').max(200),
  instagramUrl: z
    .httpUrl('Please enter a valid Instagram URL (http/https)')
    .optional()
    .nullable()
    .or(z.literal('')),
  facebookUrl: z
    .httpUrl('Please enter a valid Facebook URL (http/https)')
    .optional()
    .nullable()
    .or(z.literal('')),
  freeShippingThreshold: z.number().int().nonnegative(),
  standardShippingCharge: z.number().int().nonnegative(),
  gstEnabled: z.boolean(),
  gstRatePercent: z.number().int().min(0).max(100),
  codEnabled: z.boolean(),
  paymentModeDisplay: z
    .string()
    .trim()
    .min(1, 'Payment mode label is required')
    .max(120)
    .optional()
    .default('Razorpay Secure (UPI, Cards, Netbanking)'),
  announcementBarText: z.string().trim().max(300).optional().nullable().or(z.literal('')),
  announcementBarActive: z.boolean(),
  policyTerms: z.string().max(20000).optional().nullable().or(z.literal('')),
  policyPrivacy: z.string().max(20000).optional().nullable().or(z.literal('')),
  policyShipping: z.string().max(20000).optional().nullable().or(z.literal('')),
});

export const savedAddressSchema = z.object({
  name: z.string().trim().min(2, 'Full name is required (minimum 2 characters)').max(120),
  phone: z
    .string()
    .trim()
    .transform((val) => val.replace(/\D/g, '').slice(-10))
    .refine((val) => val.length === 10, 'Please enter a valid 10-digit mobile number'),
  addressLine1: z.string().trim().min(4, 'House / street address is required').max(250),
  addressLine2: z.string().trim().max(200).optional().nullable().or(z.literal('')),
  landmark: z.string().trim().max(150).optional().nullable().or(z.literal('')),
  city: z.string().trim().min(2, 'City is required').max(100),
  state: z.string().trim().min(2, 'State is required').max(100),
  postalCode: z
    .string()
    .trim()
    .transform((val) => val.replace(/\D/g, ''))
    .refine((val) => val.length === 6, 'Please enter a valid 6-digit Indian PIN code'),
});


