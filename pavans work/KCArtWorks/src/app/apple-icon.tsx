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
          backgroundColor: '#FAF7EE',
          border: '6px solid #B8860B',
          color: '#231C10',
        }}
      >
        <span
          style={{
            fontSize: '76px',
            fontWeight: 700,
            fontFamily: 'serif',
            letterSpacing: '-2px',
            color: '#9E7205',
          }}
        >
          KC
        </span>
        <span
          style={{
            fontSize: '13px',
            fontFamily: 'sans-serif',
            color: '#4A3E2D',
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
