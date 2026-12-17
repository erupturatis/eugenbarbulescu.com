import sharp from 'sharp';
import { SITE } from '../data/site.js';

const escapeText = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;');

// Use the same name and tagline as the homepage, including on shared links.
export async function GET() {
  const stars = Array.from({ length: 235 }, (_, i) => {
    const x = Math.abs(Math.sin(i * 83.7) * 1e6) % 1200;
    const y = Math.abs(Math.sin(i * 41.3) * 1e6) % 630;
    return `<circle cx="${x}" cy="${y}" r="${i % 6 ? .7 : 1.15}" opacity="${.12 + (i % 7) * .07}"/>`;
  });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
    <defs>
      <radialGradient id="glow">
        <stop stop-color="#b5caff" stop-opacity=".65"/>
        <stop offset=".35" stop-color="#8fa8ff" stop-opacity=".18"/>
        <stop offset="1" stop-color="#8fa8ff" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="ray">
        <stop stop-color="#b5caff" stop-opacity="0"/>
        <stop offset=".5" stop-color="white"/>
        <stop offset="1" stop-color="#b5caff" stop-opacity="0"/>
      </linearGradient>
    </defs>
    <rect width="1200" height="630" fill="#05070d"/>
    <g fill="#e1e9ff">${stars.join('')}</g>
    <path d="M321 635 C470 495 342 427 400 315" fill="none" stroke="#828da8" stroke-dasharray="8 8" stroke-width="2"/>
    <circle cx="393" cy="455" r="22" fill="url(#glow)"/>
    <circle cx="393" cy="455" r="4" fill="white"/>
    <g transform="translate(400 230) scale(3.5)">
      <circle r="39" fill="url(#glow)"/>
      <rect x="-32" y="-1" width="64" height="2" fill="url(#ray)"/>
      <rect x="-32" y="-1" width="64" height="2" fill="url(#ray)" transform="rotate(90)"/>
      <path d="M0 -19 Q1 -1 16 0 Q1 1 0 19 Q-1 1 -16 0 Q-1 -1 0 -19" fill="#fafbff"/>
    </g>
    <g font-family="DejaVu Sans, sans-serif">
      <text x="635" y="215" fill="#9bb6ff" font-size="16" letter-spacing="3">NORTH STAR</text>
      <text x="630" y="340" fill="#fafbff" font-size="92" letter-spacing="-3">${escapeText(SITE.name)}</text>
      <text x="635" y="406" fill="#b5bfd6" font-size="26">${escapeText(SITE.tagline)}</text>
    </g>
  </svg>`;
  const image = await sharp(Buffer.from(svg)).png().toBuffer();
  return new Response(image, { headers: { 'Content-Type': 'image/png' } });
}
