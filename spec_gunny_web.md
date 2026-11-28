# TÀI LIỆU ĐẶC TẢ KỸ THUẬT & HƯỚNG DẪN XÂY DỰNG GAME GUNNY WEB (DDTANK CLONE)

> **Hướng dẫn sử dụng cho AI Coding Agent (Gemini 3.8 Flash):**
> Đây là bản thiết kế kỹ thuật hoàn chỉnh để xây dựng game **Gunny Web** trung thành nhất với phiên bản Gunny cổ điển. Hãy tuân thủ nghiêm ngặt kiến trúc, công thức vật lý, cấu trúc dữ liệu và lộ trình từng giai đoạn (Phase) dưới đây. **Không** sử dụng hình ảnh hoặc âm thanh tải từ URL bên ngoài (tránh lỗi 404/CORS); toàn bộ đồ họa nhân vật, vũ khí, bản đồ và hiệu ứng âm thanh phải được vẽ/tổng hợp hoàn toàn bằng **HTML5 Canvas 2D** và **Web Audio API**.

---

## 1. TỔNG QUAN DỰ ÁN & TECH STACK

### 1.1. Mục tiêu cốt lõi
Tái hiện trọn vẹn trải nghiệm bắn súng tọa độ theo lượt 2D (2D Turn-based Artillery) của Gunny gốc ngay trên trình duyệt:
* **Địa hình phá hủy từng pixel (Pixel-perfect Destructible Terrain):** Đạn nổ khoét hố thật, có viền cháy xém, nhân vật rơi theo trọng lực và có thể bị **đào rơi hố (Fall Death)**.
* **Vật lý đạn đạo chuẩn xác:** Chịu ảnh hưởng của góc bắn thật (góc súng + độ dốc địa hình), lực bắn (`0–100`), trọng lực và sức gió (`-5.0` đến `+5.0`).
* **Hệ thống Delay chiến thuật:** Thứ tự lượt đi quyết định bởi chỉ số `Delay` tích lũy (không chỉ luân phiên cứng nhắc 1-1).
* **Hệ thống Đạo cụ (Items) & Nộ khí (POW):** Đầy đủ combo kinh điển (`+2`, `+1`, `3 Tia`, `+50%`, `Máy bay`, `Băng`, `Hồi máu`, `Tàng hình`, `POW`).
* **Giao diện HUD cổ điển:** Đồng hồ góc bắn, thanh lực có vạch đánh dấu lực lượt trước, thanh gió, Minimap trực quan có thể kéo camera soi bản đồ.

### 1.2. Công nghệ khuyên dùng
* **Frontend:** HTML5, CSS3, TypeScript (hoặc Vanilla JavaScript ES6+ Modules) + Vite.
* **Rendering:** HTML5 `<canvas>` (2D Context) kết hợp `OffscreenCanvas` cho lớp địa hình phá hủy (Destructible Terrain Layer).
* **Audio:** Web Audio API (tổng hợp hiệu ứng âm thanh thủ tục - Procedural SFX).
* **Kiến trúc vòng lặp:** Fixed Timestep Physics ($\Delta t = 1/60\text{ s}$) tách biệt hoàn toàn với Render Loop (`requestAnimationFrame`).

---

## 2. KIẾN TRÚC THƯ MỤC DỰ ÁN

