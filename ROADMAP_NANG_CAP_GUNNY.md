# Roadmap nâng cấp Gunny Web

Cập nhật: 2026-11-25 (Đã hoàn thành P0.1–P0.3, P1.4–P1.9, P2.11–P2.13)

## Mục tiêu

Đưa game gần trải nghiệm Gunny PC cổ điển hơn, ưu tiên:

1. Cảm giác bắn, phản hồi trận đấu.
2. UI đọc nhanh, ít che sân đấu.
3. Progression rõ ràng: nhận thưởng, mua, mặc, rèn, khảm.
4. Ổn định, responsive, không làm hỏng vật lý/turn delay hiện có.

---

## Đã hoàn thành mới nhất (P0 / P1 / P2 + Client Gap Audit)

- **P0.1 Trajectory preview va chạm thực**: `computeTrajectoryPreview` dừng khi chạm terrain hoặc nhân vật, hiện vòng bán kính nổ/đóng băng, đổi màu `safe/near/hit/self_danger`, hiện số khúc & thời gian bay.
- **P0.2 Recoil, hit-stop, knockback, fall-death**: giật nòng + recoil nhân vật, hit-stop 50ms & POW zoom nhẹ (tôn trọng `reducedMotion`), knockback theo tâm nổ, cảnh báo mép hố & banner `RƠI HỐ!`.
- **P0.3 Combo preview & feedback**: tổng `+Delay` trên thanh combo, tooltip giải thích xung đột, `3 Tia` vẽ 3 đường ngắm, `Hồi máu` hiển thị lượt còn lại `X/2`.
- **G1.1 & G1.2 Weapon POW Identity + Item Edge Cases**: `thunder` POW 3 luồng sét, `boomerang` POW 2 đợt cắt xoáy, `brick` POW đào sâu x1.25; Airplane clamp an toàn biên map; multi-shot dừng ngay khi phe địch đã hạ hết giữa combo.
- **G1.4 PvE Phó Bản Boss (`pve_boss`)**: Chế độ `Phó Bản: Vua Gà Boss` (Boss 2,200 HP có Khiên <50% HP + Gà Con Cảm Tử 600 HP), tổng kết chấm 1–3★ & thưởng vàng theo sao.
- **G2.1 Equipment Compare / Filter / Lock**: Túi đồ có lọc nhanh (`Tất cả / Vũ khí / Giáp / Trang sức`), so sánh chỉ số (`+DMG / +ARM / +HP`) với đồ đang mặc, và nút `KHÓA / MỞ KHÓA` trang bị.
- **G4.1 & P2.10 Data-driven Cosmetics & Auras**: Tách `cosmeticStyle` cho mũ/áo/cánh (`royal`, `mage`, `angel`, `knight`, `dragon`, `demon`), Chibi đổi ngoại hình thật khi thay đồ + hào quang riêng mốc `+7 / +9 / +10 / +12`.
- **P1.4 AI chiến thuật**: tránh nổ gần đồng đội 2v2, ngắm theo `trueAngle` thực tế, tự dùng `heal`/`airplane`/`pow`/`three_way`/`plus_two` theo tình huống.
- **P1.5–P1.7 PVP local, Progression & Settings**: chọn vũ khí Player 2, `schemaVersion: 2`, migration, 3 quest ngày, thành tích, reset 2 bước, `SettingsUI` sliders/toggles, modal DOM `#rename-modal`.
- **G5.1, G5.2 & P1.8–P1.9 Mobile/Accessibility**: `#touch-hud` nút `>= 48×48px`, `#touch-item-drawer` chọn nhanh đạo cụ cảm ứng, `#landscape-gate` nhắc xoay ngang, focus trap cho modal, `#aria-announcer`, `highContrast`, `prefers-reduced-motion`.
- **G6.1 & P2.11–P2.14 Determinism, Flyover, Audio & Layout**: `SeededRNG` + `replayLog` trận đấu, `src/ui/uiLayout.ts`, pre-match flyover 1.1s, `setMasterVolume`/`setBgmVolume`/`setSfxVolume`, `playTerrainImpact`.
- **G6.2 Integration tests**: `tests/roadmapIntegration.test.ts` & `tests/uiInteraction.test.ts` (59/59 tests pass).

