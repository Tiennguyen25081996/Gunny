# TÀI LIỆU ĐẶC TẢ KỸ THUẬT & HƯỚNG DẪN XÂY DỰNG GAME GUNNY WEB (DDTANK CLONE)

> **Hướng dẫn sử dụng cho AI Coding Agent (Gemini 3.8 Flash):**
> Đây là bản thiết kế kỹ thuật **toàn diện (All-in-One)** để xây dựng game **Gunny Web** trung thành nhất với phiên bản Gunny cổ điển (Flash 2009–2012), bao gồm đầy đủ cơ chế chiến đấu, đồ họa Glossy Cartoon, Túi đồ, Khảm Ngọc và Tiệm Rèn Cường Hóa (+1 đến +12).
> **Quy tắc tuyệt đối:**
> 1. **Không** sử dụng hình ảnh hoặc âm thanh tải từ URL bên ngoài (tránh lỗi 404/CORS). Toàn bộ đồ họa nhân vật, vũ khí, bản đồ, icon UI phải được vẽ bằng **HTML5 Canvas 2D** và **Inline SVG**, âm thanh tổng hợp bằng **Web Audio API**.
> 2. **Cấm tuyệt đối** dùng giao diện phẳng hiện đại (Flat UI) và **cấm dùng Emoji** làm icon đạo cụ/trang bị.

---

## 1. TỔNG QUAN DỰ ÁN & TECH STACK

### 1.1. Mục tiêu cốt lõi
* **Địa hình phá hủy từng pixel (Pixel-perfect Destructible Terrain):** Đạn nổ khoét hố thật, có viền cháy xém, nhân vật rơi theo trọng lực và có thể bị **đào rơi hố (Fall Death)**.
* **Vật lý đạn đạo chuẩn xác:** Chịu ảnh hưởng của góc bắn thật (góc súng + độ dốc địa hình), lực bắn (`0–100`), trọng lực và sức gió (`-5.0` đến `+5.0`).
* **Hệ thống Delay chiến thuật:** Thứ tự lượt đi quyết định bởi chỉ số `Delay` tích lũy.
* **Hệ thống Đạo cụ & Nộ khí (POW):** Đầy đủ combo kinh điển (`+2`, `+1`, `3 Tia`, `+50%`, `Máy bay`, `Băng`, `Hồi máu`, `Tàng hình`, `POW`).
* **Hệ thống RPG chuẩn Gunny:** 7 chỉ số gốc, Lực chiến, **Túi đồ**, **Khảm Ngọc / Đục lỗ / Hợp thành**, và **Tiệm Rèn Cường Hóa (+1 đến +12)** có vòng sáng vũ khí và thưởng sau trận.
* **Giao diện HUD & Asset cổ điển:** Phong cách Glossy Cartoon Skeuomorphism (viền đậm, bóng kính, khối nổi 3D).

### 1.2. Công nghệ khuyên dùng
* **Frontend:** HTML5, CSS3, TypeScript (hoặc Vanilla JavaScript ES6+ Modules) + Vite.
* **Rendering:** HTML5 `<canvas>` (2D Context) + `OffscreenCanvas` cho địa hình phá hủy + Inline SVG cho toàn bộ bộ Icon UI.
* **Audio & Storage:** Web Audio API (Procedural SFX) + `localStorage` lưu tiến trình nhân vật.
* **Kiến trúc vòng lặp:** Fixed Timestep Physics ($\Delta t = 1/60\text{ s}$) tách biệt hoàn toàn với Render Loop (`requestAnimationFrame`).

---

## 2. KIẾN TRÚC THƯ MỤC DỰ ÁN

