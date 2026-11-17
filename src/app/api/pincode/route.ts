import { NextRequest, NextResponse } from 'next/server';

interface PincodeZoneInfo {
  pincode: string;
  city?: string;
  state?: string;
  zone: 'LOCAL_RAJASTHAN' | 'METRO' | 'REST_OF_INDIA' | 'SPECIAL_DESTINATION';
  estimatedDaysMin: number;
  estimatedDaysMax: number;
  codAvailable: boolean;
  message: string;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const code = searchParams.get('code')?.replace(/\D/g, '') || '';

  if (code.length !== 6) {
    return NextResponse.json(
      { error: 'Please enter a valid 6-digit Indian PIN code' },
      { status: 400 }
    );
  }

  const prefix2 = parseInt(code.substring(0, 2), 10);
  const prefix3 = parseInt(code.substring(0, 3), 10);

  let zoneInfo: PincodeZoneInfo;

  if (prefix2 >= 30 && prefix2 <= 34) {
    // Rajasthan (Studio Region)
    const isUdaipurRegion = prefix3 === 313 || prefix3 === 314;
    zoneInfo = {
      pincode: code,
      state: 'Rajasthan',
      city: isUdaipurRegion ? 'Nathdwara / Udaipur Region' : 'Rajasthan',
      zone: 'LOCAL_RAJASTHAN',
      estimatedDaysMin: 1,
      estimatedDaysMax: 3,
      codAvailable: true,
      message: 'Fast Express Gallery Delivery (1-3 business days from Nathdwara). COD Available.',
    };
  } else if (
    prefix2 === 11 || // Delhi
    prefix2 === 40 || // Mumbai
    prefix2 === 56 || // Bengaluru
    prefix2 === 70 || // Kolkata
    prefix2 === 60 || // Chennai
    prefix2 === 50 || // Hyderabad
    prefix2 === 38 || // Ahmedabad
    prefix2 === 41    // Pune
  ) {
    // Metro Hubs
    zoneInfo = {
      pincode: code,
      zone: 'METRO',
      estimatedDaysMin: 3,
      estimatedDaysMax: 5,
      codAvailable: true,
      message: 'Insured Courier Delivery (3-5 business days). COD Available.',
    };
  } else if (
    (prefix2 >= 78 && prefix2 <= 79) || // Northeast
    prefix2 === 19 || // J&K
    prefix2 === 74 || // Andaman
    prefix2 === 68    // Lakshadweep / Island
  ) {
    // Special destinations / Remote
    zoneInfo = {
      pincode: code,
      zone: 'SPECIAL_DESTINATION',
      estimatedDaysMin: 6,
      estimatedDaysMax: 9,
      codAvailable: false,
      message: 'Special Archival Insured Freight (6-9 business days). Prepaid Online Only.',
    };
  } else {
    // Rest of India
    zoneInfo = {
      pincode: code,
      zone: 'REST_OF_INDIA',
      estimatedDaysMin: 4,
      estimatedDaysMax: 7,
      codAvailable: true,
      message: 'Archival Insured Transit (4-7 business days). COD Available.',
    };
  }

  // Calculate target delivery dates
  const today = new Date();
  const minDate = new Date(today);
  minDate.setDate(today.getDate() + zoneInfo.estimatedDaysMin + 2); // 2 days handling + transit

  const maxDate = new Date(today);
  maxDate.setDate(today.getDate() + zoneInfo.estimatedDaysMax + 2);

  const formattedMin = minDate.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
  const formattedMax = maxDate.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });

  return NextResponse.json({
    ...zoneInfo,
    estimatedDeliveryText: `Estimated delivery by ${formattedMin} – ${formattedMax}`,
  });
}