## Còn lại (Cần hạ tầng Server / Ngoài phạm vi Prototype Offline)

- **G0.1–G0.2**: Server-authoritative multiplayer, account/auth, cloud save, transaction ledger, anti-cheat server.
- **G3.1–G3.3**: Guild, Friend, Chat, Leaderboard online, Live-Ops & Moderation server.
- **G6.2b**: Playwright E2E visual regression screenshot trên trình duyệt thật.

---

# Đánh giá gap so với Gunny PC thực tế

> **Phạm vi so sánh:** Gunny PC có nhiều bản phát hành/vận hành khác nhau theo thời kỳ. Audit này so với nhóm trải nghiệm phổ biến: đăng nhập tài khoản, máy chủ/kênh, phòng đấu online, PvP/PvE, guild/social, map/nhiệm vụ, thời trang/trang bị, cường hóa/khảm, hoạt động thời hạn, bảng xếp hạng và hệ thống live-service.
>
> **Kết luận ngắn:** dự án hiện là **offline Canvas artillery prototype rất mạnh**, có lõi combat/UI vượt MVP thông thường. Nhưng chưa phải bản Gunny PC hoàn chỉnh: thiếu đặc biệt ở **server-authoritative multiplayer**, **hệ thống nội dung PvE**, **social/live-service**, **kinh tế bền vững**, và **pipeline asset/data quy mô lớn**.

## Ma trận khoảng cách

| Nhóm | Mức hiện tại | So với Gunny PC | Gap chính | Ưu tiên |
|---|---|---|---|---|
| Đạn đạo, gió, terrain, Delay | Mạnh | Gần gameplay lõi | Chưa đủ vật lý/weapon special-case bản lớn | P0 |
| PvP local / AI | Có | Chỉ demo cục bộ | Không có online room, sync, reconnect, anti-cheat | P0 nếu muốn Gunny thật |
| PvE / Dungeon / Boss | Gần như chưa có | Thiếu lớn | Không có campaign, wave, boss scripts, reward table | P1 |
| Trang bị / rèn / ngọc | Có prototype | Thiếu chiều sâu | Thiếu set, fashion, bound, expiry, refine matrix | P1 |
| Kinh tế / shop | Có shop local | Thiếu server economy | Không currency ledger, mail, inventory policy, transactions | P0/P1 |
| Social | Chưa có | Thiếu hoàn toàn | Guild, friend, chat, marriage, mentor, party | P2 |
| Live operations | Chưa có | Thiếu hoàn toàn | Event, calendar, battle pass, leaderboard, remote config | P2 |
| Asset / animation | Vector procedural tốt | Khác Gunny thật | Chưa có sprite pipeline/audio/content pipeline | P1 |
| UX / access / mobile | Đang tốt dần | Chưa đầy đủ | Chưa có UI scale, landscape gate, semantic full coverage | P1 |
| QA / telemetry / security | Unit tốt | Chưa đủ production | Không e2e visual, crash/logging, anti-cheat, observability | P0/P1 |

---

## G0 — Các thiếu hụt nền tảng khiến chưa thể gọi là Gunny PC thật

### G0.1 Online multiplayer server-authoritative

**Hiện có**

- `pvp_1v1` là local turn-shared; Player 2 chưa phải người chơi từ mạng.
- `TurnManager`/`CombatSystem`/`Terrain` chạy hoàn toàn client-side.
- Save dùng `localStorage`, không có account identity.

**Thiếu so với Gunny PC**

- Đăng ký/đăng nhập, session, account profile.
- Danh sách máy chủ, channel, room browser, password room, ready state, spectator.
- Party / invite / quick match / reconnect.
- Đồng bộ turn, gió, random seed, terrain destruction, projectile, delay queue, item inventory.
- Server validation lực/góc/item/stamina/delay/damage/reward.
- Anti-cheat: client không được tự quyết damage, vàng, cường hóa, drop.
- Retry/idempotency cho các action `shoot`, `use item`, `enhance`, `claim reward`.

**Kiến trúc cần có**

1. Match server giữ authoritative state.
2. Client chỉ gửi command: `aim`, `charge`, `fire`, `use-item`, `pass`, `ready`.
3. Server mô phỏng projectile/fixed timestep, broadcast event stream.
4. WebSocket protocol versioned, command sequence ID, snapshot + delta replay.
5. Room state persisted tối thiểu cho reconnect timeout.