```text
gunny-web/
├── index.html                  # Khung game, Lobby, Popup Túi đồ/Tiệm Rèn & HUD overlay
├── package.json
├── src/
│   ├── main.ts                 # Khởi tạo game, chuyển cảnh Lobby <-> Battle
│   ├── core/
│   │   ├── GameEngine.ts       # Game loop (fixed timestep), State Machine
│   │   ├── InputManager.ts     # Phím mũi tên, Space, 1-6, F, Z, X, C, B, P
│   │   ├── Camera.ts           # Smooth follow, projectile tracking, free-pan, screen shake
│   │   └── SoundManager.ts     # Web Audio API SFX (bắn, nổ, POW, kích hoạt ngọc, cường hóa)
│   ├── world/
│   │   ├── Terrain.ts          # OffscreenCanvas pixel mask, đào hố, va chạm, độ dốc
│   │   ├── MapGenerator.ts     # 3 bản đồ (Đảo Gà, Lâu Đài Cổ, Hẻm Núi Gió)
│   │   └── WindSystem.ts       # Quản lý gió (-5.0 đến +5.0)
│   ├── entities/
│   │   ├── Character.ts        # Chibi render theo đồ đang mặc + vòng sáng cường hóa + buffs
│   │   ├── Projectile.ts       # Đạn thường, 3 tia, POW, máy bay giấy, đạn băng
│   │   └── ParticleSystem.ts   # Khói đạn, đất văng, lửa nổ, tuyết băng, chữ dame & proc ngọc
│   ├── systems/
│   │   ├── TurnManager.ts      # Hàng đợi Delay, đếm ngược lượt (20s), chuyển lượt
│   │   ├── CombatSystem.ts     # Tính sát thương theo 7 chỉ số, Crit, Proc Ngọc Công/Thủ
│   │   ├── ItemSystem.ts       # Đạo cụ trong trận (1-6, F, Z, X, C, B) & Stamina
│   │   ├── AIController.ts     # Bot giải đạn đạo ngược + chiến thuật item
│   │   └── PlayerStore.ts      # Lưu localStorage, tính 7 chỉ số, Lực chiến, thưởng sau trận
│   ├── data/
│   │   ├── weapons.ts          # 5 vũ khí huyền thoại & thông số cơ bản
│   │   ├── items.ts            # Đạo cụ trong trận
│   │   ├── equipmentData.ts    # Dữ liệu Nón, Áo, Cánh, Nhẫn, Vòng tay khởi đầu
│   │   └── gemsData.ts         # Dữ liệu 3 nhóm Ngọc (Công, Thủ, Thuộc tính) Lv1-Lv4
│   └── ui/
│       ├── UIAssets.ts         # Kho Inline SVG bóng kính (Đạo cụ, Ngọc, Trang bị, Mũi khoan)
│       ├── HUDRenderer.ts      # HUD chiến đấu chuẩn Gunny (Gió, Góc, Lực, Minimap)
│       ├── LobbyUI.ts          # Sảnh chờ (Chọn chế độ, Map, AI, nút Túi Đồ & Tiệm Rèn)
│       ├── InventoryUI.ts      # Popup Túi đồ 2 cột (Nhân vật + 7 chỉ số + Kho 49 ô)
│       └── BlacksmithUI.ts     # Popup Tiệm Rèn (Tab Cường Hóa +12, Khảm Ngọc, Hợp Thành)
```

---

## 3. ĐẶC TẢ CƠ CHẾ CHIẾN ĐẤU & VẬT LÝ (CHUẨN BẢN GỐC)

### 3.1. Địa hình phá hủy (`Terrain.ts`)
1. **Pixel Alpha Mask:** Tạo `OffscreenCanvas` kích thước bản đồ (VD: `2000 x 1000` px). Cache `Uint8ClampedArray` từ `ImageData` để kiểm tra `isSolid(x, y)` ($\alpha > 128$) đạt `60 FPS`, chỉ cập nhật vùng hình chữ nhật vừa bị nổ.
2. **Đào hố (`crater(x, y, radiusX, radiusY)`):**
   * Dùng `globalCompositeOperation = 'destination-out'` khoét hình elip ($R_y \approx 0.85 R_x$).
   * Dùng `globalCompositeOperation = 'source-atop'` vẽ viền cháy xém tối màu dày `4–6 px` xung quanh miệng hố.
3. **Di chuyển & Leo dốc:** Khi đi trái/phải $dx = \pm 2\text{ px}$, quét lên tối đa `12 px` để leo dốc. Nếu $y > \text{mapHeight} + 50$, nhân vật **chết ngay (Rơi hố)**.
4. **Góc bắn thực tế theo độ dốc (`getTerrainAngle`):**
   $$\theta_{\text{terrain}} = \operatorname{atan2}(y_{\text{right}} - y_{\text{left}}, 12)$$
   $$\theta_{\text{true}} = \theta_{\text{weapon}} - \text{facing} \cdot \theta_{\text{terrain}}$$