```text
gunny-web/
├── index.html                  # Khung game & UI HUD overlay
├── package.json
├── src/
│   ├── main.ts                 # Khởi tạo game, chọn chế độ, vũ khí, bản đồ
│   ├── core/
│   │   ├── GameEngine.ts       # Game loop (fixed timestep), State Machine
│   │   ├── InputManager.ts     # Xử lý phím mũi tên, Space, phím tắt 1-6, F, Z, X, C, B, P
│   │   ├── Camera.ts           # Smooth follow, projectile tracking, free-pan, screen shake
│   │   └── SoundManager.ts     # Web Audio API SFX (gồng lực, bắn, nổ, băng, POW, gió)
│   ├── world/
│   │   ├── Terrain.ts          # OffscreenCanvas pixel mask, đào hố, kiểm tra va chạm, tính độ dốc
│   │   ├── MapGenerator.ts     # 3 bản đồ kinh điển (Đảo Gà, Lâu Đài, Hẻm Núi)
│   │   └── WindSystem.ts       # Quản lý gió (-5.0 đến +5.0) và đổi gió mỗi lượt
│   ├── entities/
│   │   ├── Character.ts        # Nhân vật Chibi, HP, Stamina, Rage, Delay, Buffs, hoạt ảnh
│   │   ├── Projectile.ts       # Đạn thường, đạn 3 tia, đạn POW, máy bay giấy, đạn băng
│   │   └── ParticleSystem.ts   # Khói đạn, mảnh đất vỡ, lửa nổ, tuyết băng, chữ sát thương bay lên
│   ├── systems/
│   │   ├── TurnManager.ts      # Hàng đợi Delay, đếm ngược lượt (20s), chuyển lượt
│   │   ├── CombatSystem.ts     # Tính sát thương, chí mạng (Crit), góc bắn thật, bán kính nổ
│   │   ├── ItemSystem.ts       # Logic đạo cụ (1-6, F, Z, X, C) & kiểm tra thể lực
│   │   └── AIController.ts     # Bot tính toán đạn đạo ngược + chiến thuật dùng item
│   ├── data/
│   │   ├── weapons.ts          # Danh sách 5 vũ khí huyền thoại & thông số chi tiết
│   │   └── items.ts            # Danh sách đạo cụ, chi phí Stamina, Delay cộng thêm
│   └── ui/
│       ├── HUDRenderer.ts      # Vẽ/cập nhật góc bắn, thanh lực, thanh gió, Minimap
│       └── LobbyUI.ts          # Màn hình chọn Vũ khí, Bản đồ, Độ khó AI (1v1 / 2v2)
```

---

## 3. ĐẶC TẢ CƠ CHẾ GAME CHI TIẾT (CHUẨN BẢN GỐC)

### 3.1. Hệ thống Địa hình phá hủy (`Terrain.ts`)
Đây là linh hồn của Gunny, bắt buộc triển khai bằng **Pixel Alpha Mask**:
1. **Khởi tạo:** Tạo một `OffscreenCanvas` có kích thước bản đồ (ví dụ: `2000 x 1000` px). Vẽ hình khối bản đồ gồm lớp bề mặt (cỏ/đá) và lớp lõi (đất/gạch).
2. **Kiểm tra va chạm (`isSolid(x, y)`):** Đọc kênh Alpha của pixel tại $(x, y)$ từ `ImageData` (cache mảng `Uint8ClampedArray` và chỉ cập nhật vùng bị nổ để đạt `60 FPS`). Pixel được coi là đất đặc nếu $\alpha > 128$.
3. **Đào hố (`crater(x, y, radiusX, radiusY)`):**
   * Dùng `globalCompositeOperation = 'destination-out'` để vẽ hình elip (thường $R_y \approx 0.85 R_x$ giống Gunny) xóa bỏ pixel đất.
   * Sau đó dùng `globalCompositeOperation = 'source-atop'` vẽ một viền tối màu dày `4–6 px` xung quanh hố để tạo hiệu ứng cháy xém.
   * Cập nhật lại `ImageData` vùng hình chữ nhật bao quanh hố nổ.
4. **Di chuyển & Leo dốc (Slope Climbing):**
   * Khi nhân vật di chuyển sang trái/phải $dx = \pm 2\text{ px}$, quét lên trên tối đa `12 px` để tìm bề mặt đất trống. Nếu tìm thấy, nhân vật leo dốc mượt mà. Nếu vách đá cao hơn `12 px`, chặn di chuyển.
   * Nếu dưới chân không có đất, nhân vật rơi theo trọng lực. Nếu $y > \text{mapHeight} + 50$, nhân vật **chết ngay lập tức (Rơi hố)**.