**Không nên giả lập nửa vời**

- Không nối `localStorage` trực tiếp vào PvP online.
- Không trust lực/góc/damage từ client.
- Không tạo leaderboard trên client.

**Ưu tiên:** bắt buộc P0 nếu mục tiêu là Gunny PC online thật; không cần làm nếu mục tiêu chỉ là demo offline.

---

### G0.2 Account, save cloud, transaction ledger

**Hiện có**

- `PlayerStore` schema migration local v2.
- Shop, vàng, rèn, khảm, quest, achievement chạy local.

**Thiếu**

- Account-bound cloud save, multi-device conflict policy.
- Immutable currency/item transaction ledger.
- Inventory slot rules, stack limits, item bind state, source provenance.
- Atomic transaction: trừ vàng + trừ đá + roll enhance + add log phải cùng transaction.
- Mailbox/reward claim queue khi inventory đầy.
- Fraud/replay protection cho purchase/reward/enhance.
- Data recovery/support tools và audit trail.

**Ưu tiên:** P0 cho bất kỳ persistence hoặc thanh toán thật nào.

---

## G1 — Gameplay combat còn thiếu

### G1.1 Vũ khí đặc trưng và skill identity

**Hiện có**

- 5 weapon IDs: `brick`, `thunder`, `fridge`, `bazooka`, `boomerang`.
- Damage/radius/delay/crit/wind multiplier khác nhau.
- POW hiện chủ yếu là scale damage/crater/VFX chung.

**Thiếu**

- Mỗi weapon cần **shot pattern và POW riêng server-verified**, không chỉ color/icon:
  - projectile split/arc/landing behavior;
  - unique explosion timing;
  - special terrain effect;
  - unique sound/recoil/trail/camera behavior.
- Passive weapon traits, upgrade breakpoints, collection bonuses.
- Weapon proficiency/mastery và skill unlock.
- Proper critical, block, armor penetration, elemental/status interaction matrix.
- Damage formula transparency/log chi tiết cho PvE/PvP balance.

**Đề xuất**

- Tách `WeaponDef` thành `WeaponBehavior` data-driven:
  - `projectileFactory`, `impactEffect`, `powBehavior`, `vfxProfile`, `sfxProfile`.
- Viết test behavior riêng từng vũ khí.

---

### G1.2 Item system thiếu depth và rule coverage

**Hiện có**

- `+1`, `+2`, `3 Tia`, damage buff, Bay, Hồi Máu, Băng, Ẩn, POW.
- Có stamina, delay, combo conflict và feedback.

**Thiếu**

- Item inventory thật trong trận: quantity, stack consumption, pickup/source, mode restriction.
- Buff/debuff framework mở rộng: shield, anti-freeze, poison/burn, delayed mine, wind control, teleport lock.
- Targeting policy của airplane/teleport khi điểm rơi trong hố, ngoài map, hoặc trên entity.
- Cleanse / dispel / immunity / duration display theo từng turn.
- Queue order cho multi-shot +1/+2 và 3-way trong trường hợp entity chết giữa combo.
- Deterministic replay of item effects.

**Test thiếu**

- Multi-shot chết mục tiêu giữa combo.
- Teleport vào hố/vực/ngoài map.
- Buff expiry khi Pass, Freeze skip, disconnect/reconnect.
- Item count/currency không âm.

---

### G1.3 Terrain destructibility chưa đạt production battle map

**Hiện có**

- Offscreen terrain, crater ellipse, slope, fall-death, VFX 2 lớp.

**Thiếu**

- Deterministic terrain seed + replay log (quan trọng multiplayer/reconnect).
- Mặt đất material-specific: cỏ, đá, gỗ cầu, băng, kim loại có HP/âm thanh/debris khác nhau.
- Cầu/props destructible tách khỏi terrain base.
- Terrain collision edge-case: hố mỏng, overlapping crater, entity embedded after knockback, terrain overhang.
- Water/lava/void hazard thực với movement restrictions và status policy.
- Biome/map object spawn rules.

---

