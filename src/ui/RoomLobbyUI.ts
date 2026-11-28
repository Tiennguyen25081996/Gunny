import { RoomClient } from '../network/RoomClient';
import { MapId } from '../types/game';
import { UIAssetManager } from './uiAssets';
import { VIEWPORT_WIDTH, VIEWPORT_HEIGHT } from '../physics/constants';
import { WEAPONS_DATA } from '../data/weapons';
import {
  GUNNY_FONT,
  GUNNY_NUM_FONT,
  isPointInRect,
  drawBeveledPanel,
  drawRibbonBanner,
  drawGlossyButton,
  drawOutlinedText,
  drawChibiGunner
} from './GunnyTheme';

const MAP_LABELS: Record<MapId, string> = {
  windy_canyon: 'Hẻm Núi Gió',
  chicken_island: 'Đảo Gà',
  ancient_castle: 'Lâu Đài Cổ'
};

export class RoomLobbyUI {
  private client: RoomClient;
  private assetManager: UIAssetManager;
  public hoverX: number = -1;
  public hoverY: number = -1;
  public searchFilter: string = '';
  public onRequestRoomModal?: (kind: 'create_name' | 'chat' | 'search' | 'ws_url') => void;

  constructor(client: RoomClient) {
    this.client = client;
    this.assetManager = UIAssetManager.getInstance();
  }

  public setHover(x: number, y: number): void {
    this.hoverX = x;
    this.hoverY = y;
  }

  private isHover(x: number, y: number, w: number, h: number): boolean {
    return isPointInRect(this.hoverX, this.hoverY, x, y, w, h);
  }

  public isPointInteractive(x: number, y: number): boolean {
    const pw = 980;
    const ph = 560;
    const px = (VIEWPORT_WIDTH - pw) / 2;
    const py = (VIEWPORT_HEIGHT - ph) / 2;
    if (isPointInRect(x, y, px + pw - 42, py + 12, 30, 30)) return true;
    return isPointInRect(x, y, px + 20, py + 48, pw - 40, ph - 64);
  }

  public render(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.fillStyle = 'rgba(10, 8, 4, 0.82)';
    ctx.fillRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);

    const pw = 980;
    const ph = 560;
    const px = (VIEWPORT_WIDTH - pw) / 2;
    const py = (VIEWPORT_HEIGHT - ph) / 2;

    drawBeveledPanel(ctx, px, py, pw, ph, { theme: 'wood', radius: 14, rivets: true, borderWidth: 7 });
    drawRibbonBanner(ctx, px + pw / 2, py - 14, 430, 42, 'PHÒNG CHƠI CHUNG ONLINE', 'blue');

    const closeX = px + pw - 42;
    const closeY = py + 12;
    drawGlossyButton(ctx, closeX, closeY, 30, 30, {
      theme: 'red',
      iconKey: 'icon_close',
      assetManager: this.assetManager,
      hovered: this.isHover(closeX, closeY, 30, 30),
      radius: 8
    });

    // Thanh trạng thái kết nối phía trên
    let statusText = 'CHƯA KẾT NỐI';
    let statusColor = '#FCA5A5';
    if (this.client.status === 'connected') {
      statusText = `ONLINE (${this.client.onlineCount} XẠ THỦ)`;
      statusColor = '#4ADE80';
    } else if (this.client.status === 'connecting') {
      statusText = 'ĐANG KẾT NỐI...';
      statusColor = '#FACC15';
    }

    drawOutlinedText(ctx, `MÁY CHỦ PHÒNG: ${statusText}`, px + 28, py + 58, {
      font: `800 13px ${GUNNY_FONT}`,
      fill: statusColor,
      stroke: '#2B180A',
      lineWidth: 2.5
    });

    if (this.client.lanJoinUrls.length > 0) {
      drawOutlinedText(ctx, `Link mời điện thoại/LAN: ${this.client.lanJoinUrls[0]}`, px + pw - 54, py + 58, {
        font: `700 12px ${GUNNY_FONT}`,
        fill: '#FEF08A',
        stroke: '#2B180A',
        lineWidth: 2.2,
        align: 'right'
      });
    }

