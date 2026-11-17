# Shreenath Art Work — Phase 0: Production Readiness Audit Report

**Date:** 17 November 2026  
**Auditor:** Staff Full-Stack Engineer, E-Commerce Product Architect & Senior UI/UX Designer  
**Scope:** Complete Codebase, Architecture, Design System, Database, Payment Pipeline, and Storefront/Admin Workflows  
**Deliverable File:** `AUDIT.md` (Root Workspace)

---

## Executive Summary

Shreenath Art Work is an e-commerce platform dedicated to high-value, authentic Nathdwara devotional art (Pichwai paintings, Shreenathji sanctum portraits, miniature artworks, and custom temple commissions). 

The platform is built on Next.js 16 (App Router + Turbopack), Tailwind CSS, Prisma ORM with MongoDB Atlas, and NextAuth. While basic CRUD pages and initial unit tests exist (72 tests passing), the application is currently **not production-grade or launch-ready**. Critical commerce correctness flaws, architectural security vulnerabilities, broken user checkout paths, unhandled race conditions, and inconsistent visual styling prevent real patrons from placing high-value orders with confidence.

---

## 1. Run & Build Diagnostics

### 1.1 Package Installation & Dependencies
- `npm install` completed with 538 packages installed.
- **Vulnerabilities flagged:** 30 vulnerabilities (1 low, 8 moderate, 19 high, 2 critical) in third-party dependencies.
- **Eslint Warning:** ESLint 9.39.5 is deprecated and unpinned dependencies need consolidation.
- Missing dependencies for production features: `jspdf` / `@react-pdf/renderer` (or equivalent server-side PDF generator for GST Tax Invoices), QR code generation for UPI, and robust Redis/distributed rate limiting.

### 1.2 TypeScript Compilation (`npx tsc --noEmit`)
- **Status:** PASSED (0 type errors found on static compilation).

### 1.3 Linter Output (`npm run lint`)
- **Status:** **FAILED (Exit Code 1)**
- **Issues:** 9 errors, 78 warnings across 37 files.
- **Primary Violations:**
  - `@typescript-eslint/no-unused-vars` (76 occurrences) across admin components and routes.
  - `@typescript-eslint/no-explicit-any` (6 occurrences) in `src/app/(shop)/track-order/page.tsx` and `src/app/admin/audit-log/page.tsx`, directly violating Ground Rule #3 (*"no any casts hiding real type problems"*).
  - `react-hooks/exhaustive-deps` (2 occurrences) in `src/app/(shop)/checkout/page.tsx`.
  - `react-hooks/set-state-in-effect` and `react-hooks/purity` in `src/app/(shop)/checkout/page.tsx`.
  - `@next/next/no-html-link-for-pages` (1 occurrence) causing full-page reloads.

### 1.4 Production Build (`npm run build`)
- **Status:** PASSED on retry (Turbopack compiled 27 routes in 1.6s).
- **Security Advisory Warning:** Next.js 16.4.4 triggers an automated security advisory recommendation for `next upgrade --agent=security`.

### 1.5 Unit & Integration Test Suite (`npx vitest run`)
- **Status:** 12 test files passed (72 tests).
- **Audit Finding:** The existing tests test only isolated mock logic (e.g. testing `currentStock -= reservedQuantity` with local JavaScript variables rather than actual MongoDB atomic queries, or mock signatures). There are **no end-to-end integration tests** executing real MongoDB operations or concurrent stock decrements.
- When running `node scripts/e2e-all.mjs`, the script **immediately crashed with a fatal 401 error**:
  ```
  Error: Order creation failed: {"error":"Please sign in or create an account to place an order."}
  ```
  This confirmed that guest checkout was completely blocked in code.

---

## 2. Customer & Administrator Flow Walkthrough

Audited across three standard viewports: **Mobile (375px)**, **Tablet (768px)**, and **Desktop (1440px)**.

