import { ImageResponse } from 'next/og';

export const size = { width: 32, height: 32 };
export const contentType = 'image/png';

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#231C10',
          border: '2px solid #C59B27',
          borderRadius: '6px',
          color: '#F8D98C',
          fontSize: '15px',
          fontWeight: 700,
          fontFamily: 'sans-serif',
          letterSpacing: '-0.5px',
        }}
      >
        KC
      </div>
    ),
    { ...size }
  );
}