5. **Tính độ nghiêng bề mặt (`getTerrainAngle(x, y)`):**
   * Lấy điểm chạm đất bên trái tại $(x - 6, y_{\text{left}})$ và bên phải tại $(x + 6, y_{\text{right}})$.
   * Độ nghiêng địa hình:
     $$\theta_{\text{terrain}} = \operatorname{atan2}(y_{\text{right}} - y_{\text{left}}, 12)$$
   * **Góc bắn thực tế (True Angle)** khi bắn về hướng `facing` ($\in \{-1, +1\}$):
     $$\theta_{\text{true}} = \theta_{\text{weapon}} - \text{facing} \cdot \theta_{\text{terrain}}$$
   * Hiển thị rõ trên đồng hồ góc: nhân vật đứng trên dốc nghiêng sẽ bị lệch góc bắn thật giống hệt Gunny.

### 3.2. Vật lý đạn đạo (`Projectile.ts`)
Để cảm giác bắn giống Gunny (hỗ trợ cả bắn góc thấp, bắn siêu cao $65^\circ\text{--}90^\circ$ theo gió), sử dụng tích phân vận tốc theo bước thời gian cố định $\Delta t$:

* **Vận tốc ban đầu** từ lực bắn $P \in [0, 100]$ và góc bắn thật $\theta$ (radian):
  $$v_0 = P \cdot K_{\text{power}}$$
  $$v_x(0) = \text{facing} \cdot v_0 \cdot \cos(\theta), \qquad v_y(0) = -v_0 \cdot \sin(\theta)$$
* **Phương trình cập nhật mỗi bước $\Delta t$:**
  $$a_x = W \cdot K_{\text{wind}} - k_{\text{drag}} \cdot v_x$$
  $$a_y = g - k_{\text{drag}} \cdot v_y$$
  $$v_x \leftarrow v_x + a_x \cdot \Delta t, \qquad v_y \leftarrow v_y + a_y \cdot \Delta t$$
  $$x \leftarrow x + v_x \cdot \Delta t, \qquad y \leftarrow y + v_y \cdot \Delta t$$
* **Thông số cân bằng chuẩn (có thể tinh chỉnh):**
  * $K_{\text{power}} = 12.5$ (tại lực `100`, vận tốc đầu $v_0 = 1250\text{ px/s}$).
  * Trọng lực $g = 520\text{ px/s}^2$.
  * Hệ số gió $K_{\text{wind}} = 48\text{ px/s}^2$ cho mỗi `1.0` đơn vị gió (Gió $W \in [-5.0, +5.0]$).
  * Lực cản không khí $k_{\text{drag}} = 0.08$ (giúp quỹ đạo góc cao có độ rơi đẹp và chuẩn công thức).
* **Sub-stepping va chạm:** Khi đạn bay nhanh, chia đoạn di chuyển từ $(x_{\text{old}}, y_{\text{old}})$ đến $(x_{\text{new}}, y_{\text{new}})$ thành từng bước $2\text{ px}$ để kiểm tra va chạm với địa hình và hitbox nhân vật, tránh xuyên vật thể (tunneling).

### 3.3. Hệ thống Delay & Quản lý lượt (`TurnManager.ts`)
Gunny không đánh theo lượt luân phiên cố định mà dùng **Delay Queue**:
* Mỗi nhân vật có chỉ số `delay` ban đầu bằng `0` (cộng thêm một lượng nhỏ dựa vào chỉ số `Agility` của vũ khí để phân định ai đi trước).
* **Chọn người đi tiếp theo:** Người có `delay` **thấp nhất** sẽ được đi lượt tiếp theo.
* **Cập nhật Delay sau mỗi lượt:**
  $$\text{Delay}_{\text{mới}} = \text{Delay}_{\text{hiện tại}} + \text{BaseDelay}_{\text{vũ khí}} + \sum \text{ItemDelay} + \text{MoveDelay}$$
  * Nếu người chơi bấm **Pass (`P`)**: chỉ cộng `100` Delay (giúp giữ lượt nhanh).
  * Nếu người chơi dùng combo nặng (ví dụ: `+2` + `3 Tia` + `+50%`): tổng Delay tăng mạnh, khiến đối thủ (nếu chỉ bắn thường hoặc Pass) có cơ hội được **bắn 2 lượt liên tiếp**!
