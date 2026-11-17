import prisma from '@/lib/prisma';

export function getFinancialYear(date: Date = new Date()): string {
  const month = date.getMonth(); // 0 = Jan, 3 = April
  const fullYear = date.getFullYear();
  if (month >= 3) {
    // April to December
    return `${fullYear}-${String(fullYear + 1).slice(-2)}`;
  } else {
    // January to March
    return `${fullYear - 1}-${String(fullYear).slice(-2)}`;
  }
}

export function formatTaxInvoiceNumber(sequenceNumber: number, date: Date = new Date()): string {
  const fy = getFinancialYear(date);
  const nextSeq = String(sequenceNumber).padStart(4, '0');
  return `SAW/${fy}/${nextSeq}`;
}

export interface InvoicePayloadParams {
  sequenceNumber: number;
  order: {
    id: string;
    orderNumber: string;
    customerName: string;
    customerEmail?: string | null;
    customerPhone?: string | null;
    shippingAddress: {
      line1: string;
      line2?: string;
      city: string;
      state: string;
      pincode: string;
    };
    items: Array<{
      title: string;
      size: string;
      frame: string;
      quantity: number;
      unitPrice: number;
      hsnCode?: string;
    }>;
    subtotal: number;
    shippingFee: number;
    codFee: number;
    discount: number;
    total: number;
  };
  settings: {
    gstin?: string;
    legalEntityName?: string;
    studioAddress?: string;
    studioState?: string;
    gstRatePercent?: number;
    gstInclusive?: boolean;
  };
}

export function generateInvoicePayload(params: InvoicePayloadParams) {
  const { sequenceNumber, order, settings } = params;
  const fy = getFinancialYear();
  const invoiceNumber = formatTaxInvoiceNumber(sequenceNumber);
  const studioState = settings.studioState || 'Rajasthan';
  const isInterState =
    order.shippingAddress.state.trim().toLowerCase() !== studioState.trim().toLowerCase();

  return {
    invoiceNumber,
    financialYear: fy,
    legalEntityName: settings.legalEntityName || 'Shreenath Art Work',
    gstin: settings.gstin || '08AAAFS1234F1Z5',
    studioAddress: settings.studioAddress || 'Nathdwara, Rajasthan 313301',
    isInterState,
    amountInWords: numberToWordsINR(Math.round(order.total / 100)),
    lineItems: order.items.map((it) => ({
      title: it.title,
      size: it.size,
      frame: it.frame,
      quantity: it.quantity,
      unitPrice: it.unitPrice,
      hsnCode: it.hsnCode || '9701.10.00',
    })),
  };
}

export function numberToWordsINR(amountRupees: number): string {
  const a = [
    '',
    'One ',
    'Two ',
    'Three ',
    'Four ',
    'Five ',
    'Six ',
    'Seven ',
    'Eight ',
    'Nine ',
    'Ten ',
    'Eleven ',
    'Twelve ',
    'Thirteen ',
    'Fourteen ',
    'Fifteen ',
    'Sixteen ',
    'Seventeen ',
    'Eighteen ',
    'Nineteen ',
  ];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const n = ('000000000' + amountRupees).substr(-9).match(/^(\d{2})(\d{2})(\d{2})(\d{1})(\d{2})$/);
  if (!n) return '';
  let str = '';
  str += Number(n[1]) !== 0 ? (a[Number(n[1])] || b[Number(n[1][0])] + ' ' + a[Number(n[1][1])]) + 'Crore ' : '';
  str += Number(n[2]) !== 0 ? (a[Number(n[2])] || b[Number(n[2][0])] + ' ' + a[Number(n[2][1])]) + 'Lakh ' : '';
  str += Number(n[3]) !== 0 ? (a[Number(n[3])] || b[Number(n[3][0])] + ' ' + a[Number(n[3][1])]) + 'Thousand ' : '';
  str += Number(n[4]) !== 0 ? (a[Number(n[4])] || b[Number(n[4][0])] + ' ' + a[Number(n[4][1])]) + 'Hundred ' : '';
  str +=
    Number(n[5]) !== 0
      ? (str !== '' ? 'and ' : '') +
        (a[Number(n[5])] || b[Number(n[5][0])] + ' ' + a[Number(n[5][1])])
      : '';
  return str.trim() ? `Rupees ${str.trim()} Only` : 'Rupees Zero Only';
}