### 3.2. Vật lý đạn đạo (`Projectile.ts`)
Cập nhật theo bước thời gian cố định $\Delta t = 1/60\text{ s}$ kết hợp **Sub-stepping `2 px`** để chống xuyên địa hình:
$$v_0 = P \cdot K_{\text{power}}, \quad v_x(0) = \text{facing} \cdot v_0 \cos(\theta), \quad v_y(0) = -v_0 \sin(\theta)$$
$$a_x = W \cdot K_{\text{wind}} - k_{\text{drag}} \cdot v_x, \qquad a_y = g - k_{\text{drag}} \cdot v_y$$
* Thông số chuẩn: $K_{\text{power}} = 12.5$, $g = 520\text{ px/s}^2$, $K_{\text{wind}} = 48\text{ px/s}^2$, $k_{\text{drag}} = 0.08$, Gió $W \in [-5.0, +5.0]$.

### 3.3. Hệ thống Delay & Quản lý lượt (`TurnManager.ts`)
* Người có `delay` **thấp nhất** đi trước. Sau mỗi lượt:
  $$\text{Delay}_{\text{mới}} = \text{Delay}_{\text{cũ}} + \max(40,\; \text{BaseDelay}_{\text{vũ khí}} - \text{AGI} \cdot 0.15) + \sum \text{ItemDelay} + \text{MoveDelay}$$
* Bấm **Pass (`P`)**: chỉ cộng `100` Delay.
* Bị **Đóng băng**: mất lượt, giảm `1` lượt băng, cộng `100` Delay.

### 3.4. Hệ thống Vũ khí (`weapons.ts`)
| ID | Tên Vũ Khí | Góc chuẩn | DMG gốc | Bán kính đào ($R_x$) | Base Delay | Đặc điểm POW |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `brick` | **Lu Gạch** | $20^\circ\text{--}65^\circ$ | `220` | `58 px` | `120` | 1 viên gạch khổng lồ, đào siêu sâu |
| `thunder` | **Sấm Sét** | $15^\circ\text{--}65^\circ$ | `235` | `40 px` | `110` | 3 tia sét lớn, dễ trúng diện rộng |
| `fridge` | **Tủ Lạnh** | $25^\circ\text{--}65^\circ$ | `245` | `44 px` | `115` | 1 viên đạn lớn nổ sát thương đều |
| `bazooka` | **WOW-Lựu Đạn** | $15^\circ\text{--}55^\circ$ | `250` | `52 px` | `125` | Sát thương nổ lan rộng, uy lực cao |
| `boomerang` | **Boomerang** | $15^\circ\text{--}70^\circ$ | `265` | `32 px` | `95` | Tỉ lệ Crit cao, Delay thấp, chịu gió $\times 1.25$ |

### 3.5. Hệ thống Đạo cụ chiến đấu (`items.ts`)
Thể lực mỗi lượt hồi đầy `MaxStamina = 240 + floor(AGI / 30)`. Di chuyển tốn `1` Stamina / `3 px`.

| Phím | Tên Đạo Cụ | Stamina | Delay | Hiệu ứng |
| :---: | :--- | :---: | :---: | :--- |
| `1` | **+2 (3 phát)** | `110` | `+150` | Bắn liên tiếp 3 phát, mỗi phát `60%` sát thương |
| `2` | **+1 (2 phát)** | `80` | `+100` | Bắn liên tiếp 2 phát, mỗi phát `80%` sát thương |
| `3` | **3 Tia** | `110` | `+120` | Tách 3 viên góc $(-4^\circ, 0^\circ, +4^\circ)$, mỗi viên `45%` sát thương |
| `4` | **+50% Dame** | `85` | `+90` | Tăng `50%` sát thương lượt này |
| `5` | **+30% Dame** | `60` | `+60` | Tăng `30%` sát thương |
| `6` | **+10% Dame** | `40` | `+30` | Tăng `10%` sát thương |
| `F` | **Máy Bay Giấy** | `150` | `+110` | Dịch chuyển nhân vật tới điểm đạn rơi |
| `Z` | **Hồi Máu** | `100` | `+80` | Hồi `350 HP` (tối đa 2 lần/trận) |
| `X` | **Đạn Băng** | `120` | `+100` | Đóng băng mục tiêu `2 lượt` (phá băng khi trúng dame) |
| `C` | **Tàng Hình** | `100` | `+70` | Ẩn thân `2 lượt` (hiển thị mờ `30%` với bản thân) |
| `B` | **POW (Nộ)** | `0` | `+180` | Dùng khi Nộ `100%`. Nhân dame $\times 2.2$, bán kính nổ $\times 1.4$ |

