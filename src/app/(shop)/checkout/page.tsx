'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useSession } from '@/lib/auth-client';
import { useCartStore } from '@/store/cart-store';
import { useSiteSettings } from '@/hooks/use-site-settings';
import { useMounted } from '@/hooks/use-mounted';
import { calculateOrderTotals, formatPrice } from '@/lib/money';
import { trackActivity } from '@/lib/telemetry';
import { INDIAN_STATES } from '@/lib/india-states';
import { CouponControl } from '@/components/shop/CouponControl';
import {
  ShieldCheck,
  AlertCircle,
  Lock,
  CreditCard,
  Banknote,
  ChevronDown,
} from 'lucide-react';
import { PATHS } from '@/lib/paths';

const CHECKOUT_DRAFT_KEY = 'kc_checkout_draft';

const FIELD_LABELS: Record<string, string> = {
  customerName: 'Full Name',
  customerPhone: 'Mobile Phone',
  customerEmail: 'Email Address',
  addressLine1: 'House / Flat / Building Address',
  city: 'City',
  state: 'State',
  postalCode: 'Postal PIN Code',
};

interface CheckoutFormState {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  addressLine1: string;
  addressLine2: string;
  landmark: string;
  city: string;
  state: string;
  postalCode: string;
  orderNotes: string;
  paymentMethod: 'ONLINE' | 'COD';
}

const DEFAULT_FORM_DATA: CheckoutFormState = {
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
  paymentMethod: 'ONLINE',
};

function saveCheckoutDraft(data: CheckoutFormState) {
  if (typeof window === 'undefined') return;
  try {
    const draft = {
      customerName: data.customerName,
      customerEmail: data.customerEmail,
      customerPhone: data.customerPhone,
      addressLine1: data.addressLine1,
      addressLine2: data.addressLine2,
      landmark: data.landmark,
      city: data.city,
      state: data.state,
      postalCode: data.postalCode,
      orderNotes: data.orderNotes,
      paymentMethod: data.paymentMethod,
    };
    sessionStorage.setItem(CHECKOUT_DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Ignore storage quota/security errors
  }
}

function clearCheckoutDraft() {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.removeItem(CHECKOUT_DRAFT_KEY);
  } catch {
    // Ignore storage errors
  }
}

