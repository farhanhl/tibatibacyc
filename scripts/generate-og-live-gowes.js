const path = require("path");
const fs = require("fs");
const rootDir = path.resolve(__dirname, "..");
const sharp = require(path.join(rootDir, "node_modules/sharp"));

async function generateOgLiveGowesImage() {
  const width = 1200;
  const height = 630;

  // 1. Base Background (hero-bg dimmed & darkened)
  const bgPath = path.join(rootDir, "public/images/background/hero-bg.webp");
  const bgResized = await sharp(bgPath)
    .resize(width, height, { fit: "cover", position: "center" })
    .modulate({ brightness: 0.25, saturation: 0.75 })
    .toBuffer();

  // 2. Community Logo
  const logoPath = path.join(rootDir, "public/images/logo.png");
  const logoResized = await sharp(logoPath)
    .resize(72, 72, { fit: "contain" })
    .toBuffer();
  const logoBase64 = `data:image/png;base64,${logoResized.toString("base64")}`;

  const mapW = 500;
  const mapH = 420;

  // 3. Pure vector SVG overlay (no raw emoji glyphs to guarantee crisp rendering)
  const svgOverlay = `
  <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#06070a" stop-opacity="0.98"/>
        <stop offset="52%" stop-color="#080a0e" stop-opacity="0.94"/>
        <stop offset="100%" stop-color="#0b0e14" stop-opacity="0.86"/>
      </linearGradient>

      <linearGradient id="redGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#E03A3E"/>
        <stop offset="50%" stop-color="#C44341"/>
        <stop offset="100%" stop-color="#8E1B1D"/>
      </linearGradient>

      <linearGradient id="mapBgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#0B1120"/>
        <stop offset="100%" stop-color="#111827"/>
      </linearGradient>

      <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="12" stdDeviation="16" flood-color="#000000" flood-opacity="0.85"/>
      </filter>

      <filter id="glowRed" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="0" stdDeviation="8" flood-color="#E03A3E" flood-opacity="0.65"/>
      </filter>

      <filter id="glowCyan" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="0" stdDeviation="6" flood-color="#38BDF8" flood-opacity="0.65"/>
      </filter>

      <clipPath id="clipLogo">
        <circle cx="36" cy="36" r="36"/>
      </clipPath>

      <clipPath id="clipMap">
        <rect x="0" y="0" width="${mapW}" height="${mapH}" rx="22" ry="22"/>
      </clipPath>
    </defs>

    <!-- Background Overlay -->
    <rect width="${width}" height="${height}" fill="url(#bgGrad)"/>

    <!-- Top Crimson Bar -->
    <rect x="0" y="0" width="${width}" height="7" fill="url(#redGrad)"/>

    <!-- Ambient Glow Behind Map Card -->
    <circle cx="910" cy="315" r="260" fill="#C44341" fill-opacity="0.14" filter="url(#glowRed)"/>

    <!-- === LEFT COLUMN === -->

    <!-- Brand Header -->
    <g transform="translate(60, 44)">
      <circle cx="36" cy="36" r="38" fill="#0c0d0e" stroke="#C44341" stroke-width="2.5" filter="url(#shadow)"/>
      <image href="${logoBase64}" x="0" y="0" width="72" height="72" clip-path="url(#clipLogo)"/>
      <text x="92" y="30" fill="#FFFFFF" font-size="22" font-weight="900" font-family="'Segoe UI', Arial, sans-serif" letter-spacing="1.5">
        TIBA-TIBA CYCLING
      </text>
      <text x="92" y="52" fill="#9CA3AF" font-size="13" font-weight="600" font-family="'Segoe UI', Arial, sans-serif" letter-spacing="1">
        BEKASI CYCLING COMMUNITY • EST. 2026
      </text>
    </g>

    <!-- Live Status Pill -->
    <g transform="translate(60, 140)">
      <rect x="0" y="0" width="318" height="32" rx="16" fill="#10B981" fill-opacity="0.15" stroke="#10B981" stroke-width="1.4"/>
      <circle cx="18" cy="16" r="5" fill="#10B981"/>
      <text x="33" y="21" fill="#A7F3D0" font-size="12" font-weight="800" font-family="'Segoe UI', Arial, sans-serif" letter-spacing="1">
        LIVE GPS TRACKER • REAL-TIME MAP
      </text>
    </g>

    <!-- Main Title -->
    <g transform="translate(60, 232)">
      <text x="0" y="0" fill="#FFFFFF" font-size="56" font-weight="900" font-family="'Impact', 'Segoe UI', Arial, sans-serif" letter-spacing="1.5">
        LIVE GOWES
      </text>
      <text x="0" y="56" fill="#E03A3E" font-size="52" font-weight="900" font-family="'Impact', 'Segoe UI', Arial, sans-serif" letter-spacing="1.5" filter="url(#glowRed)">
        BARENG BEKASI
      </text>
    </g>

    <!-- 3 Feature Pills -->
    <g transform="translate(60, 322)">
      <!-- Feature 1 -->
      <g transform="translate(0, 0)">
        <rect x="0" y="0" width="510" height="40" rx="11" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.14)" stroke-width="1"/>
        <circle cx="22" cy="20" r="6" fill="#10B981"/>
        <circle cx="22" cy="20" r="10" fill="none" stroke="#10B981" stroke-opacity="0.4" stroke-width="1.5"/>
        <text x="44" y="25" fill="#F3F4F6" font-size="14" font-weight="700" font-family="'Segoe UI', Arial, sans-serif">
          Pantau Lokasi Rider Real-Time di Peta
        </text>
      </g>

      <!-- Feature 2 -->
      <g transform="translate(0, 50)">
        <rect x="0" y="0" width="510" height="40" rx="11" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.14)" stroke-width="1"/>
        <circle cx="22" cy="20" r="6" fill="#38BDF8"/>
        <circle cx="22" cy="20" r="10" fill="none" stroke="#38BDF8" stroke-opacity="0.4" stroke-width="1.5"/>
        <text x="44" y="25" fill="#F3F4F6" font-size="14" font-weight="700" font-family="'Segoe UI', Arial, sans-serif">
          Tap Rider Lain untuk Arahkan Jalur Langsung
        </text>
      </g>

      <!-- Feature 3 -->
      <g transform="translate(0, 100)">
        <rect x="0" y="0" width="510" height="40" rx="11" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.14)" stroke-width="1"/>
        <circle cx="22" cy="20" r="6" fill="#F59E0B"/>
        <circle cx="22" cy="20" r="10" fill="none" stroke="#C44341" stroke-opacity="0.55" stroke-width="1.5"/>
        <text x="44" y="25" fill="#F3F4F6" font-size="14" font-weight="700" font-family="'Segoe UI', Arial, sans-serif">
          Rute Otomatis Menuju Destinasi Gowes
        </text>
      </g>
    </g>

    <!-- Bottom CTA Pill -->
    <g transform="translate(60, 492)">
      <rect x="0" y="0" width="510" height="50" rx="13" fill="rgba(196,67,65,0.24)" stroke="#C44341" stroke-width="1.8"/>
      <polygon points="22,18 32,25 22,32" fill="#FFFFFF"/>
      <text x="44" y="30" fill="#FFFFFF" font-size="15" font-weight="800" font-family="'Segoe UI', Arial, sans-serif">
        Gabung Sekarang: <tspan fill="#FFD1D0" font-weight="900">tibatibacyc.my.id/live-gowes</tspan>
      </text>
    </g>

    <!-- === RIGHT COLUMN: TACTICAL LIVE MAP CARD === -->
    <g transform="translate(632, 105)" filter="url(#shadow)">
      <!-- Outer Crimson Frame -->
      <rect x="-6" y="-6" width="${mapW + 12}" height="${mapH + 12}" rx="26" fill="#121418" stroke="#C44341" stroke-width="2.5"/>

      <g clip-path="url(#clipMap)">
        <!-- Map Canvas -->
        <rect width="${mapW}" height="${mapH}" fill="url(#mapBgGrad)"/>

        <!-- Subtle Map Road Grid & Blocks -->
        <g stroke="#1E293B" stroke-width="1.5" opacity="0.85">
          <line x1="0" y1="80" x2="${mapW}" y2="110"/>
          <line x1="0" y1="185" x2="${mapW}" y2="155"/>
          <line x1="0" y1="295" x2="${mapW}" y2="330"/>
          <line x1="95" y1="0" x2="65" y2="${mapH}"/>
          <line x1="225" y1="0" x2="255" y2="${mapH}"/>
          <line x1="375" y1="0" x2="345" y2="${mapH}"/>
        </g>
        <g stroke="#334155" stroke-width="3.5" opacity="0.55" fill="none">
          <path d="M -20 350 Q 150 280 280 210 T 520 75"/>
          <path d="M 40 -10 Q 120 140 230 220 T 430 430"/>
        </g>

        <!-- Route to Destination (Solid Crimson Glow) -->
        <path d="M 115 320 C 175 305, 195 235, 255 215 C 315 195, 345 145, 395 115"
              fill="none" stroke="#E03A3E" stroke-width="10" stroke-opacity="0.25" stroke-linecap="round"/>
        <path d="M 115 320 C 175 305, 195 235, 255 215 C 315 195, 345 145, 395 115"
              fill="none" stroke="#E03A3E" stroke-width="4.5" stroke-linecap="round" filter="url(#glowRed)"/>

        <!-- Route to Rider (Dashed Cyan) -->
        <path d="M 115 320 Q 140 205 180 145"
              fill="none" stroke="#38BDF8" stroke-width="3.5" stroke-dasharray="8 7" stroke-linecap="round" filter="url(#glowCyan)"/>

        <!-- Rider Pin 1 (Sky Blue - Connected) -->
        <g transform="translate(180, 145)">
          <circle cx="0" cy="0" r="10" fill="#38BDF8" stroke="#FFFFFF" stroke-width="2.5"/>
          <rect x="-36" y="-36" width="72" height="22" rx="11" fill="#0F172A" stroke="#38BDF8" stroke-width="1.5"/>
          <text x="0" y="-21" text-anchor="middle" fill="#FFFFFF" font-size="10" font-weight="800" font-family="'Consolas', monospace">
            RIDER 1
          </text>
        </g>

        <!-- Rider Pin 2 (Amber) -->
        <g transform="translate(330, 275)">
          <circle cx="0" cy="0" r="9" fill="#F59E0B" stroke="#FFFFFF" stroke-width="2.5"/>
          <rect x="-34" y="-34" width="68" height="20" rx="10" fill="#0F172A" stroke="#F59E0B" stroke-width="1.4"/>
          <text x="0" y="-20" text-anchor="middle" fill="#FDE68A" font-size="10" font-weight="800" font-family="'Consolas', monospace">
            RIDER 2
          </text>
        </g>

        <!-- Rider Pin 3 (Purple) -->
        <g transform="translate(95, 195)">
          <circle cx="0" cy="0" r="8" fill="#A855F7" stroke="#FFFFFF" stroke-width="2"/>
        </g>

        <!-- My GPS Pin (Emerald + Accuracy Ring) -->
        <g transform="translate(115, 320)">
          <circle cx="0" cy="0" r="42" fill="#10B981" fill-opacity="0.14" stroke="#10B981" stroke-opacity="0.45" stroke-width="1.2"/>
          <circle cx="0" cy="0" r="11" fill="#10B981" stroke="#FFFFFF" stroke-width="3"/>
          <rect x="-32" y="-38" width="64" height="22" rx="11" fill="#10B981" stroke="#FFFFFF" stroke-width="1.5"/>
          <text x="0" y="-23" text-anchor="middle" fill="#FFFFFF" font-size="10" font-weight="900" font-family="'Consolas', monospace">
            SAYA
          </text>
        </g>

        <!-- Destination Pin (Crimson + Gold) -->
        <g transform="translate(395, 115)">
          <circle cx="0" cy="0" r="22" fill="#C44341" fill-opacity="0.25"/>
          <circle cx="0" cy="0" r="11" fill="#C44341" stroke="#FBBF24" stroke-width="3"/>
          <rect x="-54" y="-42" width="108" height="24" rx="10" fill="#C44341" stroke="#FBBF24" stroke-width="1.6"/>
          <text x="0" y="-26" text-anchor="middle" fill="#FFFFFF" font-size="10" font-weight="900" font-family="'Consolas', monospace">
            DESTINASI
          </text>
        </g>

        <!-- Floating Top Badge inside Map -->
        <g transform="translate(18, 18)">
          <rect x="0" y="0" width="156" height="30" rx="15" fill="rgba(8,10,14,0.9)" stroke="#10B981" stroke-width="1.4"/>
          <circle cx="16" cy="15" r="4.5" fill="#10B981"/>
          <text x="28" y="19" fill="#D1FAE5" font-size="11" font-weight="800" font-family="'Consolas', monospace">
            LIVE GPS AKTIF
          </text>
        </g>

        <!-- Floating Bottom Bar inside Map -->
        <g transform="translate(18, ${mapH - 54})">
          <rect x="0" y="0" width="${mapW - 36}" height="38" rx="11" fill="rgba(8,10,14,0.92)" stroke="rgba(255,255,255,0.18)" stroke-width="1"/>
          <text x="16" y="24" fill="#FFFFFF" font-size="12" font-weight="800" font-family="'Segoe UI', Arial, sans-serif">
            Rute Jalan Real-Time
          </text>
          <text x="${mapW - 52}" y="24" text-anchor="end" fill="#FCA5A5" font-size="12" font-weight="800" font-family="'Segoe UI', Arial, sans-serif">
            Mode Layar Penuh
          </text>
        </g>
      </g>
    </g>
  </svg>
  `;

  // 4. Composite & Export Optimized JPEG (< 300KB, non-progressive for WhatsApp)
  const finalImageBuffer = await sharp(bgResized)
    .composite([{ input: Buffer.from(svgOverlay), top: 0, left: 0 }])
    .jpeg({ quality: 88, progressive: false })
    .toBuffer();

  const publicOutput = path.join(rootDir, "public/images/og-live-gowes.jpg");
  fs.writeFileSync(publicOutput, finalImageBuffer);
  console.log(
    `Saved og-live-gowes.jpg to ${publicOutput} (Size: ${(finalImageBuffer.length / 1024).toFixed(1)} KB)`
  );

  const ogAppOutput = path.join(rootDir, "src/app/live-gowes/opengraph-image.jpg");
  fs.writeFileSync(ogAppOutput, finalImageBuffer);
  console.log(
    `Saved opengraph-image.jpg to ${ogAppOutput} (Size: ${(finalImageBuffer.length / 1024).toFixed(1)} KB)`
  );
}

generateOgLiveGowesImage().catch((err) => {
  console.error(err);
  process.exit(1);
});