### G1.4 PvE, boss, dungeon, campaign gần như chưa có

**Thiếu hoàn toàn**

- Campaign map graph, normal/hard/hell modes.
- Wave system, monster archetype, elite, boss phase, enrage, scripted events.
- PvE-only mechanics: shields, weak points, summon, destructible objectives, escort/defend.
- Star rating, clear condition, daily attempt, stamina energy, chest rewards.
- Co-op dungeon room/matchmaking and contribution reward.

**Khuyến nghị slice đầu tiên**

1. `DungeonDef`: one map, three waves, one boss.
2. `MonsterDef`: health/delay/weapon/AI profile.
3. Victory condition + reward table + star score.
4. UI dungeon select trước khi thêm nhiều content.

---

## G2 — Progression, economy, itemization

### G2.1 Equipment model còn quá đơn giản

**Hiện có**

- Weapon/hat/cloth/wing/ring/bracelet, quality, `+0..+12`, socket/gem.

**Thiếu**

- Đầy đủ slot model: face, hair, eyes, set piece, title, pet, accessory variants tùy bản Gunny.
- Fashion/cosmetic với thời hạn, bind, dye, collection/set bonus.
- Item ownership metadata: item GUID, source, bind, expiry, stack, lock/favorite.
- Enhance materials/tier matrix, safe thresholds, downgrade policy, failure protection details.
- Refinement/awakening/transformation system nếu chọn mô phỏng các phiên bản mới.
- Compare item side-by-side, equip recommendation, sort/filter/search.

---

### G2.2 Economy và shop chưa có kiểm soát game service

**Hiện có**

- Vàng local, catalog item/gem/material, shop UI.

**Thiếu**

- Nhiều currency (ví dụ coin/bound currency/premium currency) và source/sink rõ.
- Price table versioned từ backend/remote config.
- Sell, buyback, limited quantity, refresh, daily limits.
- Gift/mail/auction/trade policy.
- Payment catalog, receipt validation, purchase limits — chỉ khi thật sự có monetization.
- Inflation monitoring và economy analytics.

**Cảnh báo**

- Không thêm premium currency hoặc payment flow trước khi có server ledger, legal review, age/risk policy và receipt validation.

---

### G2.3 Quest/achievement hiện chỉ là local demo

**Hiện có**

- Ba quest, progress, claim, achievement basic.

**Thiếu**

- UTC/day rollover, timezone policy, reset scheduler.
- Quest pool/reroll, event quest, weekly quest, chain quest.
- Claim idempotency, inventory/mail fallback, server verification.
- Achievement taxonomy, badges/title rewards, progress backfill.
- Battle pass/season track chỉ nên xuất hiện sau live-service nền tảng.

---

## G3 — Social, community, live operation

### G3.1 Social layer chưa có

**Thiếu hoàn toàn**

- Friend list, request/block, presence, invite, private message.
- World/channel/guild chat, spam/rate limit, moderation/report.
- Guild: create/join/role/donation/mission/war/leaderboard.
- Marriage/mentor/apprentice/social affinity nếu tái tạo đúng style Gunny xã hội.
- Player card/profile inspection, avatar/title/achievement showcase.

---

### G3.2 Live operations chưa có

**Thiếu hoàn toàn**

- Event calendar, login rewards, limited event maps, server time.
- Remote config, feature flags, A/B test, content schedule.
- Leaderboards: PvP rank, power, guild, PvE clear time.
- Announcement/inbox, maintenance banner, compensation mail.
- Analytics funnel: lobby → queue → match → finish → shop/forge.

---

### G3.3 Moderation, trust, safety chưa có

**Thiếu**

- Username validation/reserved words/profanity policy (hiện chỉ length 2–16).
- Chat moderation, report workflow, mute/ban state.
- Rate limit for user-generated input and player actions.
- Account recovery/appeal/audit workflow.

---

## G4 — Visual/audio fidelity

### G4.1 Asset pipeline không giống production Gunny

**Hiện có**

- Canvas procedural, SVG icon, Chibi renderer, map decoration, procedural SFX.

**Thiếu**