* **Hiệu ứng Băng (Freeze):** Nếu nhân vật bị đóng băng, khi đến lượt sẽ bị bỏ qua lượt đó (giảm số lượt đóng băng đi `1`, cộng `100` Delay) và chuyển lượt ngay.

### 3.4. Hệ thống Vũ khí (`weapons.ts`)
Cài đặt tối thiểu **5 vũ khí kinh điển** với phong cách chơi khác biệt rõ rệt:

| ID | Tên Vũ Khí | Góc chuẩn (độ) | Sát thương cơ bản | Bán kính đào ($R_x$) | Base Delay | Đặc điểm POW |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `brick` | **Lu Gạch** | $20^\circ\text{--}65^\circ$ | `220` | `58 px` (Đào cực sâu) | `120` | 1 viên gạch khổng lồ, đào hố siêu to |
| `thunder` | **Sấm Sét** | $15^\circ\text{--}65^\circ$ | `235` | `40 px` | `110` | Bắn 3 tia sét mạnh, dễ trúng diện rộng |
| `fridge` | **Tủ Lạnh** | $25^\circ\text{--}65^\circ$ | `245` | `44 px` | `115` | 1 viên đạn lớn nổ sát thương cao & đều |
| `bazooka` | **Pháo / Lựu Đạn** | $15^\circ\text{--}55^\circ$ | `250` | `52 px` | `125` | Sát thương nổ lan rộng, uy lực cao |
| `boomerang` | **Boomerang** | $15^\circ\text{--}70^\circ$ | `265` | `32 px` | `95` | Tỉ lệ chí mạng cao (`30%`), Delay thấp nhất, chịu gió $\times 1.25$ |

### 3.5. Hệ thống Đạo cụ chiến đấu (`items.ts`)
Mỗi lượt nhân vật hồi đầy `240` Thể lực (`Stamina`). Di chuyển tốn `1` Stamina mỗi `3 px`.

| Phím | Tên Đạo Cụ | Stamina | Delay cộng thêm | Hiệu ứng chi tiết |
| :---: | :--- | :---: | :---: | :--- |
| `1` | **+2 (Bắn 3 lần)** | `110` | `+150` | Bắn liên tiếp 3 phát, mỗi phát gây $60\%$ sát thương (tổng $180\%$) |
| `2` | **+1 (Bắn 2 lần)** | `80` | `+100` | Bắn liên tiếp 2 phát, mỗi phát gây $80\%$ sát thương (tổng $160\%$) |
| `3` | **3 Tia (3-Way)** | `110` | `+120` | Mỗi phát tách thành 3 viên lệch góc $(-4^\circ, 0^\circ, +4^\circ)$, mỗi viên $45\%$ sát thương |
| `4` | **+50% Damage** | `85` | `+90` | Tăng thêm $50\%$ sát thương cho lượt bắn này |
| `5` | **+30% Damage** | `60` | `+60` | Tăng thêm $30\%$ sát thương |
| `6` | **+10% Damage** | `40` | `+30` | Tăng thêm $10\%$ sát thương |
| `F` | **Máy Bay Giấy** | `150` | `+110` | Thay thế đạn bằng máy bay giấy; điểm rơi là vị trí nhân vật dịch chuyển tới (không gây sát thương) |
| `Z` | **Hồi Máu** | `100` | `+80` | Hồi ngay `350 HP` (không quá HP tối đa), giới hạn 2 lần/trận |
| `X` | **Đạn Băng** | `120` | `+100` | Thay thế đạn bằng cầu băng; trúng đối thủ sẽ đóng băng `2 lượt` (phá băng ngay nếu bị đánh trúng sát thương) |
| `C` | **Tàng Hình** | `100` | `+70` | Ẩn thân khỏi đối thủ trong `2 lượt` (hiển thị mờ `30%` với bản thân) |
| `B` | **POW (Nộ khí)** | `0` | `+180` | Chỉ dùng khi thanh Nộ đạt `100%`. Nhân sát thương $\times 2.2$, hiệu ứng đạn đặc biệt, phóng to bán kính nổ $\times 1.4$ |

