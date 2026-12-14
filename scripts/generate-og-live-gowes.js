const path = require("path");
const fs = require("fs");
const rootDir = path.resolve(__dirname, "..");
const sharp = require(path.join(rootDir, "node_modules/sharp"));

async function generateOgLiveGowesImage() {
  const width = 1200;
  const height = 630;

  // 1. Base Background (hero-bg dimmed so cycling photography texture remains subtly visible)
  const bgPath = path.join(rootDir, "public/images/background/hero-bg.webp");
  const bgResized = await sharp(bgPath)
    .resize(width, height, { fit: "cover", position: "center" })
    .modulate({ brightness: 0.38, saturation: 0.7 })
    .toBuffer();

  // 2. Community Logo
  const logoPath = path.join(rootDir, "public/images/logo.png");
  const logoResized = await sharp(logoPath)
    .resize(64, 64, { fit: "contain" })
    .toBuffer();
  const logoBase64 = `data:image/png;base64,${logoResized.toString("base64")}`;

  const mapW = 488;
  const mapH = 474;

  // 3. Clean editorial SVG overlay (zero blur orbs, zero text glow, restrained brand palette)
  const svgOverlay = `
  <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#07080B" stop-opacity="0.96"/>
        <stop offset="55%" stop-color="#080A0E" stop-opacity="0.90"/>
        <stop offset="100%" stop-color="#090B10" stop-opacity="0.78"/>
      </linearGradient>

      <filter id="cardShadow" x="-15%" y="-15%" width="130%" height="130%">
        <feDropShadow dx="0" dy="14" stdDeviation="18" flood-color="#000000" flood-opacity="0.75"/>
      </filter>

      <clipPath id="clipLogo">
        <circle cx="32" cy="32" r="32"/>
      </clipPath>

      <clipPath id="clipMap">
        <rect x="0" y="0" width="${mapW}" height="${mapH}" rx="12" ry="12"/>
      </clipPath>
    </defs>

    <!-- Directional Dark Scrim -->
    <rect width="${width}" height="${height}" fill="url(#bgGrad)"/>

    <!-- Crisp Top Accent Bar -->
    <rect x="0" y="0" width="${width}" height="6" fill="#C44341"/>

    <!-- === LEFT COLUMN === -->

    <!-- Brand Lockup -->
    <g transform="translate(64, 52)">
      <circle cx="32" cy="32" r="33" fill="#0B0D12" stroke="#C44341" stroke-width="2"/>
      <image href="${logoBase64}" x="0" y="0" width="64" height="64" clip-path="url(#clipLogo)"/>
      <text x="82" y="28" fill="#FFFFFF" font-size="20" font-weight="900" font-family="'Segoe UI', Arial, sans-serif" letter-spacing="1.4">
        TIBA-TIBA CYCLING
      </text>
      <text x="82" y="50" fill="#868B96" font-size="13" font-weight="600" font-family="'Segoe UI', Arial, sans-serif" letter-spacing="0.8">
        Bekasi • Est. 2026
      </text>
    </g>

    <!-- Editorial Display Headline -->
    <g transform="translate(64, 204)">
      <text x="0" y="0" fill="#FFFFFF" font-size="64" font-weight="900" font-family="'Impact', 'Arial Black', sans-serif" letter-spacing="1">
        LIVE GOWES
      </text>
      <text x="0" y="56" fill="#C44341" font-size="46" font-weight="900" font-family="'Impact', 'Arial Black', sans-serif" letter-spacing="0.8">
        TIBA-TIBA CYCLING
      </text>
    </g>

    <!-- Solid Editorial Rule -->
    <rect x="64" y="286" width="56" height="3" fill="#C44341"/>

    <!-- Human Subheadline -->
    <g transform="translate(64, 326)">
      <text x="0" y="0" fill="#EAE6DD" font-size="19" font-weight="600" font-family="'Segoe UI', Arial, sans-serif">
        Lihat posisi teman gowes langsung di peta,
      </text>
      <text x="0" y="30" fill="#EAE6DD" font-size="19" font-weight="600" font-family="'Segoe UI', Arial, sans-serif">
        arahkan jalur ke rider lain, atau tuju destinasi.
      </text>
    </g>

    <!-- Grounded URL Stamp -->
    <g transform="translate(64, 486)">
      <rect x="0" y="0" width="388" height="48" rx="6" fill="#11141B" stroke="#C44341" stroke-width="1.5"/>
      <rect x="8" y="8" width="56" height="32" rx="4" fill="#C44341"/>
      <text x="36" y="29" text-anchor="middle" fill="#FFFFFF" font-size="13" font-weight="900" font-family="'Consolas', monospace" letter-spacing="1">
        LIVE
      </text>
      <text x="80" y="30" fill="#FFFFFF" font-size="16" font-weight="700" font-family="'Segoe UI', Arial, sans-serif">
        tibatibacyc.my.id/live-gowes
      </text>
    </g>

    <!-- === RIGHT COLUMN: TACTICAL MAP CARD === -->
    <g transform="translate(648, 78)" filter="url(#cardShadow)">
      <rect x="0" y="0" width="${mapW}" height="${mapH}" rx="12" fill="#0D1118" stroke="#2A3140" stroke-width="1.5"/>

      <g clip-path="url(#clipMap)">
        <!-- Map Base -->
        <rect width="${mapW}" height="${mapH}" fill="#0D1118"/>

        <!-- Soft Canal / River Band -->
        <path d="M -20 330 C 120 300, 260 270, 510 225 L 510 250 C 260 295, 120 325, -20 355 Z" fill="#0B1624"/>

        <!-- Secondary Urban Streets -->
        <g stroke="#171E2B" stroke-width="1.5" fill="none">
          <line x1="0" y1="68" x2="${mapW}" y2="96"/>
          <line x1="0" y1="142" x2="${mapW}" y2="118"/>
          <line x1="0" y1="215" x2="${mapW}" y2="248"/>
          <line x1="0" y1="368" x2="${mapW}" y2="342"/>
          <line x1="72" y1="0" x2="54" y2="414"/>
          <line x1="168" y1="0" x2="188" y2="414"/>
          <line x1="286" y1="0" x2="262" y2="414"/>
          <line x1="396" y1="0" x2="418" y2="414"/>
        </g>

        <!-- Arterial Road Corridors -->
        <g stroke="#222C3E" stroke-width="4" fill="none" stroke-linecap="round">
          <path d="M -10 345 L 112 316 L 195 236 L 315 204 L 392 128 L 500 96"/>
          <path d="M 112 316 L 138 190 L 178 134 L 265 92 L 340 15"/>
          <path d="M 195 236 L 336 276 L 470 320"/>
        </g>

        <!-- Primary Route to Destination (#C44341) -->
        <path d="M 112 316 L 195 236 L 315 204 L 392 128"
              fill="none" stroke="#C44341" stroke-width="8" stroke-opacity="0.18" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M 112 316 L 195 236 L 315 204 L 392 128"
              fill="none" stroke="#C44341" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>

        <!-- Secondary Rider Link (Dashed Paper White) -->
        <path d="M 112 316 L 138 190 L 178 134"
              fill="none" stroke="#EAE6DD" stroke-width="2.5" stroke-opacity="0.7" stroke-dasharray="7 6" stroke-linecap="round" stroke-linejoin="round"/>

        <!-- Fellow Rider 1 (Connected) -->
        <g transform="translate(178, 134)">
          <circle cx="0" cy="0" r="8" fill="#EAE6DD" stroke="#0D1118" stroke-width="2.5"/>
          <rect x="-32" y="-33" width="64" height="20" rx="4" fill="#0B0E14" stroke="#2A3140" stroke-width="1"/>
          <text x="0" y="-19" text-anchor="middle" fill="#EAE6DD" font-size="10" font-weight="800" font-family="'Consolas', monospace">
            RIDER
          </text>
        </g>

        <!-- Fellow Rider 2 -->
        <g transform="translate(336, 276)">
          <circle cx="0" cy="0" r="8" fill="#EAE6DD" stroke="#0D1118" stroke-width="2.5"/>
          <rect x="-38" y="-33" width="76" height="20" rx="4" fill="#0B0E14" stroke="#2A3140" stroke-width="1"/>
          <text x="0" y="-19" text-anchor="middle" fill="#EAE6DD" font-size="10" font-weight="800" font-family="'Consolas', monospace">
            PELOTON
          </text>
        </g>

        <!-- Self GPS Marker ("KAMU") -->
        <g transform="translate(112, 316)">
          <circle cx="0" cy="0" r="34" fill="#10B981" fill-opacity="0.14" stroke="#10B981" stroke-opacity="0.45" stroke-width="1.2"/>
          <circle cx="0" cy="0" r="9.5" fill="#10B981" stroke="#FFFFFF" stroke-width="2.5"/>
          <rect x="-30" y="-36" width="60" height="21" rx="4" fill="#10B981"/>
          <text x="0" y="-21" text-anchor="middle" fill="#FFFFFF" font-size="10" font-weight="900" font-family="'Consolas', monospace">
            KAMU
          </text>
        </g>

        <!-- Destination Pin ("DESTINASI") -->
        <g transform="translate(392, 128)">
          <circle cx="0" cy="0" r="10" fill="#C44341" stroke="#FFFFFF" stroke-width="2.5"/>
          <rect x="-46" y="-38" width="92" height="22" rx="4" fill="#C44341" stroke="#FFFFFF" stroke-width="1.2"/>
          <text x="0" y="-23" text-anchor="middle" fill="#FFFFFF" font-size="10" font-weight="900" font-family="'Consolas', monospace">
            DESTINASI
          </text>
        </g>

        <!-- Top-left Map Stamp -->
        <g transform="translate(16, 16)">
          <rect x="0" y="0" width="112" height="28" rx="4" fill="#0B0E14" stroke="#2A3140" stroke-width="1"/>
          <circle cx="14" cy="14" r="4" fill="#10B981"/>
          <text x="26" y="18" fill="#EAE6DD" font-size="11" font-weight="800" font-family="'Consolas', monospace" letter-spacing="0.6">
            GPS LIVE
          </text>
        </g>

        <!-- Bottom 3-Column Cycling HUD Strip -->
        <g transform="translate(0, 414)">
          <rect x="0" y="0" width="${mapW}" height="60" fill="#090C12"/>
          <line x1="0" y1="0" x2="${mapW}" y2="0" stroke="#232A38" stroke-width="1"/>

          <!-- Col 1 -->
          <text x="20" y="23" fill="#868B96" font-size="10" font-weight="700" font-family="'Consolas', monospace" letter-spacing="0.8">
            POSISI
          </text>
          <text x="20" y="43" fill="#FFFFFF" font-size="14" font-weight="800" font-family="'Segoe UI', Arial, sans-serif">
            Aktual GPS
          </text>

          <line x1="162" y1="12" x2="162" y2="48" stroke="#232A38" stroke-width="1"/>

          <!-- Col 2 -->
          <text x="182" y="23" fill="#868B96" font-size="10" font-weight="700" font-family="'Consolas', monospace" letter-spacing="0.8">
            JALUR
          </text>
          <text x="182" y="43" fill="#FFFFFF" font-size="14" font-weight="800" font-family="'Segoe UI', Arial, sans-serif">
            Antar Rider
          </text>

          <line x1="324" y1="12" x2="324" y2="48" stroke="#232A38" stroke-width="1"/>

          <!-- Col 3 -->
          <text x="344" y="23" fill="#868B96" font-size="10" font-weight="700" font-family="'Consolas', monospace" letter-spacing="0.8">
            TUJUAN
          </text>
          <text x="344" y="43" fill="#C44341" font-size="14" font-weight="800" font-family="'Segoe UI', Arial, sans-serif">
            Destinasi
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