---

## 4. HỆ THỐNG CHỈ SỐ, TÚI ĐỒ, KHẢM NGỌC & CƯỜNG HÓA

### 4.1. 7 Chỉ số gốc & Công thức Sát thương RPG (`CombatSystem.ts`)
Toàn bộ trang bị, cường hóa và ngọc quy đổi thành 7 chỉ số áp dụng thẳng vào trận đấu:
* **Tấn công (`ATK`):** Hệ số sát thương đầu ra $M_{\text{atk}} = 1 + \text{ATK} / 400$.
* **Phòng thủ (`DEF`):** Giảm sát thương nhận vào $R_{\text{def}} = 1 - \frac{\text{DEF}}{\text{DEF} + 600}$.
* **Nhanh nhẹn (`AGI`):** Tăng `MaxStamina` và giảm `BaseDelay`.
* **May mắn (`LUK`):** Tỉ lệ Chí mạng $\text{CritRate} = \min(60\%, 5\% + \text{LUK} / 25)$, nhân $\times 1.5$ sát thương.
* **Sát thương (`DMG`):** Chỉ số nền từ Vũ khí + Cường hóa + Ngọc.
* **Hộ giáp (`ARM`):** Trừ thẳng vào sát thương nhận vào sau khi tính `DEF`.
* **Máu (`HP`):** $\text{MaxHP} = 1000 + \text{BonusHP} + \lfloor \text{DEF} \cdot 1.2 \rfloor$.
* **Lực chiến (`CP`):** $\text{CP} = \lfloor \text{DMG}\cdot 3.2 + \text{ARM}\cdot 2.5 + (\text{ATK}+\text{DEF}+\text{AGI}+\text{LUK})\cdot 1.4 + \text{MaxHP}\cdot 0.35 \rfloor$.

### 4.2. Túi Đồ & Trang bị (`InventoryUI.ts`)
* **Bố cục 2 cột (Popup viền vàng đồng, nền giấy da ấm):**
  * **Cột Trái:** Khung vẽ nhân vật Chibi (tự đổi ngoại hình Vũ khí, Nón, Áo, Cánh và vòng sáng cường hóa theo thời gian thực), Tên + Cấp + **Lực chiến**, 10–12 ô trang bị bao quanh (Nón, Kính, Áo, Vũ khí, Tóc, Mặt, Cánh, Vũ khí phụ, Nhẫn 1–2, Vòng tay 1–2), và bảng 7 chỉ số bên dưới.
  * **Cột Phải:** Kho đồ lưới `7×7` (49 ô) chia 3 Tab: `Trang bị` | `Ngọc / Châu báu` | `Đạo cụ` (Đá cường hóa, Bùa may mắn, Mũi khoan).
* **Phẩm chất (Viền ô & màu tên):** Thường (Trắng), Ưu tú (Xanh lá), Tinh anh (Xanh dương), Hoàn mỹ (Tím), Huyền thoại (Cam vàng phát sáng).
* **Tương tác:** Hover hiện Tooltip đầy đủ (cấp cường hóa, chỉ số, lỗ khảm & ngọc bên trong); Double-click hoặc kéo thả để mặc/tháo nhanh kèm hiệu ứng số nhảy Lực chiến (`+185 CP`).

### 4.3. Hệ thống Khảm Ngọc, Đục Lỗ & Hợp Thành (`BlacksmithUI.ts`)
* **Lỗ khảm & Đục lỗ:** Vũ khí, Nón, Áo có sẵn 2 lỗ mở và 2 lỗ khóa. Dùng **Mũi khoan (Lv1–Lv4)** để mở lỗ khóa.
* **3 loại lỗ theo màu:** Lỗ Đỏ (Công), Lỗ Xanh (Thủ), Lỗ Tím (Thuộc tính).
* **Danh sách Ngọc (Lv1 → Lv4):**
  * **Ngọc Công (Đỏ - Proc khi bắn trúng):** *Sát Thương* (+25%–60% dame), *Xuyên Giáp* (bỏ qua 100% DEF & ARM), *Phỏng* (đốt 5%–10% HP trong 2 lượt), *Hút Máu* (hồi 20%–40% dame gây ra), *Liên Kích* (bắn bồi thêm 1 viên phụ 60% dame).
  * **Ngọc Thủ (Xanh - Proc khi bị đánh):** *Giảm Thương* (giảm 25%–50% dame), *Hấp Thụ* (chuyển 30% dame thành HP), *Phản Đòn* (phản 25%–45% dame lên kẻ bắn).
  * **Ngọc Thuộc Tính (Tím - Cộng thẳng):** Công / Thủ / Nhanh / May / HP (`+15 / +35 / +65 / +110`).