> **Quy tắc kết hợp (Combo Stacking):** Cho phép kết hợp `+2` + `3 Tia` + `+50%` nếu đủ Stamina (tổng Stamina phải $\le 240$, ví dụ `+2` (`110`) + `3 Tia` (`110`) = `220` Stamina -> bắn ra $3 \times 3 = 9$ viên đạn liên hoàn cực kỳ mãn nhãn!). Không thể dùng `Máy Bay` hoặc `Đạn Băng` chung với `POW` hoặc `3 Tia`.

### 3.6. Công thức tính Sát thương & Nộ khí (`CombatSystem.ts`)
* Khi đạn nổ tại $(x_e, y_e)$ với bán kính ảnh hưởng $R_{\text{dmg}} = R_{\text{crater}} \times 1.35$:
  * Tính khoảng cách $d$ từ tâm vụ nổ đến tâm hitbox nhân vật.
  * Nếu $d \le R_{\text{dmg}}$:
    $$\text{Falloff} = \max\left(0.35,\; 1 - \frac{d}{R_{\text{dmg}}} \cdot 0.65\right)$$
    $$\text{Damage} = \text{BaseDmg} \cdot M_{\text{items}} \cdot M_{\text{POW}} \cdot M_{\text{crit}} \cdot \text{Falloff}$$
    *(Trong đó $M_{\text{crit}} = 1.5$ nếu kích hoạt Chí mạng, hiện chữ vàng `CRIT!`)*.
* **Tích Nộ khí (`Rage`, tối đa `100`):**
  * Khi bị trúng sát thương: cộng $\min(35, \lfloor \text{Damage} / 18 \rfloor)$ điểm Nộ.
  * Khi bắn trúng đối thủ: cộng `12` điểm Nộ mỗi phát bắn.

---

## 4. THIẾT KẾ TRÍ TUỆ NHÂN TẠO (`AIController.ts`)

Bot không được gian lận quỹ đạo; Bot phải bắn bằng đúng bộ vật lý của người chơi:
1. **Giải đạn đạo bằng mô phỏng nhanh (Trajectory Simulation):**
   * Bot chọn một góc bắn hợp lệ $\theta$ (ưu tiên góc $45^\circ\text{--}65^\circ$ nếu có vật cản trước mặt, hoặc góc $30^\circ\text{--}45^\circ$ nếu đường thoáng).
   * Dùng thuật toán **Tìm kiếm nhị phân (Binary Search)** hoặc quét lực $P \in [10, 100]$ bằng hàm mô phỏng vật lý không cần render để tìm lực $P^*$ sao cho đạn rơi gần vị trí mục tiêu nhất (tính cả gió $W$ hiện tại!).
2. **Độ khó AI (3 cấp độ):**
   * **Gà Con (Easy):** Cộng sai số ngẫu nhiên $\Delta P \in [-8, +8]$ vào lực bắn, ít dùng combo.
   * **Trung Cấp (Normal):** Sai số $\Delta P \in [-3.5, +3.5]$, biết dùng `+1`, `+30%`, `Hồi máu` khi HP $< 35\%$.
   * **Cao Thủ (Hard):** Sai số $\Delta P \in [-1.2, +1.2]$, biết tính toán dùng **Máy bay** thoát hố sâu, biết dùng **Đạn băng** khi đối thủ đầy Nộ, và tung combo `+2` + `3 Tia` hoặc `POW` chuẩn xác.