- Licensed/original asset pipeline: sprite atlas, animation clips, texture compression, variant resolution, preload/unload.
- Frame-authored animations: idle, run, jump/fall, charge, shoot, hit, freeze, teleport, victory, defeat.
- Layering chính xác cho từng fashion item/body part.
- Palette/lighting variants theo map/event/day-night.
- UI component skin catalog: button states, disabled, focus, touch, notification badge, rarity border, asset fallback.

**Bản quyền**

- Không dùng/tải rip asset, nhạc, sprite, logo của Gunny/VNG nếu không có license rõ. Giữ vector/asset tự tạo hoặc asset đã cấp phép.

---

### G4.2 Audio còn procedural, không phải full production mix

**Hiện có**

- BGM/SFX gain riêng, charge/shoot/explosion/freeze/etc. procedural, terrain impact cơ bản.

**Thiếu**

- Audio asset bank hoặc high-quality synthesized sound design qua profile từng weapon/material.
- Mixer buses: UI, ambience, weapon, impact, voice, music.
- Duck BGM khi crit/POW/boss phase, spatial panning, sound occlusion policy.
- Accessibility captions cho sound cue quan trọng.
- Memory/voice limits khi particle/explosion spam.

---

## G5 — UX, mobile, accessibility

### G5.1 Mobile chưa ngang cấp desktop

**Hiện có**

- Touch HUD, safe-area, controls tối thiểu 48px, responsive wrapper.

**Thiếu**

- Landscape gate có hướng dẫn xoay màn hình trên viewport portrait nhỏ.
- Mobile-specific item drawer; HUD desktop canvas vẫn nặng/chật trên 375px.
- Drag aim/touch trajectory affordance, haptic feedback nếu nền tảng hỗ trợ.
- Tap-safe modal focus trap, keyboard navigation đầy đủ.
- Resize observer/layout scale real-time khi đổi orientation/fullscreen.

---

### G5.2 Accessibility mới ở mức khởi đầu

**Hiện có**

- `aria-live`, touch buttons, modal rename DOM, high contrast setting, reduced-motion baseline.

**Thiếu**

- Semantic DOM overlay cho toàn bộ Canvas action: Lobby card, HUD item, minimap, inventory/forge/shop buttons.
- Focus management/focus trap cho mọi modal, Escape policy nhất quán.
- Keyboard-only full flow từ lobby đến finish trận.
- Font/UI scale setting; contrast automated audit.
- Không chỉ dùng màu cho status: cần icon/text nhất quán ở mọi panel.
- Captions for audio cues như remaining 5 seconds/POW/turn start.

---

## G6 — Engineering, security, operations

### G6.1 Determinism và replay

**Thiếu**

- Seeded RNG injection: terrain, wind, reward, card flip, AI error.
- Replay event log/snapshot, playback viewer, desync detector.
- Versioned state schema/protocol for backward compatibility.

**Lý do ưu tiên cao**

- Đây là tiền đề cho multiplayer, bug reproduction, anti-cheat, QA và support.

---

### G6.2 Test coverage còn thiếu production gates

**Hiện có**

- Unit + integration test cho physics, collision, combat, turn, store, UI hitbox, roadmap features.

**Thiếu**

- `GameEngine` deterministic integration: full shot → collision → damage → turn resolution → game over.
- Race/cancellation tests cho `setTimeout(resolveTurn)`, flyover, hit-stop, repeated input, close popup.
- Browser E2E: touch HUD, fullscreen, settings persistence, rename modal, keyboard-only flow.
- Visual regression: screenshots Lobby/HUD/Inventory/Forge/Shop/Game Over ở 375/768/1024/1440.
- Performance baseline: FPS/frame time, particle ceiling, canvas allocation, audio node cleanup.
- Fuzz/property tests for terrain crater, trajectory, item combinations, save migration.

---

### G6.3 Security/anti-cheat/observability chưa có

**Thiếu**

- Server-side command validation, sequence number, rate limits, auth/RBAC.
- Metrics/traces/logging/error reporting, crash capture, client build version telemetry.
- Feature flags and rollback control.
- Abuse prevention: name/chat/matchmaking/action spam.
- Privacy policy, data retention, deletion/export if account system exists.

---

# Lộ trình mới theo mục tiêu

## Nếu mục tiêu là demo offline chất lượng cao