    if (this.client.currentRoom) {
      this.renderWaitingRoom(ctx, px + 24, py + 76, pw - 48, ph - 112);
    } else {
      this.renderRoomBrowser(ctx, px + 24, py + 76, pw - 48, ph - 112);
    }

    if (this.client.lastError) {
      drawOutlinedText(ctx, this.client.lastError, px + pw / 2, py + ph - 16, {
        font: `800 13px ${GUNNY_FONT}`,
        fill: '#FCA5A5',
        stroke: '#2B180A',
        lineWidth: 2.5,
        align: 'center'
      });
    }

    ctx.restore();
  }

  private renderRoomBrowser(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
    // Thanh công cụ tạo phòng / ghép nhanh / tìm kiếm / server URL
    drawGlossyButton(ctx, x, y, 178, 40, {
      theme: 'green',
      label: '+ TẠO PHÒNG MỚI',
      hovered: this.isHover(x, y, 178, 40),
      fontSize: 13,
      radius: 8
    });
    drawGlossyButton(ctx, x + 190, y, 152, 40, {
      theme: 'orange',
      label: 'GHÉP NHANH',
      hovered: this.isHover(x + 190, y, 152, 40),
      fontSize: 13,
      radius: 8
    });
    drawGlossyButton(ctx, x + 354, y, 136, 40, {
      theme: 'blue',
      label: 'LÀM MỚI ↻',
      hovered: this.isHover(x + 354, y, 136, 40),
      fontSize: 12.5,
      radius: 8
    });
    drawGlossyButton(ctx, x + 502, y, 224, 40, {
      theme: 'slate',
      label: this.searchFilter ? `LỌC: "${this.searchFilter}"` : 'TÌM MÃ / TÊN PHÒNG...',
      hovered: this.isHover(x + 502, y, 224, 40),
      fontSize: 12,
      radius: 8
    });
    drawGlossyButton(ctx, x + w - 190, y, 190, 40, {
      theme: 'slate',
      label: 'ĐỔI ĐỊA CHỈ SERVER',
      hovered: this.isHover(x + w - 190, y, 190, 40),
      fontSize: 11.5,
      radius: 8
    });

    const listY = y + 52;
    const listH = h - 52;
    drawBeveledPanel(ctx, x, listY, w, listH, { theme: 'dark_wood', radius: 10, borderWidth: 4 });

    // Tiêu đề cột
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(x + 6, listY + 6, w - 12, 30);
    ctx.font = `800 12px ${GUNNY_FONT}`;
    ctx.fillStyle = '#FDE047';
    ctx.textAlign = 'left';
    ctx.fillText('MÃ', x + 22, listY + 25);
    ctx.fillText('TÊN PHÒNG & CHỦ PHÒNG', x + 98, listY + 25);
    ctx.fillText('BẢN ĐỒ', x + 410, listY + 25);
    ctx.fillText('CHẾ ĐỘ', x + 575, listY + 25);
    ctx.fillText('SỐ NGƯỜI', x + 675, listY + 25);
    ctx.fillText('HÀNH ĐỘNG', x + 790, listY + 25);

    const q = this.searchFilter.trim().toLowerCase();
    const rooms = this.client.rooms.filter((r) => {
      if (!q) return true;
      return r.roomId.toLowerCase().includes(q) || r.name.toLowerCase().includes(q) || r.hostName.toLowerCase().includes(q);
    });

    if (rooms.length === 0) {
      drawOutlinedText(
        ctx,
        this.client.status === 'connected'
          ? 'Chưa có phòng nào đang mở! Hãy bấm "+ TẠO PHÒNG MỚI" hoặc rủ bạn bè vào chung địa chỉ web.'
          : 'Chưa kết nối máy chủ WebSocket. Chạy `npm run dev` hoặc `npm run server` rồi bấm LÀM MỚI.',
        x + w / 2,
        listY + listH / 2,
        {
          font: `700 14px ${GUNNY_FONT}`,
          fill: '#FEF3C7',
          stroke: '#2B180A',
          lineWidth: 2.5,
          align: 'center'
        }
      );
      return;
    }

    const maxRows = 6;
    rooms.slice(0, maxRows).forEach((room, idx) => {
      const ry = listY + 42 + idx * 54;
      const rh = 46;
      const canJoin = room.status === 'waiting' && room.playerCount < room.maxPlayers;

      ctx.fillStyle = idx % 2 === 0 ? '#3B1E0E' : '#2C1509';
      ctx.beginPath();
      ctx.roundRect(x + 14, ry, w - 28, rh, 8);
      ctx.fill();
      ctx.strokeStyle = canJoin ? '#D97706' : '#52525B';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      drawOutlinedText(ctx, `#${room.roomId}`, x + 26, ry + 28, {
        font: `800 14px ${GUNNY_NUM_FONT}`,
        fill: '#38BDF8',
        stroke: '#2B180A',
        lineWidth: 2.5
      });

      ctx.font = `800 13.5px ${GUNNY_FONT}`;
      ctx.fillStyle = '#FEF3C7';
      ctx.textAlign = 'left';
      ctx.fillText(`${room.name}  (${room.hostName})`, x + 98, ry + 28);

      ctx.font = `700 12.5px ${GUNNY_FONT}`;
      ctx.fillStyle = '#BAE6FD';
      ctx.fillText(MAP_LABELS[room.mapId] ?? room.mapId, x + 410, ry + 28);

      ctx.fillStyle = '#FACC15';
      ctx.fillText(room.mode.toUpperCase(), x + 575, ry + 28);

      ctx.fillStyle = room.playerCount >= room.maxPlayers ? '#FCA5A5' : '#4ADE80';
      ctx.fillText(`${room.playerCount} / ${room.maxPlayers}`, x + 685, ry + 28);

      const joinX = x + 780;
      const joinY = ry + 7;
      let btnLabel = 'ĐẦY';
      let theme: 'green' | 'disabled' = 'disabled';
      if (room.status === 'playing') {
        btnLabel = 'ĐANG ĐẤU';
      } else if (canJoin) {
        btnLabel = 'VÀO PHÒNG';
        theme = 'green';
      }
      drawGlossyButton(ctx, joinX, joinY, 124, 32, {
        theme,
        label: btnLabel,
        hovered: canJoin && this.isHover(joinX, joinY, 124, 32),
        fontSize: 12,
        radius: 6
      });
    });
  }

  private renderWaitingRoom(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
    const room = this.client.currentRoom;
    if (!room) return;

    const leftW = 590;
    drawBeveledPanel(ctx, x, y, leftW, h, { theme: 'dark_wood', radius: 10, borderWidth: 4 });

    drawOutlinedText(
      ctx,
      `PHÒNG #${room.roomId}: ${room.name} (${room.mode.toUpperCase()})`,
      x + 18,
      y + 28,
      {
        font: `800 15px ${GUNNY_FONT}`,
        fill: '#FEF08A',
        stroke: '#2B180A',
        lineWidth: 2.5
      }
    );

    // 4 ô đấu sĩ (2 cột: Trái = Đội Đỏ, Phải = Đội Xanh)
    const team1 = room.players.filter((p) => p.team === 1);
    const team2 = room.players.filter((p) => p.team === 2);
    const slotCap = room.mode === '2v2' ? 2 : 1;

    const renderTeamColumn = (players: typeof room.players, colX: number, team: 1 | 2) => {
      const label = team === 1 ? 'ĐỘI ĐỎ (PHE 1)' : 'ĐỘI XANH (PHE 2)';
      drawOutlinedText(ctx, label, colX + 130, y + 54, {
        font: `800 13px ${GUNNY_FONT}`,
        fill: team === 1 ? '#FCA5A5' : '#93C5FD',
        stroke: '#2B180A',
        lineWidth: 2.5,
        align: 'center'
      });

      for (let i = 0; i < slotCap; i++) {
        const sy = y + 66 + i * 168;
        const sw = 264;
        const sh = 154;
        const p = players[i];

        ctx.fillStyle = p ? (team === 1 ? '#3B1111' : '#0F244A') : '#1E1008';
        ctx.beginPath();
        ctx.roundRect(colX, sy, sw, sh, 10);
        ctx.fill();
        ctx.strokeStyle = p ? (p.ready ? '#4ADE80' : '#FACC15') : '#52525B';
        ctx.lineWidth = p ? 2.2 : 1.3;
        ctx.stroke();

        if (!p) {
          drawOutlinedText(ctx, 'Đang chờ người chơi...', colX + sw / 2, sy + sh / 2, {
            font: `700 13px ${GUNNY_FONT}`,
            fill: '#94A3B8',
            stroke: '#2B180A',
            lineWidth: 2,
            align: 'center',
            baseline: 'middle'
          });
          continue;
        }

        drawChibiGunner(ctx, {
          x: colX + 54,
          y: sy + 76,
          scale: 1.0,
          facing: team === 1 ? 1 : -1,
          team,
          weaponId: p.weaponId,
          enhanceLevel: p.enhanceLevel,
          hatStyle: p.hatStyle,
          clothStyle: p.clothStyle,
          wingStyle: p.wingStyle,
          hasHat: true,
          hasCloth: true,
          hasWing: true,
          expression: p.ready ? 'happy' : 'normal',
          assetManager: this.assetManager
        });

        const isMe = p.id === this.client.playerId;
        drawOutlinedText(ctx, `${p.name}${isMe ? ' (Bạn)' : ''}`, colX + 106, sy + 32, {
          font: `800 13px ${GUNNY_FONT}`,
          fill: '#FEF3C7',
          stroke: '#2B180A',
          lineWidth: 2.5
        });

        const wpName = WEAPONS_DATA[p.weaponId]?.name ?? p.weaponId;
        ctx.font = `700 11.5px ${GUNNY_FONT}`;
        ctx.fillStyle = '#BAE6FD';
        ctx.textAlign = 'left';
        ctx.fillText(`Lv.${p.level} • ${wpName} +${p.enhanceLevel}`, colX + 106, sy + 52);
        ctx.fillStyle = '#FDE047';
        ctx.fillText(`Lực Chiến: ${p.stats.cp.toLocaleString()}`, colX + 106, sy + 70);
        if (p.location) {
          ctx.font = `600 10px ${GUNNY_FONT}`;
          ctx.fillStyle = '#86EFAC';
          ctx.fillText(`Vị trí: ${p.location.slice(0, 26)}`, colX + 106, sy + 86);
        }

        let badgeLabel = 'CHỜ SẴN SÀNG';
        let badgeColor = '#D97706';
        if (p.isHost) {
          badgeLabel = 'CHỦ PHÒNG';
          badgeColor = '#DC2626';
        } else if (p.ready) {
          badgeLabel = 'ĐÃ SẴN SÀNG';
          badgeColor = '#16A34A';
        }
        ctx.fillStyle = badgeColor;
        ctx.beginPath();
        ctx.roundRect(colX + 106, sy + 100, 134, 26, 6);
        ctx.fill();
        drawOutlinedText(ctx, badgeLabel, colX + 173, sy + 114, {
          font: `800 11px ${GUNNY_FONT}`,
          fill: '#FFFFFF',
          stroke: '#2B180A',
          lineWidth: 2,
          align: 'center',
          baseline: 'middle'
        });
      }
    };

    renderTeamColumn(team1, x + 20, 1);
    renderTeamColumn(team2, x + 304, 2);

    // Cột phải: Cấu hình phòng, Chat & Nút Bắt đầu / Sẵn sàng
    const rx = x + leftW + 14;
    const rw = w - leftW - 14;
    drawBeveledPanel(ctx, rx, y, rw, h, { theme: 'parchment', radius: 10, borderWidth: 4 });

    const isHost = room.hostId === this.client.playerId;
    const me = room.players.find((p) => p.id === this.client.playerId);

    drawOutlinedText(ctx, 'THIẾT LẬP PHÒNG', rx + rw / 2, y + 24, {
      font: `800 14px ${GUNNY_FONT}`,
      fill: '#FEF08A',
      stroke: '#7C2D12',
      lineWidth: 3,
      align: 'center'
    });

    // Nút Map & Mode
    drawGlossyButton(ctx, rx + 16, y + 40, 150, 34, {
      theme: isHost ? 'blue' : 'disabled',
      label: `Map: ${MAP_LABELS[room.mapId]}`,
      hovered: isHost && this.isHover(rx + 16, y + 40, 150, 34),
      fontSize: 11,
      radius: 6
    });
    drawGlossyButton(ctx, rx + 174, y + 40, 138, 34, {
      theme: isHost ? 'orange' : 'disabled',
      label: `Chế độ: ${room.mode.toUpperCase()}`,
      hovered: isHost && this.isHover(rx + 174, y + 40, 138, 34),
      fontSize: 11.5,
      radius: 6
    });

    drawGlossyButton(ctx, rx + 16, y + 82, 150, 32, {
      theme: 'slate',
      label: 'ĐỔI PHE (ĐỎ/XANH)',
      hovered: this.isHover(rx + 16, y + 82, 150, 32),
      fontSize: 11,
      radius: 6
    });
    drawGlossyButton(ctx, rx + 174, y + 82, 138, 32, {
      theme: 'red',
      label: 'RỜI PHÒNG',
      hovered: this.isHover(rx + 174, y + 82, 138, 32),
      fontSize: 11.5,
      radius: 6
    });

    // Khung Chat Phòng
    const chatY = y + 124;
    const chatH = h - 208;
    ctx.fillStyle = '#1E1008';
    ctx.beginPath();
    ctx.roundRect(rx + 16, chatY, rw - 32, chatH, 8);
    ctx.fill();
    ctx.strokeStyle = '#B45309';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    const visibleChat = room.chat.slice(-6);
    visibleChat.forEach((m, idx) => {
      const cy = chatY + 22 + idx * 28;
      ctx.font = `800 11.5px ${GUNNY_FONT}`;
      ctx.fillStyle = '#FACC15';
      ctx.textAlign = 'left';
      ctx.fillText(`${m.senderName}:`, rx + 26, cy);
      ctx.font = `700 11.5px ${GUNNY_FONT}`;
      ctx.fillStyle = '#FEF3C7';
      ctx.fillText(m.text.slice(0, 34), rx + 26, cy + 13);
    });

    drawGlossyButton(ctx, rx + 16, chatY + chatH + 8, rw - 32, 32, {
      theme: 'slate',
      label: 'NHẮN TIN PHÒNG...',
      hovered: this.isHover(rx + 16, chatY + chatH + 8, rw - 32, 32),
      fontSize: 12,
      radius: 6
    });

    // Nút Bắt Đầu (Chủ phòng) hoặc Sẵn Sàng (Khách)
    const startY = y + h - 52;
    if (isHost) {
      const canStart =
        room.players.some((p) => p.team === 1) &&
        room.players.some((p) => p.team === 2) &&
        room.players.every((p) => p.isHost || p.ready);
      drawGlossyButton(ctx, rx + 16, startY, rw - 32, 42, {
        theme: canStart ? 'green' : 'disabled',
        label: canStart ? 'BẮT ĐẦU CHIẾN ĐẤU' : 'CHỜ ĐỦ 2 PHE SẴN SÀNG',
        hovered: canStart && this.isHover(rx + 16, startY, rw - 32, 42),
        fontSize: 14,
        radius: 8
      });
    } else {
      const amReady = Boolean(me?.ready);
      drawGlossyButton(ctx, rx + 16, startY, rw - 32, 42, {
        theme: amReady ? 'orange' : 'green',
        label: amReady ? 'HỦY SẴN SÀNG' : 'SẴN SÀNG CHIẾN ĐẤU',
        hovered: this.isHover(rx + 16, startY, rw - 32, 42),
        fontSize: 14,
        radius: 8
      });
    }
  }

  public handleClick(screenX: number, screenY: number): boolean {
    const pw = 980;
    const ph = 560;
    const px = (VIEWPORT_WIDTH - pw) / 2;
    const py = (VIEWPORT_HEIGHT - ph) / 2;

    if (isPointInRect(screenX, screenY, px + pw - 42, py + 12, 30, 30)) {
      return false;
    }

    const x = px + 24;
    const y = py + 76;
    const w = pw - 48;
    const h = ph - 112;

    if (!this.client.currentRoom) {
      if (isPointInRect(screenX, screenY, x, y, 178, 40)) {
        this.onRequestRoomModal?.('create_name');
        return true;
      }
      if (isPointInRect(screenX, screenY, x + 190, y, 152, 40)) {
        this.client.quickJoin();
        return true;
      }
      if (isPointInRect(screenX, screenY, x + 354, y, 136, 40)) {
        this.client.refreshRooms();
        return true;
      }
      if (isPointInRect(screenX, screenY, x + 502, y, 224, 40)) {
        this.onRequestRoomModal?.('search');
        return true;
      }
      if (isPointInRect(screenX, screenY, x + w - 190, y, 190, 40)) {
        this.onRequestRoomModal?.('ws_url');
        return true;
      }

      const q = this.searchFilter.trim().toLowerCase();
      const rooms = this.client.rooms.filter((r) => {
        if (!q) return true;
        return r.roomId.toLowerCase().includes(q) || r.name.toLowerCase().includes(q) || r.hostName.toLowerCase().includes(q);
      });
      const listY = y + 52;
      for (let idx = 0; idx < Math.min(6, rooms.length); idx++) {
        const room = rooms[idx];
        const ry = listY + 42 + idx * 54;
        const joinX = x + 780;
        const joinY = ry + 7;
        if (isPointInRect(screenX, screenY, joinX, joinY, 124, 32)) {
          this.client.joinRoom(room.roomId);
          return true;
        }
      }
      return true;
    }

    // Bên trong phòng chờ
    const room = this.client.currentRoom;
    const leftW = 590;
    const rx = x + leftW + 14;
    const rw = w - leftW - 14;
    const isHost = room.hostId === this.client.playerId;

    if (isHost && isPointInRect(screenX, screenY, rx + 16, y + 40, 150, 34)) {
      const maps: MapId[] = ['windy_canyon', 'chicken_island', 'ancient_castle'];
      const nextMap = maps[(maps.indexOf(room.mapId) + 1) % maps.length];
      this.client.updateRoomConfig({ mapId: nextMap });
      return true;
    }
    if (isHost && isPointInRect(screenX, screenY, rx + 174, y + 40, 138, 34)) {
      this.client.updateRoomConfig({ mode: room.mode === '1v1' ? '2v2' : '1v1' });
      return true;
    }
    if (isPointInRect(screenX, screenY, rx + 16, y + 82, 150, 32)) {
      this.client.switchTeam();
      return true;
    }
    if (isPointInRect(screenX, screenY, rx + 174, y + 82, 138, 32)) {
      this.client.leaveRoom();
      return true;
    }

    const chatY = y + 124;
    const chatH = h - 208;
    if (isPointInRect(screenX, screenY, rx + 16, chatY + chatH + 8, rw - 32, 32)) {
      this.onRequestRoomModal?.('chat');
      return true;
    }

    const startY = y + h - 52;
    if (isPointInRect(screenX, screenY, rx + 16, startY, rw - 32, 42)) {
      if (isHost) {
        this.client.startMatch();
      } else {
        this.client.toggleReady();
      }
      return true;
    }

    return true;
  }
}