| Flow | Status | Mobile (375px) | Tablet (768px) | Desktop (1440px) | Critical Breakdown / Notes |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **1. Browse & Catalog** | Works but Poor | Filter drawer missing; basic pagination only | 2-column grid; missing facet counts | 3-column grid; missing dual-slider price bounds | Sorting by price pulls the *entire database* into server memory (`prisma.product.findMany`) and sorts in JS. Hover swap to 2nd image impossible because only 1 image is fetched. |
| **2. Global Search** | Works but Poor | Full-screen basic modal | Modal overlay | Header input box | No debounced autocomplete; no suggestions for categories or products; no recent search memory (localStorage); no typo tolerance. |
| **3. Product Detail (PDP)** | Works but Poor | Missing sticky mobile ATC bar; thumbnails jump | Sticky summary overlaps content | Layout rigid | No Pincode delivery estimator; no real delivery date calculation; no stock messaging for "Only X left"; no "Notify Me" restock modal; no zoom/lightbox for 3x inspection; no Q&A section; no frequently bought together. |
| **4. Variant Selection** | Works but Poor | Swatch icons missing | Dropdowns basic | Radio-like buttons | URL parameters (`?size=...&frame=...`) do not sync with selected variant. Invalid combinations are not disabled with informative tooltips. |
| **5. Cart Drawer & `/cart`** | Broken | Drawer opens but lacks revalidation | Table layout cramped | Sticky summary | Guest cart is purely in localStorage Zustand; no httpOnly cookie mapped to a server Cart session; no server-side revalidation of prices/stock on cart load; silent price discrepancies possible. |
| **6. Checkout (Guest & Auth)** | **BROKEN** | Form too long; 1 step | Unorganized form | Split column | **Guest checkout is completely blocked** (`401 Please sign in`). Violates core luxury e-commerce requirements. No 3-step accordion; no saved address selection; no GST invoice fields; no idempotency key generated or passed. |
| **7. Payment & Verification** | **BROKEN** | Modal opens simulator | Modal opens simulator | Modal opens simulator | Double-clicking causes multiple orders. Stock is decremented *before* payment; if user drops out of Razorpay, stock is leaked permanently. No reconciliation cron for dropped webhooks; webhook has no idempotency event-ID store. |
| **8. Confirmation & Tracking** | Works but Poor | Timeline static | Timeline static | Timeline static | Order confirmed page lacks guest token access. Invoice is just a browser `window.print()` of the page with fake GSTIN (`08AAAFS1234F1Z5`). No PDF download. |
| **9. Customer Account** | Works but Poor | Tabbed profile | Tabbed profile | Tabbed profile | Missing `/account/addresses` (CRUD addresses), `/account/saved`, `/account/reviews`, `/account/returns`, and DPDP data export/deletion. |
| **10. Return / Refund Request**| **BROKEN** | No UI exists | No UI exists | No UI exists | No return request flow in customer account; no return queue or status machine in admin; refunds trigger no automated credit notes. |
| **11. Admin: Product Creation**| Works but Poor | Unusable on mobile | Cramped | Form with tabs | No `costPrice` field on variants (making real profit computation impossible); no low stock threshold; no HSN code; no drag-and-drop image reordering. |
| **12. Admin: Orders & State** | Works but Poor | Overflowing table | Horizontal scroll | Table with manage link | No state machine guard: status can be updated arbitrarily without validating transitions. Cancelling a paid order does not enforce refund handling. |
| **13. Admin: Stock Adjustment**| Works but Poor | Basic inline edit | Basic inline edit | Basic inline edit | Only edits `stock`; does not support `reserved` vs `available`; no inventory movement history log table; no CSV bulk update with dry-run. |
| **14. Admin: RBAC & Auth** | **BROKEN** | No visual distinction | No visual distinction | No visual distinction | Staff can update gallery settings because `/api/admin/settings` only checks `requireAdminSession()` instead of `requireOwnerSession()`. |

---

## 3. Page-by-Page Diagnostic Rating

### Storefront Pages