---

## 5. THIẾT KẾ GIAO DIỆN HUD & ĐỒ HỌA (CHUẨN GUNNY CỔ ĐIỂN)

### 5.1. Bố cục màn hình chiến đấu
* **Thanh trên cùng (Top Bar):**
  * **Chính giữa:** **Đồng hồ Gió (Wind Meter)** nền gỗ/kim loại cổ điển, hiển thị số gió to rõ (ví dụ `2.4`), mũi tên động chỉ hướng gió trái/phải. Dưới đồng hồ gió là **Đồng hồ đếm ngược lượt** (`20s`, nhấp nháy đỏ và phát tiếng bíp khi còn $\le 5\text{s}$).
  * **Bên trái & Bên phải:** Thẻ đội Xanh / đội Đỏ hiển thị Avatar Chibi, tên, thanh HP tổng và thứ tự lượt đi sắp tới (Turn Order Queue dựa trên Delay).
  * **Góc trên phải:** **Minimap** (`220 x 110` px) hiển thị ảnh thu nhỏ thực tế của `Terrain` (cập nhật ngay khi có hố nổ), chấm vị trí nhân vật, và khung trắng biểu thị vùng Camera hiện tại. Người chơi có thể **click/kéo chuột trên Minimap** để soi toàn bản đồ.
* **Thanh đáy màn hình (Bottom Control HUD - Đặc trưng của Gunny):**
  * **Góc trái:** **Vòng tròn Góc bắn (Angle Dial)** vẽ bằng Canvas/SVG. Có cung màu xanh lá biểu thị dải góc hợp lệ của vũ khí (xoay theo độ nghiêng địa hình!), kim chỉ góc hiện tại và số góc lớn (ví dụ `45°`).
  * **Chính giữa:**
    * **Thanh Lực bắn (Power Bar)** dài, chia rõ `10` vạch lớn (`0, 10, 20, ..., 100`). Khi giữ `Space`, thanh lực chạy mượt bằng gradient vàng -> cam -> đỏ (nếu chạm `100` sẽ tự động dội ngược lại về `0` giống Gunny gốc).
    * **Vạch đánh dấu lực cũ (Last Power Marker):** Một mũi tên/vạch đỏ nhỏ cắm cố định tại vị trí lực của phát bắn trước đó để người chơi dễ căn chỉnh lại lực!
    * **Thanh Thể lực (Stamina - màu vàng xanh)** và **Thanh Nộ (Rage - màu đỏ rực)** đặt ngay phía trên/dưới thanh lực.
  * **Góc phải:** Lưới nút Đạo cụ (`1–6`, `F`, `Z`, `X`, `C`) hiển thị rõ phím tắt và số Stamina tiêu tốn (tự động làm mờ nếu không đủ Stamina). Bên cạnh là nút **POW** lớn phát sáng bốc lửa khi đầy `100%` Nộ, và nút **Pass (`P`)**.

### 5.2. Đồ họa Nhân vật & Bản đồ (Pure Canvas 2D)
* **Nhân vật Chibi:** Vẽ theo phong cách Gunny (đầu to tròn, mắt to có tròng trắng và chớp mắt định kỳ, má hồng, mũ/tóc phân biệt Đội Xanh và Đội Đỏ, vũ khí cầm tay xoay theo góc bắn). Khi trúng đạn: đổi biểu cảm mắt `X_X` và nháy đỏ.
* **3 Bản đồ kinh điển (`MapGenerator.ts`):**
  1. **Đảo Gà (Chicken Island):** Hai vách đảo cao hai bên, ở giữa có một cầu đá mỏng nối liền trên vực sâu -> lý tưởng cho chiến thuật đục cầu/đào hố.
  2. **Lâu Đài Cổ (Ancient Castle):** Các bậc thềm và tháp đá nhiều tầng, nhiều chỗ nấp góc thấp, buộc người chơi phải bắn góc siêu cao ($65^\circ\text{--}80^\circ$).
  3. **Hẻm Núi Gió (Windy Canyon):** Địa hình đồi núi lượn sóng liên tục, gió biến thiên mạnh, rất thích hợp luyện căn lực.