* **Hợp thành Ngọc:** Ghép 3 viên ngọc cùng loại & cùng cấp lên 1 viên cấp cao hơn (tối đa Lv4).
* **Hiển thị Proc trong trận:** Khi ngọc kích hoạt, phát tiếng *keng* kim loại (Web Audio API) và hiện **icon viên ngọc + chữ hiệu ứng bay lên** trên đầu nhân vật (`XUYÊN GIÁP!`, `HÚT MÁU +180`, `GIẢM THƯƠNG!`).

### 4.4. Tiệm Rèn Cường Hóa (+1 đến +12) (`BlacksmithUI.ts`)
* Cho phép cường hóa **Vũ khí** (tăng `DMG`), **Nón & Áo** (tăng `ARM` và `HP`).
* **Công thức tăng chỉ số:** Mỗi cấp cường hóa tăng thêm `10%` chỉ số gốc (tại `+12` tăng `+120%` và cộng thưởng mốc `+9`, `+12`).
* **Nguyên liệu & Tỉ lệ:**
  * Dùng **Đá Cường Hóa** (tối đa đặt 3 viên/lượt để cộng dồn tỉ lệ) + tùy chọn **Bùa May Mắn (+15% hoặc +25% tỉ lệ)** + Vàng.
  * Từ `+1` đến `+5`: Tỉ lệ cao (`70%–100%`), thất bại không tụt cấp.
  * Từ `+6` đến `+12`: Tỉ lệ giảm dần (`55%` xuống `15%`), thất bại có thể tụt 1 cấp (trừ khi dùng **Bùa Bảo Hộ**).
* **Hiệu ứng thị giác đặc trưng Gunny (Visual Aura):**
  * `+7` đến `+9`: Vũ khí phát hào quang **xanh lam/vàng** nhẹ xung quanh nhân vật.
  * `+10` đến `+11`: Vòng sáng **vàng cam** có hạt lấp lánh bay lên.
  * `+12`: **Vòng sáng đỏ rực / kim hoàng** xoay quanh nhân vật, đạn bay ra có vệt lửa rực rỡ hơn hẳn!

### 4.5. Cấu trúc lưu trữ (`localStorage` — `gunny_player_profile_v1`)
* Tự động khởi tạo gói quà tân thủ đầy đủ để test ngay: `25,000 Vàng`, 5 Vũ khí, 2 bộ Nón/Áo/Cánh, 10 viên Ngọc các loại (Lv1–Lv3), `15 Đá Cường Hóa`, `5 Bùa May Mắn`, `5 Mũi Khoan`.
* **Phần thưởng sau trận:** Thắng nhận Vàng (`1500–4000`), rớt ngẫu nhiên 1–2 viên Ngọc hoặc Đá cường hóa/Mũi khoan; Thua nhận Vàng an ủi (`500`).

---

## 5. QUY CHUẨN MỸ THUẬT & HƯỚNG DẪN VẼ ASSET (CHUẨN FLASH GUNNY)

### 5.1. 4 Quy tắc Glossy Cartoon Skeuomorphism (Bắt buộc)
1. **Viền đậm rõ nét (Thick Outline):** Mọi khung, nút bấm, thanh máu, icon và chữ số đều có viền ngoài màu nâu đậm (`#2B180A`) hoặc đen (`#111111`) dày `2px–3px`.
2. **Hiệu ứng bóng kính (Glossy Highlight):** Nửa trên thanh lực, nút bấm, ô kỹ năng luôn có lớp phản chiếu trắng mờ (`rgba(255,255,255,0.45)` → `0.05`).
3. **Khối nổi 3D (Bevel & Emboss):** Dùng `box-shadow` đa lớp kết hợp khung viền vàng đồng (`#F6C84C` → `#B87314`) hoặc kim loại xám xanh (`#5A6E82` → `#26323F`).
4. **Typography chuẩn Gunny:** Font bo tròn đậm (`Fredoka`, `Baloo 2`, hoặc `Impact` cho số). Mọi chữ số trên HUD bắt buộc có viền đen sắc nét (`-webkit-text-stroke` hoặc `text-shadow` 8 hướng).

