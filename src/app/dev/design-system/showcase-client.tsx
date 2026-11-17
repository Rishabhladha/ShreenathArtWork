'use client';

import React, { useState } from 'react';
import {
  Button,
  Input,
  Select,
  Textarea,
  Checkbox,
  Radio,
  Switch,
  QuantityStepper,
  Badge,
  Card,
  Price,
  RatingStars,
  Tabs,
  Accordion,
  Breadcrumb,
  Pagination,
  Table,
  Modal,
  Drawer,
  ToastProvider,
  useToast,
  Skeleton,
  ProductCardSkeleton,
  EmptyState,
  ErrorState,
  ConfirmDialog,
  Stepper,
} from '@/components/ui';
import { Sparkles, ShoppingBag, Trash2, Search, Heart, Mail } from 'lucide-react';

export function DesignSystemShowcase() {
  return (
    <ToastProvider>
      <DesignSystemContent />
    </ToastProvider>
  );
}

function DesignSystemContent() {
  const toast = useToast();
  const [modalOpen, setModalOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [stepperIndex, setStepperIndex] = useState(1);
  const [qty, setQty] = useState(1);
  const [rating, setRating] = useState(4);
  const [switchChecked, setSwitchChecked] = useState(true);
  const [checkboxChecked, setCheckboxChecked] = useState(true);
  const [page, setPage] = useState(2);

  const colors = [
    { name: 'Ink', hex: '#1A1613', desc: 'Primary text, deep dark surfaces' },
    { name: 'Ivory', hex: '#FBF8F3', desc: 'Warm page background' },
    { name: 'Stone', hex: '#EDE6DA', desc: 'Cards, subtle panels, dividers' },
    { name: 'Sand', hex: '#D9CDB8', desc: 'Hairline borders, inputs' },
    { name: 'Gold', hex: '#B58A3C', desc: 'Accent, sanctum radiance, focus' },
    { name: 'Gold Deep', hex: '#8C6A2A', desc: 'Hover state for gold' },
    { name: 'Indigo', hex: '#1F2A4D', desc: 'Pichwai blue, secondary brand' },
    { name: 'Vermilion', hex: '#A63A2B', desc: 'Sale, discount badges, destructive' },
    { name: 'Sage', hex: '#4F6B57', desc: 'Success, in-stock confirmation' },
    { name: 'Amber', hex: '#B7791F', desc: 'Low-stock warnings, alerts' },
  ];

  const tableSampleData = [
    { id: '1', title: 'Shreenathji Kamal Talai Pichwai', sku: 'KT-3648-UF', price: '₹32,000', stock: 3, status: 'Active' },
    { id: '2', title: 'Annakoot Manorath Shringaar Painting', sku: 'AK-3040-TW', price: '₹34,000', stock: 1, status: 'Low Stock' },
    { id: '3', title: 'Classical Mukharvind Portrait', sku: 'MK-1824-TW', price: '₹17,500', stock: 0, status: 'Sold Out' },
  ];

  return (
    <div className="min-h-screen bg-[#FBF8F3] text-[#1A1613] p-6 sm:p-12 space-y-16 max-w-6xl mx-auto">
      {/* Title */}
      <header className="border-b border-[#D9CDB8] pb-6">
        <span className="text-xs font-mono font-semibold uppercase tracking-widest text-[#B58A3C]">
          Internal Specification Reference
        </span>
        <h1 className="font-serif text-3xl sm:text-5xl font-bold mt-1 text-[#1A1613]">
          Quiet Luxury Design System
        </h1>
        <p className="text-sm text-[#5C554C] mt-2 max-w-2xl leading-relaxed">
          Canonical token implementation for Shreenath Art Work. Handcrafted Nathdwara aesthetic where the artwork remains the hero and the interface quietly recedes.
        </p>
      </header>

      {/* 1. Color Palette Tokens */}
      <section className="space-y-6">
        <h2 className="font-serif text-2xl font-bold border-b border-[#D9CDB8] pb-2">
          1. Color Palette Tokens
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {colors.map((c) => (
            <div key={c.name} className="border border-[#D9CDB8] rounded-card overflow-hidden bg-white shadow-2xs">
              <div className="h-20 w-full" style={{ backgroundColor: c.hex }} />
              <div className="p-3 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-serif font-bold text-sm">{c.name}</span>
                  <span className="font-mono text-[10px] text-[#8A8175]">{c.hex}</span>
                </div>
                <p className="text-[11px] text-[#5C554C] leading-snug">{c.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 2. Typography Scale */}
      <section className="space-y-6">
        <h2 className="font-serif text-2xl font-bold border-b border-[#D9CDB8] pb-2">
          2. Typography Scale
        </h2>
        <div className="bg-white p-6 border border-[#D9CDB8] rounded-card space-y-4">
          <div className="border-b border-[#EDE6DA] pb-3">
            <span className="text-[10px] font-mono text-[#8A8175]">Display Serif 56px (Hero / Master Title)</span>
            <p className="font-serif text-4xl sm:text-5xl font-bold">Shreenathji Manorath Pichwai</p>
          </div>
          <div className="border-b border-[#EDE6DA] pb-3">
            <span className="text-[10px] font-mono text-[#8A8175]">Display Serif 32px (Section Headings)</span>
            <p className="font-serif text-2xl sm:text-3xl font-bold">Sacred Nathdwara Devotional Heritage</p>
          </div>
          <div className="border-b border-[#EDE6DA] pb-3">
            <span className="text-[10px] font-mono text-[#8A8175]">Display Serif 20px (Card Titles, Accordion Headers)</span>
            <p className="font-serif text-xl font-semibold">Kamal Talai Sanctum Composition</p>
          </div>
          <div>
            <span className="text-[10px] font-mono text-[#8A8175]">Body Inter 16px / 1.6 Line-Height (Never below 14px for reading)</span>
            <p className="text-base text-[#5C554C] leading-relaxed max-w-prose">
              Each painting is hand-executed with natural stone pigments, pure 24kt gold leaf, and framed in hand-planed seasoned teak wood in our Nathdwara workshop opposite the temple gate.
            </p>
          </div>
        </div>
      </section>

      {/* 3. Buttons & Interactive Primitives */}
      <section className="space-y-6">
        <h2 className="font-serif text-2xl font-bold border-b border-[#D9CDB8] pb-2">
          3. Button Hierarchy (2px Radius, 44px Min Touch)
        </h2>
        <div className="flex flex-wrap gap-4 items-center p-6 bg-white border border-[#D9CDB8] rounded-card">
          <Button variant="primary" icon={<ShoppingBag className="w-4 h-4" />}>
            Primary Action
          </Button>
          <Button variant="secondary">
            Secondary Action
          </Button>
          <Button variant="accent" icon={<Sparkles className="w-4 h-4" />}>
            Accent Gold
          </Button>
          <Button variant="destructive" icon={<Trash2 className="w-4 h-4" />}>
            Destructive
          </Button>
          <Button variant="ghost">
            Ghost
          </Button>
          <Button variant="primary" loading>
            Processing...
          </Button>
          <Button variant="primary" disabled>
            Disabled
          </Button>
        </div>
      </section>

      {/* 4. Form Controls */}
      <section className="space-y-6">
        <h2 className="font-serif text-2xl font-bold border-b border-[#D9CDB8] pb-2">
          4. Accessible Form Inputs
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 bg-white p-6 border border-[#D9CDB8] rounded-card">
          <Input
            label="Collector Full Name"
            placeholder="e.g. Anand Sharma"
            required
            helperText="As it should appear on the authenticity certificate."
          />
          <Input
            label="Delivery Pincode"
            placeholder="6-digit Indian PIN (e.g. 313301)"
            leftIcon={<Search className="w-4 h-4" />}
          />
          <Input
            label="Collector Email"
            defaultValue="invalid-email"
            error="Please enter a valid email address."
          />
          <Select
            label="Framing Material"
            options={[
              { value: 'teak', label: 'Seasoned Teak Wood (Recommended)' },
              { value: 'gold-leaf', label: '24kt Gold Leaf Border Frame' },
              { value: 'rolled', label: 'Canvas Roll (Unframed)' },
            ]}
          />
          <div className="sm:col-span-2">
            <Textarea
              label="Custom Commission Details"
              placeholder="Specify altar dimensions, temple utsav preferences, or gold detailing..."
              rows={3}
            />
          </div>
          <div className="space-y-3">
            <Checkbox
              label="Opt-in for insured wooden crate delivery updates"
              description="Real-time SMS & courier waybill tracking."
              checked={checkboxChecked}
              onChange={(e) => setCheckboxChecked(e.target.checked)}
            />
            <Radio
              name="sample-radio"
              label="Online Prepayment (UPI, Cards, Netbanking)"
              description="Safe, immediate reserve confirmation."
              checked={true}
              onChange={() => {}}
            />
          </div>
          <div className="space-y-4">
            <Switch
              label="Automatic Restock Notifications"
              description="Alert me via email when reserved pieces are available."
              checked={switchChecked}
              onChange={setSwitchChecked}
            />
            <div className="flex items-center gap-4">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#1A1613]">
                Quantity:
              </span>
              <QuantityStepper value={qty} min={1} max={5} onChange={setQty} />
            </div>
          </div>
        </div>
      </section>

      {/* 5. Commerce Components: Badges, Price, Rating */}
      <section className="space-y-6">
        <h2 className="font-serif text-2xl font-bold border-b border-[#D9CDB8] pb-2">
          5. Commerce Data Components
        </h2>
        <div className="p-6 bg-white border border-[#D9CDB8] rounded-card space-y-6">
          <div className="space-y-2">
            <span className="text-xs font-mono uppercase text-[#8A8175] block">Status Pills:</span>
            <div className="flex flex-wrap gap-2.5">
              <Badge variant="ink">Original Work</Badge>
              <Badge variant="gold">Gold Foil 24kt</Badge>
              <Badge variant="sage">In Stock (2 units)</Badge>
              <Badge variant="amber">Only 1 Left</Badge>
              <Badge variant="vermilion">Sold Out</Badge>
              <Badge variant="stone">Framed Canvas</Badge>
            </div>
          </div>

          <div className="space-y-2 border-t border-[#EDE6DA] pt-4">
            <span className="text-xs font-mono uppercase text-[#8A8175] block">Price Typography:</span>
            <div className="flex flex-wrap items-baseline gap-6">
              <Price salePrice={3200000} mrp={3800000} size="lg" prefix="From" />
              <Price salePrice={1800000} size="md" />
              <Price salePrice={6800000} mrp={8000000} size="xl" />
            </div>
          </div>

          <div className="space-y-2 border-t border-[#EDE6DA] pt-4">
            <span className="text-xs font-mono uppercase text-[#8A8175] block">Interactive Rating:</span>
            <RatingStars rating={rating} interactive onRatingChange={setRating} count={48} />
          </div>
        </div>
      </section>

      {/* 6. Checkout Stepper */}
      <section className="space-y-6">
        <h2 className="font-serif text-2xl font-bold border-b border-[#D9CDB8] pb-2">
          6. 3-Step Checkout Stepper
        </h2>
        <div className="p-6 bg-white border border-[#D9CDB8] rounded-card space-y-4">
          <Stepper
            activeStep={stepperIndex}
            onStepClick={setStepperIndex}
            steps={[
              { id: 1, title: 'Contact & Address', description: 'Collector delivery location' },
              { id: 2, title: 'Delivery & Payment', description: 'Insured transit & gateway' },
              { id: 3, title: 'Review & Confirm', description: 'GST invoice & order placed' },
            ]}
          />
        </div>
      </section>

      {/* 7. Modal, Drawer, Dialog & Toast Triggers */}
      <section className="space-y-6">
        <h2 className="font-serif text-2xl font-bold border-b border-[#D9CDB8] pb-2">
          7. Overlays, Modals, Drawers & Feedback Toasts
        </h2>
        <div className="flex flex-wrap gap-3.5 p-6 bg-white border border-[#D9CDB8] rounded-card">
          <Button variant="secondary" onClick={() => setModalOpen(true)}>
            Open Sample Modal
          </Button>
          <Button variant="secondary" onClick={() => setDrawerOpen(true)}>
            Open Cart Slide-Over Drawer
          </Button>
          <Button variant="destructive" onClick={() => setConfirmOpen(true)}>
            Open Confirm Dialog
          </Button>
          <Button
            variant="accent"
            onClick={() =>
              toast.success('Artwork added to cart', 'Your sacred Pichwai painting has been reserved for 15 minutes.')
            }
          >
            Trigger Success Toast
          </Button>
          <Button
            variant="destructive"
            onClick={() =>
              toast.error('Payment Signature Mismatch', 'Unable to verify HMAC signature. Your stock has been preserved.')
            }
          >
            Trigger Error Toast
          </Button>
        </div>

        {/* Modal Instance */}
        <Modal
          open={modalOpen}
          onOpenChange={setModalOpen}
          title="Artwork Authenticity Certificate"
          description="Every painting from Shreenath Art Work carries a signed certificate of Nathdwara provenance."
        >
          <div className="space-y-3 text-xs text-[#5C554C] leading-relaxed">
            <p>
              Signed by traditional temple lineage artists in Nathdwara, Rajasthan. Includes details on pigment origins, canvas priming, and frame seasoning.
            </p>
            <div className="pt-2 flex justify-end">
              <Button variant="primary" size="sm" onClick={() => setModalOpen(false)}>
                Acknowledge & Close
              </Button>
            </div>
          </div>
        </Modal>

        {/* Drawer Instance */}
        <Drawer
          open={drawerOpen}
          onOpenChange={setDrawerOpen}
          title="Your Sacred Collection (1)"
        >
          <div className="space-y-4">
            <div className="flex gap-3 p-3 bg-white border border-[#D9CDB8] rounded-gallery">
              <div className="w-16 h-20 bg-[#EDE6DA] rounded-gallery shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="font-serif font-bold text-sm truncate">Kamal Talai Pichwai</p>
                <p className="text-[11px] text-[#8A8175]">24 × 36 in • Teak Wood</p>
                <Price salePrice={3200000} size="sm" className="mt-1" />
              </div>
            </div>
            <Button variant="primary" className="w-full">
              Proceed to Secure Checkout
            </Button>
          </div>
        </Drawer>

        {/* Confirm Dialog Instance */}
        <ConfirmDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          itemName="Shreenathji Manorath Pichwai"
          actionType="delete"
          onConfirm={() => toast.info('Item Removed', 'The painting has been safely archived.')}
        />
      </section>

      {/* 8. Table & Empty States */}
      <section className="space-y-6">
        <h2 className="font-serif text-2xl font-bold border-b border-[#D9CDB8] pb-2">
          8. Tables, Skeletons & State Handling
        </h2>
        <Table
          data={tableSampleData}
          keyExtractor={(r) => r.id}
          columns={[
            { key: 'title', header: 'Artwork Title', sortable: true },
            { key: 'sku', header: 'SKU', sortable: true },
            { key: 'price', header: 'Price', align: 'right' },
            { key: 'stock', header: 'Available', align: 'center' },
            { key: 'status', header: 'Status' },
          ]}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4">
          <EmptyState
            title="Your Wishlist is Empty"
            description="Explore our sacred Pichwai collection and bookmark pieces for your temple or sanctum space."
            actionLabel="Explore Sacred Catalog"
            actionHref="/catalog"
          />
          <ErrorState
            title="Gateway Communication Glitch"
            message="We were unable to reach Razorpay verification servers. No amount was debited."
            onRetry={() => toast.info('Retrying connection...')}
          />
        </div>
      </section>

      {/* Footer */}
      <footer className="text-center text-xs text-[#8A8175] pt-12 border-t border-[#D9CDB8]">
        SHREENATH ART WORK • Opposite Temple Gate, Nathdwara, Rajasthan 313301
      </footer>
    </div>
  );
}
