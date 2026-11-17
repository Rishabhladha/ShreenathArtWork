'use client';

import React, { useState, useEffect, useId } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { useSession } from 'next-auth/react';
import { useCartStore } from '@/store/cart-store';
import { useSiteSettings } from '@/hooks/use-site-settings';
import { formatPrice } from '@/lib/money';
import { trackActivity } from '@/lib/telemetry';
import { Stepper } from '@/components/ui/Stepper';
import {
  ShieldCheck,
  Lock,
  Truck,
  CreditCard,
  Banknote,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
  Plus,
  Clock,
  Sparkles,
} from 'lucide-react';
import { PATHS } from '@/lib/paths';

const INDIAN_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
  'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka',
  'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram',
  'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu',
  'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
  'Delhi', 'Chandigarh', 'Puducherry', 'Jammu and Kashmir', 'Ladakh'
];

interface SavedAddress {
  id: string;
  name: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string | null;
  landmark?: string | null;
  city: string;
  state: string;
  postalCode: string;
  isDefault: boolean;
}

export default function CheckoutPage() {
  const router = useRouter();
  const { data: session } = useSession();
  const { items, coupon, getSubtotal, clearCart, applyCoupon, removeCoupon } = useCartStore();

  const {
    freeShippingThreshold,
    standardShippingCharge,
    gstEnabled,
    gstRatePercent,
    codEnabled,
    codMaxAmount,
    codFee,
    fetchSettings,
  } = useSiteSettings();

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  // Step management (0 = Address, 1 = Delivery & Payment, 2 = Review)
  const [activeStep, setActiveStep] = useState(0);

  // Saved addresses for logged-in user
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>('NEW');

  // Address & contact form data
  const [formData, setFormData] = useState({
    customerName: '',
    customerEmail: '',
    customerPhone: '',
    addressLine1: '',
    addressLine2: '',
    landmark: '',
    city: '',
    state: 'Rajasthan',
    postalCode: '',
    orderNotes: '',
    // Optional GST details
    hasGstin: false,
    buyerLegalName: '',
    buyerGstin: '',
    // Payment
    paymentMethod: 'ONLINE' as 'ONLINE' | 'COD',
    agreeToTerms: true,
  });

  const [idempotencyKey] = useState<string>(() => {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    return `checkout-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
  });

  const [couponCodeInput, setCouponCodeInput] = useState('');
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponFeedback, setCouponFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  // Fetch saved addresses if logged in
  useEffect(() => {
    if (session?.user?.id) {
      fetch('/api/account/addresses')
        .then((res) => res.json())
        .then((data) => {
          if (data.addresses && data.addresses.length > 0) {
            setSavedAddresses(data.addresses);
            const defaultAddr = data.addresses.find((a: SavedAddress) => a.isDefault) || data.addresses[0];
            setSelectedAddressId(defaultAddr.id);
            setFormData((prev) => ({
              ...prev,
              customerName: defaultAddr.name,
              customerPhone: defaultAddr.phone,
              addressLine1: defaultAddr.addressLine1,
              addressLine2: defaultAddr.addressLine2 || '',
              landmark: defaultAddr.landmark || '',
              city: defaultAddr.city,
              state: defaultAddr.state,
              postalCode: defaultAddr.postalCode,
            }));
          }
        })
        .catch((err) => console.error('Failed to load saved addresses', err));
    }
  }, [session?.user?.id]);

  // Pre-fill user name/email if session exists and form is empty
  useEffect(() => {
    if (session?.user) {
      queueMicrotask(() => {
        setFormData((prev) => ({
          ...prev,
          customerName: prev.customerName || session.user.name || '',
          customerEmail: prev.customerEmail || session.user.email || '',
        }));
      });
    }
  }, [session?.user?.name, session?.user?.email]);

  // Track checkout started
  useEffect(() => {
    if (items.length > 0) {
      trackActivity('CHECKOUT_STARTED', {
        itemCount: items.length,
        subtotal: getSubtotal(),
      });
    }
  }, []);

  const handleSelectSavedAddress = (addr: SavedAddress) => {
    setSelectedAddressId(addr.id);
    setFormData((prev) => ({
      ...prev,
      customerName: addr.name,
      customerPhone: addr.phone,
      addressLine1: addr.addressLine1,
      addressLine2: addr.addressLine2 || '',
      landmark: addr.landmark || '',
      city: addr.city,
      state: addr.state,
      postalCode: addr.postalCode,
    }));
    setErrors({});
  };

  const handleNewAddressChoice = () => {
    setSelectedAddressId('NEW');
    setFormData((prev) => ({
      ...prev,
      addressLine1: '',
      addressLine2: '',
      landmark: '',
      city: '',
      state: 'Rajasthan',
      postalCode: '',
    }));
  };

  const subtotal = getSubtotal();
  const discountAmount = coupon ? coupon.discountAmount : 0;
  const netSubtotal = Math.max(0, subtotal - discountAmount);

  // Authoritative shipping fee
  const shippingFee =
    items.length === 0 ? 0 : netSubtotal >= (freeShippingThreshold ?? 5000) ? 0 : (standardShippingCharge ?? 350);

  // Optional COD fee
  const activeCodFee = formData.paymentMethod === 'COD' ? (codFee ?? 150) : 0;

  // Inclusive GST calculation (12% retail art rate)
  const gstRate = gstRatePercent || 12;
  const taxableSubtotal = gstEnabled ? Math.round(netSubtotal / (1 + gstRate / 100)) : netSubtotal;
  const taxAmount = netSubtotal - taxableSubtotal;

  const grandTotal = netSubtotal + shippingFee + activeCodFee;

  // Validate Step 1 (Address)
  const validateStep1 = () => {
    const errs: Record<string, string> = {};

    const cleanName = formData.customerName.trim();
    if (!cleanName || cleanName.length < 2) {
      errs.customerName = 'Please enter your full collector name (minimum 2 characters)';
    }

    const cleanEmail = formData.customerEmail.trim();
    if (!cleanEmail || !cleanEmail.match(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)) {
      errs.customerEmail = 'Please enter a valid email address for delivery updates & invoice';
    }

    const cleanPhone = formData.customerPhone.replace(/\D/g, '').slice(-10);
    if (!cleanPhone || cleanPhone.length !== 10) {
      errs.customerPhone = 'Please enter a valid 10-digit Indian mobile number';
    }

    const cleanAddress = formData.addressLine1.trim();
    if (!cleanAddress || cleanAddress.length < 4) {
      errs.addressLine1 = 'Please enter house/building number and street name';
    }

    const cleanCity = formData.city.trim();
    if (!cleanCity || cleanCity.length < 2) {
      errs.city = 'Please enter city';
    }

    if (!formData.state.trim()) {
      errs.state = 'Please select destination state';
    }

    const cleanPin = formData.postalCode.replace(/\D/g, '');
    if (!cleanPin || cleanPin.length !== 6) {
      errs.postalCode = 'Please enter a valid 6-digit Indian PIN code';
    }

    if (formData.hasGstin) {
      const cleanGstin = formData.buyerGstin.trim().toUpperCase();
      if (!cleanGstin || !cleanGstin.match(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/)) {
        errs.buyerGstin = 'Please enter a valid 15-character GSTIN format (e.g. 08AAAAA0000A1Z5)';
      }
      if (!formData.buyerLegalName.trim()) {
        errs.buyerLegalName = 'Please enter registered company or firm name';
      }
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  // Validate Step 2 (Delivery & Payment)
  const validateStep2 = () => {
    const errs: Record<string, string> = {};

    if (formData.paymentMethod === 'COD') {
      if (!codEnabled) {
        errs.paymentMethod = 'Cash on Delivery is currently unavailable.';
      }
      const maxCod = codMaxAmount ?? 25000;
      if (grandTotal > maxCod) {
        errs.paymentMethod = `Cash on Delivery is limited to orders up to ${formatPrice(
          maxCod
        )}. Please choose online payment for this high-value artwork.`;
      }
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleNextStep = () => {
    if (activeStep === 0) {
      if (validateStep1()) {
        setActiveStep(1);
        setServerError(null);
        window.scrollTo({ top: 150, behavior: 'smooth' });
      }
    } else if (activeStep === 1) {
      if (validateStep2()) {
        setActiveStep(2);
        setServerError(null);
        window.scrollTo({ top: 150, behavior: 'smooth' });
      }
    }
  };

  const handleCouponApply = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = couponCodeInput.trim().toUpperCase();
    if (!code) return;

    setCouponLoading(true);
    setCouponFeedback(null);
    try {
      const res = await fetch('/api/coupon/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, subtotal }),
      });
      const data = await res.json();
      if (res.ok && data.valid) {
        applyCoupon({
          code: data.coupon.code,
          discountAmount: data.coupon.discountAmount,
          discountType: data.coupon.discountType,
          discountValue: data.coupon.discountValue,
        });
        setCouponFeedback({
          type: 'success',
          message: `Coupon ${data.coupon.code} applied! Saved ${formatPrice(data.coupon.discountAmount)}.`,
        });
        setCouponCodeInput('');
      } else {
        setCouponFeedback({
          type: 'error',
          message: data.error || 'Invalid or expired promotional code.',
        });
      }
    } catch {
      setCouponFeedback({ type: 'error', message: 'Unable to validate promotional code.' });
    } finally {
      setCouponLoading(false);
    }
  };

  // Submit Order & Execute Payment
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    if (!formData.agreeToTerms) {
      setServerError('Please accept the Terms & Conditions and Authenticity Policy to place your order.');
      return;
    }

    if (items.length === 0) {
      setServerError('Your artwork cart is empty. Please select paintings before checking out.');
      return;
    }

    setSubmitting(true);
    setServerError(null);

    try {
      const res = await fetch('/api/payments/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idempotencyKey,
          items: items.map((i) => ({
            productId: i.productId,
            variantId: i.variantId,
            quantity: i.quantity,
          })),
          address: {
            customerName: formData.customerName.trim(),
            customerEmail: formData.customerEmail.trim(),
            customerPhone: formData.customerPhone.trim(),
            addressLine1: formData.addressLine1.trim(),
            addressLine2: formData.addressLine2.trim() || undefined,
            landmark: formData.landmark.trim() || undefined,
            city: formData.city.trim(),
            state: formData.state.trim(),
            postalCode: formData.postalCode.trim(),
            orderNotes: formData.orderNotes.trim() || undefined,
            paymentMethod: formData.paymentMethod,
            couponCode: coupon?.code,
            buyerLegalName: formData.hasGstin ? formData.buyerLegalName.trim() : undefined,
            buyerGstin: formData.hasGstin ? formData.buyerGstin.trim().toUpperCase() : undefined,
          },
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to initialize order. Please try again.');
      }

      // If COD, clear cart and redirect to order confirmed
      if (data.paymentMethod === 'COD') {
        clearCart();
        const tokenQuery = data.guestAccessToken ? `&token=${encodeURIComponent(data.guestAccessToken)}` : '';
        router.push(`/checkout/order-confirmed?orderNumber=${encodeURIComponent(data.orderNumber)}${tokenQuery}`);
        return;
      }

      // If Simulated Payment (Simulator dev mode)
      if (data.isSimulated) {
        router.push(
          `/checkout/simulator?orderId=${encodeURIComponent(data.orderId)}&orderNumber=${encodeURIComponent(
            data.orderNumber
          )}&providerOrderId=${encodeURIComponent(data.providerOrderId)}&amount=${data.amount}&token=${encodeURIComponent(
            data.guestAccessToken || ''
          )}`
        );
        return;
      }

      // Live Razorpay Checkout
      const loadScript = () => {
        return new Promise<boolean>((resolve) => {
          if ((window as unknown as { Razorpay: unknown }).Razorpay) {
            return resolve(true);
          }
          const script = document.createElement('script');
          script.src = 'https://checkout.razorpay.com/v1/checkout.js';
          script.onload = () => resolve(true);
          script.onerror = () => resolve(false);
          document.body.appendChild(script);
        });
      };

      const loaded = await loadScript();
      if (!loaded) {
        throw new Error('Unable to securely load Razorpay payment gateway. Please check your network connection.');
      }

      const options = {
        key: data.keyId,
        amount: data.amount,
        currency: data.currency || 'INR',
        name: 'SHREENATH ART WORK',
        description: `Authentic Temple Artwork Order ${data.orderNumber}`,
        order_id: data.providerOrderId,
        prefill: {
          name: formData.customerName,
          email: formData.customerEmail,
          contact: formData.customerPhone,
        },
        theme: {
          color: '#1A1613',
        },
        handler: async (response: {
          razorpay_payment_id: string;
          razorpay_order_id: string;
          razorpay_signature: string;
        }) => {
          try {
            const verifyRes = await fetch('/api/payments/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                orderId: data.orderId,
                providerOrderId: response.razorpay_order_id,
                paymentId: response.razorpay_payment_id,
                signature: response.razorpay_signature,
              }),
            });
            const verifyData = await verifyRes.json();
            if (verifyRes.ok && verifyData.success) {
              clearCart();
              const tokenQuery = data.guestAccessToken ? `&token=${encodeURIComponent(data.guestAccessToken)}` : '';
              router.push(
                `/checkout/order-confirmed?orderNumber=${encodeURIComponent(data.orderNumber)}${tokenQuery}`
              );
            } else {
              setServerError(verifyData.error || 'Payment verification failed.');
              setSubmitting(false);
            }
          } catch {
            setServerError('Payment verification request timed out. Please contact gallery concierge.');
            setSubmitting(false);
          }
        },
        modal: {
          ondismiss: () => {
            setSubmitting(false);
            setServerError('Payment window was closed. Your artwork reservation is held for 15 minutes.');
          },
        },
      };

      const RazorpayConstructor = (window as unknown as { Razorpay: new (opts: typeof options) => { open: () => void } })
        .Razorpay;
      const rzpInstance = new RazorpayConstructor(options);
      rzpInstance.open();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Checkout encountered an error';
      setServerError(msg);
      setSubmitting(false);
    }
  };

  const stepsList = [
    { id: 0, title: 'Delivery Address', description: 'Collector & shipping' },
    { id: 1, title: 'Payment Method', description: 'UPI, Cards, COD' },
    { id: 2, title: 'Review Order', description: 'Summary & Confirmation' },
  ];

  return (
    <div className="bg-[#FBF8F3] min-h-screen py-10 sm:py-14 text-[#1A1613]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Gallery Title & Secure Checkout Badge */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#D9CDB8] pb-6">
          <div>
            <span className="text-xs uppercase tracking-widest text-[#B58A3C] font-mono font-medium">
              Authentic Nathdwara Art Gallery
            </span>
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1A1613] mt-1">
              Collector Checkout
            </h1>
          </div>
          <div className="flex items-center gap-2 text-xs text-[#4F6B57] bg-[#EDE6DA] px-3.5 py-1.5 rounded-sm border border-[#D9CDB8]">
            <Lock className="w-3.5 h-3.5 text-[#4F6B57]" />
            <span className="font-medium">256-Bit Encrypted & Insured Checkout</span>
          </div>
        </div>

        {/* 3-Step Progress Stepper */}
        <div className="bg-white p-4 sm:p-6 rounded-md border border-[#D9CDB8] shadow-xs">
          <Stepper
            steps={stepsList}
            activeStep={activeStep}
            onStepClick={(idx) => {
              if (idx < activeStep) setActiveStep(idx);
            }}
          />
        </div>

        {/* Error notification banner */}
        {serverError && (
          <div className="p-4 bg-[#A63A2B]/10 border border-[#A63A2B] rounded-sm text-xs text-[#A63A2B] flex items-start gap-3">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold">Unable to proceed</p>
              <p>{serverError}</p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Main Interactive Form Column (Steps 0, 1, 2) */}
          <div className="lg:col-span-8 space-y-6">
            {/* STEP 0: DELIVERY ADDRESS */}
            {activeStep === 0 && (
              <div className="bg-white p-6 sm:p-8 rounded-md border border-[#D9CDB8] space-y-6">
                <div className="flex items-center justify-between border-b border-[#EDE6DA] pb-4">
                  <h2 className="font-serif text-xl font-semibold text-[#1A1613]">
                    1. Collector Contact & Delivery Address
                  </h2>
                  {!session?.user && (
                    <span className="text-xs text-[#8A8175]">
                      Have an account?{' '}
                      <Link href={PATHS.account.login('/checkout')} className="text-[#B58A3C] underline hover:text-[#8C6A2A]">
                        Sign in
                      </Link>{' '}
                      or continue as Guest
                    </span>
                  )}
                </div>

                {/* Saved Address Cards for Logged-In User */}
                {session?.user && savedAddresses.length > 0 && (
                  <div className="space-y-3">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#8A8175]">
                      Choose from Saved Addresses
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {savedAddresses.map((addr) => {
                        const isSelected = selectedAddressId === addr.id;
                        return (
                          <div
                            key={addr.id}
                            onClick={() => handleSelectSavedAddress(addr)}
                            className={`p-4 rounded-sm border cursor-pointer transition-all ${
                              isSelected
                                ? 'border-[#B58A3C] bg-[#FBF8F3] shadow-xs'
                                : 'border-[#D9CDB8] hover:border-[#1A1613]'
                            }`}
                          >
                            <div className="flex items-center justify-between text-xs font-semibold">
                              <span>{addr.name}</span>
                              {addr.isDefault && (
                                <span className="text-[10px] bg-[#EDE6DA] text-[#1A1613] px-1.5 py-0.5 rounded-xs">
                                  Default
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-[#5C554C] mt-1 line-clamp-2">
                              {addr.addressLine1}, {addr.city}, {addr.state} - {addr.postalCode}
                            </p>
                            <p className="text-xs text-[#8A8175] mt-1 font-mono">Ph: {addr.phone}</p>
                          </div>
                        );
                      })}

                      <div
                        onClick={handleNewAddressChoice}
                        className={`p-4 rounded-sm border border-dashed flex flex-col items-center justify-center cursor-pointer min-h-[96px] text-xs transition-colors ${
                          selectedAddressId === 'NEW'
                            ? 'border-[#B58A3C] bg-[#FBF8F3] text-[#B58A3C]'
                            : 'border-[#D9CDB8] text-[#8A8175] hover:border-[#1A1613]'
                        }`}
                      >
                        <Plus className="w-4 h-4 mb-1" />
                        <span className="font-medium">Deliver to a New Address</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Contact Information */}
                <div className="space-y-4 pt-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#8A8175]">
                    Collector Contact (for order status, courier SMS & Tax Invoice)
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[#1A1613] mb-1">
                        Full Name *
                      </label>
                      <input
                        type="text"
                        value={formData.customerName}
                        onChange={(e) => setFormData({ ...formData, customerName: e.target.value })}
                        placeholder="e.g. Smt. Radhika Sharma"
                        className={`w-full px-3 py-2 text-sm bg-[#FBF8F3] border rounded-xs focus-ring ${
                          errors.customerName ? 'border-[#A63A2B]' : 'border-[#D9CDB8]'
                        }`}
                      />
                      {errors.customerName && (
                        <p className="text-xs text-[#A63A2B] mt-1">{errors.customerName}</p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#1A1613] mb-1">
                        Email Address *
                      </label>
                      <input
                        type="email"
                        value={formData.customerEmail}
                        onChange={(e) => setFormData({ ...formData, customerEmail: e.target.value })}
                        placeholder="collector@example.com"
                        className={`w-full px-3 py-2 text-sm bg-[#FBF8F3] border rounded-xs focus-ring ${
                          errors.customerEmail ? 'border-[#A63A2B]' : 'border-[#D9CDB8]'
                        }`}
                      />
                      {errors.customerEmail && (
                        <p className="text-xs text-[#A63A2B] mt-1">{errors.customerEmail}</p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#1A1613] mb-1">
                      10-Digit Mobile Number (for courier delivery coordination) *
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-2.5 text-xs text-[#8A8175] font-mono">+91</span>
                      <input
                        type="tel"
                        maxLength={10}
                        value={formData.customerPhone}
                        onChange={(e) =>
                          setFormData({ ...formData, customerPhone: e.target.value.replace(/\D/g, '') })
                        }
                        placeholder="9876543210"
                        className={`w-full pl-12 pr-3 py-2 text-sm bg-[#FBF8F3] border rounded-xs focus-ring font-mono ${
                          errors.customerPhone ? 'border-[#A63A2B]' : 'border-[#D9CDB8]'
                        }`}
                      />
                    </div>
                    {errors.customerPhone && (
                      <p className="text-xs text-[#A63A2B] mt-1">{errors.customerPhone}</p>
                    )}
                  </div>
                </div>

                {/* Delivery Street Address */}
                {(selectedAddressId === 'NEW' || !session?.user || savedAddresses.length === 0) && (
                  <div className="space-y-4 pt-4 border-t border-[#EDE6DA]">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[#8A8175]">
                      Shipping Destination
                    </h3>

                    <div>
                      <label className="block text-xs font-medium text-[#1A1613] mb-1">
                        House / Flat / Villa / Apartment & Street Address *
                      </label>
                      <input
                        type="text"
                        value={formData.addressLine1}
                        onChange={(e) => setFormData({ ...formData, addressLine1: e.target.value })}
                        placeholder="e.g. 402, Shanti Kunj, Haveli Marg"
                        className={`w-full px-3 py-2 text-sm bg-[#FBF8F3] border rounded-xs focus-ring ${
                          errors.addressLine1 ? 'border-[#A63A2B]' : 'border-[#D9CDB8]'
                        }`}
                      />
                      {errors.addressLine1 && (
                        <p className="text-xs text-[#A63A2B] mt-1">{errors.addressLine1}</p>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-[#1A1613] mb-1">
                          Apartment, Suite, Unit (Optional)
                        </label>
                        <input
                          type="text"
                          value={formData.addressLine2}
                          onChange={(e) => setFormData({ ...formData, addressLine2: e.target.value })}
                          placeholder="Floor / Wing / Block"
                          className="w-full px-3 py-2 text-sm bg-[#FBF8F3] border border-[#D9CDB8] rounded-xs focus-ring"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#1A1613] mb-1">
                          Prominent Landmark (Optional)
                        </label>
                        <input
                          type="text"
                          value={formData.landmark}
                          onChange={(e) => setFormData({ ...formData, landmark: e.target.value })}
                          placeholder="e.g. Near Shreenathji Temple"
                          className="w-full px-3 py-2 text-sm bg-[#FBF8F3] border border-[#D9CDB8] rounded-xs focus-ring"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-[#1A1613] mb-1">
                          City / Town *
                        </label>
                        <input
                          type="text"
                          value={formData.city}
                          onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                          placeholder="e.g. Nathdwara"
                          className={`w-full px-3 py-2 text-sm bg-[#FBF8F3] border rounded-xs focus-ring ${
                            errors.city ? 'border-[#A63A2B]' : 'border-[#D9CDB8]'
                          }`}
                        />
                        {errors.city && <p className="text-xs text-[#A63A2B] mt-1">{errors.city}</p>}
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#1A1613] mb-1">
                          State *
                        </label>
                        <select
                          value={formData.state}
                          onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                          className={`w-full px-3 py-2 text-sm bg-[#FBF8F3] border rounded-xs focus-ring ${
                            errors.state ? 'border-[#A63A2B]' : 'border-[#D9CDB8]'
                          }`}
                        >
                          {INDIAN_STATES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                        {errors.state && <p className="text-xs text-[#A63A2B] mt-1">{errors.state}</p>}
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#1A1613] mb-1">
                          6-Digit PIN Code *
                        </label>
                        <input
                          type="text"
                          maxLength={6}
                          value={formData.postalCode}
                          onChange={(e) =>
                            setFormData({ ...formData, postalCode: e.target.value.replace(/\D/g, '') })
                          }
                          placeholder="313301"
                          className={`w-full px-3 py-2 text-sm bg-[#FBF8F3] border rounded-xs focus-ring font-mono ${
                            errors.postalCode ? 'border-[#A63A2B]' : 'border-[#D9CDB8]'
                          }`}
                        />
                        {errors.postalCode && (
                          <p className="text-xs text-[#A63A2B] mt-1">{errors.postalCode}</p>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* Optional GSTIN for B2B input tax credit */}
                <div className="pt-4 border-t border-[#EDE6DA] space-y-3">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={formData.hasGstin}
                      onChange={(e) => setFormData({ ...formData, hasGstin: e.target.checked })}
                      className="w-4 h-4 text-[#B58A3C] rounded-xs border-[#D9CDB8] focus-ring"
                    />
                    <span className="text-xs font-medium text-[#1A1613]">
                      Add GSTIN & Company Name for GST Input Tax Credit
                    </span>
                  </label>

                  {formData.hasGstin && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 bg-[#FBF8F3] border border-[#D9CDB8] rounded-sm">
                      <div>
                        <label className="block text-xs font-medium text-[#1A1613] mb-1">
                          Registered Business Name *
                        </label>
                        <input
                          type="text"
                          value={formData.buyerLegalName}
                          onChange={(e) => setFormData({ ...formData, buyerLegalName: e.target.value })}
                          placeholder="e.g. Haveli Heritage Enterprises Pvt Ltd"
                          className={`w-full px-3 py-2 text-sm bg-white border rounded-xs focus-ring ${
                            errors.buyerLegalName ? 'border-[#A63A2B]' : 'border-[#D9CDB8]'
                          }`}
                        />
                        {errors.buyerLegalName && (
                          <p className="text-xs text-[#A63A2B] mt-1">{errors.buyerLegalName}</p>
                        )}
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#1A1613] mb-1">
                          15-Digit GSTIN *
                        </label>
                        <input
                          type="text"
                          maxLength={15}
                          value={formData.buyerGstin}
                          onChange={(e) =>
                            setFormData({ ...formData, buyerGstin: e.target.value.toUpperCase() })
                          }
                          placeholder="08AAAAA0000A1Z5"
                          className={`w-full px-3 py-2 text-sm bg-white border rounded-xs focus-ring font-mono uppercase ${
                            errors.buyerGstin ? 'border-[#A63A2B]' : 'border-[#D9CDB8]'
                          }`}
                        />
                        {errors.buyerGstin && (
                          <p className="text-xs text-[#A63A2B] mt-1">{errors.buyerGstin}</p>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Step 1 Actions */}
                <div className="flex justify-end pt-4 border-t border-[#EDE6DA]">
                  <button
                    type="button"
                    onClick={handleNextStep}
                    className="btn-primary text-xs py-2.5 px-6 flex items-center gap-2"
                  >
                    <span>Continue to Payment Method</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 1: DELIVERY METHOD & PAYMENT */}
            {activeStep === 1 && (
              <div className="bg-white p-6 sm:p-8 rounded-md border border-[#D9CDB8] space-y-6">
                <div className="flex items-center justify-between border-b border-[#EDE6DA] pb-4">
                  <h2 className="font-serif text-xl font-semibold text-[#1A1613]">
                    2. Delivery & Payment Method
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveStep(0)}
                    className="text-xs text-[#8A8175] hover:text-[#1A1613] flex items-center gap-1"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Edit Address</span>
                  </button>
                </div>

                {/* Delivery Option Info */}
                <div className="p-4 bg-[#FBF8F3] border border-[#D9CDB8] rounded-sm space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Truck className="w-4 h-4 text-[#B58A3C]" />
                      <span className="text-xs font-semibold text-[#1A1613]">
                        Archival Insured Transit (All India)
                      </span>
                    </div>
                    <span className="text-xs font-bold text-[#4F6B57]">
                      {shippingFee === 0 ? 'COMPLIMENTARY' : formatPrice(shippingFee)}
                    </span>
                  </div>
                  <p className="text-xs text-[#5C554C] leading-relaxed">
                    Custom wooden crate, museum-grade bubble wrap, and full transit insurance. Dispatches from our Nathdwara gallery within 2 business days.
                  </p>
                </div>

                {/* Payment Methods Selection */}
                <div className="space-y-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#8A8175]">
                    Select Secure Payment Option
                  </h3>

                  {/* Online Payment (Razorpay) */}
                  <label
                    className={`block p-4 rounded-sm border cursor-pointer transition-all ${
                      formData.paymentMethod === 'ONLINE'
                        ? 'border-[#B58A3C] bg-[#FBF8F3] shadow-xs'
                        : 'border-[#D9CDB8] hover:border-[#1A1613]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <input
                          type="radio"
                          name="paymentMethod"
                          value="ONLINE"
                          checked={formData.paymentMethod === 'ONLINE'}
                          onChange={() => setFormData({ ...formData, paymentMethod: 'ONLINE' })}
                          className="w-4 h-4 mt-0.5 text-[#B58A3C] border-[#D9CDB8] focus-ring"
                        />
                        <div>
                          <div className="flex items-center gap-2">
                            <CreditCard className="w-4 h-4 text-[#1A1613]" />
                            <span className="text-sm font-semibold text-[#1A1613]">
                              Online Payment via Razorpay (Recommended)
                            </span>
                          </div>
                          <p className="text-xs text-[#5C554C] mt-1">
                            Instant confirmation. Supports UPI (Google Pay, PhonePe, Paytm), Credit/Debit Cards, Net Banking & Wallets.
                          </p>
                        </div>
                      </div>
                      <span className="text-[10px] bg-[#4F6B57]/10 text-[#4F6B57] px-2 py-0.5 rounded-xs font-medium shrink-0">
                        Zero Surcharge
                      </span>
                    </div>
                  </label>

                  {/* Cash on Delivery (COD) */}
                  {codEnabled && (
                    <label
                      className={`block p-4 rounded-sm border cursor-pointer transition-all ${
                        formData.paymentMethod === 'COD'
                          ? 'border-[#B58A3C] bg-[#FBF8F3] shadow-xs'
                          : 'border-[#D9CDB8] hover:border-[#1A1613]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <input
                            type="radio"
                            name="paymentMethod"
                            value="COD"
                            checked={formData.paymentMethod === 'COD'}
                            onChange={() => setFormData({ ...formData, paymentMethod: 'COD' })}
                            className="w-4 h-4 mt-0.5 text-[#B58A3C] border-[#D9CDB8] focus-ring"
                          />
                          <div>
                            <div className="flex items-center gap-2">
                              <Banknote className="w-4 h-4 text-[#1A1613]" />
                              <span className="text-sm font-semibold text-[#1A1613]">
                                Cash on Delivery (COD)
                              </span>
                            </div>
                            <p className="text-xs text-[#5C554C] mt-1">
                              Pay in cash to the courier agent upon doorstep delivery.
                              {codFee ? ` A nominal verification fee of ${formatPrice(codFee)} applies.` : ''}
                            </p>
                            {grandTotal > (codMaxAmount ?? 25000) && (
                              <p className="text-xs text-[#A63A2B] mt-1.5 font-medium">
                                * Orders above {formatPrice(codMaxAmount ?? 25000)} require online payment for art transit safety.
                              </p>
                            )}
                          </div>
                        </div>
                        {codFee ? (
                          <span className="text-xs text-[#8A8175] shrink-0 font-mono">
                            +{formatPrice(codFee)}
                          </span>
                        ) : null}
                      </div>
                    </label>
                  )}

                  {errors.paymentMethod && (
                    <p className="text-xs text-[#A63A2B] mt-1">{errors.paymentMethod}</p>
                  )}
                </div>

                {/* Special Delivery Instructions / Notes */}
                <div className="pt-2">
                  <label className="block text-xs font-medium text-[#1A1613] mb-1">
                    Special Packaging or Delivery Instructions (Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={formData.orderNotes}
                    onChange={(e) => setFormData({ ...formData, orderNotes: e.target.value })}
                    placeholder="e.g. Auspicious timing request, Temple gift note to be enclosed..."
                    className="w-full px-3 py-2 text-sm bg-[#FBF8F3] border border-[#D9CDB8] rounded-xs focus-ring"
                  />
                </div>

                {/* Step 2 Actions */}
                <div className="flex items-center justify-between pt-4 border-t border-[#EDE6DA]">
                  <button
                    type="button"
                    onClick={() => setActiveStep(0)}
                    className="btn-secondary text-xs py-2.5 px-4"
                  >
                    Back to Address
                  </button>
                  <button
                    type="button"
                    onClick={handleNextStep}
                    className="btn-primary text-xs py-2.5 px-6 flex items-center gap-2"
                  >
                    <span>Review Order</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 2: REVIEW ORDER & COMPLETE */}
            {activeStep === 2 && (
              <div className="bg-white p-6 sm:p-8 rounded-md border border-[#D9CDB8] space-y-6">
                <div className="flex items-center justify-between border-b border-[#EDE6DA] pb-4">
                  <h2 className="font-serif text-xl font-semibold text-[#1A1613]">
                    3. Final Order Review
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveStep(1)}
                    className="text-xs text-[#8A8175] hover:text-[#1A1613] flex items-center gap-1"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Change Payment</span>
                  </button>
                </div>

                {/* Stock Hold Alert (15-Minute Reservation) */}
                <div className="p-4 bg-[#B58A3C]/10 border border-[#B58A3C] rounded-sm flex items-start gap-3">
                  <Clock className="w-4 h-4 text-[#8C6A2A] shrink-0 mt-0.5" />
                  <div className="text-xs text-[#8C6A2A] space-y-0.5">
                    <p className="font-semibold">Artwork Reservation Guaranteed for 15 Minutes</p>
                    <p>
                      Because our temple paintings are handmade and in limited edition, inventory is temporarily reserved exclusively for your session.
                    </p>
                  </div>
                </div>

                {/* Address Summary */}
                <div className="p-4 bg-[#FBF8F3] border border-[#D9CDB8] rounded-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
                  <div>
                    <span className="font-semibold text-[#1A1613] block">Shipping Destination</span>
                    <p className="text-[#5C554C] mt-0.5">
                      {formData.customerName} ({formData.customerPhone})
                    </p>
                    <p className="text-[#5C554C]">
                      {formData.addressLine1}, {formData.city}, {formData.state} - {formData.postalCode}
                    </p>
                    {formData.hasGstin && (
                      <p className="text-[#8A8175] font-mono mt-1">
                        GSTIN: {formData.buyerGstin} ({formData.buyerLegalName})
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveStep(0)}
                    className="text-xs text-[#B58A3C] underline hover:text-[#8C6A2A] self-start sm:self-center"
                  >
                    Change
                  </button>
                </div>

                {/* Ordered Items Preview */}
                <div className="space-y-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#8A8175]">
                    Artworks in this Order ({items.length})
                  </h3>
                  <div className="divide-y divide-[#EDE6DA] border border-[#D9CDB8] rounded-sm p-4 bg-[#FBF8F3] space-y-3">
                    {items.map((item) => (
                      <div key={`${item.productId}-${item.variantId}`} className="pt-3 first:pt-0 flex items-center justify-between text-xs">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-14 bg-white border border-[#D9CDB8] rounded-xs overflow-hidden relative shrink-0">
                            {item.image && (
                              <Image
                                src={item.image}
                                alt={item.title}
                                fill
                                className="object-contain p-0.5"
                                sizes="48px"
                              />
                            )}
                          </div>
                          <div>
                            <p className="font-semibold text-[#1A1613]">{item.title}</p>
                            <p className="text-[11px] text-[#8A8175]">
                              {item.size} • {item.frame} • Qty: {item.quantity}
                            </p>
                          </div>
                        </div>
                        <span className="font-medium text-[#1A1613] font-mono">
                          {formatPrice(item.price * item.quantity)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Terms and Authentic Craft Guarantee */}
                <div className="space-y-3 pt-2">
                  <label className="flex items-start gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={formData.agreeToTerms}
                      onChange={(e) => setFormData({ ...formData, agreeToTerms: e.target.checked })}
                      className="w-4 h-4 mt-0.5 text-[#B58A3C] rounded-xs border-[#D9CDB8] focus-ring"
                    />
                    <span className="text-xs text-[#5C554C] leading-relaxed">
                      I understand that each painting is handcrafted in Nathdwara using natural pigments and gold leaf foil. I agree to the{' '}
                      <Link href={PATHS.info.terms} target="_blank" className="text-[#B58A3C] underline">
                        Terms of Service
                      </Link>{' '}
                      and{' '}
                      <Link href={PATHS.info.shippingReturns} target="_blank" className="text-[#B58A3C] underline">
                        7-Day Return Guarantee
                      </Link>
                      .
                    </span>
                  </label>
                </div>

                {/* Submit Action */}
                <div className="flex items-center justify-between pt-4 border-t border-[#EDE6DA]">
                  <button
                    type="button"
                    onClick={() => setActiveStep(1)}
                    className="btn-secondary text-xs py-2.5 px-4"
                  >
                    Back to Payment
                  </button>

                  <button
                    type="button"
                    disabled={submitting || items.length === 0}
                    onClick={handleSubmit}
                    className="btn-primary text-xs py-3 px-8 flex items-center gap-2 bg-[#1A1613] hover:bg-[#B58A3C] text-white disabled:opacity-50"
                  >
                    {submitting ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>Securing Your Artwork...</span>
                      </>
                    ) : formData.paymentMethod === 'COD' ? (
                      <>
                        <span>Confirm Cash on Delivery ({formatPrice(grandTotal)})</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    ) : (
                      <>
                        <span>Proceed to Pay {formatPrice(grandTotal)}</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right Summary Column (Art Value, Coupons, Trust Badges) */}
          <div className="lg:col-span-4 space-y-6">
            {/* Price Breakdown Card */}
            <div className="bg-white p-6 rounded-md border border-[#D9CDB8] space-y-5">
              <h3 className="font-serif text-lg font-semibold text-[#1A1613] border-b border-[#EDE6DA] pb-3">
                Order Summary
              </h3>

              {/* Coupon Box */}
              <div className="space-y-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#8A8175]">
                  Promotional Code / Art Voucher
                </span>
                {coupon ? (
                  <div className="flex items-center justify-between p-2.5 bg-[#4F6B57]/10 border border-[#4F6B57] rounded-sm text-xs text-[#4F6B57]">
                    <div>
                      <span className="font-bold">{coupon.code}</span>
                      <p className="text-[11px]">Saved {formatPrice(coupon.discountAmount)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeCoupon()}
                      className="text-xs text-[#A63A2B] hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleCouponApply} className="flex gap-2">
                    <input
                      type="text"
                      value={couponCodeInput}
                      onChange={(e) => setCouponCodeInput(e.target.value.toUpperCase())}
                      placeholder="ENTER CODE"
                      className="flex-1 px-3 py-1.5 text-xs bg-[#FBF8F3] border border-[#D9CDB8] rounded-xs uppercase focus-ring"
                    />
                    <button
                      type="submit"
                      disabled={couponLoading || !couponCodeInput.trim()}
                      className="btn-secondary text-xs py-1.5 px-3 disabled:opacity-50"
                    >
                      {couponLoading ? '...' : 'Apply'}
                    </button>
                  </form>
                )}

                {couponFeedback && (
                  <p
                    className={`text-[11px] ${
                      couponFeedback.type === 'success' ? 'text-[#4F6B57]' : 'text-[#A63A2B]'
                    }`}
                  >
                    {couponFeedback.message}
                  </p>
                )}
              </div>

              {/* Financial Lines */}
              <div className="space-y-2.5 text-xs pt-3 border-t border-[#EDE6DA]">
                <div className="flex justify-between text-[#5C554C]">
                  <span>Artwork Subtotal</span>
                  <span className="font-mono text-[#1A1613]">{formatPrice(subtotal)}</span>
                </div>

                {discountAmount > 0 && (
                  <div className="flex justify-between text-[#4F6B57]">
                    <span>Discount</span>
                    <span className="font-mono">- {formatPrice(discountAmount)}</span>
                  </div>
                )}

                <div className="flex justify-between text-[#5C554C]">
                  <span>Insured Packaging & Transit</span>
                  <span className="font-mono text-[#1A1613]">
                    {shippingFee === 0 ? (
                      <span className="text-[#4F6B57] font-semibold">FREE</span>
                    ) : (
                      formatPrice(shippingFee)
                    )}
                  </span>
                </div>

                {activeCodFee > 0 && (
                  <div className="flex justify-between text-[#5C554C]">
                    <span>Cash on Delivery Handling</span>
                    <span className="font-mono text-[#1A1613]">{formatPrice(activeCodFee)}</span>
                  </div>
                )}

                <div className="flex justify-between text-[11px] text-[#8A8175] pt-1">
                  <span>Inclusive 12% Art GST (HSN 9701)</span>
                  <span className="font-mono">{formatPrice(taxAmount)}</span>
                </div>

                <div className="border-t border-[#1A1613] pt-3 flex justify-between items-baseline font-bold text-sm text-[#1A1613]">
                  <span>Total Amount</span>
                  <span className="text-base font-serif text-[#B58A3C]">{formatPrice(grandTotal)}</span>
                </div>
              </div>
            </div>

            {/* Trust & Provenance Strip */}
            <div className="bg-[#EDE6DA]/60 p-5 rounded-md border border-[#D9CDB8] space-y-3.5 text-xs">
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-[#B58A3C] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-[#1A1613]">Original Nathdwara Provenance</p>
                  <p className="text-[#5C554C] text-[11px] mt-0.5 leading-relaxed">
                    Signed certificate of authenticity issued with every painting from our family haveli studio.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Truck className="w-5 h-5 text-[#B58A3C] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-[#1A1613]">100% Transit Safe Guarantee</p>
                  <p className="text-[#5C554C] text-[11px] mt-0.5 leading-relaxed">
                    If frame or canvas is damaged in transit, we replace or refund immediately with no hassle.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Sparkles className="w-5 h-5 text-[#B58A3C] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-[#1A1613]">Devotional Packaging</p>
                  <p className="text-[#5C554C] text-[11px] mt-0.5 leading-relaxed">
                    Shipped with sacred tulsi patra and prasad touch from Nathdwara sanctum.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
