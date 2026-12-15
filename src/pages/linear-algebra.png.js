import sharp from 'sharp';

// Render the two grids at build time. The image follows the area-preserving
// shear example in the playground, (x, y) -> (x + y, y).
function grid(shear) {
  const lines = [];
  for (let n = -9; n <= 9; n++) {
    const p = 65 * n;
    lines.push(`<path d="M${p} -510V510M-510 ${p}H510" stroke="${n ? '#253659' : '#60769d'}" />`);
  }
  return `<g transform="skewX(${shear ? -45 : 0})">
    ${lines.join('')}
    <rect x="0" y="-130" width="130" height="130" fill="#709bff" fill-opacity=".12" stroke="#90afff" stroke-width="2"/>
    <path d="M0 0 L130 0" stroke="#8daaff" stroke-width="5"/>
    <path d="M0 0 L0 -130" stroke="#84dcb6" stroke-width="5"/>
  </g>`;
}

export async function GET() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
    <defs>
      <radialGradient id="light"><stop stop-color="#122146"/><stop offset="1" stop-color="#05070d"/></radialGradient>
      <clipPath id="window"><rect width="1200" height="360" y="185"/></clipPath>
      <clipPath id="pane0"><rect width="600" height="360" y="185"/></clipPath>
      <clipPath id="pane1"><rect x="600" width="600" height="360" y="185"/></clipPath>
    </defs>
    <rect width="1200" height="630" fill="#05070d"/>
    <g font-family="DejaVu Sans, sans-serif" text-anchor="middle">
      <text x="600" y="111" fill="#f3f6ff" font-size="68" letter-spacing="-2">Linear Algebra Playground</text>
      <g clip-path="url(#window)">
        ${[false,true].map((shear,i) => `<g clip-path="url(#pane${i})"><g transform="translate(${i ? 835 : 235} 431)">
          <rect x="-390" y="-330" width="780" height="620" fill="url(#light)"/>
          ${grid(shear)}
          <path d="M0 0L${shear ? 260 : 130} -130" stroke="white" stroke-width="3.5"/>
          <circle r="6" fill="white"/><circle cx="${shear ? 260 : 130}" cy="-130" r="8" fill="white"/>
          <circle cx="130" r="7" fill="#8daaff"/><circle cx="${shear ? 130 : 0}" cy="-130" r="7" fill="#84dcb6"/>
        </g></g>`).join('')}
        <path d="M0 185H1200M0 545H1200" stroke="#394972" stroke-width="2"/>
        <path d="M600 185V545" stroke="#05070d" stroke-width="10"/>
        <circle cx="600" cy="365" r="42" stroke="#415684" fill="#091123"/>
        <path d="M581 365H619M604 350L619 365L604 380" fill="none" stroke="#d3ddff" stroke-width="3"/>
      </g>
      <text x="600" y="599" fill="#adbef7" font-size="26">eugenbarbulescu.com</text>
    </g>
  </svg>`;
  const image = await sharp(Buffer.from(svg)).png().toBuffer();
  return new Response(image, { headers: { 'Content-Type': 'image/png' } });
}