### 5.3. Phím tắt điều khiển (Keyboard Controls)
* `←` / `→` (hoặc `A` / `D`): Di chuyển trái / phải (tốn Stamina).
* `↑` / `↓` (hoặc `W` / `S`): Tăng / giảm góc bắn (giữ phím để chỉnh nhanh).
* `Space` (Giữ & Thả): Gồng lực và bắn.
* `1` `2` `3` `4` `5` `6`: Kích hoạt đạo cụ tăng đạn / tăng sát thương.
* `F`: Máy bay giấy | `Z`: Hồi máu | `X`: Đạn băng | `C`: Tàng hình | `B`: Bật POW | `P`: Pass lượt.
* Kéo chuột phải/trái trên màn hình: Di chuyển Camera tự do để xem bản đồ.

---

## 6. LỘ TRÌNH TRIỂN KHAI TỪNG GIAI ĐOẠN (CHO GEMINI 3.8 FLASH)

> **Lưu ý khi làm việc với Gemini 3.8 Flash:** Yêu cầu AI hoàn thành và kiểm tra kỹ từng Phase một, tránh viết dồn toàn bộ trong 1 lượt dẫn đến thiếu chi tiết hoặc bỏ sót logic.

### Phase 1: Nền tảng Engine & Địa hình phá hủy
* [ ] Khởi tạo cấu trúc dự án Vite + TypeScript (hoặc HTML/JS Modules).
* [ ] Xây dựng `GameEngine.ts` với Fixed Timestep (`60 Hz`).
* [ ] Xây dựng `Terrain.ts` với `OffscreenCanvas`, vẽ 1 bản đồ mẫu, cài đặt `isSolid()`, `crater()` (khoét lỗ + viền cháy), và `getTerrainAngle()`.
* [ ] Xây dựng `Camera.ts` hỗ trợ kéo chuột pan bản đồ và smooth follow.
* **Kiểm thử Phase 1:** Click chuột vào bản đồ sẽ khoét một hố tròn có viền cháy mượt ở `60 FPS`.

### Phase 2: Nhân vật, Di chuyển & Vật lý Đạn đạo
* [ ] Xây dựng `Character.ts` (vẽ Chibi, trọng lực rơi, leo dốc $\le 12\text{ px}$, chết khi rơi đáy map, thanh HP trên đầu).
* [ ] Xây dựng `WindSystem.ts` và `Projectile.ts` (công thức vật lý có Gió + Trọng lực + Sub-stepping va chạm).
* [ ] Kết nối `InputManager.ts` (di chuyển, chỉnh góc trong giới hạn vũ khí, giữ `Space` gồng lực và bắn).
* [ ] Cài đặt `ParticleSystem.ts` (khói đuôi đạn, vụ nổ, đất văng, chữ sát thương bay lên).
* **Kiểm thử Phase 2:** Nhân vật đứng trên đất, đi lên dốc, bắn đạn có quỹ đạo chịu ảnh hưởng gió, đạn nổ khoét đất và nhân vật rơi xuống hố.

### Phase 3: Hệ thống Lượt Delay, Vũ khí & Đạo cụ
* [ ] Xây dựng `weapons.ts` (5 vũ khí) và `items.ts` (đầy đủ `1-6`, `F`, `Z`, `X`, `C`, `B`).
* [ ] Xây dựng `TurnManager.ts` theo cơ chế **Delay Queue** + đếm ngược `20s` + nút `Pass`.
* [ ] Xây dựng `CombatSystem.ts` (combo đa phát `+1`/`+2` có độ trễ `250ms` giữa các viên, đạn `3 Tia`, `POW`, `Đạn băng`, `Máy bay dịch chuyển`, `Hồi máu`, `Tàng hình`).
* **Kiểm thử Phase 3:** Dùng combo `+2` + `3 Tia` bắn ra 9 viên đạn; bắn `Máy bay` dịch chuyển nhân vật đến điểm rơi; bắn `Đạn băng` đóng băng mục tiêu 2 lượt.