export default function CheckoutPage() {
  const mounted = useMounted();
  const router = useRouter();
  const { data: session } = useSession();
  const { items, coupon, getSubtotal, clearCart } = useCartStore();
  const errorBannerRef = useRef<HTMLDivElement>(null);

  const {
    freeShippingThreshold,
    standardShippingCharge,
    gstEnabled,
    gstRatePercent,
    codEnabled,
    paymentGatewayMode,
    fetchSettings,
  } = useSiteSettings();

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const [formData, setFormData] = useState<CheckoutFormState>(DEFAULT_FORM_DATA);
  const [draftHydrated, setDraftHydrated] = useState(false);
  const prefilledAddressUserIdRef = useRef<string | null>(null);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [mobileSummaryOpen, setMobileSummaryOpen] = useState(false);

  // Restore non-sensitive delivery draft from sessionStorage on client mount
  useEffect(() => {
    if (!mounted || draftHydrated) return;
    queueMicrotask(() => {
      try {
        const raw = sessionStorage.getItem(CHECKOUT_DRAFT_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          setFormData((prev) => ({
            ...prev,
            customerName: typeof parsed.customerName === 'string' ? parsed.customerName : prev.customerName,
            customerEmail: typeof parsed.customerEmail === 'string' ? parsed.customerEmail : prev.customerEmail,
            customerPhone: typeof parsed.customerPhone === 'string' ? parsed.customerPhone : prev.customerPhone,
            addressLine1: typeof parsed.addressLine1 === 'string' ? parsed.addressLine1 : prev.addressLine1,
            addressLine2: typeof parsed.addressLine2 === 'string' ? parsed.addressLine2 : prev.addressLine2,
            landmark: typeof parsed.landmark === 'string' ? parsed.landmark : prev.landmark,
            city: typeof parsed.city === 'string' ? parsed.city : prev.city,
            state: typeof parsed.state === 'string' ? parsed.state : prev.state,
            postalCode: typeof parsed.postalCode === 'string' ? parsed.postalCode : prev.postalCode,
            orderNotes: typeof parsed.orderNotes === 'string' ? parsed.orderNotes : prev.orderNotes,
            paymentMethod: parsed.paymentMethod === 'COD' ? 'COD' : 'ONLINE',
          }));
        }
      } catch {
        // Ignore invalid draft JSON
      } finally {
        setDraftHydrated(true);
      }
    });
  }, [mounted, draftHydrated]);

  // Pre-fill user data if logged in - scheduled asynchronously to avoid cascading re-renders
  const sessionUserId = session?.user?.id || '';
  const sessionUserName = session?.user?.name || '';
  const sessionUserEmail = session?.user?.email || '';
  const sessionUserPhone = session?.user?.phone || '';
  useEffect(() => {
    if (!draftHydrated) return;
    if (sessionUserName || sessionUserEmail || sessionUserPhone) {
      queueMicrotask(() => {
        setFormData((prev) => {
          const newName = prev.customerName || sessionUserName;
          const newEmail = prev.customerEmail || sessionUserEmail;
          const newPhone = prev.customerPhone || sessionUserPhone;
          if (
            prev.customerName === newName &&
            prev.customerEmail === newEmail &&
            prev.customerPhone === newPhone
          ) {
            return prev;
          }
          const updated = {
            ...prev,
            customerName: newName,
            customerEmail: newEmail,
            customerPhone: newPhone,
          };
          saveCheckoutDraft(updated);
          return updated;
        });
      });
    }
  }, [draftHydrated, sessionUserName, sessionUserEmail, sessionUserPhone]);

  // Pre-fill empty checkout address fields from the user's saved default Address
  useEffect(() => {
    if (!draftHydrated || !sessionUserId || prefilledAddressUserIdRef.current === sessionUserId) {
      return;
    }

    let cancelled = false;

    (async () => {
      try {
        const res = await fetch('/api/account/address');
        if (!res.ok) return;
        const data = await res.json();
        if (cancelled) return;

        prefilledAddressUserIdRef.current = sessionUserId;
        const addr = data?.address;
        if (!addr) return;

        setFormData((prev) => {
          const isUntouchedDefaultState =
            prev.state === DEFAULT_FORM_DATA.state &&
            !prev.addressLine1 &&
            !prev.city &&
            !prev.postalCode;

          const matchedState =
            typeof addr.state === 'string' && addr.state.trim()
              ? INDIAN_STATES.find(
                  (s) => s.toLowerCase() === addr.state.trim().toLowerCase()
                )
              : undefined;

          const nextName = prev.customerName || addr.name || '';
          const nextPhone = prev.customerPhone || addr.phone || '';
          const nextLine1 = prev.addressLine1 || addr.addressLine1 || '';
          const nextLine2 = prev.addressLine2 || addr.addressLine2 || '';
          const nextLandmark = prev.landmark || addr.landmark || '';
          const nextCity = prev.city || addr.city || '';
          const nextState =
            (isUntouchedDefaultState || !prev.state) && matchedState
              ? matchedState
              : prev.state;
          const nextPostalCode = prev.postalCode || addr.postalCode || '';

          if (
            prev.customerName === nextName &&
            prev.customerPhone === nextPhone &&
            prev.addressLine1 === nextLine1 &&
            prev.addressLine2 === nextLine2 &&
            prev.landmark === nextLandmark &&
            prev.city === nextCity &&
            prev.state === nextState &&
            prev.postalCode === nextPostalCode
          ) {
            return prev;
          }

          const updated: CheckoutFormState = {
            ...prev,
            customerName: nextName,
            customerPhone: nextPhone,
            addressLine1: nextLine1,
            addressLine2: nextLine2,
            landmark: nextLandmark,
            city: nextCity,
            state: nextState,
            postalCode: nextPostalCode,
          };
          saveCheckoutDraft(updated);
          return updated;
        });
      } catch {
        // Ignore address prefill errors so checkout remains usable
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [draftHydrated, sessionUserId]);

  // Track checkout started once mounted
  useEffect(() => {
    if (mounted && items.length > 0) {
      trackActivity('CHECKOUT_STARTED', {
        itemCount: items.length,
        subtotal: getSubtotal(),
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted]);

  const focusErrorBanner = () => {
    requestAnimationFrame(() => {
      errorBannerRef.current?.focus();
      errorBannerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  };

  // Handle redirect callback errors returned from /api/payments/callback
  useEffect(() => {
    if (!mounted) return;
    const params = new URLSearchParams(window.location.search);
    const paymentError = params.get('payment_error');
    if (!paymentError) return;

    const failedOrderId = params.get('failed_order_id');
    const failedPaymentId = params.get('failed_payment_id');

    queueMicrotask(() => {
      setServerError(paymentError);
      focusErrorBanner();
    });

    if (failedOrderId) {
      fetch('/api/payments/fail', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: failedOrderId,
          reason: paymentError,
          ...(failedPaymentId ? { providerPaymentId: failedPaymentId } : {}),
        }),
      }).catch(() => {});
    }

    router.replace(PATHS.checkout);
  }, [mounted, router]);

  const updateField = <K extends keyof CheckoutFormState>(field: K, value: CheckoutFormState[K]) => {
    setFormData((prev) => {
      const next = { ...prev, [field]: value };
      saveCheckoutDraft(next);
      return next;
    });
    if (errors[field as string]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field as string];
        return next;
      });
    }
  };

  const totalItemCount = items.reduce((acc, i) => acc + i.quantity, 0);
  const subtotal = getSubtotal();
  const discountAmount = coupon ? coupon.discountAmount : 0;

  const totals = calculateOrderTotals({
    subtotal,
    discount: discountAmount,
    freeShippingThreshold,
    standardShippingCharge,
    gstEnabled,
    gstRatePercent,
  });

  const shippingFee = items.length === 0 ? 0 : totals.shippingFee;
  const total = items.length === 0 ? 0 : totals.total;

  const validate = () => {
    const errs: Record<string, string> = {};

    const cleanName = formData.customerName.trim();
    if (!cleanName || cleanName.length < 2) {
      errs.customerName = 'Please enter your full name (minimum 2 characters)';
    }

    const cleanEmail = formData.customerEmail.trim();
    if (!cleanEmail || !cleanEmail.match(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)) {
      errs.customerEmail = 'Please enter a valid email address';
    }

    const cleanPhone = formData.customerPhone.replace(/\D/g, '').slice(-10);
    if (!cleanPhone || cleanPhone.length !== 10) {
      errs.customerPhone = 'Please enter a valid 10-digit mobile number';
    }

    const cleanAddress = formData.addressLine1.trim();
    if (!cleanAddress || cleanAddress.length < 4) {
      errs.addressLine1 = 'Please enter complete house or street address';
    }

    const cleanCity = formData.city.trim();
    if (!cleanCity || cleanCity.length < 2) {
      errs.city = 'Please enter your city';
    }

    if (!formData.state.trim()) {
      errs.state = 'Please select your state';
    }

    const cleanPin = formData.postalCode.replace(/\D/g, '');
    if (!cleanPin || cleanPin.length !== 6) {
      errs.postalCode = 'Please enter a valid 6-digit Indian PIN code';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    if (!session?.user) {
      saveCheckoutDraft(formData);
      setServerError('Account authentication required. Please sign in or create an account to complete your purchase.');
      window.location.href = PATHS.account.login('/checkout');
      return;
    }

    if (!validate()) {
      setServerError('Please review and fix the highlighted delivery details below.');
      focusErrorBanner();
      return;
    }

    if (items.length === 0) {
      setServerError('Your cart is empty. Please add items before checking out.');
      focusErrorBanner();
      return;
    }

    setSubmitting(true);
    setServerError(null);

    try {
      const res = await fetch('/api/payments/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: items.map((i) => ({
            productId: i.productId,
            variantId: i.variantId,
            quantity: i.quantity,
          })),
          address: {
            ...formData,
            paymentMethod: codEnabled ? formData.paymentMethod : 'ONLINE',
            couponCode: coupon?.code,
          },
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to process order. Please try again.');
      }

      // If COD, clear cart & draft and redirect to order confirmed
      if (data.paymentMethod === 'COD') {
        clearCheckoutDraft();
        clearCart();
        router.push(PATHS.orderConfirmed(data.orderNumber));
        return;
      }

      // If Online Payment (Simulated Razorpay Simulator)
      if (data.isSimulated) {
        clearCheckoutDraft();
        router.push(
          `/checkout/simulator?orderId=${encodeURIComponent(data.orderId)}&orderNumber=${encodeURIComponent(
            data.orderNumber
          )}&providerOrderId=${encodeURIComponent(data.providerOrderId)}&amount=${data.amount}`
        );
      } else {
        // Real Razorpay SDK integration (supports both test rzp_test_* and live rzp_live_* keys)
        if (!data.keyId) {
          await fetch('/api/payments/fail', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ orderId: data.orderId, reason: 'Missing Razorpay key ID' }),
          }).catch(() => {});
          throw new Error('Payment gateway key is not configured.');
        }

        const loadScript = () => {
          return new Promise<boolean>((resolve) => {
            const win = window as unknown as { Razorpay?: unknown };
            if (win.Razorpay) {
              return resolve(true);
            }

            const existingScript = document.getElementById('razorpay-checkout-sdk');
            if (existingScript) {
              existingScript.remove();
            }

            let settled = false;
            const finish = (ok: boolean) => {
              if (settled) return;
              settled = true;
              clearTimeout(timeoutId);
              resolve(ok);
            };

            const timeoutId = window.setTimeout(() => finish(false), 15000);
            const script = document.createElement('script');
            script.id = 'razorpay-checkout-sdk';
            script.src = 'https://checkout.razorpay.com/v1/checkout.js';
            script.async = true;
            script.onload = () => finish(Boolean((window as unknown as { Razorpay?: unknown }).Razorpay));
            script.onerror = () => finish(false);
            document.body.appendChild(script);
          });
        };

        const loaded = await loadScript();
        if (!loaded) {
          await fetch('/api/payments/fail', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ orderId: data.orderId, reason: 'Failed to load Razorpay SDK' }),
          }).catch(() => {});
          throw new Error('Unable to load payment gateway. Please check your internet connection.');
        }

        let paymentHandled = false;
        let lastPaymentFailure: { reason: string; paymentId?: string } | null = null;
        const cleanContact = formData.customerPhone.replace(/\D/g, '').slice(-10);

        const callbackUrl = `${window.location.origin}/api/payments/callback?orderId=${encodeURIComponent(
          data.orderId
        )}`;

        const options = {
          key: data.keyId,
          amount: data.amount,
          currency: data.currency || 'INR',
          name: 'KC Art',
          description: `Devotional Artwork Order ${data.orderNumber}`,
          order_id: data.providerOrderId,
          callback_url: callbackUrl,
          redirect: true,
          prefill: {
            name: formData.customerName.trim(),
            email: formData.customerEmail.trim(),
            contact: cleanContact,
          },
          notes: {
            order_number: data.orderNumber,
          },
          theme: {
            color: '#2563EB',
          },
          handler: async (response: {
            razorpay_payment_id: string;
            razorpay_order_id: string;
            razorpay_signature: string;
          }) => {
            paymentHandled = true;
            try {
              const verifyRes = await fetch('/api/payments/verify', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  orderId: data.orderId,
                  providerOrderId: response.razorpay_order_id || data.providerOrderId,
                  paymentId: response.razorpay_payment_id,
                  signature: response.razorpay_signature,
                }),
              });
              const verifyData = await verifyRes.json();
              if (verifyRes.ok && verifyData.success) {
                clearCheckoutDraft();
                clearCart();
                router.push(PATHS.orderConfirmed(data.orderNumber));
              } else {
                setServerError(verifyData.error || 'Payment verification failed');
                setSubmitting(false);
                focusErrorBanner();
              }
            } catch {
              setServerError('Payment verification request failed. Please check your network.');
              setSubmitting(false);
              focusErrorBanner();
            }
          },
          modal: {
            ondismiss: async () => {
              if (paymentHandled) return;
              try {
                await fetch('/api/payments/fail', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    orderId: data.orderId,
                    reason: lastPaymentFailure?.reason || 'cancelled',
                    ...(lastPaymentFailure?.paymentId
                      ? { providerPaymentId: lastPaymentFailure.paymentId }
                      : {}),
                  }),
                });
              } catch {
                // Keep UI responsive even if cleanup call fails
              } finally {
                setServerError(
                  lastPaymentFailure
                    ? `Payment failed: ${lastPaymentFailure.reason}. Your reserved items have been restored.`
                    : 'Payment was cancelled. Your reserved items have been restored.'
                );
                setSubmitting(false);
                focusErrorBanner();
              }
            },
          },
        };

        interface RazorpayInstance {
          open: () => void;
          on?: (
            event: string,
            cb: (resp: {
              error?: {
                description?: string;
                reason?: string;
                metadata?: { payment_id?: string };
              };
            }) => void
          ) => void;
        }
        const RazorpayConstructor = (
          window as unknown as { Razorpay?: new (opts: typeof options) => RazorpayInstance }
        ).Razorpay;

        if (!RazorpayConstructor) {
          await fetch('/api/payments/fail', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ orderId: data.orderId, reason: 'Razorpay SDK unavailable' }),
          }).catch(() => {});
          throw new Error('Unable to initialize payment gateway. Please try again.');
        }

        const rzp = new RazorpayConstructor(options);
        if (typeof rzp.on === 'function') {
          rzp.on('payment.failed', (failedResponse) => {
            const failureReason =
              failedResponse?.error?.description ||
              failedResponse?.error?.reason ||
              'Payment declined';
            lastPaymentFailure = {
              reason: failureReason,
              paymentId: failedResponse?.error?.metadata?.payment_id,
            };
          });
        }

        try {
          rzp.open();
        } catch (openError) {
          await fetch('/api/payments/fail', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ orderId: data.orderId, reason: 'Failed to open Razorpay modal' }),
          }).catch(() => {});
          throw openError;
        }
      }
    } catch (err: unknown) {
      setServerError(err instanceof Error ? err.message : 'An error occurred during checkout');
      setSubmitting(false);
      focusErrorBanner();
    }
  };

  if (!mounted) {
    return (
      <div
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8 animate-pulse"
        aria-busy="true"
        aria-label="Loading checkout"
      >
        <div className="h-9 w-64 bg-slate-200 rounded-md" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            <div className="h-64 bg-white border border-slate-200 rounded-lg" />
            <div className="h-80 bg-white border border-slate-200 rounded-lg" />
          </div>
          <div className="h-96 bg-white border border-slate-200 rounded-lg" />
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center space-y-4">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Your cart is empty</h1>
        <p className="text-sm text-slate-600">
          Please add paintings to your cart before proceeding to checkout.
        </p>
        <div>
          <Link href={PATHS.catalog()} className="btn-primary text-xs min-h-[44px] px-5">
            Browse Paintings
          </Link>
        </div>
      </div>
    );
  }

  const errorEntries = Object.entries(errors);
  const inputBaseClass =
    'w-full min-h-[44px] px-3.5 py-2 text-sm bg-white border rounded-md focus:border-blue-600 focus-ring text-slate-900 transition-colors';

  const renderOrderSummaryContent = () => (
    <>
      <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
        {items.map((i) => (
          <div key={i.id} className="flex justify-between text-xs text-slate-600 gap-3">
            <div className="min-w-0">
              <p className="font-medium text-slate-900 truncate">{i.title}</p>
              <p className="text-[11px] text-slate-500">
                {i.size} | {i.frame} (Qty: {i.quantity})
              </p>
            </div>
            <span className="font-semibold text-slate-900 shrink-0">
              {formatPrice(i.price * i.quantity)}
            </span>
          </div>
        ))}
      </div>

      <div className="border-t border-slate-200 pt-3">
        <CouponControl compact />
      </div>

      <div className="border-t border-slate-200 pt-3 space-y-2 text-xs">
        <div className="flex justify-between text-slate-600">
          <span>Subtotal</span>
          <span className="text-slate-900 font-medium lining-nums tabular-nums">{formatPrice(subtotal)}</span>
        </div>

        {coupon && (
          <div className="flex justify-between text-emerald-700 font-medium">
            <span>Discount ({coupon.code})</span>
            <span className="lining-nums tabular-nums">- {formatPrice(coupon.discountAmount)}</span>
          </div>
        )}

        <div className="flex justify-between text-slate-600">
          <span>Shipping</span>
          <span className="text-slate-900 font-medium lining-nums tabular-nums">
            {formatPrice(shippingFee)}
          </span>
        </div>

        {gstEnabled && (
          <div className="flex justify-between text-slate-500 text-[11px] lining-nums tabular-nums">
            <span>GST ({gstRatePercent}% included)</span>
            <span>{formatPrice(totals.tax)}</span>
          </div>
        )}

        <div className="border-t border-slate-200 pt-3 flex justify-between text-base font-bold text-slate-900">
          <span>Total</span>
          <span className="lining-nums tabular-nums">{formatPrice(total)}</span>
        </div>
      </div>
    </>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-6">
      {/* Checkout Title */}
      <div className="border-b border-slate-200 pb-4">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
          Checkout
        </h1>
      </div>

      {/* Collapsible Mobile Order Summary */}
      <div className="lg:hidden bg-white border border-slate-200 rounded-lg overflow-hidden">
        <button
          type="button"
          onClick={() => setMobileSummaryOpen((prev) => !prev)}
          aria-expanded={mobileSummaryOpen}
          aria-controls="mobile-order-summary-panel"
          className="w-full min-h-[52px] px-4 py-3 bg-slate-50 flex items-center justify-between text-xs font-semibold text-slate-900 focus-ring"
        >
          <span className="flex items-center gap-2">
            <ChevronDown
              className={`w-4 h-4 text-blue-600 transition-transform ${
                mobileSummaryOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
            <span>
              {mobileSummaryOpen ? 'Hide' : 'Show'} Order Summary ({totalItemCount}{' '}
              {totalItemCount === 1 ? 'item' : 'items'})
            </span>
          </span>
          <span className="text-base font-bold lining-nums tabular-nums">
            {formatPrice(total)}
          </span>
        </button>
        <div
          id="mobile-order-summary-panel"
          hidden={!mobileSummaryOpen}
          className="p-4 space-y-4 border-t border-slate-200"
        >
          {renderOrderSummaryContent()}
        </div>
      </div>

      {/* Account Requirement Banner */}
      {!session?.user && (
        <div className="p-4 sm:p-5 bg-blue-50 border border-blue-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-semibold text-sm text-slate-900">
                Sign in required to place an order
              </p>
              <p className="text-slate-600 mt-0.5 leading-relaxed">
                Sign in or create an account so you can track shipment updates and access your order history.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              href={PATHS.account.login('/checkout')}
              className="btn-primary text-xs min-h-[44px] px-4 font-semibold"
            >
              Sign In
            </Link>
            <Link
              href={`${PATHS.account.register}?callbackUrl=/checkout`}
              className="btn-secondary text-xs min-h-[44px] px-4"
            >
              Create Account
            </Link>
          </div>
        </div>
      )}

      {/* Accessible Error Summary Banner */}
      {(serverError || errorEntries.length > 0) && (
        <div
          ref={errorBannerRef}
          tabIndex={-1}
          role="alert"
          className="p-4 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 space-y-2 focus-ring"
        >
          <div className="flex items-center gap-2 font-semibold">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{serverError || 'Please fix the following errors before continuing:'}</span>
          </div>
          {errorEntries.length > 0 && (
            <ul className="list-disc list-inside space-y-1 pl-6">
              {errorEntries.map(([field, msg]) => (
                <li key={field}>
                  <a href={`#${field}`} className="underline hover:text-slate-900">
                    {FIELD_LABELS[field] || field}: {msg}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
          {/* Shipping & Payment Fields */}
          <div className="lg:col-span-2 space-y-6">
            {/* 1. Contact Information */}
            <section className="p-5 sm:p-6 bg-white border border-slate-200 rounded-lg space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                <h2 className="text-base font-semibold text-slate-900">
                  1. Contact Details
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="customerName" className="block text-xs font-medium text-slate-700">
                    Full Name <span aria-hidden="true">*</span>
                  </label>
                  <input
                    id="customerName"
                    name="customerName"
                    type="text"
                    required
                    autoComplete="name"
                    enterKeyHint="next"
                    value={formData.customerName}
                    onChange={(e) => updateField('customerName', e.target.value)}
                    aria-invalid={Boolean(errors.customerName)}
                    aria-describedby={errors.customerName ? 'customerName-error' : undefined}
                    className={`${inputBaseClass} ${
                      errors.customerName ? 'border-red-600' : 'border-slate-200'
                    }`}
                    placeholder="Recipient full name"
                  />
                  {errors.customerName && (
                    <p id="customerName-error" className="text-xs text-red-600">
                      {errors.customerName}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="customerPhone" className="block text-xs font-medium text-slate-700">
                    Mobile Phone (10 digits) <span aria-hidden="true">*</span>
                  </label>
                  <input
                    id="customerPhone"
                    name="customerPhone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    enterKeyHint="next"
                    required
                    maxLength={10}
                    value={formData.customerPhone}
                    onChange={(e) => updateField('customerPhone', e.target.value)}
                    aria-invalid={Boolean(errors.customerPhone)}
                    aria-describedby={errors.customerPhone ? 'customerPhone-error' : undefined}
                    className={`${inputBaseClass} ${
                      errors.customerPhone ? 'border-red-600' : 'border-slate-200'
                    }`}
                    placeholder="e.g. 9829012345"
                  />
                  {errors.customerPhone && (
                    <p id="customerPhone-error" className="text-xs text-red-600">
                      {errors.customerPhone}
                    </p>
                  )}
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <label htmlFor="customerEmail" className="block text-xs font-medium text-slate-700">
                    Email Address <span aria-hidden="true">*</span>
                  </label>
                  <input
                    id="customerEmail"
                    name="customerEmail"
                    type="email"
                    autoComplete="email"
                    spellCheck={false}
                    enterKeyHint="next"
                    required
                    value={formData.customerEmail}
                    onChange={(e) => updateField('customerEmail', e.target.value)}
                    aria-invalid={Boolean(errors.customerEmail)}
                    aria-describedby={errors.customerEmail ? 'customerEmail-error' : undefined}
                    className={`${inputBaseClass} ${
                      errors.customerEmail ? 'border-red-600' : 'border-slate-200'
                    }`}
                    placeholder="Order confirmation and tracking updates will be sent here"
                  />
                  {errors.customerEmail && (
                    <p id="customerEmail-error" className="text-xs text-red-600">
                      {errors.customerEmail}
                    </p>
                  )}
                </div>
              </div>
            </section>

            {/* 2. Shipping Address */}
            <section className="p-5 sm:p-6 bg-white border border-slate-200 rounded-lg space-y-4">
              <h2 className="text-base font-semibold text-slate-900 border-b border-slate-200 pb-3">
                2. Delivery Address
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2 space-y-1.5">
                  <label htmlFor="addressLine1" className="block text-xs font-medium text-slate-700">
                    House / Flat / Building Address <span aria-hidden="true">*</span>
                  </label>
                  <input
                    id="addressLine1"
                    name="addressLine1"
                    type="text"
                    required
                    autoComplete="address-line1"
                    enterKeyHint="next"
                    value={formData.addressLine1}
                    onChange={(e) => updateField('addressLine1', e.target.value)}
                    aria-invalid={Boolean(errors.addressLine1)}
                    aria-describedby={errors.addressLine1 ? 'addressLine1-error' : undefined}
                    className={`${inputBaseClass} ${
                      errors.addressLine1 ? 'border-red-600' : 'border-slate-200'
                    }`}
                    placeholder="Flat / House number, Building name, Street"
                  />
                  {errors.addressLine1 && (
                    <p id="addressLine1-error" className="text-xs text-red-600">
                      {errors.addressLine1}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="addressLine2" className="block text-xs font-medium text-slate-700">
                    Area / Locality (Optional)
                  </label>
                  <input
                    id="addressLine2"
                    name="addressLine2"
                    type="text"
                    autoComplete="address-line2"
                    enterKeyHint="next"
                    value={formData.addressLine2}
                    onChange={(e) => updateField('addressLine2', e.target.value)}
                    className={`${inputBaseClass} border-slate-200`}
                    placeholder="Locality or Sector"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="landmark" className="block text-xs font-medium text-slate-700">
                    Landmark (Optional)
                  </label>
                  <input
                    id="landmark"
                    name="landmark"
                    type="text"
                    enterKeyHint="next"
                    value={formData.landmark}
                    onChange={(e) => updateField('landmark', e.target.value)}
                    className={`${inputBaseClass} border-slate-200`}
                    placeholder="e.g. Near City Temple"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="city" className="block text-xs font-medium text-slate-700">
                    City <span aria-hidden="true">*</span>
                  </label>
                  <input
                    id="city"
                    name="city"
                    type="text"
                    required
                    autoComplete="address-level2"
                    enterKeyHint="next"
                    value={formData.city}
                    onChange={(e) => updateField('city', e.target.value)}
                    aria-invalid={Boolean(errors.city)}
                    aria-describedby={errors.city ? 'city-error' : undefined}
                    className={`${inputBaseClass} ${
                      errors.city ? 'border-red-600' : 'border-slate-200'
                    }`}
                  />
                  {errors.city && (
                    <p id="city-error" className="text-xs text-red-600">
                      {errors.city}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="state" className="block text-xs font-medium text-slate-700">
                    State <span aria-hidden="true">*</span>
                  </label>
                  <select
                    id="state"
                    name="state"
                    autoComplete="address-level1"
                    value={formData.state}
                    onChange={(e) => updateField('state', e.target.value)}
                    aria-invalid={Boolean(errors.state)}
                    aria-describedby={errors.state ? 'state-error' : undefined}
                    className={`${inputBaseClass} ${
                      errors.state ? 'border-red-600' : 'border-slate-200'
                    }`}
                  >
                    {INDIAN_STATES.map((state) => (
                      <option key={state} value={state}>
                        {state}
                      </option>
                    ))}
                  </select>
                  {errors.state && (
                    <p id="state-error" className="text-xs text-red-600">
                      {errors.state}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="postalCode" className="block text-xs font-medium text-slate-700">
                    Postal PIN Code (6 digits) <span aria-hidden="true">*</span>
                  </label>
                  <input
                    id="postalCode"
                    name="postalCode"
                    type="text"
                    inputMode="numeric"
                    autoComplete="postal-code"
                    enterKeyHint="next"
                    required
                    maxLength={6}
                    value={formData.postalCode}
                    onChange={(e) => updateField('postalCode', e.target.value)}
                    aria-invalid={Boolean(errors.postalCode)}
                    aria-describedby={errors.postalCode ? 'postalCode-error' : undefined}
                    className={`${inputBaseClass} ${
                      errors.postalCode ? 'border-red-600' : 'border-slate-200'
                    }`}
                    placeholder="e.g. 313301"
                  />
                  {errors.postalCode && (
                    <p id="postalCode-error" className="text-xs text-red-600">
                      {errors.postalCode}
                    </p>
                  )}
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <label htmlFor="orderNotes" className="block text-xs font-medium text-slate-700">
                    Delivery Notes (Optional)
                  </label>
                  <textarea
                    id="orderNotes"
                    name="orderNotes"
                    rows={2}
                    value={formData.orderNotes}
                    onChange={(e) => updateField('orderNotes', e.target.value)}
                    className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-md focus:border-blue-600 focus-ring text-slate-900"
                    placeholder="Any specific delivery instructions for the courier..."
                  />
                </div>
              </div>
            </section>

            {/* 3. Payment Method Selection */}
            <fieldset className="p-5 sm:p-6 bg-white border border-slate-200 rounded-lg space-y-4">
              <legend className="text-base font-semibold text-slate-900 px-1">
                3. Payment Method
              </legend>

              <div className="space-y-3">
                <label
                  htmlFor="payment-online"
                  className={`flex items-start gap-3.5 p-4 min-h-[60px] border rounded-lg cursor-pointer transition-colors ${
                    formData.paymentMethod === 'ONLINE'
                      ? 'border-blue-600 bg-blue-50'
                      : 'border-slate-200 bg-white hover:border-blue-400'
                  }`}
                >
                  <input
                    id="payment-online"
                    type="radio"
                    name="paymentMethod"
                    value="ONLINE"
                    checked={formData.paymentMethod === 'ONLINE'}
                    onChange={() => updateField('paymentMethod', 'ONLINE')}
                    className="mt-1 w-4 h-4 accent-blue-600 shrink-0"
                  />
                  <div className="flex-1">
                    <span className="flex flex-wrap items-center gap-2 font-semibold text-xs sm:text-sm text-slate-900">
                      <CreditCard className="w-4 h-4 text-blue-600" aria-hidden="true" />
                      <span>Online Payment (Razorpay)</span>
                      {paymentGatewayMode === 'razorpay_test' && (
                        <span className="px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide bg-blue-100 text-blue-800 border border-blue-200 rounded">
                          Test Mode
                        </span>
                      )}
                    </span>
                    <p className="text-xs text-slate-600 mt-1">
                      Pay via UPI (GPay, PhonePe, Paytm), Credit/Debit Card, or Netbanking.
                    </p>
                    {paymentGatewayMode === 'razorpay_test' && (
                      <div className="mt-2 p-2.5 bg-white border border-blue-200 rounded text-[11px] text-slate-700 space-y-1">
                        <p className="font-semibold text-blue-900">
                          Razorpay test gateway is active (no real money is charged).
                        </p>
                        <p>
                          UPI: <code className="font-mono text-slate-900">success@razorpay</code> | Netbanking: pick any bank for demo Success/Failure
                        </p>
                        <p>
                          Domestic Test Cards: Visa <code className="font-mono text-slate-900">4100 2800 0000 1007</code> | Mastercard <code className="font-mono text-slate-900">5555 5100 0008 1006</code> | RuPay <code className="font-mono text-slate-900">6527 6589 0000 1005</code> (any future expiry, CVV, and 4-6 digit OTP)
                        </p>
                      </div>
                    )}
                  </div>
                </label>

                {codEnabled && (
                  <label
                    htmlFor="payment-cod"
                    className={`flex items-start gap-3.5 p-4 min-h-[60px] border rounded-lg cursor-pointer transition-colors ${
                      formData.paymentMethod === 'COD'
                        ? 'border-blue-600 bg-blue-50'
                        : 'border-slate-200 bg-white hover:border-blue-400'
                    }`}
                  >
                    <input
                      id="payment-cod"
                      type="radio"
                      name="paymentMethod"
                      value="COD"
                      checked={formData.paymentMethod === 'COD'}
                      onChange={() => updateField('paymentMethod', 'COD')}
                      className="mt-1 w-4 h-4 accent-blue-600 shrink-0"
                    />
                    <div className="flex-1">
                      <span className="flex items-center gap-2 font-semibold text-xs sm:text-sm text-slate-900">
                        <Banknote className="w-4 h-4 text-slate-500" aria-hidden="true" />
                        <span>Cash on Delivery (COD)</span>
                      </span>
                      <p className="text-xs text-slate-600 mt-1">
                        Pay cash or UPI upon delivery at your doorstep.
                      </p>
                    </div>
                  </label>
                )}
              </div>
            </fieldset>
          </div>

          {/* Right Column: Sticky Order Summary (Desktop) & Place Order */}
          <aside className="lg:sticky lg:top-20 space-y-6">
            <div className="lg:p-6 lg:bg-white lg:border lg:border-slate-200 lg:rounded-lg space-y-4">
              <div className="hidden lg:block space-y-4">
                <h2 className="text-base font-semibold text-slate-900 border-b border-slate-200 pb-3 lining-nums">
                  Order Summary ({totalItemCount} {totalItemCount === 1 ? 'item' : 'items'})
                </h2>

                {renderOrderSummaryContent()}
              </div>

              {/* Submit CTA */}
              <button
                type="submit"
                disabled={submitting}
                className="w-full btn-primary min-h-[48px] text-sm py-3 flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <Lock className="w-4 h-4 text-blue-100" aria-hidden="true" />
                <span>
                  {submitting
                    ? 'Processing...'
                    : !session?.user
                    ? `Sign In to Order (${formatPrice(total)})`
                    : (codEnabled ? formData.paymentMethod : 'ONLINE') === 'ONLINE'
                    ? `Proceed to Payment: ${formatPrice(total)}`
                    : `Confirm COD Order: ${formatPrice(total)}`}
                </span>
              </button>
            </div>
          </aside>
        </div>
      </form>
    </div>
  );
}
