# 🎯 Gunny Web Game

Dự án game bắn súng tọa độ lấy cảm hứng từ tượng đài **Gunny Online (DDTank)** huyền thoại, được xây dựng trên nền tảng Web hiện đại (HTML5 Canvas / WebGL / Vite).

---

## 🌟 Giới thiệu

**Gunny Web Game** tái hiện lối chơi bắn súng canh tọa độ kinh điển:
- **Cơ chế vật lý đạn đạo (Parabolic Trajectory):** Tính toán lực bắn, góc bắn, ảnh hưởng của gió (thuận/ngược/trên/dưới) và trọng lực.
- **Địa hình phá hủy (Destructible Terrain):** Mặt đất bị đào hố, sạt lở khi dính đạn nổ.
- **Turn-based & Delay System:** Thứ tự lượt bắn tính theo độ trễ (delay) của vũ khí và đạo cụ sử dụng.
- **Hệ thống vũ khí & Đạo cụ:**
  - Kho vũ khí đa dạng: Pháo, Lu gạch, Sấm sét, Tủ thuốc, Tivi tủ lạnh,...
  - Đạo cụ chiến thuật: Bay (phi tiêu), x2 bắn, +1 đạn, tăng 50% sát thương, ẩn thân, hồi máu,...
  - Kỹ năng nộ (POW): Chiêu thức tối thượng uy lực khi đầy thanh nộ.
- **Hệ thống HUD & UI/UX:**
  - Thước đo góc trực quan, thanh chia lực chuẩn 100 lực.
  - La bàn gió hiển thị hướng gió và cường độ gió thay đổi theo từng hiệp.
  - Minimap góc nhìn toàn cảnh chiến trường.

---

## Bản đồ thị trấn

Ở sảnh, chọn **Map** hoặc nhấn **T**. Bấm vào công trình để vào khu. Dùng **WASD**, các phím mũi tên hoặc chạm vào mặt đất để di chuyển. Nhấn **Space** hoặc chạm vào nhân vật để nhảy. Khi gửi tin nhắn, nhân vật sẽ vẫy tay. **B** mở trang bị và **Esc** quay lại. Nông trại riêng vẫn mở nhanh bằng **F**.

Ở khu shopping, đi vào vòng truyền tống trước tiệm để vào mua hàng. Chạm vào cửa hoặc vòng sáng để nhân vật tự đi tới đó. Có sáu tiệm gồm áo giáp, mũ, vũ khí, cánh, trang sức và vật phẩm. Đóng tiệm rồi nhấn **B** để mặc đồ đã mua. Bàn Tiến lên nằm trong sòng bài.

Công viên, sòng bài và khu shopping dùng chung máy chủ WebSocket của game. Khi hai người đăng nhập bằng hai tài khoản khác nhau trên cùng máy chủ và vào cùng khu, họ có thể thấy nhau di chuyển, thay đồ và trò chuyện. Nhấn **Enter** hoặc chạm ô chat để nhập tin. Lịch sử giữ tối đa 50 tin kể từ khi vào khu và xóa khi rời khu.

Bấm vào NPC để nhận nhiệm vụ và quay lại NPC để nhận vàng. Máy chủ lưu tiến độ theo tài khoản và làm mới nhiệm vụ lúc 0 giờ Việt Nam mỗi ngày.

| Khu | NPC | Nhiệm vụ | Vàng |
| --- | --- | --- | ---: |
| Công viên | Thỏ Mây | Đi tới ba bông hoa trên sân | 300 |
| Sòng bài | Cú Đỏ | Gửi tin nhắn trong khu | 150 |
| Khu shopping | Mèo Gấm | Thay đổi mũ, áo, cánh hoặc vũ khí | 200 |

## Chiến trường 3D

Chọn **Map → Chiến trường**. Cả nhóm cùng hạ 12 quái để gọi Bạo chúa tro tàn. Đòn nặng của Boss có vòng đỏ báo trước. Lướt ra ngoài trước khi vòng khép lại. Người tham chiến nhận EXP và chiến lợi phẩm riêng. Hãy nhặt đồ trong 90 giây.

| Thao tác | Điều khiển |
| --- | --- |
| Di chuyển | WASD, phím mũi tên, chuột phải hoặc chạm mặt đất |
| Chém | Nhắm chuột rồi nhấn hoặc giữ chuột trái hay Space |
| Kỹ năng | Q phóng hỏa cầu, R tạo băng trận, Shift lướt, H dùng bình máu |
| Nhặt đồ | E nhặt món gần nhất hoặc bấm tên vật phẩm. Vàng tự hút khi đến gần |
| Trang bị | I hoặc Tab mở túi. Chọn Mặc hoặc Bán. Chỉ số xanh và đỏ cho biết mức tăng, giảm |
| Chat và thoát | Enter mở chat, Esc đóng túi hoặc trở lại Map, T về Map |