#### Home Page (`/`) — **Rating: Works but Poor**
- **Layout & Spacing:** Hero uses a split grid rather than a luxury full-bleed gallery showcase with priority LCP loading. Spacing is inconsistent (mix of Tailwind 16, 20, 24).
- **Typography:** Uses serif headings, but body font scaling drops below 14px in metadata badges.
- **Images:** Hero image is static; no 4-slide carousel with 6s autoplay; artwork uses `object-cover` which crops sacred borders.
- **Empty/Loading/Error States:** Sections with empty data (e.g. categories) render blank blocks rather than gracefully collapsing.
- **Accessibility:** Missing aria-labels on navigation icons; contrast ratios on light sand badges fail WCAG AA.

#### Catalog Page (`/catalog`) — **Rating: Works but Poor**
- **Layout & Spacing:** Filter sidebar lacks collapsible mobile bottom sheet; sticky sidebar jumps on scroll.
- **Performance:** Major backend defect: sorting by price executes an unbounded query loading all database records into server memory.
- **Features Missing:** Facet counts, dual-slider price range, orientation filter, frame swatch filter, Quick View modal, hover image swap.

#### Product Detail Page (`/product/[slug]`) — **Rating: Works but Poor**
- **Layout & Spacing:** Main gallery and info panel are cramped. Gallery lacks high-resolution pinch/scroll zoom up to 3x.
- **Functionality Missing:** Pincode serviceability & delivery date estimation, variant URL synchronization, restock notification subscription, Q&A section, recently viewed rail, frequently bought together rail.
- **Sticky Actions:** No bottom bar on mobile when Add to Cart scrolls out of viewport.

#### Cart Drawer & Page (`/cart`) — **Rating: Broken**
- **Cart Storage:** Client-only Zustand with localStorage. Guest users clearing browser cache lose items. No httpOnly cookie session synchronization.
- **Revalidation Defect:** No server-side revalidation of prices or stock on cart drawer open. If an admin changes a price or an item sells out, cart silently proceeds with stale values.
- **Missing Features:** Free shipping progress bar calculation ("Add ₹X more for free shipping"); "Save for later" section.

#### Checkout Page (`/checkout`) — **Rating: Broken**
- **Blocker:** Mandatory login is enforced; guest buyers cannot purchase.
- **Architecture:** Monolithic single form instead of 3 collapsible steps (1. Contact & Address, 2. Delivery & Payment, 3. Review).
- **Integrity:** No client-generated idempotency key; double-clicks trigger duplicate `Order` documents. No GSTIN input field for B2B tax invoices.

#### Order Confirmation (`/checkout/order-confirmed`) & Tracking (`/track-order`) — **Rating: Works but Poor**
- **Invoice:** Invoice is a styled `div` rendered with `window.print()`. Displays a fake hardcoded GSTIN (`08AAAFS1234F1Z5`). No downloadable PDF, no HSN breakdown, no CGST/SGST/IGST tax split.
- **Guest Access:** Order confirmed page cannot be safely bookmarked or revisited by guests via signed cryptographic tokens.

#### Custom Commission (`/custom-order`) — **Rating: Works but Poor**
- Single-page plain form. Lacks multi-step consultation wizard, deity/theme selector, multiple image uploads (max 5, 10MB each), and quote approval/advance payment flow.

---

### Admin Portal Pages

#### Admin Dashboard (`/admin`) — **Rating: Works but Poor**
- **Visual Feel:** Uses generic cards reminiscent of SaaS dashboards rather than luxury gallery management.
- **Metrics Defect:** Shows all-time revenue and daily totals, but lacks real profit metrics (no variant `costPrice` exists).
- **Navigation:** Lacks top global search bar (orders by number/phone/email, products by SKU/title, customers).

#### Admin Products (`/admin/products`, `/new`, `/[id]`) — **Rating: Works but Poor**
- **Unbounded Query:** `GET /api/admin/products` fetches all products without `limit` or `page` pagination.
- **Variant Schema Deficiencies:** Missing `costPrice`, `lowStockThreshold`, `weight`, `hsnCode`, `dimensions`.
- **Media Upload:** Multi-upload lacks drag-and-drop reordering; no alt text per image editor; no bulk CSV/Excel import with dry-run error reports.

