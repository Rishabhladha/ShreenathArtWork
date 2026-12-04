import { ImageResponse } from 'next/og';

export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

export default function AppleIcon() {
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
          border: '6px solid #2563EB',
          color: '#0F172A',
        }}
      >
        <span
          style={{
            fontSize: '76px',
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
            fontSize: '13px',
            fontFamily: 'sans-serif',
            color: '#475569',
            letterSpacing: '2px',
            marginTop: '4px',
          }}
        >
          ART WORKS
        </span>
      </div>
    ),
    { ...size }
  );
}
