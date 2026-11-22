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