#### Admin Orders (`/admin/orders`, `/[id]`) — **Rating: Works but Poor**
- **State Machine Violation:** Any status can be set directly from the admin UI without validation against an authorized state graph (e.g. `DELIVERED` can be flipped back to `PLACED`).
- **Cancellation Risk:** Cancelling a paid order does not require or guide refund processing.
- **Shipping Integration:** No courier selection, AWB assignment tracking, or packing slip generation.

#### Admin Returns & Refunds (`/admin/returns`) — **Rating: BROKEN (Missing)**
- Route and interface do not exist. Return requests cannot be reviewed, approved, marked picked up, or refunded.

#### Admin Payments & Reconciliation (`/admin/payments`) — **Rating: Works but Poor**
- Shows a flat log of payments. No reconciliation dashboard between Razorpay gateway records and internal database orders. No webhook health monitoring.

#### Admin Settings (`/admin/settings`) — **Rating: Broken (Security)**
- **RBAC Flaw:** Endpoint `/api/admin/settings` allows `STAFF` users to edit core gallery settings, store email, and payment configuration. Only `OWNER` should have permission.
- **Hardcoded Decisions:** Policies (returns, shipping, tax rates) are partially hardcoded in strings.

---

## 4. In-Depth Code & Architecture Audit

### 4.1 Authentication, RBAC & API Route Protection
1. **Missing Edge Middleware:** There is no `src/middleware.ts` file in the project. All route protections rely solely on individual page components or API handlers calling `requireAdminSession()`.
2. **Staff Privilege Escalation:** `requireAdminSession()` returns true for both `Role.OWNER` and `Role.STAFF`. Endpoints such as `PUT /api/admin/settings` do not call `requireOwnerSession()`, allowing staff members to change business bank details, payment modes, and store settings.
3. **IDOR Vulnerability:** In order status updates and tracking endpoints, customer order details can be accessed if an attacker guesses an order number unless email/phone verification strictly matches.

### 4.2 Stock Reservation & Concurrency Race Conditions
1. **Immediate Decrement Without Reservation:** In `src/app/api/payments/create-order/route.ts`, stock is decremented immediately upon opening the checkout (`stock: { decrement: totalQty }`). If a buyer initiates checkout and closes their browser, the stock is permanently lost from the catalog unless the client manually posts to `/api/payments/fail`.
2. **No `StockReservation` Model:** The database schema has no concept of temporary reservation with a 15-minute expiration timestamp. Two concurrent buyers can race during checkout.
3. **No Available vs Reserved Stock:** `ProductVariant` only has a single `stock` field. It needs `stock` and `reserved`, where `available = stock - reserved`.

### 4.3 Payment & Webhook Idempotency
1. **Missing Webhook Event Store:** In `src/app/api/payments/webhook/route.ts`, webhook payloads from Razorpay are verified using HMAC, but the event ID (`event.id`) is **never stored or checked for replay**. Duplicate webhook deliveries re-execute transaction updates.
2. **Disjointed Verification & Webhook Handlers:** Verification (`/api/payments/verify`) and Webhook (`/api/payments/webhook`) execute separate inline database logic instead of calling a single atomic `markOrderPaid(orderId)` function.
3. **Missing Reconciliation Worker:** If a patron completes payment in Razorpay but closes the window before `/api/payments/verify` finishes, and if the webhook fails due to a network glitch, the order remains stuck in `CREATED`/`PLACED` forever with no automated recovery cron.

### 4.4 Tax Calculations & GST Invoicing
1. **Mathematically Incorrect GST Calculation:** In `src/lib/money.ts`:
   ```ts
   const tax = params.gstEnabled
     ? Math.round((discountedSubtotal * params.gstRatePercent) / 100)
     : 0;
   const total = discountedSubtotal + shippingFee;
   ```
   Tax is calculated using an exclusive formula (`subtotal * 12%`) but is **not added to the total**. Meanwhile, the invoice claims prices are inclusive of GST. For inclusive GST, base taxable value is `Total / (1 + Rate)`, and tax is `Total - Base`. The math is contradictory.
