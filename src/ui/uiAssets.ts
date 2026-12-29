/**
 * uiAssets.ts - Toàn bộ bộ Icon & Asset đồ họa thủ công cho Gunny Web
 * Chuẩn phong cách Flash Game DDTank / Gunny cổ điển (Glossy Cartoon Skeuomorphism 2009-2012):
 * - CẤM DÙNG EMOJI.
 * - Sử dụng Inline SVG có <linearGradient> bóng kính (glossy highlight) và viền đậm #2B180A.
 * - Tự động nạp vào HTMLImageElement để vẽ siêu nhanh trên Canvas (60 FPS).
 */

export const SVG_ICONS: Record<string, string> = {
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
  </defs>
  <g>
    <path d="M12 28 C12 20 18 14 20 12 C22 14 28 20 28 28 L28 44 C28 46 12 46 12 44 Z" fill="url(#bulletGrad2)" stroke="#2B180A" stroke-width="2.5"/>
    <path d="M36 28 C36 20 42 14 44 12 C46 14 52 20 52 28 L52 44 C52 46 36 46 36 44 Z" fill="url(#bulletGrad2)" stroke="#2B180A" stroke-width="2.5"/>
    <path d="M22 22 C22 12 30 6 32 4 C34 6 42 12 42 22 L42 42 C42 45 22 45 22 42 Z" fill="url(#bulletGrad2)" stroke="#2B180A" stroke-width="3"/>
    <ellipse cx="28" cy="18" rx="2.5" ry="7" fill="#FFFFFF" opacity="0.65" transform="rotate(-15 28 18)"/>
  </g>
  <g>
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
  <g>
    <path d="M16 22 C16 12 24 6 26 4 C28 6 36 12 36 22 L36 44 C36 47 16 47 16 44 Z" fill="url(#bulletGrad1)" stroke="#2B180A" stroke-width="2.8"/>
    <ellipse cx="21" cy="18" rx="2.5" ry="7" fill="#FFFFFF" opacity="0.6" transform="rotate(-15 21 18)"/>
    <path d="M28 26 C28 16 36 10 38 8 C40 10 48 16 48 26 L48 48 C48 51 28 51 28 48 Z" fill="url(#bulletGrad1)" stroke="#2B180A" stroke-width="2.8"/>
    <ellipse cx="33" cy="22" rx="2.5" ry="7" fill="#FFFFFF" opacity="0.6" transform="rotate(-15 33 22)"/>
  </g>
  <g>
    <circle cx="44" cy="44" r="16" fill="url(#badgeGrad1)" stroke="#2B180A" stroke-width="2.5"/>
    <ellipse cx="44" cy="36" rx="11" ry="5" fill="#FFFFFF" opacity="0.45"/>
    <text x="44" y="50" font-family="'Impact', 'Arial Black', sans-serif" font-size="18" font-weight="900" fill="#FFFFFF" stroke="#2B180A" stroke-width="2.5" text-anchor="middle" paint-order="stroke fill">+1</text>
  </g>
</svg>
`,

  // 3. Đạn 3 Tia (Trident Spread)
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
  <path d="M32 50 L12 20 L20 18 L32 46 Z" fill="url(#boltGrad)" stroke="#2B180A" stroke-width="2"/>
  <path d="M32 50 L32 10 L36 10 L36 50 Z" fill="url(#boltGrad)" stroke="#2B180A" stroke-width="2"/>
  <path d="M32 50 L52 20 L44 18 L32 46 Z" fill="url(#boltGrad)" stroke="#2B180A" stroke-width="2"/>
  <circle cx="14" cy="18" r="9" fill="url(#orbGrad)" stroke="#2B180A" stroke-width="2.5"/>
  <ellipse cx="12" cy="14" rx="3.5" ry="2" fill="#FFFFFF" opacity="0.75"/>
  <circle cx="32" cy="12" r="10" fill="url(#orbGrad)" stroke="#2B180A" stroke-width="2.5"/>
  <ellipse cx="30" cy="8" rx="4" ry="2.5" fill="#FFFFFF" opacity="0.8"/>
  <circle cx="50" cy="18" r="9" fill="url(#orbGrad)" stroke="#2B180A" stroke-width="2.5"/>
  <ellipse cx="48" cy="14" rx="3.5" ry="2" fill="#FFFFFF" opacity="0.75"/>
  <polygon points="32,44 34,48 38,48 35,51 36,55 32,52 28,55 29,51 26,48 30,48" fill="#FDE047" stroke="#2B180A" stroke-width="1.5"/>
</svg>
`,

  // 4. +50% Sát thương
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
  <polygon points="32,4 37,18 51,11 46,25 60,28 48,37 56,50 41,47 38,61 30,50 18,57 21,43 8,44 16,32 4,24 18,21 16,7 28,15" fill="url(#starGrad50)" stroke="#2B180A" stroke-width="3"/>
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

  // 7. Máy Bay Giấy (Origami Airplane)
  airplane: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <defs>
    <linearGradient id="planeBody" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="60%" stop-color="#F1F5F9"/>
      <stop offset="100%" stop-color="#CBD5E1"/>
    </linearGradient>
    <linearGradient id="planeDecal" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#38BDF8"/>
      <stop offset="100%" stop-color="#0284C7"/>
    </linearGradient>
  </defs>
  <path d="M6 52 C14 50 20 54 28 46" stroke="#38BDF8" stroke-width="3" stroke-linecap="round" fill="none" opacity="0.7"/>
  <polygon points="56,8 8,36 28,42" fill="#CBD5E1" stroke="#2B180A" stroke-width="2.5"/>
  <polygon points="56,8 28,42 36,54" fill="#64748B" stroke="#2B180A" stroke-width="2"/>
  <polygon points="56,8 28,42 48,32" fill="url(#planeBody)" stroke="#2B180A" stroke-width="2.5"/>
  <polygon points="56,8 22,24 28,42" fill="url(#planeDecal)" stroke="#2B180A" stroke-width="2"/>
  <line x1="56" y1="8" x2="28" y2="42" stroke="#FFFFFF" stroke-width="2"/>
</svg>
`,

  // 8. Đạn Băng (Freeze Crystal)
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
  <circle cx="32" cy="32" r="26" fill="#E0F2FE" opacity="0.3"/>
  <polygon points="32,6 50,16 50,48 32,58 14,48 14,16" fill="url(#iceGrad)" stroke="#2B180A" stroke-width="3"/>
  <polygon points="32,6 32,32 50,16" fill="#BAE6FD" opacity="0.7"/>
  <polygon points="50,16 32,32 50,48" fill="#38BDF8" opacity="0.8"/>
  <polygon points="50,48 32,32 32,58" fill="#0284C7" opacity="0.8"/>
  <polygon points="32,58 32,32 14,48" fill="#0369A1" opacity="0.7"/>
  <polygon points="14,48 32,32 14,16" fill="#7DD3FC" opacity="0.8"/>
  <polygon points="14,16 32,32 32,6" fill="#E0F2FE" opacity="0.9"/>
  <polygon points="32,18 34,26 42,26 35,30 38,38 32,33 26,38 29,30 22,26 30,26" fill="#FFFFFF"/>
</svg>
`,

  // 9. Tàng Hình (Invisibility Cloak)
  invis: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <defs>
    <linearGradient id="cloakGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#C084FC"/>
      <stop offset="50%" stop-color="#7C3AED"/>
      <stop offset="100%" stop-color="#4C1D95"/>
    </linearGradient>
  </defs>
  <path d="M32 10 C16 10 6 24 6 32 C6 40 16 54 32 54 C48 54 58 40 58 32 C58 24 48 10 32 10 Z" fill="url(#cloakGrad)" stroke="#2B180A" stroke-width="3"/>
  <ellipse cx="32" cy="32" rx="15" ry="10" fill="#0F172A" stroke="#2B180A" stroke-width="2"/>
  <ellipse cx="32" cy="32" rx="7" ry="7" fill="#FACC15"/>
  <ellipse cx="32" cy="32" rx="3" ry="5" fill="#000000"/>
  <circle cx="34" cy="30" r="1.5" fill="#FFFFFF"/>
</svg>
`,

  // 10. Hồi Máu (Health First Aid Box)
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
  <rect x="8" y="12" width="48" height="42" rx="10" fill="url(#healBox)" stroke="#2B180A" stroke-width="3"/>
  <path d="M22 12 L22 6 C22 4 42 4 42 6 L42 12" fill="none" stroke="#2B180A" stroke-width="3"/>
  <path d="M26 22 L38 22 L38 28 L44 28 L44 38 L38 38 L38 44 L26 44 L26 38 L20 38 L20 28 L26 28 Z" fill="url(#crossGrad)" stroke="#2B180A" stroke-width="2"/>
  <circle cx="28" cy="25" r="2" fill="#FFFFFF" opacity="0.8"/>
</svg>
`,

  // 11. Nút POW (Tuyệt kỹ Nộ)
  pow: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 72" width="72" height="72">
  <defs>
    <linearGradient id="powBg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FEF08A"/>
      <stop offset="30%" stop-color="#F59E0B"/>
      <stop offset="70%" stop-color="#EA580C"/>
      <stop offset="100%" stop-color="#B91C1C"/>
    </linearGradient>
  </defs>
  <polygon points="36,2 43,18 58,8 52,24 68,22 56,36 70,46 54,50 60,66 45,58 40,72 32,58 20,68 22,51 4,52 14,38 2,26 18,24 12,10 26,18" fill="url(#powBg)" stroke="#2B180A" stroke-width="3.5"/>
  <text x="36" y="44" font-family="'Impact', 'Arial Black', sans-serif" font-size="24" font-weight="900" fill="#FEF08A" stroke="#2B180A" stroke-width="4.5" text-anchor="middle" paint-order="stroke fill">POW!</text>
</svg>
`,

  // 12. Mũi tên Gió 3D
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
  <path d="M4 11 L26 11 L26 4 L44 16 L26 28 L26 21 L4 21 Z" fill="url(#windArrowGrad)" stroke="#2B180A" stroke-width="2.5"/>
  <path d="M5 12 L27 12 L27 8 L40 16 L27 16 L5 16 Z" fill="#FFFFFF" opacity="0.5"/>
</svg>
`,

  // 13. Nút Bỏ lượt (Pass)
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
  <text x="32" y="34" font-family="'Impact', 'Arial Black', sans-serif" font-size="16" font-weight="900" fill="#F8FAFC" stroke="#2B180A" stroke-width="2.5" text-anchor="middle" paint-order="stroke fill">PASS</text>
  <text x="32" y="48" font-family="'Impact', 'Arial Black', sans-serif" font-size="12" font-weight="900" fill="#FACC15" stroke="#2B180A" stroke-width="2" text-anchor="middle" paint-order="stroke fill">(P)</text>
</svg>
`,

  // --- TIỆM RÈN & CHÂU BÁU (NEW) ---

  // 14. Ngọc Công (Đỏ Rực) - Proc khi bắn trúng
  gem_atk: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <defs>
    <linearGradient id="redGemGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FECDD3"/>
      <stop offset="30%" stop-color="#F43F5E"/>
      <stop offset="70%" stop-color="#BE123C"/>
      <stop offset="100%" stop-color="#881337"/>
    </linearGradient>
  </defs>
  <polygon points="32,4 54,18 54,46 32,60 10,46 10,18" fill="url(#redGemGrad)" stroke="#2B180A" stroke-width="3"/>
  <polygon points="32,4 32,32 54,18" fill="#FDA4AF" opacity="0.7"/>
  <polygon points="54,18 32,32 54,46" fill="#F43F5E" opacity="0.8"/>
  <polygon points="54,46 32,32 32,60" fill="#BE123C" opacity="0.9"/>
  <polygon points="32,60 32,32 10,46" fill="#881337" opacity="0.8"/>
  <polygon points="10,46 32,32 10,18" fill="#FB7185" opacity="0.7"/>
  <polygon points="10,18 32,32 32,4" fill="#FFE4E6" opacity="0.9"/>
  <!-- Ký hiệu Kiếm Công Kích nhỏ -->
  <polygon points="30,16 34,16 34,40 38,40 38,44 34,44 34,48 30,48 30,44 26,44 26,40 30,40" fill="#FFFFFF"/>
</svg>
`,

  // 15. Ngọc Thủ (Xanh Lam) - Proc khi bị đánh
  gem_def: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <defs>
    <linearGradient id="blueGemGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#E0F2FE"/>
      <stop offset="30%" stop-color="#38BDF8"/>
      <stop offset="70%" stop-color="#0284C7"/>
      <stop offset="100%" stop-color="#0369A1"/>
    </linearGradient>
  </defs>
  <polygon points="32,4 54,18 54,46 32,60 10,46 10,18" fill="url(#blueGemGrad)" stroke="#2B180A" stroke-width="3"/>
  <polygon points="32,4 32,32 54,18" fill="#BAE6FD" opacity="0.7"/>
  <polygon points="54,18 32,32 54,46" fill="#38BDF8" opacity="0.8"/>
  <polygon points="54,46 32,32 32,60" fill="#0284C7" opacity="0.9"/>
  <polygon points="32,60 32,32 10,46" fill="#0369A1" opacity="0.8"/>
  <polygon points="10,46 32,32 10,18" fill="#7DD3FC" opacity="0.7"/>
  <polygon points="10,18 32,32 32,4" fill="#F0F9FF" opacity="0.9"/>
  <!-- Ký hiệu Khiên Phòng Thủ nhỏ -->
  <path d="M24 20 L40 20 L40 34 C40 42 32 46 32 46 C32 46 24 42 24 34 Z" fill="#FFFFFF" opacity="0.9"/>
</svg>
`,

  // 16. Ngọc Thuộc Tính (Tím Huyền Ảo) - Cộng thẳng chỉ số
  gem_stat: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <defs>
    <linearGradient id="purpleGemGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#F3E8FF"/>
      <stop offset="30%" stop-color="#C084FC"/>
      <stop offset="70%" stop-color="#7C3AED"/>
      <stop offset="100%" stop-color="#4C1D95"/>
    </linearGradient>
  </defs>
  <polygon points="32,4 54,18 54,46 32,60 10,46 10,18" fill="url(#purpleGemGrad)" stroke="#2B180A" stroke-width="3"/>
  <polygon points="32,4 32,32 54,18" fill="#E9D5FF" opacity="0.7"/>
  <polygon points="54,18 32,32 54,46" fill="#C084FC" opacity="0.8"/>
  <polygon points="54,46 32,32 32,60" fill="#7C3AED" opacity="0.9"/>
  <polygon points="32,60 32,32 10,46" fill="#4C1D95" opacity="0.8"/>
  <polygon points="10,46 32,32 10,18" fill="#A855F7" opacity="0.7"/>
  <polygon points="10,18 32,32 32,4" fill="#FAF5FF" opacity="0.9"/>
  <!-- Ngôi sao 4 cánh phát sáng -->
  <polygon points="32,18 35,29 46,32 35,35 32,46 29,35 18,32 29,29" fill="#FFFFFF"/>
</svg>
`,

  // 17. Đá Cường Hóa (Enhancement Stone) - Tinh thể cam vàng đa diện
  enhance_stone: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <defs>
    <linearGradient id="stoneGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FEF08A"/>
      <stop offset="35%" stop-color="#F59E0B"/>
      <stop offset="70%" stop-color="#D97706"/>
      <stop offset="100%" stop-color="#78350F"/>
    </linearGradient>
  </defs>
  <polygon points="32,6 52,16 58,38 42,56 22,56 6,38 12,16" fill="url(#stoneGrad)" stroke="#2B180A" stroke-width="3"/>
  <polygon points="32,6 42,24 22,24" fill="#FEF08A" opacity="0.75"/>
  <polygon points="42,24 52,16 58,38 40,36" fill="#F59E0B" opacity="0.8"/>
  <polygon points="22,24 40,36 32,56" fill="#D97706" opacity="0.9"/>
  <polygon points="22,24 12,16 6,38 24,36" fill="#B45309" opacity="0.8"/>
  <polygon points="24,36 40,36 32,56" fill="#78350F" opacity="0.9"/>
  <circle cx="32" cy="24" r="3" fill="#FFFFFF" opacity="0.9"/>
</svg>
`,

  // 18. Bùa May Mắn (Lucky Charm) - Lá bùa phong ấn đỏ vàng
  lucky_charm: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <defs>
    <linearGradient id="charmGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FEF08A"/>
      <stop offset="15%" stop-color="#EF4444"/>
      <stop offset="85%" stop-color="#B91C1C"/>
      <stop offset="100%" stop-color="#7F1D1D"/>
    </linearGradient>
  </defs>
  <!-- Dải bùa vàng đỏ -->
  <polygon points="18,6 46,6 46,58 32,50 18,58" fill="url(#charmGrad)" stroke="#2B180A" stroke-width="3"/>
  <!-- Dải chỉ vàng -->
  <rect x="22" y="10" width="20" height="4" fill="#FDE047"/>
  <!-- Chữ May Mắn vàng cổ -->
  <circle cx="32" cy="24" r="7" fill="#FEF08A" stroke="#2B180A" stroke-width="1.5"/>
  <text x="32" y="28" font-family="'Impact', sans-serif" font-size="11" font-weight="900" fill="#B91C1C" text-anchor="middle">MAY</text>
  <text x="32" y="44" font-family="'Impact', sans-serif" font-size="13" font-weight="900" fill="#FEF08A" text-anchor="middle">%</text>
</svg>
`,

  // 19. Mũi Khoan (Drill) - Mũi khoan xoắn kim loại
  drill: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <defs>
    <linearGradient id="drillGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="40%" stop-color="#94A3B8"/>
      <stop offset="100%" stop-color="#334155"/>
    </linearGradient>
  </defs>
  <!-- Chuôi khoan -->
  <rect x="24" y="6" width="16" height="14" rx="3" fill="#D97706" stroke="#2B180A" stroke-width="2.5"/>
  <!-- Mũi xoắn hình nón -->
  <polygon points="26,20 38,20 32,58" fill="url(#drillGrad)" stroke="#2B180A" stroke-width="3"/>
  <!-- Rãnh xoắn -->
  <line x1="26" y1="26" x2="36" y2="30" stroke="#1E293B" stroke-width="2"/>
  <line x1="28" y1="36" x2="35" y2="40" stroke="#1E293B" stroke-width="2"/>
  <line x1="30" y1="46" x2="34" y2="50" stroke="#1E293B" stroke-width="2"/>
</svg>
`,

  // 20. Đồng Tiền Vàng (Gold Coin)
  gold_coin: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <defs>
    <linearGradient id="coinGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FEF08A"/>
      <stop offset="35%" stop-color="#FACC15"/>
      <stop offset="70%" stop-color="#EAB308"/>
      <stop offset="100%" stop-color="#A16207"/>
    </linearGradient>
  </defs>
  <circle cx="32" cy="32" r="26" fill="url(#coinGrad)" stroke="#2B180A" stroke-width="3"/>
  <circle cx="32" cy="32" r="20" fill="none" stroke="#FDE047" stroke-width="2"/>
  <rect x="25" y="25" width="14" height="14" rx="2" fill="#CA8A04" stroke="#2B180A" stroke-width="1.5"/>
  <ellipse cx="26" cy="20" rx="8" ry="4" fill="#FFFFFF" opacity="0.6"/>
</svg>
`,

  // 21. Vũ khí: Lu Gạch (Brick)
  weapon_brick: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <defs>
    <linearGradient id="brickFace" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FB923C"/>
      <stop offset="50%" stop-color="#EA580C"/>
      <stop offset="100%" stop-color="#9A3412"/>
    </linearGradient>
    <linearGradient id="brickTop" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#FED7AA"/>
      <stop offset="100%" stop-color="#FDBA74"/>
    </linearGradient>
  </defs>
  <!-- Mặt trên khối gạch -->
  <polygon points="14,24 32,10 52,18 34,30" fill="url(#brickTop)" stroke="#2B180A" stroke-width="2.5"/>
  <!-- Mặt trái -->
  <polygon points="14,24 34,30 34,50 14,44" fill="url(#brickFace)" stroke="#2B180A" stroke-width="2.5"/>
  <!-- Mặt phải -->
  <polygon points="34,30 52,18 52,38 34,50" fill="#C2410C" stroke="#2B180A" stroke-width="2.5"/>
  <!-- 3 Lỗ gạch kinh điển -->
  <ellipse cx="28" cy="21" rx="4" ry="2" fill="#7C2D12" stroke="#2B180A" stroke-width="1.2"/>
  <ellipse cx="37" cy="23" rx="4" ry="2" fill="#7C2D12" stroke="#2B180A" stroke-width="1.2"/>
  <ellipse cx="44" cy="21" rx="4" ry="2" fill="#7C2D12" stroke="#2B180A" stroke-width="1.2"/>
</svg>
`,

  // 22. Vũ khí: Sấm Sét (Thunder)
  weapon_thunder: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <defs>
    <linearGradient id="lightningGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="30%" stop-color="#67E8F9"/>
      <stop offset="70%" stop-color="#06B6D4"/>
      <stop offset="100%" stop-color="#0E7490"/>
    </linearGradient>
  </defs>
  <circle cx="32" cy="32" r="26" fill="rgba(6, 182, 212, 0.15)"/>
  <polygon points="36,6 18,34 32,34 26,58 48,26 34,26" fill="url(#lightningGrad)" stroke="#2B180A" stroke-width="3"/>
  <polygon points="35,12 24,32 33,32 28,50 42,28 34,28" fill="#E0F2FE" opacity="0.8"/>
  <circle cx="36" cy="6" r="3" fill="#FFFFFF"/>
</svg>
`,

  // 23. Vũ khí: Tủ Lạnh (Fridge)
  weapon_fridge: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <defs>
    <linearGradient id="fridgeGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#CCFBF1"/>
      <stop offset="40%" stop-color="#5EEAD4"/>
      <stop offset="80%" stop-color="#14B8A6"/>
      <stop offset="100%" stop-color="#0F766E"/>
    </linearGradient>
  </defs>
  <!-- Thân tủ lạnh bo góc -->
  <rect x="18" y="10" width="28" height="46" rx="5" fill="url(#fridgeGrad)" stroke="#2B180A" stroke-width="3"/>
  <!-- Ngăn trên (ngăn đá) -->
  <line x1="18" y1="26" x2="46" y2="26" stroke="#2B180A" stroke-width="2.5"/>
  <!-- Tay nắm cửa trên -->
  <rect x="22" y="16" width="3" height="7" rx="1.5" fill="#FFFFFF" stroke="#2B180A" stroke-width="1.2"/>
  <!-- Tay nắm cửa dưới -->
  <rect x="22" y="30" width="3" height="12" rx="1.5" fill="#FFFFFF" stroke="#2B180A" stroke-width="1.2"/>
  <!-- Chân tủ -->
  <rect x="20" y="56" width="6" height="3" fill="#2B180A"/>
  <rect x="38" y="56" width="6" height="3" fill="#2B180A"/>
  <!-- Bông tuyết nhỏ gắn trên cánh tủ -->
  <circle cx="36" cy="18" r="2.5" fill="#FFFFFF" opacity="0.9"/>
</svg>
`,

  // 24. Vũ khí: WOW-Lựu Đạn (Bazooka)
  weapon_bazooka: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <defs>
    <linearGradient id="bombGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#64748B"/>
      <stop offset="45%" stop-color="#334155"/>
      <stop offset="100%" stop-color="#0F172A"/>
    </linearGradient>
  </defs>
  <!-- Quả bom tròn Gunny -->
  <circle cx="30" cy="36" r="20" fill="url(#bombGrad)" stroke="#2B180A" stroke-width="3"/>
  <ellipse cx="24" cy="26" rx="6" ry="3" fill="#FFFFFF" opacity="0.65" transform="rotate(-30 24 26)"/>
  <!-- Ngòi nổ & kíp -->
  <rect x="32" y="13" width="8" height="6" rx="1" fill="#D97706" stroke="#2B180A" stroke-width="2" transform="rotate(30 36 16)"/>
  <path d="M38 14 C42 8 46 12 50 8" fill="none" stroke="#FDE047" stroke-width="2.5" stroke-linecap="round"/>
  <!-- Tia lửa đầu ngòi -->
  <circle cx="50" cy="8" r="3" fill="#EF4444"/>
  <circle cx="50" cy="8" r="1.5" fill="#FEF08A"/>
</svg>
`,

  // 25. Vũ khí: Boomerang
  weapon_boomerang: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <defs>
    <linearGradient id="boomGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FEF08A"/>
      <stop offset="35%" stop-color="#F59E0B"/>
      <stop offset="70%" stop-color="#D97706"/>
      <stop offset="100%" stop-color="#B45309"/>
    </linearGradient>
  </defs>
  <path d="M14 50 C18 30 30 18 50 14 C42 24 40 34 46 44 C34 38 24 40 14 50 Z" fill="url(#boomGrad)" stroke="#2B180A" stroke-width="3"/>
  <!-- Hoa văn thổ dân đỏ -->
  <path d="M26 34 L32 28" stroke="#EF4444" stroke-width="2.5"/>
  <path d="M32 40 L38 34" stroke="#EF4444" stroke-width="2.5"/>
  <circle cx="44" cy="20" r="2.5" fill="#FFFFFF" opacity="0.9"/>
</svg>
`,

  // 26. Icon Kiếm Tấn Công (ATK)
  icon_sword: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48">
  <defs>
    <linearGradient id="swGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="50%" stop-color="#CBD5E1"/>
      <stop offset="100%" stop-color="#64748B"/>
    </linearGradient>
  </defs>
  <path d="M38 6 L42 10 L20 32 L16 28 Z" fill="url(#swGrad)" stroke="#2B180A" stroke-width="2.5"/>
  <polygon points="38,6 42,10 44,8 40,4" fill="#FACC15" stroke="#2B180A" stroke-width="1.5"/>
  <rect x="13" y="27" width="12" height="4" rx="2" fill="#F59E0B" stroke="#2B180A" stroke-width="2" transform="rotate(-45 19 29)"/>
  <rect x="8" y="36" width="6" height="6" rx="2" fill="#78350F" stroke="#2B180A" stroke-width="2" transform="rotate(-45 11 39)"/>
  <circle cx="6" cy="42" r="3" fill="#FACC15" stroke="#2B180A" stroke-width="1.5"/>
</svg>
`,

  // 27. Icon Khiên Phòng Thủ (DEF)
  icon_shield: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48">
  <defs>
    <linearGradient id="shGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#60A5FA"/>
      <stop offset="50%" stop-color="#3B82F6"/>
      <stop offset="100%" stop-color="#1D4ED8"/>
    </linearGradient>
  </defs>
  <path d="M10 8 L38 8 L38 24 C38 34 24 42 24 42 C24 42 10 34 10 24 Z" fill="url(#shGrad)" stroke="#2B180A" stroke-width="2.5"/>
  <path d="M14 12 L34 12 L34 24 C34 31 24 37 24 37 C24 37 14 31 14 24 Z" fill="none" stroke="#93C5FD" stroke-width="2"/>
  <circle cx="24" cy="22" r="5" fill="#FEF08A" stroke="#2B180A" stroke-width="1.5"/>
</svg>
`,

  // 28. Icon Cánh Nhanh Nhẹn (AGI)
  icon_boot: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48">
  <defs>
    <linearGradient id="wingGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#A7F3D0"/>
      <stop offset="50%" stop-color="#10B981"/>
      <stop offset="100%" stop-color="#047857"/>
    </linearGradient>
  </defs>
  <path d="M8 28 C16 12 36 10 42 14 C40 22 34 26 26 28 C34 32 30 40 22 40 C14 40 10 36 8 28 Z" fill="url(#wingGrad)" stroke="#2B180A" stroke-width="2.5"/>
  <path d="M12 28 C20 18 34 16 38 18" fill="none" stroke="#D1FAE5" stroke-width="2"/>
  <circle cx="34" cy="20" r="2" fill="#FFFFFF"/>
</svg>
`,

  // 29. Icon May Mắn (LUK)
  icon_clover: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48">
  <defs>
    <linearGradient id="cloverGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FEF08A"/>
      <stop offset="40%" stop-color="#FACC15"/>
      <stop offset="100%" stop-color="#CA8A04"/>
    </linearGradient>
  </defs>
  <polygon points="24,4 29,16 42,16 31,24 35,38 24,29 13,38 17,24 6,16 19,16" fill="url(#cloverGrad)" stroke="#2B180A" stroke-width="2.5"/>
  <polygon points="24,10 27,18 36,18 29,23 32,32 24,26 16,32 19,23 12,18 21,18" fill="#FEF08A" opacity="0.6"/>
</svg>
`,

  // 30. Icon Sinh Lực Máu (HP)
  icon_heart: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48">
  <defs>
    <linearGradient id="htGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FCA5A5"/>
      <stop offset="40%" stop-color="#EF4444"/>
      <stop offset="100%" stop-color="#991B1B"/>
    </linearGradient>
  </defs>
  <path d="M24 12 C20 6 10 6 6 14 C2 24 16 34 24 42 C32 34 46 24 42 14 C38 6 28 6 24 12 Z" fill="url(#htGrad)" stroke="#2B180A" stroke-width="2.5"/>
  <ellipse cx="14" cy="14" rx="4" ry="2" fill="#FFFFFF" opacity="0.65" transform="rotate(-30 14 14)"/>
</svg>
`,

  // 31. Icon Lực Chiến (CP)
  icon_cp: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48">
  <defs>
    <linearGradient id="cpGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FEF08A"/>
      <stop offset="50%" stop-color="#F59E0B"/>
      <stop offset="100%" stop-color="#DC2626"/>
    </linearGradient>
  </defs>
  <polygon points="28,4 12,26 24,26 18,44 36,20 24,20" fill="url(#cpGrad)" stroke="#2B180A" stroke-width="2.5"/>
  <polygon points="27,8 16,24 23,24 19,38 31,21 24,21" fill="#FEF08A" opacity="0.75"/>
</svg>
`,

  // 32. Loa Âm Thanh (Sound On)
  sound_on: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48">
  <defs>
    <linearGradient id="sndGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#93C5FD"/>
      <stop offset="50%" stop-color="#3B82F6"/>
      <stop offset="100%" stop-color="#1D4ED8"/>
    </linearGradient>
  </defs>
  <polygon points="8,18 16,18 26,10 26,38 16,30 8,30" fill="url(#sndGrad)" stroke="#2B180A" stroke-width="2.5"/>
  <path d="M32 16 C36 20 36 28 32 32" fill="none" stroke="#FDE047" stroke-width="3" stroke-linecap="round"/>
  <path d="M37 11 C43 18 43 30 37 37" fill="none" stroke="#FDE047" stroke-width="3" stroke-linecap="round"/>
</svg>
`,

  // 33. Loa Tắt (Sound Off)
  sound_off: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48">
  <defs>
    <linearGradient id="sndOffGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#94A3B8"/>
      <stop offset="50%" stop-color="#475569"/>
      <stop offset="100%" stop-color="#1E293B"/>
    </linearGradient>
  </defs>
  <polygon points="8,18 16,18 26,10 26,38 16,30 8,30" fill="url(#sndOffGrad)" stroke="#2B180A" stroke-width="2.5"/>
  <line x1="30" y1="18" x2="42" y2="30" stroke="#EF4444" stroke-width="3.5" stroke-linecap="round"/>
  <line x1="42" y1="18" x2="30" y2="30" stroke="#EF4444" stroke-width="3.5" stroke-linecap="round"/>
</svg>
`,

  // 34. Icon Hộ Giáp (Armor / ARM)
  icon_armor: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48">
  <defs>
    <linearGradient id="armGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#E9D5FF"/>
      <stop offset="40%" stop-color="#C084FC"/>
      <stop offset="100%" stop-color="#7E22CE"/>
    </linearGradient>
  </defs>
  <!-- Áo giáp sắt tím huyền thoại -->
  <path d="M14 6 L20 12 L28 12 L34 6 L40 14 L36 24 L36 42 L12 42 L12 24 L8 14 Z" fill="url(#armGrad)" stroke="#2B180A" stroke-width="2.5"/>
  <path d="M20 14 L28 14 L28 38 L20 38 Z" fill="#9333EA" stroke="#2B180A" stroke-width="1.5"/>
  <circle cx="24" cy="24" r="3" fill="#FEF08A" stroke="#2B180A" stroke-width="1.2"/>
  <line x1="16" y1="20" x2="32" y2="20" stroke="#F3E8FF" stroke-width="1.5"/>
</svg>
`,

  // 35. Icon Sát Thương Cháy (DMG)
  icon_fire_dmg: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48">
  <defs>
    <linearGradient id="fireGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FEF08A"/>
      <stop offset="40%" stop-color="#F97316"/>
      <stop offset="100%" stop-color="#DC2626"/>
    </linearGradient>
  </defs>
  <!-- Ngọn lửa sát thương rực cháy -->
  <path d="M24 4 C28 12 38 18 38 28 C38 38 30 44 24 44 C18 44 10 38 10 28 C10 20 18 14 20 8 C22 14 28 18 24 4 Z" fill="url(#fireGrad)" stroke="#2B180A" stroke-width="2.5"/>
  <path d="M24 18 C26 24 30 28 30 34 C30 38 26 40 24 40 C22 40 18 38 18 34 C18 28 22 24 24 18 Z" fill="#FEF08A" opacity="0.85"/>
</svg>
`,

  // 36. Thumbnail Bản đồ: Đảo Gà (Chicken Island)
  map_chicken_island: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 48" width="64" height="48">
  <defs>
    <linearGradient id="skyChicken" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#38BDF8"/>
      <stop offset="100%" stop-color="#BAE6FD"/>
    </linearGradient>
    <linearGradient id="islandRock" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#4ADE80"/>
      <stop offset="25%" stop-color="#16A34A"/>
      <stop offset="100%" stop-color="#78350F"/>
    </linearGradient>
  </defs>
  <rect width="64" height="48" rx="4" fill="url(#skyChicken)"/>
  <!-- Đảo đá lơ lửng -->
  <path d="M8 28 Q20 22 32 24 Q48 20 56 26 L50 42 Q32 46 14 40 Z" fill="url(#islandRock)" stroke="#2B180A" stroke-width="2"/>
  <!-- Mào gà biểu tượng trên đảo -->
  <circle cx="28" cy="20" r="5" fill="#EF4444" stroke="#2B180A" stroke-width="1.2"/>
  <circle cx="34" cy="18" r="4" fill="#FACC15" stroke="#2B180A" stroke-width="1.2"/>
</svg>
`,

  // 37. Thumbnail Bản đồ: Lâu Đài Cổ (Ancient Castle)
  map_ancient_castle: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 48" width="64" height="48">
  <defs>
    <linearGradient id="nightSky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#0F172A"/>
      <stop offset="100%" stop-color="#312E81"/>
    </linearGradient>
    <linearGradient id="castleStone" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#94A3B8"/>
      <stop offset="50%" stop-color="#475569"/>
      <stop offset="100%" stop-color="#1E293B"/>
    </linearGradient>
  </defs>
  <rect width="64" height="48" rx="4" fill="url(#nightSky)"/>
  <!-- Trăng tròn -->
  <circle cx="50" cy="12" r="6" fill="#FEF08A" opacity="0.9"/>
  <!-- Tháp lâu đài bậc thang -->
  <path d="M12 48 L12 24 L16 24 L16 20 L22 20 L22 24 L30 24 L30 16 L38 16 L38 24 L46 24 L46 20 L52 20 L52 48 Z" fill="url(#castleStone)" stroke="#2B180A" stroke-width="2"/>
  <rect x="24" y="28" width="6" height="10" rx="3" fill="#FDE047"/>
</svg>
`,

  // 38. Thumbnail Bản đồ: Hẻm Núi Gió (Windy Canyon)
  map_windy_canyon: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 48" width="64" height="48">
  <defs>
    <linearGradient id="sunsetSky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#F97316"/>
      <stop offset="60%" stop-color="#FBBF24"/>
      <stop offset="100%" stop-color="#FEF08A"/>
    </linearGradient>
    <linearGradient id="canyonRock" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#B45309"/>
      <stop offset="50%" stop-color="#78350F"/>
      <stop offset="100%" stop-color="#451A03"/>
    </linearGradient>
  </defs>
  <rect width="64" height="48" rx="4" fill="url(#sunsetSky)"/>
  <!-- Hẻm núi vách đứng 2 bên -->
  <path d="M0 48 L0 20 L16 28 L22 48 Z" fill="url(#canyonRock)" stroke="#2B180A" stroke-width="2"/>
  <path d="M64 48 L64 16 L44 26 L38 48 Z" fill="url(#canyonRock)" stroke="#2B180A" stroke-width="2"/>
  <!-- Dải gió xoáy lượn sóng -->
  <path d="M12 18 Q26 12 36 22 T56 16" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" opacity="0.85"/>
</svg>
`,

  // 39. Nút Về Sảnh (Exit Door Icon)
  icon_exit: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48">
  <defs>
    <linearGradient id="exitDoorGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FDE047"/>
      <stop offset="50%" stop-color="#D97706"/>
      <stop offset="100%" stop-color="#78350F"/>
    </linearGradient>
    <linearGradient id="exitArrowGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#93C5FD"/>
      <stop offset="50%" stop-color="#3B82F6"/>
      <stop offset="100%" stop-color="#1E3A8A"/>
    </linearGradient>
  </defs>
  <rect x="6" y="6" width="18" height="36" rx="2" fill="url(#exitDoorGrad)" stroke="#2B180A" stroke-width="2.5"/>
  <circle cx="20" cy="24" r="2" fill="#FEF08A" stroke="#2B180A" stroke-width="1"/>
  <path d="M22 24 L38 24 M32 17 L39 24 L32 31" fill="none" stroke="url(#exitArrowGrad)" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M22 24 L38 24 M32 17 L39 24 L32 31" fill="none" stroke="#60A5FA" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
`,

  // 40. Nút Đóng Modal (Close Cross Icon)
  icon_close: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48">
  <defs>
    <linearGradient id="closeGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#F87171"/>
      <stop offset="40%" stop-color="#EF4444"/>
      <stop offset="100%" stop-color="#991B1B"/>
    </linearGradient>
  </defs>
  <circle cx="24" cy="24" r="21" fill="url(#closeGrad)" stroke="#2B180A" stroke-width="3"/>
  <ellipse cx="24" cy="14" rx="14" ry="7" fill="#FFFFFF" opacity="0.4"/>
  <line x1="14" y1="14" x2="34" y2="34" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/>
  <line x1="34" y1="14" x2="14" y2="34" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/>
  <line x1="14" y1="14" x2="34" y2="34" stroke="#2B180A" stroke-width="1.5" stroke-linecap="round"/>
  <line x1="34" y1="14" x2="14" y2="34" stroke="#2B180A" stroke-width="1.5" stroke-linecap="round"/>
</svg>
`,

  // 41. Dấu Tích Chọn (Checkmark Badge Icon)
  icon_check: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48">
  <defs>
    <linearGradient id="checkGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#86EFAC"/>
      <stop offset="40%" stop-color="#22C55E"/>
      <stop offset="100%" stop-color="#15803D"/>
    </linearGradient>
  </defs>
  <circle cx="24" cy="24" r="21" fill="url(#checkGrad)" stroke="#2B180A" stroke-width="3"/>
  <ellipse cx="24" cy="14" rx="14" ry="7" fill="#FFFFFF" opacity="0.4"/>
  <path d="M12 24 L20 32 L36 16" fill="none" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M12 24 L20 32 L36 16" fill="none" stroke="#2B180A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
`,

  // 42. Mũi tên Hợp Thành (Right Golden Arrow)
  icon_arrow_right: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48">
  <defs>
    <linearGradient id="arrowRGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FEF08A"/>
      <stop offset="40%" stop-color="#FACC15"/>
      <stop offset="100%" stop-color="#D97706"/>
    </linearGradient>
  </defs>
  <path d="M8 20 L24 20 L24 12 L40 24 L24 36 L24 28 L8 28 Z" fill="url(#arrowRGrad)" stroke="#2B180A" stroke-width="2.5"/>
  <path d="M10 22 L24 22 L24 16 L34 24 L24 32 L24 26 L10 26 Z" fill="#FFFFFF" opacity="0.45"/>
</svg>
`,

  // 43. Túi Đồ Trang Bị (Backpack Icon)
  icon_bag: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48">
  <defs>
    <linearGradient id="bagGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#38BDF8"/>
      <stop offset="40%" stop-color="#0284C7"/>
      <stop offset="100%" stop-color="#0369A1"/>
    </linearGradient>
  </defs>
  <rect x="10" y="14" width="28" height="28" rx="6" fill="url(#bagGrad)" stroke="#2B180A" stroke-width="2.5"/>
  <path d="M18 14 C18 8 30 8 30 14" fill="none" stroke="#FDE047" stroke-width="3" stroke-linecap="round"/>
  <rect x="16" y="24" width="16" height="12" rx="3" fill="#0F172A" stroke="#2B180A" stroke-width="1.5"/>
  <circle cx="24" cy="30" r="2" fill="#FACC15"/>
  <ellipse cx="24" cy="20" rx="10" ry="4" fill="#FFFFFF" opacity="0.35"/>
</svg>
`,

  // 44. Tiệm Rèn (Anvil & Hammer Icon)
  icon_anvil: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48">
  <defs>
    <linearGradient id="anvilGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FCD34D"/>
      <stop offset="40%" stop-color="#D97706"/>
      <stop offset="100%" stop-color="#78350F"/>
    </linearGradient>
  </defs>
  <rect x="10" y="8" width="28" height="14" rx="3" fill="url(#anvilGrad)" stroke="#2B180A" stroke-width="2.5"/>
  <rect x="21" y="22" width="6" height="20" rx="2" fill="#78350F" stroke="#2B180A" stroke-width="2"/>
  <ellipse cx="24" cy="13" rx="10" ry="3" fill="#FFFFFF" opacity="0.45"/>
  <line x1="28" y1="10" x2="34" y2="10" stroke="#FEF08A" stroke-width="2"/>
</svg>
`,

  // 45. Nón Chiến Binh (Knight Helmet)
  equip_hat: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <defs>
    <linearGradient id="helmGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FEF08A"/>
      <stop offset="35%" stop-color="#EAB308"/>
      <stop offset="70%" stop-color="#B45309"/>
      <stop offset="100%" stop-color="#78350F"/>
    </linearGradient>
    <linearGradient id="plumeGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FCA5A5"/>
      <stop offset="40%" stop-color="#EF4444"/>
      <stop offset="100%" stop-color="#991B1B"/>
    </linearGradient>
  </defs>
  <!-- Chỏm lông vũ dũng sĩ đỏ rực trên đỉnh nón -->
  <path d="M32 4 C22 4 18 14 18 20 C24 16 34 16 46 20 C46 14 42 4 32 4 Z" fill="url(#plumeGrad)" stroke="#2B180A" stroke-width="2.5"/>
  <ellipse cx="32" cy="10" rx="8" ry="3" fill="#FFFFFF" opacity="0.4"/>
  <!-- Thân nón giác đấu kim loại vàng đồng -->
  <path d="M16 22 C16 16 24 14 32 14 C40 14 48 16 48 22 L50 38 C50 50 42 56 32 58 C22 56 14 50 14 38 Z" fill="url(#helmGrad)" stroke="#2B180A" stroke-width="3"/>
  <!-- Khe ngắm chữ T của hiệp sĩ giác đấu -->
  <path d="M22 30 L42 30 L42 36 L34 36 L34 46 L30 46 L30 36 L22 36 Z" fill="#0F172A" stroke="#2B180A" stroke-width="2"/>
  <circle cx="26" cy="33" r="1.5" fill="#FEF08A"/>
  <circle cx="38" cy="33" r="1.5" fill="#FEF08A"/>
  <!-- Đinh tán 2 bên má -->
  <circle cx="18" cy="40" r="2" fill="#FEF08A" stroke="#2B180A" stroke-width="1"/>
  <circle cx="46" cy="40" r="2" fill="#FEF08A" stroke="#2B180A" stroke-width="1"/>
  <ellipse cx="32" cy="22" rx="10" ry="4" fill="#FFFFFF" opacity="0.35"/>
</svg>
`,

  // 46. Áo Giáp Dũng Sĩ (Dragon Breastplate)
  equip_cloth: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <defs>
    <linearGradient id="armorBodyGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FEF08A"/>
      <stop offset="30%" stop-color="#F59E0B"/>
      <stop offset="70%" stop-color="#B45309"/>
      <stop offset="100%" stop-color="#78350F"/>
    </linearGradient>
    <linearGradient id="rubyCoreGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FCA5A5"/>
      <stop offset="50%" stop-color="#EF4444"/>
      <stop offset="100%" stop-color="#7F1D1D"/>
    </linearGradient>
  </defs>
  <!-- Tấm giáp vai nhô cao 2 bên (Pauldrons) -->
  <path d="M12 18 C8 12 16 8 22 14 L24 24 L12 24 Z" fill="url(#armorBodyGrad)" stroke="#2B180A" stroke-width="2.5"/>
  <path d="M52 18 C56 12 48 8 42 14 L40 24 L52 24 Z" fill="url(#armorBodyGrad)" stroke="#2B180A" stroke-width="2.5"/>
  <!-- Thân áo giáp dũng sĩ cơ bắp vát kim cương -->
  <path d="M20 14 L32 18 L44 14 L48 30 L42 46 L32 58 L22 46 L16 30 Z" fill="url(#armorBodyGrad)" stroke="#2B180A" stroke-width="3"/>
  <!-- Hạt ngọc Ruby tâm điểm ngực áo -->
  <polygon points="32,24 38,32 32,40 26,32" fill="url(#rubyCoreGrad)" stroke="#2B180A" stroke-width="2"/>
  <circle cx="32" cy="32" r="2.5" fill="#FFFFFF" opacity="0.75"/>
  <!-- Vạch cơ bụng & hoa văn vảy rồng -->
  <path d="M26 44 L32 48 L38 44 M28 50 L32 54 L36 50" fill="none" stroke="#78350F" stroke-width="2" stroke-linecap="round"/>
  <ellipse cx="32" cy="20" rx="6" ry="2.5" fill="#FFFFFF" opacity="0.4"/>
</svg>
`,

  // 47. Đôi Cánh Ác Ma Hắc Ám (Demon Wings)
  equip_wing: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <defs>
    <linearGradient id="demonWingGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#E9D5FF"/>
      <stop offset="35%" stop-color="#A855F7"/>
      <stop offset="70%" stop-color="#6B21A8"/>
      <stop offset="100%" stop-color="#3B0764"/>
    </linearGradient>
    <linearGradient id="boneGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FEF08A"/>
      <stop offset="50%" stop-color="#CA8A04"/>
      <stop offset="100%" stop-color="#78350F"/>
    </linearGradient>
  </defs>
  <!-- Màng cánh dơi ác ma bên trái & phải -->
  <path d="M32 36 C24 24 10 14 4 20 C2 30 10 44 14 52 C18 46 22 48 26 44 C28 40 30 42 32 36 Z" fill="url(#demonWingGrad)" stroke="#2B180A" stroke-width="2.5"/>
  <path d="M32 36 C40 24 54 14 60 20 C62 30 54 44 50 52 C46 46 42 48 38 44 C36 40 34 42 32 36 Z" fill="url(#demonWingGrad)" stroke="#2B180A" stroke-width="2.5"/>
  <!-- Khung xương móng vuốt cánh hoàng kim -->
  <path d="M32 36 Q18 20 6 18 Q2 12 8 14 Q20 24 32 36" fill="url(#boneGrad)" stroke="#2B180A" stroke-width="2.5"/>
  <path d="M32 36 Q46 20 58 18 Q62 12 56 14 Q44 24 32 36" fill="url(#boneGrad)" stroke="#2B180A" stroke-width="2.5"/>
  <circle cx="32" cy="36" r="4.5" fill="#FACC15" stroke="#2B180A" stroke-width="1.8"/>
  <ellipse cx="14" cy="28" rx="4" ry="1.5" fill="#FFFFFF" opacity="0.4" transform="rotate(-30 14 28)"/>
  <ellipse cx="50" cy="28" rx="4" ry="1.5" fill="#FFFFFF" opacity="0.4" transform="rotate(30 50 28)"/>
</svg>
`,

  // 48. Nhẫn Định Mệnh (Destiny Ruby Ring)
  equip_ring: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <defs>
    <linearGradient id="ringBandGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FEF08A"/>
      <stop offset="40%" stop-color="#EAB308"/>
      <stop offset="80%" stop-color="#B45309"/>
      <stop offset="100%" stop-color="#78350F"/>
    </linearGradient>
    <linearGradient id="ringRubyGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FCA5A5"/>
      <stop offset="35%" stop-color="#EF4444"/>
      <stop offset="70%" stop-color="#B91C1C"/>
      <stop offset="100%" stop-color="#450A0A"/>
    </linearGradient>
  </defs>
  <!-- Vành nhẫn vàng 3D dập nổi -->
  <ellipse cx="32" cy="40" rx="20" ry="15" fill="none" stroke="url(#ringBandGrad)" stroke-width="8"/>
  <ellipse cx="32" cy="40" rx="20" ry="15" fill="none" stroke="#2B180A" stroke-width="2"/>
  <!-- Chấu giữ viên ngọc (Crown prongs) -->
  <polygon points="22,24 26,14 38,14 42,24 38,26 26,26" fill="url(#ringBandGrad)" stroke="#2B180A" stroke-width="2"/>
  <!-- Viên Hồng Ngọc Ruby hình trái tim giác cắt kim cương -->
  <path d="M32 10 C32 6 24 4 22 10 C20 16 32 26 32 26 C32 26 44 16 42 10 C40 4 32 6 32 10 Z" fill="url(#ringRubyGrad)" stroke="#2B180A" stroke-width="2.5"/>
  <!-- Điểm lóe sáng lấp lánh (Sparkle Glint) -->
  <polygon points="26,10 27,12 29,12 27,14 28,16 26,15 24,16 25,14 23,12 25,12" fill="#FFFFFF"/>
  <ellipse cx="32" cy="48" rx="8" ry="2" fill="#FFFFFF" opacity="0.45"/>
</svg>
`,

  // 49. Vòng Tay Lam Tinh (Sapphire Star Bracelet)
  equip_bracelet: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <defs>
    <linearGradient id="braceMetal" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#F1F5F9"/>
      <stop offset="30%" stop-color="#CBD5E1"/>
      <stop offset="70%" stop-color="#64748B"/>
      <stop offset="100%" stop-color="#334155"/>
    </linearGradient>
    <linearGradient id="sapphireGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#BAE6FD"/>
      <stop offset="30%" stop-color="#38BDF8"/>
      <stop offset="70%" stop-color="#0284C7"/>
      <stop offset="100%" stop-color="#0C4A6E"/>
    </linearGradient>
  </defs>
  <!-- Vòng bạch kim 3D uốn cong -->
  <ellipse cx="32" cy="34" rx="22" ry="16" fill="none" stroke="url(#braceMetal)" stroke-width="9"/>
  <ellipse cx="32" cy="34" rx="22" ry="16" fill="none" stroke="#2B180A" stroke-width="2"/>
  <!-- 3 Viên Lam Tinh ngọc bích tỏa sáng -->
  <ellipse cx="32" cy="20" rx="8" ry="6" fill="url(#sapphireGrad)" stroke="#2B180A" stroke-width="2.2"/>
  <ellipse cx="16" cy="28" rx="6" ry="4.5" fill="url(#sapphireGrad)" stroke="#2B180A" stroke-width="1.8"/>
  <ellipse cx="48" cy="28" rx="6" ry="4.5" fill="url(#sapphireGrad)" stroke="#2B180A" stroke-width="1.8"/>
  <!-- Điểm phản chiếu ánh sao -->
  <circle cx="30" cy="18" r="2" fill="#FFFFFF"/>
  <ellipse cx="32" cy="44" rx="10" ry="2.5" fill="#FFFFFF" opacity="0.5"/>
</svg>
`,

  // 50. Dây Chuyền Thần Long (Dragon Emerald Necklace)
  equip_necklace: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <defs>
    <linearGradient id="chainGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FEF08A"/>
      <stop offset="50%" stop-color="#EAB308"/>
      <stop offset="100%" stop-color="#78350F"/>
    </linearGradient>
    <linearGradient id="emeraldGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#BBF7D0"/>
      <stop offset="35%" stop-color="#22C55E"/>
      <stop offset="70%" stop-color="#15803D"/>
      <stop offset="100%" stop-color="#052E16"/>
    </linearGradient>
  </defs>
  <!-- Dây xích vàng cung tròn -->
  <path d="M12 12 Q32 38 52 12" fill="none" stroke="url(#chainGrad)" stroke-width="4.5" stroke-linecap="round"/>
  <path d="M12 12 Q32 38 52 12" fill="none" stroke="#2B180A" stroke-width="1.5" stroke-dasharray="3 3"/>
  <!-- Mặt dây chuyền hình giọt lệ Bích Ngọc Bảo Hộ -->
  <path d="M32 26 C22 36 20 48 32 58 C44 48 42 36 32 26 Z" fill="url(#emeraldGrad)" stroke="#2B180A" stroke-width="3"/>
  <!-- Khung viền vàng quanh mặt ngọc -->
  <path d="M32 30 C26 38 24 46 32 54 C40 46 38 38 32 30 Z" fill="none" stroke="#FEF08A" stroke-width="1.8"/>
  <circle cx="32" cy="42" r="3" fill="#FFFFFF" opacity="0.6"/>
</svg>
`,

  // 51. Bùa Bảo Hộ (Protection Talisman Shield)
  protection_charm: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <defs>
    <linearGradient id="protScroll" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FEF08A"/>
      <stop offset="40%" stop-color="#FBBF24"/>
      <stop offset="100%" stop-color="#D97706"/>
    </linearGradient>
    <linearGradient id="protShield" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#86EFAC"/>
      <stop offset="40%" stop-color="#22C55E"/>
      <stop offset="100%" stop-color="#14532D"/>
    </linearGradient>
  </defs>
  <!-- Cuộn lụa lá bùa hình khiên hoàng kim -->
  <path d="M16 10 L48 10 L52 38 Q32 58 12 38 Z" fill="url(#protScroll)" stroke="#2B180A" stroke-width="3"/>
  <path d="M20 14 L44 14 L48 36 Q32 52 16 36 Z" fill="#78350F" opacity="0.25"/>
  <!-- Khiên ngọc bảo vệ màu ngọc lục bảo chính giữa -->
  <path d="M22 18 L42 18 L44 34 Q32 46 20 34 Z" fill="url(#protShield)" stroke="#2B180A" stroke-width="2.5"/>
  <!-- Biểu tượng chữ An / Kim Cang bảo vệ -->
  <path d="M32 22 L32 40 M26 28 L38 28" fill="none" stroke="#FEF08A" stroke-width="3" stroke-linecap="round"/>
  <circle cx="32" cy="22" r="3" fill="#FFFFFF"/>
  <!-- Dải tua rua đỏ trên đỉnh bùa -->
  <rect x="28" y="2" width="8" height="8" rx="2" fill="#EF4444" stroke="#2B180A" stroke-width="1.8"/>
  <ellipse cx="32" cy="14" rx="8" ry="2" fill="#FFFFFF" opacity="0.5"/>
</svg>
`,

  // 52. Bùa May Mắn 15% (Lucky Charm 15%)
  lucky_charm_15: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <defs>
    <linearGradient id="cloverGrad15" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#86EFAC"/>
      <stop offset="40%" stop-color="#22C55E"/>
      <stop offset="100%" stop-color="#15803D"/>
    </linearGradient>
    <linearGradient id="badge15" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FDE047"/>
      <stop offset="50%" stop-color="#EAB308"/>
      <stop offset="100%" stop-color="#CA8A04"/>
    </linearGradient>
  </defs>
  <!-- Dây ruy băng lụa đỏ treo bùa -->
  <path d="M30 4 L34 4 L36 18 L28 18 Z" fill="#EF4444" stroke="#2B180A" stroke-width="2"/>
  <!-- Cỏ 4 lá may mắn Gunny dập nổi -->
  <g transform="translate(32 30)">
    <circle cx="-10" cy="-10" r="9" fill="url(#cloverGrad15)" stroke="#2B180A" stroke-width="2"/>
    <circle cx="10" cy="-10" r="9" fill="url(#cloverGrad15)" stroke="#2B180A" stroke-width="2"/>
    <circle cx="-10" cy="10" r="9" fill="url(#cloverGrad15)" stroke="#2B180A" stroke-width="2"/>
    <circle cx="10" cy="10" r="9" fill="url(#cloverGrad15)" stroke="#2B180A" stroke-width="2"/>
    <circle cx="0" cy="0" r="5" fill="#FEF08A" stroke="#2B180A" stroke-width="1.5"/>
  </g>
  <!-- Huy hiệu chữ 15% viền đen sắc nét -->
  <rect x="14" y="44" width="36" height="18" rx="5" fill="url(#badge15)" stroke="#2B180A" stroke-width="2.5"/>
  <text x="32" y="58" font-family="'Impact', 'Arial Black', sans-serif" font-size="14" font-weight="900" fill="#2B180A" text-anchor="middle">+15%</text>
</svg>
`,

  // 53. Bùa May Mắn 25% (Lucky Charm 25% Hoàng Kim)
  lucky_charm_25: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <defs>
    <linearGradient id="cloverGrad25" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FEF08A"/>
      <stop offset="35%" stop-color="#FACC15"/>
      <stop offset="70%" stop-color="#EAB308"/>
      <stop offset="100%" stop-color="#B45309"/>
    </linearGradient>
    <linearGradient id="badge25" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#F87171"/>
      <stop offset="50%" stop-color="#EF4444"/>
      <stop offset="100%" stop-color="#991B1B"/>
    </linearGradient>
  </defs>
  <!-- Ruy băng lụa tím hoàng gia -->
  <path d="M30 4 L34 4 L36 18 L28 18 Z" fill="#9333EA" stroke="#2B180A" stroke-width="2"/>
  <!-- Cỏ 4 lá bằng vàng khối phát sáng -->
  <g transform="translate(32 30)">
    <circle cx="-10" cy="-10" r="9" fill="url(#cloverGrad25)" stroke="#2B180A" stroke-width="2.5"/>
    <circle cx="10" cy="-10" r="9" fill="url(#cloverGrad25)" stroke="#2B180A" stroke-width="2.5"/>
    <circle cx="-10" cy="10" r="9" fill="url(#cloverGrad25)" stroke="#2B180A" stroke-width="2.5"/>
    <circle cx="10" cy="10" r="9" fill="url(#cloverGrad25)" stroke="#2B180A" stroke-width="2.5"/>
    <circle cx="0" cy="0" r="5" fill="#EF4444" stroke="#2B180A" stroke-width="1.8"/>
  </g>
  <!-- Huy hiệu đỏ rực chữ 25% -->
  <rect x="14" y="44" width="36" height="18" rx="5" fill="url(#badge25)" stroke="#2B180A" stroke-width="2.5"/>
  <text x="32" y="58" font-family="'Impact', 'Arial Black', sans-serif" font-size="14" font-weight="900" fill="#FEF08A" stroke="#2B180A" stroke-width="1.5" text-anchor="middle" paint-order="stroke fill">+25%</text>
</svg>
`,

  // 54. Mũi Khoan Cấp 1 (Bronze Drill Lv1)
  drill_1: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <defs>
    <linearGradient id="drillBronze" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FCD34D"/>
      <stop offset="40%" stop-color="#D97706"/>
      <stop offset="100%" stop-color="#78350F"/>
    </linearGradient>
  </defs>
  <!-- Trục kẹp mũi khoan -->
  <rect x="22" y="6" width="20" height="16" rx="3" fill="#475569" stroke="#2B180A" stroke-width="2.5"/>
  <!-- Thân mũi khoan xoắn ốc đồng thau -->
  <polygon points="24,22 40,22 36,46 32,58 28,46" fill="url(#drillBronze)" stroke="#2B180A" stroke-width="3"/>
  <!-- Rãnh xoắn ốc thoát phoi -->
  <path d="M25 26 L39 32 M26 36 L38 42 M27 46 L35 50" fill="none" stroke="#2B180A" stroke-width="2.5" stroke-linecap="round"/>
  <!-- Tia lửa điện vàng -->
  <circle cx="32" cy="58" r="3" fill="#FEF08A" stroke="#2B180A" stroke-width="1"/>
</svg>
`,

  // 55. Mũi Khoan Cấp 2 (Diamond Titanium Drill Lv2)
  drill_2: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <defs>
    <linearGradient id="drillTitan" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#E0F2FE"/>
      <stop offset="35%" stop-color="#38BDF8"/>
      <stop offset="70%" stop-color="#0284C7"/>
      <stop offset="100%" stop-color="#082F49"/>
    </linearGradient>
  </defs>
  <!-- Trục kẹp titan công nghệ cao -->
  <rect x="20" y="6" width="24" height="16" rx="4" fill="#1E293B" stroke="#2B180A" stroke-width="2.5"/>
  <rect x="24" y="10" width="16" height="4" fill="#38BDF8"/>
  <!-- Mũi khoan kim cương titan xoắn kép -->
  <polygon points="22,22 42,22 38,48 32,60 26,48" fill="url(#drillTitan)" stroke="#2B180A" stroke-width="3"/>
  <!-- Rãnh xoắn plasma phát sáng -->
  <path d="M23 26 L41 32 M24 36 L40 42 M26 46 L37 51" fill="none" stroke="#E0F2FE" stroke-width="3" stroke-linecap="round"/>
  <path d="M23 26 L41 32 M24 36 L40 42 M26 46 L37 51" fill="none" stroke="#0284C7" stroke-width="1.5" stroke-linecap="round"/>
  <!-- Lõi tia laser xanh bộc phá tại đầu mũi khoan -->
  <circle cx="32" cy="60" r="4" fill="#FDE047" stroke="#2B180A" stroke-width="1.5"/>
</svg>
`,
  treasure_key: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <defs>
    <linearGradient id="keyGold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FEF9C3"/>
      <stop offset="45%" stop-color="#FACC15"/>
      <stop offset="100%" stop-color="#B45309"/>
    </linearGradient>
  </defs>
  <circle cx="20" cy="24" r="13" fill="url(#keyGold)" stroke="#2B180A" stroke-width="3"/>
  <circle cx="20" cy="24" r="5" fill="#EF4444" stroke="#2B180A" stroke-width="2"/>
  <path d="M30 28 L54 48 L48 54 L43 49 L38 54 L33 49 L27 33 Z" fill="url(#keyGold)" stroke="#2B180A" stroke-width="2.6" stroke-linejoin="round"/>
</svg>
`,
  treasure_chest: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <defs>
    <linearGradient id="chestWood" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#B45309"/>
      <stop offset="100%" stop-color="#451A03"/>
    </linearGradient>
    <linearGradient id="chestGold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FEF08A"/>
      <stop offset="100%" stop-color="#D97706"/>
    </linearGradient>
  </defs>
  <path d="M8 26 Q32 10 56 26 L54 54 L10 54 Z" fill="url(#chestWood)" stroke="#2B180A" stroke-width="3"/>
  <rect x="8" y="26" width="48" height="7" fill="url(#chestGold)" stroke="#2B180A" stroke-width="2.2"/>
  <rect x="16" y="20" width="6" height="34" fill="url(#chestGold)" stroke="#2B180A" stroke-width="1.8"/>
  <rect x="42" y="20" width="6" height="34" fill="url(#chestGold)" stroke="#2B180A" stroke-width="1.8"/>
  <rect x="26" y="28" width="12" height="12" rx="3" fill="#EF4444" stroke="#2B180A" stroke-width="2.2"/>
  <circle cx="32" cy="34" r="2.5" fill="#FEF08A"/>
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
    // Keep the vector fallback visible until the corresponding sprite is ready.
    for (const key of ['weapon_brick', 'weapon_thunder', 'weapon_fridge', 'weapon_bazooka', 'weapon_boomerang', 'gold_coin']) {
      const sprite = new Image();
      sprite.onload = () => this.iconImages.set(key, sprite);
      sprite.src = '/art/' + key + '.webp';
    }
    for (const key of [
      'equip_hat', 'hat_royal', 'hat_boss_tyrant', 'equip_cloth', 'cloth_mage',
      'equip_wing', 'wing_angel', 'wing_phoenix', 'equip_ring', 'ring_dragon_1',
      'equip_bracelet', 'bracelet_phoenix_1', 'equip_necklace', 'treasure_key',
      'wp_golden_chicken', 'wp_storm_boomerang'
    ]) {
      const sprite = new Image();
      sprite.onload = () => this.iconImages.set(key, sprite);
      sprite.src = '/art/gear/' + key + '.webp';
    }
    this.loaded = true;
  }

  public isLoaded(): boolean {
    return this.loaded;
  }

  public resolveKey(key: string): string {
    if (key === 'ice_bullet') return 'freeze';
    if (key === 'stealth') return 'invis';
    if (key === 'hat_knight') return 'equip_hat';
    if (key === 'cloth_armor') return 'equip_cloth';
    if (key === 'wing_demon') return 'equip_wing';
    if (key === 'ring_love_1' || key === 'ring_love') return 'equip_ring';
    if (key === 'bracelet_star_1' || key === 'bracelet_star') return 'equip_bracelet';
    if (key === 'necklace') return 'equip_necklace';
    if (key === 'cons_enhance_stone') return 'enhance_stone';
    if (key === 'cons_lucky_15') return 'lucky_charm_15';
    if (key === 'cons_treasure_key') return 'treasure_key';
    if (key === 'cons_lucky_25') return 'lucky_charm_25';
    if (key === 'cons_protect') return 'protection_charm';
    if (key === 'cons_drill_1') return 'drill_1';
    if (key === 'cons_drill_2') return 'drill_2';
    return key;
  }

  public getIcon(key: string): HTMLImageElement | undefined {
    return this.iconImages.get(this.resolveKey(key));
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
    const resolved = this.resolveKey(key);
    const img = this.iconImages.get(resolved);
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
