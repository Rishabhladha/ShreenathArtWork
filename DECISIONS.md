# Shreenath Art Work — Configurable Business Decisions (`DECISIONS.md`)

This document records all business configuration parameters, policies, rates, and operational thresholds for Shreenath Art Work. 
In accordance with Ground Rule #7:
> *"Don't invent business decisions. Anything that depends on the client's business model goes in `DECISIONS.md` as a configurable setting with a sensible default. Don't block on it."*

Every decision listed below is implemented as a configurable database setting in `SiteSettings` (or respective domain models) with a production-ready default. Store owners and curators can adjust these settings directly from the Admin Portal without modifying code.

---

| # | Business Parameter | Default Setting | Configuration Scope & Fallback Logic | Rationale & Legal/Operational Impact |
| :-: | :--- | :--- | :--- | :--- |
| **1** | **Guest Checkout** | **Enabled (`true`)** | Toggle in `SiteSettings.allowGuestCheckout`. When enabled, buyers only provide Name, Email, and Phone. | Mandatory login drops conversion on high-value art by up to 40%. Buyers can optionally create an account post-purchase with 1 click. |
| **2** | **Mandatory Account Creation** | **Disabled (`false`)** | Toggle in `SiteSettings.requireAccountForCheckout`. | Can be enabled if the gallery shifts strictly to private collector memberships. |
| **3** | **Cash on Delivery (COD)** | **Enabled (`true`), Cap: ₹25,000** | Configurable cap in `SiteSettings.codMaxAmount` (₹25,000 / 2500000 paise). | High-value original paintings (₹30,000 to ₹1,00,000+) carry unacceptable return-to-origin (RTO) and transit damage risks under COD. Pieces above ₹25,000 require secure online prepayment. |
| **4** | **COD Handling Surcharge** | **₹0 (Free COD up to cap)** | `SiteSettings.codFee` (default 0 paise). | Can be set to nominal handling fee (e.g. ₹150) if courier charges extra for cash collection. |
| **5** | **Return Window** | **7 Days from Delivery** | `SiteSettings.returnWindowDays` (default: 7). | Standard Indian e-commerce return window for authentic handcrafted goods. Artwork must be in original condition with certificate intact. |
| **6** | **Custom Commissions Return Policy** | **Non-Returnable (`false`)** | Enforced at order item level. | Custom devotional paintings made to altar dimensions or personalized themes cannot be restocked or resold. |
| **7** | **Return Shipping Responsibility** | **Gallery Bears Cost for Transit Damage / Defect; Customer Bears Cost for Discretionary Returns** | `SiteSettings.returnShippingPolicy` | Gallery provides reverse pickup insured transit if damaged in transit; buyer pays transit insurance for change of mind. |
| **8** | **GST Tax Mode & Rate** | **Inclusive, 12% Standard Art Rate** | `SiteSettings.gstInclusive` (`true`), `SiteSettings.gstRatePercent` (12%). | Indian GST on hand-painted works of art (HSN Code 9701) is typically 12% (or 5% under specific handicraft notifications). Inclusive pricing prevents checkout friction. Must be validated by the client's Chartered Accountant. |
| **9** | **Primary HSN Code** | **`9701`** (Paintings, drawings and pastels executed entirely by hand) | Variant-level `hsnCode` defaulting to `9701.10.00`. | Official Indian GST classification for original hand-painted Pichwai and sanctum art. |
| **10** | **Tax Invoice Financial Year Series** | **`SAW/2026-27/XXXX`** | Auto-incrementing sequential invoice number reset each financial year (1 April – 31 March). | Mandatory compliance under GST Rules for sequential, immutable tax invoice issuance. |
| **11** | **Tax Split (State Boundaries)** | **Studio State: Rajasthan (State Code `08`)** | If customer delivery state is Rajasthan: **CGST 6% + SGST 6%**. If outside Rajasthan: **IGST 12%**. | Automatic tax engine determination based on shipping PIN/state. |
| **12** | **Stock Reservation Duration** | **15 Minutes** | `SiteSettings.stockReservationMinutes` (default: 15). | Protects one-of-a-kind original paintings while buyer completes UPI/Netbanking flow. Expired reservations auto-release back to available stock. |
| **13** | **Free Shipping Threshold** | **₹5,000 (500000 paise)** | `SiteSettings.freeShippingThreshold`. | Orders above ₹5,000 receive complimentary insured wooden crate delivery across India. |
| **14** | **Standard Shipping Charge** | **₹250 (25000 paise)** | `SiteSettings.standardShippingCharge`. | Applied to orders below free shipping threshold. |
| **15** | **Review Submissions** | **Restricted to Verified Buyers (`true`)** | `SiteSettings.verifiedReviewsOnly` (`true`). | Protects luxury gallery brand equity against spam and fabricated testimonials. Unverified visitors cannot post reviews. |
| **16** | **Sold-Out Works Visibility** | **Visible with "Sold Out / Notify Me" (`true`)** | `SiteSettings.showSoldOutProducts` (`true`). | In fine art, sold pieces build prestige, show artist demand, and generate custom commission inquiries. |
| **17** | **Back-in-Stock Notifications** | **Enabled (`true`)** | Auto-dispatches email alerts when variant stock increments from 0 to positive. | Converts high-intent collectors who missed the initial release. |
| **18** | **Courier Integrations** | **Manual AWB Input (Phase 1/2), Shiprocket API (Phase 3/P2)** | Manual courier name and tracking URL input by default. | Allows staff to immediately dispatch via local trusted art logistics partners (e.g. BlueDart Apex, DTDC Secure). |
| **19** | **Multi-Currency** | **INR Only (`₹`)** | Single currency `INR`. | All internal accounting, settlements, and gateway intents operate strictly in integer paise. |
| **20** | **SMS / WhatsApp Provider** | **Disabled by default; Email Primary via Gmail SMTP / Resend** | `SiteSettings.enableSmsNotifications` (`false`). | Can be connected to Twilio or Gupshup for automated WhatsApp tracking updates in P2. |