2. **Fake GSTIN & Missing Invoice Numbering:** Invoices currently display `GSTIN: 08AAAFS1234F1Z5`. There is no sequential financial year invoice series (e.g. `SAW/2026-27/0042`), no state code comparison for IGST vs CGST+SGST, and no HSN codes per artwork category.

### 4.5 Secrets in Source Code
- **Hardcoded Gmail Credentials in Fallback:** In `src/lib/email/index.ts`:
  ```ts
  const SMTP_USER = process.env.SMTP_USER || 'ribush.tech@gmail.com';
  const SMTP_PASS = (process.env.SMTP_PASS || 'sdyw dmca nobx zndu').replace(/\s+/g, '');
  ```
  App passwords and personal emails are committed in plaintext as fallback strings. This is a severe credential leak. All credentials must strictly require environment variables with graceful disabled states when unconfigured.

### 4.6 Missing Database Indexes & Unbounded Queries
1. **Unbounded Queries:**
   - `src/app/api/admin/products/route.ts` runs `prisma.product.findMany()` with no `take` or `skip`.
   - `src/app/admin/payments/page.tsx` runs `prisma.payment.findMany()` with no limit.
   - `src/app/admin/audit-log/page.tsx` runs `prisma.auditLog.findMany()` unbounded.
2. **Missing Indexes in Prisma Schema:**
   - `Product`: missing composite index on `[status, categoryId, createdAt]`.
   - `Order`: missing index on `[userId, createdAt]`.
   - `ProductVariant`: missing compound unique constraint on `[productId, size, frame]`.
   - Missing models: `StockReservation`, `Invoice`, `CreditNote`, `Return`, `WebhookEvent`, `ProductQuestion`.

---

## 5. Master Prompt Gap Analysis

| Requirement Category | Master Prompt Specification | Current Implementation | Status |
| :--- | :--- | :--- | :---: |
| **Ground Rules** | No fake data (e.g. 52% margin), no placeholders, backend correctness first | Fake GSTIN in orders; in-memory mock tests; hardcoded credentials | **Partial** |
| **Phase 1: Design System** | Quiet luxury gallery, ink/ivory/stone/sand/gold tokens, Cormorant + Inter, 4px grid, unified components | Ad-hoc tokens (`--bg-ivory: #FAF7EE`, etc.); inconsistent radius; admin sidebar is cream instead of dark ink | **Partial** |
| **Storefront: Shell** | Mega menu, debounced autocomplete search, recent searches, admin announcement bar, sticky ivory header | Basic static links; simple search redirect; no autocomplete; hardcoded header nav | **Partial** |
| **Storefront: Home** | 12 structured reorderable sections, full-bleed hero slider, bestsellers, custom commission band, craft story | 5 hardcoded static sections; static hero image; no dynamic bestsellers | **Partial** |
| **Storefront: Catalog** | Sticky sidebar, dual-slider price, URL source of truth, hover image swap, Quick View modal, 24/page | 9/page; unbounded sort query; no Quick View; no hover image swap | **Partial** |
| **Storefront: PDP** | 3x zoom lightbox, pincode delivery estimate, variant URL sync, stock messaging, Q&A, reviews + photos | Basic gallery; no zoom; no pincode check; no variant URL sync; no Q&A | **Partial** |
| **Storefront: Cart** | Cookie-backed guest cart, server revalidation, free-shipping bar, save for later, coupon engine | LocalStorage Zustand only; no server revalidation; no save for later | **Partial** |
| **Storefront: Checkout**| 3 collapsible steps, guest checkout default, atomic stock reservation, idempotency key, double-click safe | Monolithic 1-step form; **guest checkout blocked (401)**; no idempotency key; race conditions | **BROKEN** |
| **Storefront: Account** | Profile CRUD, Address book CRUD, Orders + Invoice PDF, Wishlist, Returns, DPDP delete account | Profile & Orders view only; no address book management; no return flow; no DPDP deletion | **Partial** |
| **Admin: Core** | Dark ink sidebar (240px), top global search, notifications bell, audit log, strict RBAC | Light sidebar; no top search bar; staff can edit settings; no notifications bell | **Partial** |
| **Admin: Catalog** | Variants matrix with costPrice, stock, dimensions, HSN; CSV import with dry run; drag-reorder images | No costPrice; no HSN; no low-stock threshold; no CSV import; no drag reorder | **Partial** |
| **Admin: Orders** | State machine enforcement, packing slips, refund handling on cancel, courier AWB assignment | Unrestricted status jumping; no packing slip; no refund guidance on cancellation | **Partial** |
| **Admin: Returns** | Full return queue: REQUESTED → RECEIVED → REFUNDED/REPLACED; Razorpay refund API integration | Completely missing | **MISSING** |
| **Admin: Inventory** | Variant table with stock, reserved, available; reason log; low stock alert; bulk update dry run | Basic inline stock editor; no reserved field; no movement history log | **Partial** |
| **Admin: Payments** | Reconciliation dashboard, failed/abandoned view, webhook health, gateway toggles | Flat log of payments; no reconciliation view | **Partial** |
| **Admin: Content CMS** | Homepage section reorder, promo banners, announcement bar, navigation menus, static pages | Basic settings text fields only | **Partial** |
| **Backend Correctness** | Order state machine module, atomic reservation (15m expiry), idempotent webhook + markOrderPaid | Inline state mutations; no reservation expiry; no webhook idempotency store | **BROKEN** |
| **Taxation & Invoices** | Sequential GST tax invoice PDFs, CGST/SGST vs IGST, HSN codes, credit notes for refunds | `window.print()` only with fake GSTIN; mathematically broken tax calculation | **BROKEN** |
| **Security & Ops** | CSP/HSTS headers, Edge middleware, rate limiting (login/checkout/search), signed uploads, health API | No middleware.ts; in-memory rate limiting; hardcoded SMTP passwords | **BROKEN** |