Trên màn hình cảm ứng, dùng các nút ở góc phải. Khi không có hướng ngắm, nhân vật tự nhắm quái gần nhất. Mở túi vẫn có thể bị quái tấn công. Cấp tối đa là 50. Chỉ số, bình máu, vũ khí và giáp tách riêng với các chế độ khác. Vàng nhặt được và vàng bán đồ vào ví chung của tài khoản. Tỉ lệ rơi theo độ hiếm là 60% thường, 25% hiếm, 12% sử thi và 3% huyền thoại. Cấu hình nằm ở [shared/fieldRules.mjs](shared/fieldRules.mjs).

### Chạy trên máy

Dùng Node.js 24 và trình duyệt hỗ trợ WebGL 2. Chạy lệnh trong thư mục gốc dự án.

```sh
npm ci
npm run dev
```

Mở [localhost cổng 3000](http://localhost:3000/) hoặc địa chỉ Vite in ra, đăng nhập rồi vào Map. Để thử nhiều người chơi, dùng hai tài khoản ở hai cửa sổ trình duyệt độc lập. Bản production dùng `npm run build` rồi `npm run server` và mở [localhost cổng 3001](http://localhost:3001/).

### Chơi thử bằng Live Server hoặc npx serve

Sau bước `npm ci`, chạy hai lệnh sau.

```sh
npm run build
npx serve dist
```

Mở **/battlefield.html** trên địa chỉ mà serve in ra, ví dụ [bản chơi đơn cổng 3000](http://localhost:3000/battlefield.html). Với Live Server, mở thư mục **dist** làm thư mục gốc rồi chọn **Open with Live Server** trên **battlefield.html**. Tránh mở trực tiếp bằng `file://` vì trình duyệt có thể chặn module do CORS.

Trang chơi đơn dùng cùng mã chiến đấu với máy chủ. Vàng và trang bị lưu cục bộ theo trình duyệt và địa chỉ trang, độc lập với tài khoản trực tuyến. Để dùng chat, nhiều người chơi và ví tài khoản, chạy máy chủ game theo hướng dẫn ở trên.

Three.js r187 đã gộp chế độ PCF mềm vào `PCFShadowMap`. Ánh nắng dùng bán kính bóng 1,6 để làm mềm đường viền.

## 🏗️ Kiến trúc Hệ thống

```
Gunny/
├── src/
│   ├── core/              # Core Game Engine & Game Loop
│   ├── physics/           # Đạn đạo, trọng lực, gió, va chạm & địa hình
│   ├── entities/          # Nhân vật, đạn, vũ khí, hiệu ứng nổ
│   ├── items/             # Đạo cụ hỗ trợ, kỹ năng nộ (POW)
│   ├── systems/           # Quản lý lượt (TurnManager), gió (WindManager)
│   ├── ui/                # HUD (Thanh lực, thước góc, máu, minimap)
│   └── audio/             # Âm thanh hiệu ứng & nhạc nền
├── tests/                 # Test suite (Unit & Physics Tests)
├── public/                # Tài nguyên hình ảnh, âm thanh, spritesheets
└── README.md
```

---

## 👥 Đội ngũ AI Agent Phát triển

Dự án được đồng hành và phát triển bởi đội ngũ Agent chuyên trách:

| Vai trò | Agent | Model được chỉ định | Trách nhiệm chính |
| :--- | :--- | :--- | :--- |
| **Lead Agent** | `lead_agent` | `pro` | Điều phối tổng thể, thiết kế kiến trúc, review chất lượng |
| **Core Dev Agent** | `core_dev_agent` | `pro` | Core Engine, Physics đạn đạo, va chạm, địa hình đào hố |
| **Dev Agent** | `dev_agent` | `flash` | Tính năng gameplay, vũ khí, đạo cụ, turn-based delay |
| **Dev UI Agent** | `dev_ui_agent` | `flash` | HUD, Canvas UI/UX, thước góc, thanh lực, animations |
| **QA Agent** | `qa_agent` | `pro` | Kiểm thử TDD, test physics glitch, edge-cases, validation |

---

## 🚀 Cài đặt & Khởi chạy

```bash
# Cài đặt dependencies
npm install

# Khởi chạy môi trường phát triển
npm run dev

# Chạy kiểm thử tự động
npm test

# Build production
npm run build
```

---

## 📄 Bản quyền

Dự án phát triển bởi **Tiennguyen25081996**.
Phát hành theo giấy phép MIT.
