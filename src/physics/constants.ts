// Kích thước khung nhìn trình duyệt (Viewport)
export const VIEWPORT_WIDTH = 1200;
export const VIEWPORT_HEIGHT = 700;

// Kích thước bản đồ chuẩn Gunny (Map world)
export const MAP_WIDTH = 2000;
export const MAP_HEIGHT = 1000;

// Công thức & Tham số vật lý chuẩn Section 3.2
export const POWER_MULTIPLIER = 12.5; // K_power = 12.5 (100 lực tương đương 1250 px/s)
export const GRAVITY = 520;            // g = 520 px/s^2
export const WIND_FACTOR = 48;         // K_wind = 48 px/s^2 cho mỗi 1.0 đơn vị gió
export const DRAG_COEFFICIENT = 0.08;  // k_drag = 0.08 lực cản không khí

// Sub-stepping kiểm tra va chạm tránh xuyên vật thể (tunneling)
export const COLLISION_SUBSTEP_DISTANCE = 2; // Bước kiểm tra 2 px

// Nhân vật
export const CHARACTER_RADIUS = 18;
export const MAX_STAMINA = 240;        // Mỗi lượt có 240 Thể lực
export const MOVE_STAMINA_COST = 0.33; // 1 Stamina mỗi 3 px di chuyển (0.33 / px)
export const MOVE_SPEED = 95;          // Tốc độ di chuyển px/s
export const MAX_CLIMB_HEIGHT = 12;    // Leo dốc tối đa 12 px

// Thời gian lượt
export const TURN_TIME_LIMIT = 20;     // 20 giây mỗi lượt