---

## 6. Prioritised Fix List (Root Cause & Action Plan)

### Priority P0: Launch Blockers & Commerce Correctness

1. **Guest Checkout Blocked (Conversion Killer)**
   - **Root Cause:** Hardcoded authentication check in `src/app/api/payments/create-order/route.ts` (`if (!session?.user?.id) return 401`) and `src/app/(shop)/checkout/page.tsx`.
   - **Fix:** Implement configurable `requireAccountForCheckout` setting (default `false`). Allow guest checkout with email and phone; provide post-checkout account creation prompt.
2. **Stock Leakage & Oversell Concurrency Race**
   - **Root Cause:** Immediate stock decrement upon checkout initialization rather than atomic two-phase reservation with expiration.
   - **Fix:** Add `StockReservation` model and `reserved` field on `ProductVariant`. Atomic conditional reservation (`stock - reserved >= requestedQty`) with a 15-minute TTL background release worker.
3. **Webhook & Verification Idempotency Failure**
   - **Root Cause:** No `WebhookEvent` model storing processed event IDs; separate unsynchronized logic in `/verify` and `/webhook`.
   - **Fix:** Create `WebhookEvent` table with unique `eventId`. Unify payment completion into a single idempotent `markOrderPaid(orderId, paymentData)` function.
4. **Incorrect GST Math & Fake Tax Invoices**
   - **Root Cause:** Inconsistent tax formula in `src/lib/money.ts`; hardcoded dummy GSTIN string in order detail page; no sequential invoice numbering engine.
   - **Fix:** Correct GST tax formula for inclusive/exclusive pricing; create `Invoice` model with financial-year sequential numbering (`SAW/2026-27/XXXX`); split CGST+SGST for intra-state (Rajasthan) vs IGST for inter-state; implement PDF invoice generation.
5. **Hardcoded SMTP Credentials in Source Code**
   - **Root Cause:** Default credentials `ribush.tech@gmail.com` and app password committed directly in `src/lib/email/index.ts`.
   - **Fix:** Remove hardcoded credentials immediately. Read strictly from environment variables; gracefully fallback to mock logger in development if unset.
