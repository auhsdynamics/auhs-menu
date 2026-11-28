import { useEffect, useState } from 'react';
import { qrDataUrl } from '../lib/qr';

export default function QrImg({ value, size = 256, color, className, alt = 'QR code' }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let alive = true;
    if (!value) return;
    qrDataUrl(value, { size: size * 2, color }).then((u) => alive && setSrc(u));
    return () => { alive = false; };
  }, [value, size, color]);
  if (!src) return <div className={className} style={{ width: size, height: size }} />;
  return <img src={src} alt={alt} width={size} height={size} className={className} />;
}