### Phase 4: Giao diện HUD chuẩn Gunny & Minimap
* [ ] Thiết kế **Bottom HUD**: Vòng tròn góc bắn có dải màu xanh theo độ dốc, thanh lực `0–100` có **Last Power Marker**, thanh Stamina, thanh Nộ, thanh phím tắt đạo cụ.
* [ ] Thiết kế **Top Bar**: Thanh Gió động, đồng hồ lượt, bảng máu 2 đội và hàng đợi lượt đi.
* [ ] Thiết kế **Minimap** trực tiếp đồng bộ từ `Terrain` và cho phép click/kéo camera.
* **Kiểm thử Phase 4:** Giao diện sắc nét, không che khuất tầm nhìn chiến đấu, vạch lực cũ hiển thị chính xác sau mỗi lượt bắn.

### Phase 5: Trí tuệ nhân tạo (AI Bot) & Màn hình Lobby
* [ ] Xây dựng `AIController.ts` giải ngược lực bắn theo gió và địa hình, kèm 3 mức độ khó (`Gà Con`, `Trung Cấp`, `Cao Thủ`).
* [ ] Hoàn thiện `MapGenerator.ts` với đủ 3 bản đồ (Đảo Gà, Lâu Đài Cổ, Hẻm Núi Gió) + nền trời gradient & mây trôi parallax.
* [ ] Xây dựng `LobbyUI.ts` (Chọn chế độ `1v1` / `2v2`, chọn Vũ khí có bảng chỉ số, chọn Bản đồ, chọn Độ khó AI, màn hình Thắng/Thua kèm thống kê sát thương).

### Phase 6: Âm thanh Web Audio API & Đánh bóng (Polish)
* [ ] Xây dựng `SoundManager.ts` bằng Web Audio API: tiếng gồng lực tăng tần số, tiếng bắn, tiếng nổ trầm vang, tiếng đóng băng, tiếng bật POW, tiếng chiến thắng/thất bại.
* [ ] Thêm hiệu ứng rung màn hình (Screen Shake) tỷ lệ theo bán kính nổ và hiệu ứng chữ `CRITICAL!`, `POW!`, `RƠI HỐ!`, `ĐÓNG BĂNG!`.
* [ ] Tối ưu hiệu năng (tránh tạo rác bộ nhớ trong vòng lặp 60 FPS) và kiểm tra responsive trên nhiều kích thước cửa sổ trình duyệt.

---

## 7. MẪU PROMPT KÍCH HOẠT CHO GEMINI 3.8 FLASH

Bạn có thể copy đoạn prompt sau kèm theo file `.md` này gửi cho Gemini 3.8 Flash:

```text
Hãy đóng vai Senior HTML5 Game Developer. Đọc kỹ toàn bộ tài liệu đặc tả GUNNY_WEB_GAME_SPEC.md đính kèm.
Nhiệm vụ của bạn là xây dựng game Gunny Web giống bản gốc nhất có thể theo đúng kiến trúc và công thức trong tài liệu.
Hãy thực hiện lần lượt từng Phase bắt đầu từ Phase 1. 
Yêu cầu:
1. Code đầy đủ, không dùng comment "// TODO" hay rút gọn code.
2. Không phụ thuộc ảnh/âm thanh từ URL bên ngoài; vẽ hoàn toàn bằng Canvas 2D và tạo âm thanh bằng Web Audio API.
3. Sau khi hoàn thành mỗi Phase, hãy dừng lại để tôi chạy thử và xác nhận trước khi sang Phase tiếp theo.
Bắt đầu ngay với Phase 1!
```