6. **Admin RBAC Flaws & Privilege Escalation**
   - **Root Cause:** `/api/admin/settings` uses `requireAdminSession()` which grants `STAFF` full write access to core store settings.
   - **Fix:** Enforce `requireOwnerSession()` on all sensitive configuration routes (settings, payment config, staff management, price/cost changes).
7. **Missing Edge Security Middleware & Security Headers**
   - **Root Cause:** Absence of `src/middleware.ts`.
   - **Fix:** Create `src/middleware.ts` with route guards and strict security headers (CSP, HSTS, X-Frame-Options, Referrer-Policy, Permissions-Policy).
8. **Unbounded Database Queries (Memory Exhaustion Risk)**
   - **Root Cause:** Missing `take`/`skip` in admin products, audit logs, and catalog price sorting.
   - **Fix:** Enforce pagination (`page`, `pageSize <= 100`) on all API endpoints and server queries.

---

### Priority P1: Complete Professional Commercial Experience

1. **Quiet Luxury Design System Standardization**
   - **Root Cause:** Disjointed CSS variables and Tailwind classes across storefront and admin; admin sidebar is light cream instead of luxury dark ink (`#1A1613`).
   - **Fix:** Implement standardized design tokens (ink, ivory, stone, sand, gold, gold-deep, indigo, vermilion, sage, amber) and unified UI component library.
2. **Global Shell & Search Autocomplete**
   - **Root Cause:** Basic header with hardcoded category links and simple search redirect.
   - **Fix:** Build interactive mega-menu, debounced (250ms) search modal with product thumbnail suggestions, recent searches (localStorage), and popular queries.
3. **PDP Enhancements (Pincode & Lightbox)**
   - **Root Cause:** Missing delivery estimate calculation, image zoom, and variant URL sync.
   - **Fix:** Implement 6-digit pincode validation with transit ETA by zone, 3x high-res image lightbox, URL sync (`?size=...&frame=...`), and "Notify Me" restock modal.
4. **Returns, Replacements & Credit Notes**
   - **Root Cause:** Complete absence of returns model, customer return request UI, and admin return processing queue.
   - **Fix:** Create `Return` and `CreditNote` schema models; add customer return request form and admin return management queue with Razorpay refund API integration.
5. **Variant Matrix & Cost Price for Real Profit**
   - **Root Cause:** `ProductVariant` lacks `costPrice`, `lowStockThreshold`, `weight`, and `hsnCode`.
   - **Fix:** Update Prisma schema; update Admin Product Form with variant matrix generator and real profit analytics.
6. **Customer Account Completion**
   - **Root Cause:** Incomplete `/account/*` section missing Address Book, Saved Items, My Reviews, and DPDP account deletion.
   - **Fix:** Build `/account/addresses` CRUD, `/account/saved`, `/account/reviews`, and self-service profile deletion.

---

### Priority P2: Automation & Advanced Storefront Controls

1. **Reconciliation Cron Worker**
   - Scheduled endpoint (every 10 minutes) querying Razorpay status for pending orders and auto-recovering confirmations.
2. **Admin No-Code Storefront Content CMS**
   - Homepage section reordering, promo banner scheduling, and announcement bar rotation.
3. **Cart Abandonment Recovery & Automated Restock Notifications**
   - Automated notification triggers when inventory is replenished from 0 to positive stock.
4. **Export Reports for CA (GST Summary by HSN)**
   - CSV and PDF export of quarterly GST filings and inventory valuations.

---

### Priority P3: Future Optimizations

1. Multi-language support (Hindi & Gujarati for regional collectors).
2. Augmented reality (AR) / room-wall scale preview for high-value framed paintings.
3. Customer loyalty points and patron referral program.

---

## 7. Next Steps & Transition to Phase 1

With Phase 0 complete and all architectural vulnerabilities and specification gaps documented:
1. Proceed directly to **Phase 1: Design System** to establish the Quiet Luxury design tokens, CSS variables, typography scale, and reusable UI components.
2. Create `DECISIONS.md` to catalog all configurable business settings and defaults.
3. Advance systematically phase by phase through commerce hardening, backend state machines, and end-to-end testing.
