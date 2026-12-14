import { ImageResponse } from 'next/og';
import { NextResponse } from 'next/server';

const ALLOWED_SIZES = new Set([192, 512]);

export async function GET(
  _req: Request,
  context: { params: Promise<{ size: string }> }
) {
  const { size } = await context.params;
  const dimension = Number.parseInt(size, 10);

  if (!Number.isInteger(dimension) || !ALLOWED_SIZES.has(dimension)) {
    return NextResponse.json({ error: 'Unsupported icon size' }, { status: 404 });
  }

  const borderWidth = Math.max(4, Math.round(dimension * 0.035));
  const titleSize = Math.round(dimension * 0.42);
  const subtitleSize = Math.round(dimension * 0.075);

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#FFFFFF',
          border: `${borderWidth}px solid #2563EB`,
          color: '#0F172A',
        }}
      >
        <span
          style={{
            fontSize: `${titleSize}px`,
            fontWeight: 700,
            fontFamily: 'sans-serif',
            letterSpacing: '-2px',
            color: '#2563EB',
          }}
        >
          KC
        </span>
        <span
          style={{
            fontSize: `${subtitleSize}px`,
            fontFamily: 'sans-serif',
            color: '#475569',
            letterSpacing: '2px',
            marginTop: '4px',
          }}
        >
          ART
        </span>
      </div>
    ),
    { width: dimension, height: dimension }
  );
}
