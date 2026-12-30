import { describe, it, expect, beforeEach } from 'vitest';
import { PlayerStore } from '../src/systems/PlayerStore';
import {
  FarmSystem,
  FERTILIZE_COST_GOLD,
  PLOT_UNLOCK_COSTS,
  getAnimalUnitCost,
  getPlotUnlockCostByCount
} from '../src/systems/FarmSystem';
import { FarmUI } from '../src/ui/FarmUI';
import { LobbyUI } from '../src/ui/LobbyUI';
import { MobileLobbyUI } from '../src/ui/mobile/MobileLobbyUI';
import { SoundManager } from '../src/core/SoundManager';

describe('FarmSystem & FarmUI (Nông Trại Vua Gà kiếm Vàng)', () => {
  let store: PlayerStore;

  beforeEach(() => {
    store = PlayerStore.getInstance();
    store.profile = store.createStarterProfile();
  });

  it('các luống cùng hàng và cột thẳng nhau khi mở hoặc đặt lại góc nhìn', () => {
    const ui = new FarmUI(new SoundManager());
    const scene = ui.farm3d;
    const { viewX, viewY, viewW, viewH } = ui.getLayout();
    const center = (index: number) => scene.projectPlotToViewport(index, viewX, viewY, viewW, viewH);
    const first = center(0);
    expect(center(1).y).toBeCloseTo(first.y);
    expect(center(3).x).toBeCloseTo(first.x);
    expect(center(2).x - center(1).x).toBeCloseTo(center(1).x - first.x);
    expect(center(12).y - center(3).y).toBeCloseTo(center(3).y - first.y);
    const { topLeft, topRight, bottomLeft } = scene.projectBed(0, viewX, viewY, viewW, viewH);
    expect(topRight.y).toBeCloseTo(topLeft.y);
    expect(bottomLeft.x).toBeCloseTo(topLeft.x);
    expect((bottomLeft.y - topLeft.y) / (topRight.x - topLeft.x)).toBeCloseTo(Math.cos(scene.orbitPolar));
    scene.orbitBy(0.56, 0.2);
    scene.zoomBy(0.5);
    scene.panByWorld(1, 2);
    scene.resetCamera();
    expect(center(0)).toEqual(first);
    expect(center(6).y).toBeCloseTo(first.y);
  });

  it('chọn đúng bốn góc của cả 36 luống sau khi xoay, phóng to và mở rộng', () => {
    const ui = new FarmUI(new SoundManager());
    const scene = ui.farm3d;
    for (const plot of ui.farm.getState().plots) plot.unlocked = true;
    ui.tick(0.016);
    for (const expanded of [false, true]) {
      ui.isExpanded3D = expanded;
      const { viewX, viewY, viewW, viewH } = ui.getLayout();
      scene.setViewportSize(viewW, viewH);
      if (expanded) {
        scene.orbitBy(-0.74, 0.47);
        scene.zoomBy(0.2);
      }
      for (let i = 0; i < 36; i++) {
        const { topLeft: a, topRight: b, bottomLeft: c } = scene.projectBed(i, viewX, viewY, viewW, viewH);
        for (const u of [0.02, 0.98]) {
          for (const v of [0.02, 0.98]) {
            const x = a.x + u * (b.x - a.x) + v * (c.x - a.x);
            const y = a.y + u * (b.y - a.y) + v * (c.y - a.y);
            expect(scene.pickPlotAt((x - viewX) / viewW, (y - viewY) / viewH)).toBe(i);
          }
        }
      }
    }
  });

  it('mặc định lúc đầu có 6 ô đất, bấm vào cọc gỗ MUA ở vị trí nào thì mở đúng ô đó (tối đa 36 ô, giá tăng dần)', () => {
    const farm = new FarmSystem(store);
    const state = farm.getState();
    expect(state.plots.length).toBe(36);
    for (let i = 0; i < 6; i++) {
      expect(state.plots[i].unlocked).toBe(true);
    }
    expect(state.plots[6].unlocked).toBe(false);
    expect(state.plots[35].unlocked).toBe(false);

    // Không thể trồng vào Ô #11 (index 10) khi còn đang cắm cọc gỗ MUA
    expect(farm.plantSeed(10, 'seed_clover', 1000).ok).toBe(false);

    // Bấm đúng cọc gỗ MUA ở Ô #11 (index 10) -> mở đúng Ô #11 ngay tại chỗ cọc cắm (500 Vàng)
    const gold0 = store.profile.gold;
    const unlockRes = farm.unlockPlot(10);
    expect(unlockRes.ok).toBe(true);
    expect(state.plots[10].unlocked).toBe(true);
    expect(state.plots[6].unlocked).toBe(false); // Các cọc khác vẫn giữ nguyên chưa mở
    expect(store.profile.gold).toBe(gold0 - PLOT_UNLOCK_COSTS[6]);

    // Trồng Dâu May Mắn (Miễn phí) vào Ô #1 tại t=1000ms (225s = 225000ms)
    const plantFree = farm.plantSeed(0, 'seed_clover', 1000);
    expect(plantFree.ok).toBe(true);
    expect(farm.getPlotProgress(state.plots[0], 26_000).status).toBe('growing');

    // Tưới nước tại t=26000ms (còn 200000ms -> giảm 35% còn 130000ms => chín ở 156000ms)
    expect(farm.waterPlot(0, 26_000).ok).toBe(true);
    expect(state.plots[0].watered).toBe(true);
    expect(farm.waterPlot(0, 27_000).ok).toBe(false); // Mỗi vụ tưới tối đa 1 lần
    expect(farm.getPlotProgress(state.plots[0], 156_000).status).toBe('ready');

    // Thu hoạch Ô #1 -> cộng 90 Vàng & +8 EXP
    const goldBeforeHarvest = store.profile.gold;
    const harv1 = farm.harvestPlot(0, 156_000);
    expect(harv1.ok).toBe(true);
    expect(harv1.gold).toBe(90);
    expect(harv1.exp).toBe(8);
    expect(store.profile.gold).toBe(goldBeforeHarvest + 90);
    expect(store.profile.exp).toBe(8);
    expect(state.plots[0].seedId).toBeNull();
  });

  it('bón phân siêu tốc chín ngay, trồng Cây Vàng Thần / Bí Ngô / Cà Chua / Lúa Mì và Thu Hoạch Tất Cả chuẩn xác', () => {
    const farm = new FarmSystem(store);
    const stonesBefore = store.profile.inventoryConsumables.find((c) => c.type === 'enhance_stone')?.count ?? 0;

    // Trồng Cây Vàng Thần (4500s) vào Ô #1 và Bí Ngô (2700s), Cà Chua (1200s), Lúa Mì (450s)
    expect(farm.plantSeed(0, 'seed_golden', 1000).ok).toBe(true);
    expect(farm.plantSeed(1, 'seed_pumpkin', 1000).ok).toBe(true);
    expect(farm.plantSeed(2, 'seed_tomato', 1000).ok).toBe(true);
    expect(farm.plantSeed(3, 'seed_wheat', 1000).ok).toBe(true);

    const goldBeforeFert = store.profile.gold;
    expect(farm.fertilizePlot(0, 2000).ok).toBe(true);
    expect(store.profile.gold).toBe(goldBeforeFert - FERTILIZE_COST_GOLD);
    expect(farm.getPlotProgress(farm.getState().plots[0], 2000).status).toBe('ready');

    // Cho t = 2_800_000 (46p40s) -> Cây Vàng Thần (đã bón), Bí Ngô (2700s), Cà Chua (1200s), Lúa Mì (450s) đều chín
    const goldBeforeAll = store.profile.gold;
    const allRes = farm.harvestAll(2_800_000, () => 0.01);
    expect(allRes.count).toBe(4);
    expect(allRes.totalGold).toBe(4400 + 2700 + 1020 + 260);
    expect(allRes.stones).toBe(3); // Cây vàng + Bí ngô + Cà chua đều rơi đá khi rng=0.01
    expect(store.profile.level).toBe(2); // 160 EXP tự động thăng cấp Lv.2 (+600 Vàng thưởng)
    expect(store.profile.gold).toBe(goldBeforeAll + 8380 + 600);
    const stonesAfter = store.profile.inventoryConsumables.find((c) => c.type === 'enhance_stone')?.count ?? 0;
    expect(stonesAfter).toBe(stonesBefore + 3 + 1); // +3 từ nông sản & +1 thưởng lên Lv.2
  });

  it('LobbyUI, MobileLobbyUI mở Map và FarmUI xử lý click chọn 7 hạt giống / gieo / đóng', () => {
    const pcLobby = new LobbyUI();
    expect(pcLobby.handleClick(1020, 110, 1200)).toBe('map');

    const mobLobby = new MobileLobbyUI(pcLobby.config);
    expect(mobLobby.handleClick(1200 - 320, 50, 1200)).toBe('map');

    const farmUI = new FarmUI(new SoundManager());
    const layout = farmUI.getLayout();
    expect(layout.pw).toBe(1140);
    expect(layout.viewW).toBeGreaterThan(800);
    // Chọn hạt giống thứ 3 (Cà Rốt Gà): dùng tọa độ động theo layout phóng to
    const carrotCardY = layout.ly + 42 + 2 * 59 + 20;
    expect(farmUI.handleClick(layout.lx + 60, carrotCardY)).toBe(true);
    expect(farmUI.selectedSeedId).toBe('seed_carrot');

    // Gieo vào Ô #1 bằng Raycaster 3D: project tọa độ Ô #1 trong Three.js góc 3/4 ra màn hình rồi click đúng điểm đó!
    const { viewX, viewY, viewW, viewH } = farmUI.getLayout();
    const projectedPlot0 = farmUI.farm3d.projectPlotToViewport(0, viewX, viewY, viewW, viewH);
    expect(farmUI.farm3d.pickPlotAt((projectedPlot0.x - viewX) / viewW, (projectedPlot0.y - viewY) / viewH)).toBe(0);
    expect(farmUI.handleClick(projectedPlot0.x, projectedPlot0.y)).toBe(true);
    expect(farmUI.farm.getState().plots[0].seedId).toBe('seed_carrot');

    // Kiểm tra 4 giai đoạn hình thái 3D của cây trồng (0: Nảy mầm -> 1: Cây con -> 2: Đơm hoa -> 3: Chín rực rỡ)
    expect(farmUI.farm3d.getCropStage(0.1, false)).toBe(0);
    expect(farmUI.farm3d.getCropStage(0.35, false)).toBe(1);
    expect(farmUI.farm3d.getCropStage(0.75, false)).toBe(2);
    expect(farmUI.farm3d.getCropStage(1.0, true)).toBe(3);

    // Cây đang lớn chỉ hiện số đếm thời gian khi di chuột vào; cây đã chín chuyển sang icon cái rổ (không hiện số đếm)
    expect(farmUI.getPlotOverlayState(0)).toBe('none');
    farmUI.setHover(projectedPlot0.x, projectedPlot0.y);
    expect(farmUI.getPlotOverlayState(0)).toBe('timer');
    const plot0 = farmUI.farm.getState().plots[0];
    plot0.plantedAt = Date.now() - plot0.durationMs - 100; // Ép cây chín
    expect(farmUI.getPlotOverlayState(0)).toBe('basket');
    // Bấm vào ô đã chín -> thu hoạch sạch
    expect(farmUI.handleClick(projectedPlot0.x, projectedPlot0.y)).toBe(true);
    expect(farmUI.farm.getState().plots[0].seedId).toBeNull();

    // Bấm đúng vào duy nhất 1 Cọc Gỗ "MUA" đang cắm ở Ô #7 (index 6) -> mở đúng Ô #7 và cọc chuyển sang Ô #8
    farmUI.tick(0.016);
    const projectedStake6 = farmUI.farm3d.projectPlotToViewport(6, viewX, viewY, viewW, viewH);
    expect(farmUI.farm3d.pickPlotAt((projectedStake6.x - viewX) / viewW, (projectedStake6.y - viewY) / viewH)).toBe(6);
    expect(farmUI.handleClick(projectedStake6.x, projectedStake6.y)).toBe(true);
    expect(farmUI.farm.getState().plots[6].unlocked).toBe(true);
    expect(farmUI.farm.getState().plots[7].unlocked).toBe(false);
    farmUI.tick(0.016);
    // Ô #15 chưa có cọc cắm ở đó nên không bị pick nhầm
    const projectedEmpty14 = farmUI.farm3d.projectPlotToViewport(14, viewX, viewY, viewW, viewH);
    expect(farmUI.farm3d.pickPlotAt((projectedEmpty14.x - viewX) / viewW, (projectedEmpty14.y - viewY) / viewH)).toBe(-1);

    // Phóng to / Thu nhỏ bằng nút + / - / cuộn chuột & Toàn Cảnh
    const z0 = farmUI.farm3d.zoomLevel;
    expect(farmUI.handleWheel(viewX + 100, viewY + 100, -100)).toBe(true);
    expect(farmUI.farm3d.zoomLevel).toBeGreaterThan(z0);
    // Pinch hai ngón: dang tay phóng to, chụm tay thu nhỏ + giới hạn 0.48..2.4 đồng bộ với camera 3D.
    const wheelZoom = farmUI.farm3d.zoomLevel;
    farmUI.handlePinch(1.2);
    expect(farmUI.farm3d.zoomLevel).toBeGreaterThan(wheelZoom);
    const pinchZoom = farmUI.farm3d.zoomLevel;
    farmUI.handlePinch(0.8);
    expect(farmUI.farm3d.zoomLevel).toBeLessThan(pinchZoom);

    farmUI.farm3d.setZoom(2.2);
    const pt22 = farmUI.farm3d.projectPlotToViewport(0, viewX, viewY, viewW, viewH);
    farmUI.farm3d.setZoom(2.4);
    const pt24 = farmUI.farm3d.projectPlotToViewport(0, viewX, viewY, viewW, viewH);
    expect(Math.hypot(pt24.x - pt22.x, pt24.y - pt22.y)).toBeGreaterThan(1);
    farmUI.farm3d.setZoom(0.5);
    const pt05 = farmUI.farm3d.projectPlotToViewport(0, viewX, viewY, viewW, viewH);
    farmUI.farm3d.setZoom(0.48);
    const pt048 = farmUI.farm3d.projectPlotToViewport(0, viewX, viewY, viewW, viewH);
    expect(Math.hypot(pt048.x - pt05.x, pt048.y - pt05.y)).toBeGreaterThan(1);
    farmUI.farm3d.resetCamera();

    // Kiểm tra isPointIn3DViewport loại trừ panel trái & nút điều khiển
    expect(farmUI.isPointIn3DViewport(viewX + 120, viewY + 120, true)).toBe(true);
    expect(farmUI.isPointIn3DViewport(layout.lx + 20, layout.ly + 20, true)).toBe(false);
    expect(farmUI.isPointIn3DViewport(viewX + viewW - 30, viewY + 14, true)).toBe(false);
    expect(farmUI.isPointIn3DViewport(viewX + viewW - 30, viewY + 14, false)).toBe(true);
    const tbY = viewY + 6;
    const tbRight = viewX + viewW - 6;
    // Nút '-' thu nhỏ
    farmUI.handleClick(tbRight - 170, tbY + 14);
    expect(farmUI.farm3d.zoomLevel).toBeLessThan(z0 + 0.14);
    // Nút 'TOÀN CẢNH' mở rộng khung 3D
    farmUI.handleClick(tbRight - 30, tbY + 14);
    expect(farmUI.isExpanded3D).toBe(true);
    expect(farmUI.getLayout().viewW).toBeGreaterThan(viewW);
    // Kéo chuột trái lướt camera sang 2 phía (trái <-> phải) mượt mà và kéo chuột phải xoay góc 3D
    const offX0 = farmUI.farm3d.targetOffsetX;
    expect(farmUI.startDrag(viewX + 120, viewY + 120, 'pan')).toBe(true);
    farmUI.onDrag(viewX + 200, viewY + 120);
    expect(farmUI.endDrag()).toEqual({ started: true, moved: true });
    expect(farmUI.farm3d.targetOffsetX).toBeLessThan(offX0);

    // Kéo sang phía ngược lại (sang phải) -> targetOffsetX đổi chiều dương
    const offXLeft = farmUI.farm3d.targetOffsetX;
    expect(farmUI.startDrag(viewX + 200, viewY + 120, 'pan')).toBe(true);
    farmUI.onDrag(viewX + 60, viewY + 120);
    expect(farmUI.endDrag()).toEqual({ started: true, moved: true });
    expect(farmUI.farm3d.targetOffsetX).toBeGreaterThan(offXLeft);

    // Kéo chuột phải xoay tự do quanh nông trại
    const az0 = farmUI.farm3d.orbitAzimuth;
    expect(farmUI.startDrag(viewX + 120, viewY + 120, 'orbit')).toBe(true);
    farmUI.onDrag(viewX + 170, viewY + 120);
    expect(farmUI.endDrag()).toEqual({ started: true, moved: true });
    expect(farmUI.farm3d.orbitAzimuth).not.toBe(az0);

    // Toolbar không kích hoạt startDrag để tránh double-click trên pointerup
    expect(farmUI.startDrag(tbRight - 30, tbY + 14)).toBe(false);
    expect(farmUI.endDrag()).toEqual({ started: false, moved: false });

    // Đổi ánh sáng Sáng <-> Hoàng Hôn
    expect(farmUI.farm3d.timeOfDay).toBe('day');
    const expandedLayout = farmUI.getLayout();
    const expTbRight = expandedLayout.viewX + expandedLayout.viewW - 6;
    farmUI.handleClick(expTbRight - 215, expandedLayout.viewY + 20);
    expect(farmUI.farm3d.timeOfDay).toBe('sunset');

    // Thu gọn lại để test Tab Chăn Nuôi (Gà, Bò, Cá)
    farmUI.handleClick(expTbRight - 30, expandedLayout.viewY + 20);
    expect(farmUI.isExpanded3D).toBe(false);

    // Đóng Nông Trại (px + pw - 42, py + 12)
    expect(farmUI.handleClick(layout.px + layout.pw - 25, layout.py + 25)).toBe(false);
  });

  it('mở rộng và thu hoạch Khu Nuôi Gà, Khu Nuôi Bò, Khu Nuôi Cá + Raycaster 3D chọn khu', () => {
    const farm = new FarmSystem(store);
    const state = farm.getState();

    // 1. Khu Nuôi Gà mở sẵn 1 gà miễn phí (1200s = 20 phút)
    expect(state.animals?.chicken.unlocked).toBe(true);
    expect(state.animals?.chicken.count).toBe(1);
    expect(farm.feedAnimalZone('chicken', 1000).ok).toBe(true);
    expect(farm.getAnimalProgress(state.animals?.chicken, 600_000).status).toBe('producing');
    expect(farm.getAnimalProgress(state.animals?.chicken, 1_201_000).status).toBe('ready');

    const gBeforeChicken = store.profile.gold;
    const eggRes = farm.collectAnimalZone('chicken', 1_201_000);
    expect(eggRes.ok).toBe(true);
    expect(eggRes.gold).toBe(160);
    expect(store.profile.gold).toBe(gBeforeChicken + 160);

    // Mua thêm Gà #2 (600 Vàng) -> sản lượng tăng gấp đôi (320 Vàng)
    expect(farm.unlockOrUpgradeAnimalZone('chicken').ok).toBe(true);
    expect(state.animals?.chicken.count).toBe(2);

    // 2. Mở Khu Nuôi Bò (1,200 Vàng), cho ăn (150 Vàng, 2400s = 40 phút), thu Sữa Bò (+480 Vàng)
    expect(farm.feedAnimalZone('cow', 1000).ok).toBe(false);
    expect(farm.unlockOrUpgradeAnimalZone('cow').ok).toBe(true);
    expect(farm.feedAnimalZone('cow', 1000).ok).toBe(true);

    // 3. Mở Khu Nuôi Cá (1,800 Vàng), thả mồi (250 Vàng, 3600s = 60 phút), thu Cá Koi (+820 Vàng + Đá)
    expect(farm.unlockOrUpgradeAnimalZone('fish').ok).toBe(true);
    expect(farm.feedAnimalZone('fish', 1000).ok).toBe(true);

    // Cho ăn Khu Gà nữa rồi harvestAll tại t=3_700_000 -> thu sạch cả Bò + Cá + Gà (320 + 480 + 820 = 1620 Vàng)
    expect(farm.feedAnimalZone('chicken', 1000).ok).toBe(true);
    const stonesBefore = store.profile.inventoryConsumables.find((c) => c.type === 'enhance_stone')?.count ?? 0;
    const goldBeforeAll = store.profile.gold;
    const allRes = farm.harvestAll(3_700_000, () => 0.01);
    expect(allRes.count).toBe(3);
    expect(allRes.totalGold).toBe(320 + 480 + 820);
    expect(store.profile.gold).toBe(goldBeforeAll + 1620);
    const stonesAfter = store.profile.inventoryConsumables.find((c) => c.type === 'enhance_stone')?.count ?? 0;
    expect(stonesAfter).toBeGreaterThan(stonesBefore);

    // Kiểm tra Raycaster 3D chọn thẳng Khu Nuôi Cá
    const farmUI = new FarmUI(new SoundManager());
    const { viewX, viewY, viewW, viewH } = farmUI.getLayout();
    const fishPt = farmUI.farm3d.projectZoneToViewport('fish', viewX, viewY, viewW, viewH);
    const picked = farmUI.farm3d.pickTargetAt((fishPt.x - viewX) / viewW, (fishPt.y - viewY) / viewH);
    expect(picked).toEqual({ kind: 'zone', zoneId: 'fish' });

    // Kiểm tra Mini-game Câu Cá nâng cấp: Thả câu (80 Vàng) -> Đợi cá cắn -> Canh Vùng Vàng HOÀN HẢO x1.5 + Combo
    const goldBeforeFish = store.profile.gold;
    const lvBefore = store.profile.level;
    farmUI.handleFishingTrigger(() => 0.1);
    expect(farmUI.fishingPhase).toBe('waiting');
    farmUI.tick(2.0); // Chuyển sang 'biting'
    expect(farmUI.fishingPhase).toBe('biting');
    farmUI.fishingGaugePos = 0.5; // Vùng Vàng Hoàn Hảo (x1.5 Vàng)
    farmUI.handleFishingTrigger(() => 0.95); // Trúng Rương Vàng Đáy Hồ (1350 * 1.5 = 2030 Vàng)
    expect(farmUI.fishingPhase).toBe('idle');
    expect(farmUI.fishingCombo).toBe(1);
    expect(store.profile.level).toBeGreaterThanOrEqual(lvBefore);
    expect(store.profile.gold).toBeGreaterThanOrEqual(goldBeforeFish - 80 + 2020);
  });

  it('mua nhiều Gà / Bò / Cá và mở tối đa 36 ô đất với giá tăng dần theo số lượng đã mua', () => {
    store.profile.gold = 2_000_000;
    const farm = new FarmSystem(store);

    // Kiểm tra giá Gà, Bò, Cá tăng dần mỗi lần mua thêm (không bị khóa cứng ở 3 con)
    const cCost1 = getAnimalUnitCost('chicken', 1);
    const cCost2 = getAnimalUnitCost('chicken', 2);
    const cCost3 = getAnimalUnitCost('chicken', 3);
    expect(cCost2).toBeGreaterThan(cCost1);
    expect(cCost3).toBeGreaterThan(cCost2);

    const cowCost1 = getAnimalUnitCost('cow', 1);
    const cowCost2 = getAnimalUnitCost('cow', 2);
    expect(cowCost2).toBeGreaterThan(cowCost1);

    const fishCost1 = getAnimalUnitCost('fish', 1);
    const fishCost2 = getAnimalUnitCost('fish', 2);
    expect(fishCost2).toBeGreaterThan(fishCost1);

    for (let i = 0; i < 5; i++) {
      expect(farm.unlockOrUpgradeAnimalZone('chicken').ok).toBe(true);
      expect(farm.unlockOrUpgradeAnimalZone('cow').ok).toBe(true);
      expect(farm.unlockOrUpgradeAnimalZone('fish').ok).toBe(true);
    }
    expect(farm.getState().animals?.chicken.count).toBe(6);
    expect(farm.getState().animals?.cow.count).toBe(5);
    expect(farm.getState().animals?.fish.count).toBe(5);

    // Giá mở ô đất tăng dần đến ô thứ 36 và chặn ở ô thứ 37
    expect(getPlotUnlockCostByCount(10)).toBeGreaterThan(getPlotUnlockCostByCount(5));
    expect(getPlotUnlockCostByCount(35)).toBeGreaterThan(getPlotUnlockCostByCount(20));

    for (let idx = 6; idx < 36; idx++) {
      expect(farm.unlockPlot(idx).ok).toBe(true);
    }
    expect(farm.getUnlockedPlotCount()).toBe(36);
    expect(farm.unlockPlot(36).ok).toBe(false);
  });
});