### 5.2. Bố cục HUD Chiến đấu
* **Top-Center:** Khung Gió hình vòm viền vàng đồng, số gió to viền đen, 2 mũi tên hướng gió phát sáng, đồng hồ đếm ngược lượt (`20s`, $\le 5\text{s}$ đỏ rực nhịp tim).
* **Top-Right:** Minimap viền gỗ/đồng đồng bộ trực tiếp từ `Terrain`, chấm xanh/đỏ và khung trắng vùng Camera (cho phép kéo chuột soi map).
* **Bottom-Left:** **Vòng tròn Góc bắn (`115px`)** viền đồng có đinh tán; bên trong vẽ cung rẻ quạt màu xanh lá (dải góc hợp lệ xoay theo độ dốc đất), kim chỉ góc vàng/đỏ, số góc hiện tại lớn và số góc lượt trước nhỏ màu xám.
* **Bottom-Center:**
  * **Thanh Thể Lực (trên):** Xanh dương bóng kính chia đốt.
  * **Thanh Lực Bắn (dưới):** Dài ngang, chia đúng **10 vạch lớn** (`0–100`), gradient Vàng chanh → Cam → Đỏ, có **Vạch đánh dấu lực cũ (Last Power Marker)** hình tam giác vàng viền đen.
* **Bottom-Right:** Lưới ô Đạo cụ (`44x44px` viền đồng, góc trên trái phím tắt, góc dưới phải Stamina) + **Nút POW tròn lớn** bốc lửa khi đầy 100% + nút **Pass (`P`)**.

### 5.3. Quy chuẩn bộ Icon Inline SVG (`UIAssets.ts` — Cấm dùng Emoji)
Toàn bộ icon phải vẽ bằng Inline SVG có `<linearGradient>` bóng kính và viền đậm `#2B180A`:
* **Đạo cụ:** `+1/+2` (quả cầu lửa nghiêng 45° + chữ vàng viền đen), `3 Tia` (3 tia năng lượng tỏa rẻ quạt), `+50%/+30%/+10%` (kiếm/nắm đấm rực lửa + số `%`), `Bay` (máy bay giấy trắng xanh có vệt gió), `Băng` (tinh thể bông tuyết xanh ngọc phát sáng), `Tàng hình` (bóng nhân vật mờ xanh tím), `Hồi máu` (dấu thập tròn phồng xanh lá bóng kính).
* **Ngọc / Châu báu:** Hình viên đá quý đa giác (Kim cương / Lục giác) có mặt cắt phản chiếu sáng, phân biệt rõ 3 màu **Đỏ rực (Công)**, **Xanh lam (Thủ)**, **Tím huyền ảo (Thuộc tính)** kèm ký hiệu nhỏ biểu thị hiệu ứng.
* **Tiệm rèn:** Đá cường hóa (tinh thể vàng cam), Bùa may mắn (lá bùa đỏ vàng), Mũi khoan (mũi khoan xoắn kim loại).

---

## 6. TRÍ TUỆ NHÂN TẠO (`AIController.ts`) & BẢN ĐỒ (`MapGenerator.ts`)

* **AI Giải đạn đạo:** Bot dùng đúng bộ vật lý của người chơi, chạy mô phỏng nhanh (Binary Search lực $P \in [10, 100]$ tính cả gió $W$).
  * *Gà Con (Easy):* Sai số $\Delta P \in [-8, +8]$.
  * *Trung Cấp (Normal):* Sai số $\Delta P \in [-3.5, +3.5]$, biết dùng `+1`, `+30%`, `Hồi máu`.
  * *Cao Thủ (Hard):* Sai số $\Delta P \in [-1.2, +1.2]$, biết dùng `Máy bay` thoát hố, `Đạn băng`, combo `+2` + `3 Tia` / `POW`.