export async function generateTaxInvoiceForOrder(orderId: string) {
  // Check if invoice already exists
  const existing = await prisma.invoice.findFirst({
    where: { orderId },
  });
  if (existing) {
    return existing;
  }

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { items: { include: { variant: true, product: true } } },
  });

  if (!order) {
    throw new Error(`Order ${orderId} not found`);
  }

  const settings = await prisma.siteSettings.findFirst();
  const sellerGstin = settings?.gstin || '08AAAFS1234F1Z5';
  const studioState = settings?.studioState || 'Rajasthan';

  let shippingState = 'Rajasthan';
  try {
    const addr = JSON.parse(order.shippingAddress);
    if (addr.state) shippingState = addr.state;
  } catch {
    // fallback
  }

  const isRajasthanCustomer = shippingState.trim().toLowerCase() === studioState.trim().toLowerCase();
  const fy = getFinancialYear(order.createdAt);

  // Compute sequential invoice number inside transaction
  return await prisma.$transaction(async (tx) => {
    const currentFyCount = await tx.invoice.count({
      where: { financialYear: fy },
    });
    const nextSeq = String(currentFyCount + 1).padStart(4, '0');
    const invoiceNumber = `SAW/${fy}/${nextSeq}`;

    // HSN Summary
    const hsnSummaryMap: Record<
      string,
      { hsn: string; taxable: number; rate: number; cgst: number; sgst: number; igst: number; total: number }
    > = {};

    const gstRatePercent = settings?.gstRatePercent ?? 12;
    const gstInclusive = settings?.gstInclusive ?? true;

    for (const item of order.items) {
      const hsn = item.variant.hsnCode || '9701.10.00';
      const itemSubtotal = item.subtotal;
      let itemTaxable = itemSubtotal;
      let itemTax = 0;

      if (gstInclusive) {
        itemTaxable = Math.round(itemSubtotal / (1 + gstRatePercent / 100));
        itemTax = itemSubtotal - itemTaxable;
      } else {
        itemTax = Math.round((itemSubtotal * gstRatePercent) / 100);
      }

      if (!hsnSummaryMap[hsn]) {
        hsnSummaryMap[hsn] = {
          hsn,
          taxable: 0,
          rate: gstRatePercent,
          cgst: 0,
          sgst: 0,
          igst: 0,
          total: 0,
        };
      }

      hsnSummaryMap[hsn].taxable += itemTaxable;
      hsnSummaryMap[hsn].total += itemSubtotal;

      if (isRajasthanCustomer) {
        const half = Math.round(itemTax / 2);
        hsnSummaryMap[hsn].cgst += half;
        hsnSummaryMap[hsn].sgst += itemTax - half;
      } else {
        hsnSummaryMap[hsn].igst += itemTax;
      }
    }

    const taxableAmount = Object.values(hsnSummaryMap).reduce((sum, h) => sum + h.taxable, 0);
    const totalCgst = Object.values(hsnSummaryMap).reduce((sum, h) => sum + h.cgst, 0);
    const totalSgst = Object.values(hsnSummaryMap).reduce((sum, h) => sum + h.sgst, 0);
    const totalIgst = Object.values(hsnSummaryMap).reduce((sum, h) => sum + h.igst, 0);
    const totalTax = totalCgst + totalSgst + totalIgst;
    const amountInWords = numberToWordsINR(Math.round(order.total / 100));

    return await tx.invoice.create({
      data: {
        invoiceNumber,
        financialYear: fy,
        orderId: order.id,
        sellerGstin,
        buyerGstin: order.gstin || null,
        buyerBusinessName: order.businessName || null,
        hsnSummary: JSON.stringify(Object.values(hsnSummaryMap)),
        taxableAmount,
        cgst: totalCgst,
        sgst: totalSgst,
        igst: totalIgst,
        totalTax,
        totalAmount: order.total,
        amountInWords,
        isRajasthanCustomer,
      },
    });
  });
}