1. G4.1 skin/animation data-driven.
2. G1.4 một PvE dungeon/boss vertical slice.
3. G5.1 mobile landscape + touch item drawer.
4. G6.2 browser E2E + screenshot regression.
5. G2.1 item compare/sort/filter + cosmetic/fashion local.

## Nếu mục tiêu là Gunny PC online thật

1. **G0.1 multiplayer authoritative + G0.2 transaction ledger** trước mọi feature social/economy.
2. G6.1 deterministic replay/protocol versioning.
3. G1.4 PvE server scripts + reward service.
4. G3.1 social/guild/chat moderation.
5. G3.2 live ops/leaderboard/remote config.
6. G6.3 anti-cheat/observability/security hardening.

---

# Backlog ưu tiên cũ

## P0 — Cảm giác chiến đấu

### 1. Trajectory preview phải dừng đúng va chạm thực

**Đã hoàn thành:** `computeTrajectoryPreview` kiểm tra terrain/character, blast radius, classification, khúc, flight time.

### 2. Recoil, hit-stop, knockback, fall-death

**Đã hoàn thành:** recoil/muzzle flash, hit-stop, POW zoom, knockback, fall warning/banner.

### 3. Item combo feedback hoàn chỉnh

**Đã hoàn thành phần lớn:** combo delay, tooltip conflict, multi-ray preview, heal count. Còn G1.2 về rule coverage/inventory server state.

## P1 — AI, mode, loop chơi

### 4. AI dùng địa hình và item có chiến thuật

**Đã hoàn thành prototype:** true angle, ally avoidance, tactical item suggestion. Còn AI PvE/boss/module behaviors ở G1.4.

### 5. PVP local thật và cấu hình trận

**Đã hoàn thành local setup cơ bản:** P2 weapon + preview. Còn online authoritative ở G0.1.

### 6. Chu kỳ progression

**Đã hoàn thành local prototype:** local quests/achievement/schema migration/settings. Còn service economy ở G0.2/G2.

## P1 — UI/UX còn thiếu

### 7. Settings panel thực thụ

**Đã hoàn thành local:** audio, toggles, reset 2-step, modal rename. Còn focus trap/UI scale ở G5.2.

### 8. Responsive và touch/mobile

**Đã hoàn thành một phần:** touch HUD/safe area. Còn mobile layout/gate/orientation ở G5.1.

### 9. Accessibility và readability

**Đã hoàn thành một phần:** aria-live/high contrast/reduced motion. Còn semantic Canvas overlay & keyboard full flow ở G5.2.

## P2 — Visual fidelity

### 10. Skin vũ khí và nhân vật theo dữ liệu

**Còn thiếu lớn:** xem G4.1.

### 11. Map readability và map event

**Đã hoàn thành một phần:** flyover, terrain decorations. Còn biome/event variant & deterministic cosmetic seed ở G1.3/G4.1.

### 12. Audio mix và visual sync

**Đã hoàn thành một phần:** sliders/mix/terrain impacts. Còn production mixer/cue/accessibility ở G4.2.

## P2 — Engineering / QA

### 13. Test game loop và regression visual

**Đã hoàn thành một phần:** roadmap integration tests. Còn deterministic engine E2E/browser visual/performance gates ở G6.2.

### 14. Data/content separation

**Còn thiếu:** layout descriptor/data extraction; cần làm trước khi số panel/map/weapon tăng mạnh.

---

## Không làm ngay

- Dùng asset Gunny/VNG gốc tải từ web: tránh bản quyền/CORS; giữ Canvas/Inline SVG tự tạo hoặc asset có license.
- Microtransaction/payment thật: ngoài phạm vi local prototype; chỉ sau G0.2 + security/legal.
- Online multiplayer nửa vời bằng client state/localStorage: không an toàn, không deterministic, không phù hợp ranking/economy.

---

## Definition of Done mỗi hạng mục

- Không làm thay đổi công thức vật lý/Delay nếu task không yêu cầu.
- Có unit/integration test cho logic mới.
- `npx tsc --noEmit` pass.
- `npm test` pass.
- `npm run build` pass.
- Review OCR delegate hoặc OCR full khi LLM endpoint đã cấu hình.
- Kiểm tra desktop 1440px, 1024px, tablet 768px, mobile 375px nếu UI thay đổi.