* **3 Bản đồ kinh điển:**
  1. **Đảo Gà:** 2 vách đảo cao nối bằng cầu đá mỏng trên vực sâu.
  2. **Lâu Đài Cổ:** Các bậc thềm & tháp đá nhiều tầng, buộc bắn góc siêu cao.
  3. **Hẻm Núi Gió:** Đồi núi lượn sóng, gió đổi mạnh mỗi lượt.

---

## 7. LỘ TRÌNH TRIỂN KHAI 8 PHASE (CHO GEMINI 3.8 FLASH)

* **Phase 1 — Engine & Địa hình phá hủy:** Setup Vite/TS, `GameEngine` (60Hz), `Terrain` (`OffscreenCanvas` pixel mask, `crater()` có viền cháy, `getTerrainAngle()`), `Camera` (pan & follow).
* **Phase 2 — Nhân vật Chibi, Di chuyển & Vật lý Đạn đạo:** Vẽ Chibi (tự đổi đồ theo trang bị), leo dốc $\le 12\text{ px}$, rơi hố chết, `WindSystem`, `Projectile` (Gió + Trọng lực + Sub-stepping), `ParticleSystem`.
* **Phase 3 — Lượt Delay, Đạo cụ & Combat RPG:** `TurnManager` (Delay Queue), `ItemSystem` (`1-6`, `F`, `Z`, `X`, `C`, `B`), `CombatSystem` tích hợp 7 chỉ số gốc.
* **Phase 4 — Kho Asset SVG & HUD chuẩn Flash Gunny:** Xây dựng `UIAssets.ts` (toàn bộ SVG bóng kính, không Emoji) và `HUDRenderer.ts` (Khung Gió, Vòng tròn Góc bắn, Thanh lực 10 vạch có mốc cũ, Thanh đạo cụ, POW, Minimap).
* **Phase 5 — PlayerStore & Túi Đồ (`InventoryUI.ts`):** Lưu `localStorage`, bộ đồ tân thủ, Popup Túi đồ 2 cột (Nhân vật live preview, Lực chiến, 7 chỉ số, kho 49 ô, Tooltip, mặc/tháo trang bị).
* **Phase 6 — Tiệm Rèn: Khảm Ngọc & Cường Hóa (`BlacksmithUI.ts`):** Tab Cường hóa `+1` đến `+12` (Đá, Bùa, vòng sáng vũ khí trong trận), Tab Khảm Ngọc & Đục lỗ (Mũi khoan, 3 màu lỗ), Tab Hợp thành Ngọc, tích hợp **Proc Ngọc trong trận** (chữ + icon bay lên).
* **Phase 7 — AI Bot, 3 Bản đồ & Lobby:** `AIController.ts` (3 cấp độ), `MapGenerator.ts` (3 map + nền parallax), `LobbyUI.ts` (1v1/2v2, nút Túi đồ, Tiệm Rèn, bảng thưởng sau trận).
* **Phase 8 — Web Audio API & Đánh bóng (Polish):** `SoundManager.ts` (bắn, nổ, POW, proc ngọc, tiếng búa rèn thành công/thất bại), Screen Shake, tối ưu 60 FPS.

---

## 8. PROMPT KÍCH HOẠT CHO GEMINI 3.8 FLASH

```text
Hãy đóng vai Senior HTML5 Game Developer & UI Artist. Đọc kỹ toàn bộ tài liệu đặc tả GUNNY_WEB_GAME_SPEC.md đính kèm.
Nhiệm vụ của bạn là xây dựng game Gunny Web giống bản gốc Flash 2009-2012 nhất có thể (bao gồm chiến đấu, UI Glossy Cartoon, Túi đồ, Khảm Ngọc và Cường hóa +12).

Quy tắc bắt buộc:
1. Thực hiện lần lượt từng Phase bắt đầu từ Phase 1. Sau mỗi Phase hãy dừng lại để tôi chạy thử và xác nhận trước khi sang Phase tiếp theo.
2. Code đầy đủ, không dùng "// TODO" hay rút gọn logic.
3. Cấm tuyệt đối dùng Emoji làm icon và cấm dùng giao diện phẳng (Flat UI). Toàn bộ đồ họa vẽ bằng Canvas 2D và Inline SVG có viền đậm + bóng kính; âm thanh tạo bằng Web Audio API.

Bắt đầu ngay với Phase 1!
```