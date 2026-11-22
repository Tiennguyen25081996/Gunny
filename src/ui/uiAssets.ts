/**
 * uiAssets.ts - Toàn bộ bộ Icon & Asset đồ họa thủ công cho Gunny Web
 * Chuẩn phong cách Flash Game DDTank / Gunny cổ điển (Glossy Cartoon Skeuomorphism 2009-2012):
 * - CẤM DÙNG EMOJI.
 * - Sử dụng Inline SVG có <linearGradient> bóng kính (glossy highlight) và viền đậm #2B180A.
 * - Tự động nạp vào HTMLImageElement để vẽ siêu nhanh trên Canvas (60 FPS).
 */

export const SVG_ICONS = {
  // 1. Đạn +2 (Bắn 3 lần) - 3 đầu đạn vàng bóng kính cùng huy hiệu rực lửa "+2"
  plus_two: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <defs>
    <linearGradient id="bulletGrad2" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FEF08A"/>
      <stop offset="30%" stop-color="#FACC15"/>
      <stop offset="70%" stop-color="#EAB308"/>
      <stop offset="100%" stop-color="#CA8A04"/>
    </linearGradient>
    <linearGradient id="badgeGrad2" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#F87171"/>
      <stop offset="40%" stop-color="#EF4444"/>
      <stop offset="100%" stop-color="#B91C1C"/>
    </linearGradient>
    <filter id="shadow2">
      <feDropShadow dx="1" dy="2" stdDeviation="1.5" flood-color="#2B180A" flood-opacity="0.8"/>
    </filter>
  </defs>
  <!-- 3 Đầu đạn vàng -->
  <g filter="url(#shadow2)">
    <!-- Đạn trái -->
    <path d="M12 28 C12 20 18 14 20 12 C22 14 28 20 28 28 L28 44 C28 46 12 46 12 44 Z" fill="url(#bulletGrad2)" stroke="#2B180A" stroke-width="2.5"/>
    <!-- Đạn phải -->
    <path d="M36 28 C36 20 42 14 44 12 C46 14 52 20 52 28 L52 44 C52 46 36 46 36 44 Z" fill="url(#bulletGrad2)" stroke="#2B180A" stroke-width="2.5"/>
    <!-- Đạn giữa (nổi lên trên) -->
    <path d="M22 22 C22 12 30 6 32 4 C34 6 42 12 42 22 L42 42 C42 45 22 45 22 42 Z" fill="url(#bulletGrad2)" stroke="#2B180A" stroke-width="3"/>
    <!-- Vệt bóng kính đạn giữa -->
    <ellipse cx="28" cy="18" rx="2.5" ry="7" fill="#FFFFFF" opacity="0.65" transform="rotate(-15 28 18)"/>
  </g>
  <!-- Huy hiệu chữ +2 Flash -->
  <g filter="url(#shadow2)">
    <circle cx="44" cy="44" r="16" fill="url(#badgeGrad2)" stroke="#2B180A" stroke-width="2.5"/>
    <ellipse cx="44" cy="36" rx="11" ry="5" fill="#FFFFFF" opacity="0.45"/>
    <text x="44" y="50" font-family="'Impact', 'Arial Black', sans-serif" font-size="18" font-weight="900" fill="#FEF08A" stroke="#2B180A" stroke-width="2.5" text-anchor="middle" paint-order="stroke fill">+2</text>
  </g>
</svg>
`,

  // 2. Đạn +1 (Bắn 2 lần) - 2 đầu đạn vàng bóng kính cùng huy hiệu "+1"
  plus_one: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <defs>
    <linearGradient id="bulletGrad1" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FEF08A"/>
      <stop offset="30%" stop-color="#FACC15"/>
      <stop offset="70%" stop-color="#EAB308"/>
      <stop offset="100%" stop-color="#CA8A04"/>
    </linearGradient>
    <linearGradient id="badgeGrad1" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#60A5FA"/>
      <stop offset="40%" stop-color="#3B82F6"/>
      <stop offset="100%" stop-color="#1D4ED8"/>
    </linearGradient>
  </defs>
  <!-- 2 Đầu đạn song sinh -->
  <g>
    <!-- Đạn trái -->
    <path d="M16 22 C16 12 24 6 26 4 C28 6 36 12 36 22 L36 44 C36 47 16 47 16 44 Z" fill="url(#bulletGrad1)" stroke="#2B180A" stroke-width="2.8"/>
    <ellipse cx="21" cy="18" rx="2.5" ry="7" fill="#FFFFFF" opacity="0.6" transform="rotate(-15 21 18)"/>
    <!-- Đạn phải -->
    <path d="M28 26 C28 16 36 10 38 8 C40 10 48 16 48 26 L48 48 C48 51 28 51 28 48 Z" fill="url(#bulletGrad1)" stroke="#2B180A" stroke-width="2.8"/>
    <ellipse cx="33" cy="22" rx="2.5" ry="7" fill="#FFFFFF" opacity="0.6" transform="rotate(-15 33 22)"/>
  </g>
  <!-- Huy hiệu +1 -->
  <g>
    <circle cx="44" cy="44" r="16" fill="url(#badgeGrad1)" stroke="#2B180A" stroke-width="2.5"/>
    <ellipse cx="44" cy="36" rx="11" ry="5" fill="#FFFFFF" opacity="0.45"/>
    <text x="44" y="50" font-family="'Impact', 'Arial Black', sans-serif" font-size="18" font-weight="900" fill="#FFFFFF" stroke="#2B180A" stroke-width="2.5" text-anchor="middle" paint-order="stroke fill">+1</text>
  </g>
</svg>
`,

  // 3. Đạn 3 Tia (Trident Spread) - 3 luồng năng lượng sấm sét tỏa ra 3 hướng
  three_way: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <defs>
    <linearGradient id="orbGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#E0F2FE"/>
      <stop offset="40%" stop-color="#38BDF8"/>
      <stop offset="100%" stop-color="#0284C7"/>
    </linearGradient>
    <linearGradient id="boltGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FEF08A"/>
      <stop offset="50%" stop-color="#FACC15"/>
      <stop offset="100%" stop-color="#EAB308"/>
    </linearGradient>
  </defs>
  <!-- 3 Vệt tia phóng (-4°, 0°, +4°) -->
  <path d="M32 50 L12 20 L20 18 L32 46 Z" fill="url(#boltGrad)" stroke="#2B180A" stroke-width="2"/>
  <path d="M32 50 L32 10 L36 10 L36 50 Z" fill="url(#boltGrad)" stroke="#2B180A" stroke-width="2"/>
  <path d="M32 50 L52 20 L44 18 L32 46 Z" fill="url(#boltGrad)" stroke="#2B180A" stroke-width="2"/>
  <!-- 3 Viên đạn cầu năng lượng sấm sét -->
  <circle cx="14" cy="18" r="9" fill="url(#orbGrad)" stroke="#2B180A" stroke-width="2.5"/>
  <ellipse cx="12" cy="14" rx="3.5" ry="2" fill="#FFFFFF" opacity="0.75"/>
  
  <circle cx="32" cy="12" r="10" fill="url(#orbGrad)" stroke="#2B180A" stroke-width="2.5"/>
  <ellipse cx="30" cy="8" rx="4" ry="2.5" fill="#FFFFFF" opacity="0.8"/>
  
  <circle cx="50" cy="18" r="9" fill="url(#orbGrad)" stroke="#2B180A" stroke-width="2.5"/>
  <ellipse cx="48" cy="14" rx="3.5" ry="2" fill="#FFFFFF" opacity="0.75"/>
  <!-- Ngôi sao năng lượng trung tâm -->
  <polygon points="32,44 34,48 38,48 35,51 36,55 32,52 28,55 29,51 26,48 30,48" fill="#FDE047" stroke="#2B180A" stroke-width="1.5"/>
</svg>
`,

  // 4. +50% Sát thương - Ngôi sao nổ gai góc rực lửa kèm huy hiệu +50%
  dmg_50: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <defs>
    <linearGradient id="starGrad50" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FBBF24"/>
      <stop offset="40%" stop-color="#F97316"/>
      <stop offset="100%" stop-color="#DC2626"/>
    </linearGradient>
    <linearGradient id="textGrad50" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="50%" stop-color="#FEF08A"/>
      <stop offset="100%" stop-color="#FACC15"/>
    </linearGradient>
  </defs>
  <!-- Ngôi sao nổ 12 cánh Flash rực lửa -->
  <polygon points="32,4 37,18 51,11 46,25 60,28 48,37 56,50 41,47 38,61 30,50 18,57 21,43 8,44 16,32 4,24 18,21 16,7 28,15" fill="url(#starGrad50)" stroke="#2B180A" stroke-width="3"/>
  <polygon points="32,9 36,20 47,15 43,26 54,29 44,36 50,47 38,44 36,55 29,46 19,51 22,40 11,41 18,31 8,24 19,22 18,11 28,17" fill="#FACC15" opacity="0.3"/>
  <!-- Chữ +50% đậm đà nổi khối -->
  <text x="32" y="38" font-family="'Impact', 'Arial Black', sans-serif" font-size="20" font-weight="900" fill="url(#textGrad50)" stroke="#2B180A" stroke-width="3.5" text-anchor="middle" paint-order="stroke fill">+50%</text>
</svg>
`,

  // 5. +30% Sát thương
  dmg_30: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <defs>
    <linearGradient id="starGrad30" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FDE047"/>
      <stop offset="50%" stop-color="#EAB308"/>
      <stop offset="100%" stop-color="#CA8A04"/>
    </linearGradient>
  </defs>
  <polygon points="32,6 37,19 50,13 45,26 58,29 47,37 54,49 40,46 37,59 30,49 19,55 22,42 9,43 17,32 6,25 19,22 17,9 28,16" fill="url(#starGrad30)" stroke="#2B180A" stroke-width="2.8"/>
  <text x="32" y="38" font-family="'Impact', 'Arial Black', sans-serif" font-size="20" font-weight="900" fill="#FFFFFF" stroke="#2B180A" stroke-width="3.2" text-anchor="middle" paint-order="stroke fill">+30%</text>
</svg>
`,

  // 6. +10% Sát thương
  dmg_10: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <defs>
    <linearGradient id="starGrad10" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#A7F3D0"/>
      <stop offset="50%" stop-color="#10B981"/>
      <stop offset="100%" stop-color="#047857"/>
    </linearGradient>
  </defs>
  <polygon points="32,7 36,19 49,14 44,26 56,30 46,37 53,48 40,45 36,58 30,48 19,54 22,42 10,42 17,32 7,25 19,22 17,10 28,17" fill="url(#starGrad10)" stroke="#2B180A" stroke-width="2.8"/>
  <text x="32" y="38" font-family="'Impact', 'Arial Black', sans-serif" font-size="20" font-weight="900" fill="#FFFFFF" stroke="#2B180A" stroke-width="3.2" text-anchor="middle" paint-order="stroke fill">+10%</text>
</svg>
`,

  // 7. Máy Bay Giấy (Origami Airplane) - Biểu tượng Bay kinh điển của Gunny
  airplane: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <defs>
    <linearGradient id="planeBody" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="60%" stop-color="#F1F5F9"/>
      <stop offset="100%" stop-color="#CBD5E1"/>
    </linearGradient>
    <linearGradient id="planeWing" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#E2E8F0"/>
      <stop offset="100%" stop-color="#94A3B8"/>
    </linearGradient>
    <linearGradient id="planeDecal" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#38BDF8"/>
      <stop offset="100%" stop-color="#0284C7"/>
    </linearGradient>
  </defs>
  <!-- Vệt gió lốc -->
  <path d="M6 52 C14 50 20 54 28 46" stroke="#38BDF8" stroke-width="3" stroke-linecap="round" fill="none" opacity="0.7"/>
  <path d="M12 58 C18 56 22 58 30 52" stroke="#BAE6FD" stroke-width="2" stroke-linecap="round" fill="none" opacity="0.6"/>
  <!-- Thân máy bay giấy -->
  <polygon points="56,8 8,36 28,42" fill="url(#planeWing)" stroke="#2B180A" stroke-width="2.5"/>
  <polygon points="56,8 28,42 36,54" fill="#64748B" stroke="#2B180A" stroke-width="2"/>
  <polygon points="56,8 28,42 48,32" fill="url(#planeBody)" stroke="#2B180A" stroke-width="2.5"/>
  <polygon points="56,8 22,24 28,42" fill="url(#planeDecal)" stroke="#2B180A" stroke-width="2"/>
  <!-- Highlight sống lưng giấy gấp -->
  <line x1="56" y1="8" x2="28" y2="42" stroke="#FFFFFF" stroke-width="2"/>
</svg>
`,

  // 8. Đạn Băng (Freeze Crystal) - Tinh thể băng lục giác phát sáng hào quang
  freeze: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <defs>
    <linearGradient id="iceGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#F0F9FF"/>
      <stop offset="35%" stop-color="#7DD3FC"/>
      <stop offset="70%" stop-color="#38BDF8"/>
      <stop offset="100%" stop-color="#0284C7"/>
    </linearGradient>
  </defs>
  <!-- Hào quang băng -->
  <circle cx="32" cy="32" r="26" fill="#E0F2FE" opacity="0.3"/>
  <!-- Tinh thể băng chính -->
  <polygon points="32,6 50,16 50,48 32,58 14,48 14,16" fill="url(#iceGrad)" stroke="#2B180A" stroke-width="3"/>
  <!-- Các mặt vát tinh thể 3D -->
  <polygon points="32,6 32,32 50,16" fill="#BAE6FD" opacity="0.7"/>
  <polygon points="50,16 32,32 50,48" fill="#38BDF8" opacity="0.8"/>
  <polygon points="50,48 32,32 32,58" fill="#0284C7" opacity="0.8"/>
  <polygon points="32,58 32,32 14,48" fill="#0369A1" opacity="0.7"/>
  <polygon points="14,48 32,32 14,16" fill="#7DD3FC" opacity="0.8"/>
  <polygon points="14,16 32,32 32,6" fill="#E0F2FE" opacity="0.9"/>
  <!-- Ánh lấp lánh (Sparkle) -->
  <polygon points="32,18 34,26 42,26 35,30 38,38 32,33 26,38 29,30 22,26 30,26" fill="#FFFFFF"/>
</svg>
`,

  // 9. Tàng Hình (Invisibility Cloak) - Mắt bí ẩn bóng ma với làn khói mờ ảo
  invis: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <defs>
    <linearGradient id="cloakGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#C084FC"/>
      <stop offset="50%" stop-color="#7C3AED"/>
      <stop offset="100%" stop-color="#4C1D95"/>
    </linearGradient>
    <linearGradient id="eyeGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FDE047"/>
      <stop offset="100%" stop-color="#F59E0B"/>
    </linearGradient>
  </defs>
  <!-- Làn khói tàng hình -->
  <path d="M10 46 C16 38 26 50 34 44 C42 38 48 48 56 42 C60 52 48 56 32 56 C16 56 8 52 10 46 Z" fill="#6B21A8" opacity="0.5"/>
  <!-- Mặt nạ / Áo choàng bí ẩn -->
  <path d="M32 10 C16 10 6 24 6 32 C6 40 16 54 32 54 C48 54 58 40 58 32 C58 24 48 10 32 10 Z" fill="url(#cloakGrad)" stroke="#2B180A" stroke-width="3"/>
  <!-- Con mắt ma thuật Flash -->
  <ellipse cx="32" cy="32" rx="15" ry="10" fill="#0F172A" stroke="#2B180A" stroke-width="2"/>
  <ellipse cx="32" cy="32" rx="7" ry="7" fill="url(#eyeGrad)"/>
  <ellipse cx="32" cy="32" rx="3" ry="5" fill="#000000"/>
  <circle cx="34" cy="30" r="1.5" fill="#FFFFFF"/>
  <!-- Vệt sáng mi mắt -->
  <path d="M12 28 C20 18 44 18 52 28" stroke="#FFFFFF" stroke-width="2" fill="none" opacity="0.6"/>
</svg>
`,

  // 10. Hồi Máu (First Aid / Health Potion) - Hộp cứu thương chữ thập đỏ bóng kính
  heal: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <defs>
    <linearGradient id="healBox" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="40%" stop-color="#F8FAFC"/>
      <stop offset="100%" stop-color="#E2E8F0"/>
    </linearGradient>
    <linearGradient id="crossGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#F87171"/>
      <stop offset="50%" stop-color="#EF4444"/>
      <stop offset="100%" stop-color="#B91C1C"/>
    </linearGradient>
  </defs>
  <!-- Hộp cứu thương bo tròn nổi khối -->
  <rect x="8" y="12" width="48" height="42" rx="10" fill="url(#healBox)" stroke="#2B180A" stroke-width="3"/>
  <!-- Quai xách hộp -->
  <path d="M22 12 L22 6 C22 4 42 4 42 6 L42 12" fill="none" stroke="#2B180A" stroke-width="3"/>
  <path d="M25 12 L25 8 C25 6 39 6 39 8 L39 12" fill="none" stroke="#FACC15" stroke-width="2"/>
  <!-- Dải bóng kính nửa trên -->
  <path d="M9 13 Q32 24 55 13 L55 24 Q32 30 9 24 Z" fill="#FFFFFF" opacity="0.7"/>
  <!-- Chữ Thập Đỏ Gunny -->
  <path d="M26 22 L38 22 L38 28 L44 28 L44 38 L38 38 L38 44 L26 44 L26 38 L20 38 L20 28 L26 28 Z" fill="url(#crossGrad)" stroke="#2B180A" stroke-width="2"/>
  <!-- Đốm sáng trên chữ thập -->
  <circle cx="28" cy="25" r="2" fill="#FFFFFF" opacity="0.8"/>
</svg>
`,

  // 11. Nút POW (Tuyệt kỹ Nộ) - Ngôi sao bốc lửa cực đại và chữ POW 3D
  pow: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 72" width="72" height="72">
  <defs>
    <linearGradient id="powBg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FEF08A"/>
      <stop offset="30%" stop-color="#F59E0B"/>
      <stop offset="70%" stop-color="#EA580C"/>
      <stop offset="100%" stop-color="#B91C1C"/>
    </linearGradient>
    <linearGradient id="powText" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="40%" stop-color="#FEF08A"/>
      <stop offset="100%" stop-color="#FACC15"/>
    </linearGradient>
  </defs>
  <!-- Ngôi sao gai lửa Flash cực đại -->
  <polygon points="36,2 43,18 58,8 52,24 68,22 56,36 70,46 54,50 60,66 45,58 40,72 32,58 20,68 22,51 4,52 14,38 2,26 18,24 12,10 26,18" fill="url(#powBg)" stroke="#2B180A" stroke-width="3.5"/>
  <!-- Viền lửa phụ bên trong -->
  <polygon points="36,8 41,20 52,14 48,25 59,25 50,35 60,42 48,46 52,58 41,52 38,62 32,52 23,59 25,47 11,47 19,37 10,28 22,26 18,16 28,21" fill="#FEF08A" opacity="0.45"/>
  <!-- Chữ POW kinh điển -->
  <text x="36" y="44" font-family="'Impact', 'Arial Black', sans-serif" font-size="24" font-weight="900" fill="url(#powText)" stroke="#2B180A" stroke-width="4.5" text-anchor="middle" paint-order="stroke fill" letter-spacing="-1">POW!</text>
</svg>
`,

  // 12. Mũi tên Gió 3D (Wind Arrow) - Mũi tên xanh ngọc bóng kính kim loại
  wind_arrow: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 32" width="48" height="32">
  <defs>
    <linearGradient id="windArrowGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#E0F2FE"/>
      <stop offset="35%" stop-color="#38BDF8"/>
      <stop offset="70%" stop-color="#0284C7"/>
      <stop offset="100%" stop-color="#0369A1"/>
    </linearGradient>
  </defs>
  <!-- Mũi tên 3D chỉ sang phải -->
  <path d="M4 11 L26 11 L26 4 L44 16 L26 28 L26 21 L4 21 Z" fill="url(#windArrowGrad)" stroke="#2B180A" stroke-width="2.5"/>
  <!-- Mặt vát bóng kính trên -->
  <path d="M5 12 L27 12 L27 8 L40 16 L27 16 L5 16 Z" fill="#FFFFFF" opacity="0.5"/>
</svg>
`,

  // 13. Nút Bỏ lượt (Pass Badge) - Huy hiệu khiên đồng chữ P
  pass: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <defs>
    <linearGradient id="passGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#94A3B8"/>
      <stop offset="50%" stop-color="#475569"/>
      <stop offset="100%" stop-color="#1E293B"/>
    </linearGradient>
  </defs>
  <rect x="6" y="8" width="52" height="48" rx="10" fill="url(#passGrad)" stroke="#2B180A" stroke-width="3"/>
  <rect x="8" y="10" width="48" height="20" rx="8" fill="#FFFFFF" opacity="0.2"/>
  <text x="32" y="34" font-family="'Impact', 'Arial Black', sans-serif" font-size="16" font-weight="900" fill="#F8FAFC" stroke="#2B180A" stroke-width="2.5" text-anchor="middle" paint-order="stroke fill">PASS</text>
  <text x="32" y="48" font-family="'Impact', 'Arial Black', sans-serif" font-size="12" font-weight="900" fill="#FACC15" stroke="#2B180A" stroke-width="2" text-anchor="middle" paint-order="stroke fill">(P)</text>
</svg>
`
};

export class UIAssetManager {
  private static instance: UIAssetManager;
  private iconImages: Map<string, HTMLImageElement> = new Map();
  private loaded: boolean = false;

  private constructor() {
    this.preloadIcons();
  }

  public static getInstance(): UIAssetManager {
    if (!UIAssetManager.instance) {
      UIAssetManager.instance = new UIAssetManager();
    }
    return UIAssetManager.instance;
  }

  private preloadIcons(): void {
    if (typeof window === 'undefined') return;

    for (const [key, svgStr] of Object.entries(SVG_ICONS)) {
      const img = new Image();
      const encoded = encodeURIComponent(svgStr.trim());
      img.src = `data:image/svg+xml;utf8,${encoded}`;
      this.iconImages.set(key, img);
    }
    this.loaded = true;
  }

  public isLoaded(): boolean {
    return this.loaded;
  }

  public getIcon(key: string): HTMLImageElement | undefined {
    return this.iconImages.get(key);
  }

  public drawIcon(
    ctx: CanvasRenderingContext2D,
    key: string,
    x: number,
    y: number,
    width: number,
    height: number,
    flipX: boolean = false
  ): void {
    const img = this.iconImages.get(key);
    if (!img || !img.complete) return;

    ctx.save();
    if (flipX) {
      ctx.translate(x + width, y);
      ctx.scale(-1, 1);
      ctx.drawImage(img, 0, 0, width, height);
    } else {
      ctx.drawImage(img, x, y, width, height);
    }
    ctx.restore();
  }
}
