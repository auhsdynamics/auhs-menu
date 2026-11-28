import QRCode from 'qrcode';

export const qrDataUrl = (text, { size = 512, color = '#0c1f1e', margin = 1 } = {}) =>
  QRCode.toDataURL(text, {
    width: size,
    margin,
    color: { dark: color, light: '#ffffff' },
    errorCorrectionLevel: 'M',
  });

function loadImg(src) {
  return new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = src;
  });
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Draws a printable table-tent style card (PNG data URL)
export async function makeQrCard({ url, title, badge, color = '#e4572e', caption = 'Scan to see our menu', logo }) {
  const W = 900, H = 1200;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const x = c.getContext('2d');

  x.fillStyle = color;
  x.fillRect(0, 0, W, H);

  x.fillStyle = '#ffffff';
  rr(x, 60, 60, W - 120, H - 120, 44);
  x.fill();

  let top = 170;
  if (logo) {
    try {
      const li = await loadImg(logo);
      const s = 120;
      x.save();
      rr(x, W / 2 - s / 2, 110, s, s, 28);
      x.clip();
      x.drawImage(li, W / 2 - s / 2, 110, s, s);
      x.restore();
      top = 290;
    } catch {
      /* ignore bad logo */
    }
  }

  x.textAlign = 'center';
  x.fillStyle = '#0c1f1e';
  x.font = '800 62px "Bricolage Grotesque", "Instrument Sans", sans-serif';
  const name = title.length > 22 ? title.slice(0, 21) + '…' : title;
  x.fillText(name, W / 2, top + 40);

  if (badge) {
    x.font = '700 40px "Instrument Sans", sans-serif';
    const tw = x.measureText(badge).width + 64;
    x.fillStyle = color;
    rr(x, W / 2 - tw / 2, top + 75, tw, 70, 35);
    x.fill();
    x.fillStyle = '#fff';
    x.fillText(badge, W / 2, top + 125);
  }

  const qr = await loadImg(await qrDataUrl(url, { size: 640, margin: 0 }));
  const qy = top + (badge ? 190 : 120);
  const qs = Math.min(620, H - 60 - qy - 170);
  x.drawImage(qr, W / 2 - qs / 2, qy, qs, qs);

  x.fillStyle = '#0c1f1e';
  x.font = '700 44px "Instrument Sans", sans-serif';
  x.fillText(caption, W / 2, qy + qs + 80);
  x.fillStyle = '#6b7b79';
  x.font = '500 28px "Instrument Sans", sans-serif';
  x.fillText('Point your phone camera at the code', W / 2, qy + qs + 125);

  return c.toDataURL('image/png');
}

export function downloadDataUrl(dataUrl, filename) {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
