import { RARITIES, WARDEN_SETS, SKILLS, type FieldProgress, type Gear, type Skill } from '../../../shared/fieldRules.mjs';

const itemColor=(tier:number)=>tier===2?'#79e7c9':RARITIES[tier].color;
const glyphs = {
  axe:'M4 31 26 6M15 6l5 5 5 5 6 4-5 6-8-6-3-5-6-4zM17 9l4-5 9 1 1 9-4 5',
  slash: 'M5 29l7-7m-5-3 10 10M11 21 26 4l6-1-1 7-16 15zm6-2L28 8M4 27l5 5',
  fire: 'M18 32C-1 28 9 13 12 12c-1 6 2 6 2 6 6-5-1-12 5-16 0 8 8 8 6 17 3-1 3-4 3-4 5 10-1 16-10 17zm0 0c-6-2-3-7 1-11-1 4 8 7-1 11z',
  frost:'M18 2v32M4 10l28 16M4 26l28-16M13 5l5 5 5-5M13 31l5-5 5 5M5 16l6-2-1-7M31 20l-6 2 1 7M5 20l6 2-1 7m21-13-6-2 1-7',
  dash:'M10 5l14 13-14 13 6-13zM23 6l11 12-11 12M3 12h4m-6 6h10m-8 6h4',
  heal:'M13 4h10v5H13zM15 9v4a10 10 0 1 0 6 0V9M9 22h18m-12 5h6',
  bag:'M7 16V11Q7 5 18 5t11 6v17q0 4-5 4H12q-5 0-5-4zM13 5V2h10v3M7 13l9 5m4 0 9-5M16 16h4v6h-4zM12 27h12',
  armor:'M3 10l9-6q6 9 12 0l9 6-3 8-4-2-1 14-7 2-7-2-1-14-4 2zM11 11l7 5 7-5M18 16v12',
  boss:'M10 11Q3 11 3 4-2 17 10 19m16-8q7 0 7-7 5 13-7 15M8 20l2-9 8-5 8 5 2 9-5 5-1 6h-8l-1-6zM12 16l4 3m8-3-4 3m-2 7v6',
  pick:'M7 14l6-9h10l6 9-11 16zM8 14h20M13 5l5 9 5-9M18 14v16',
  gold:'M18 2a16 16 0 1 0 .01 0M18 7l8 11-8 11-8-11z',
  map:'M3 8l10-4 10 4 10-4v23l-10 4-10-4-10 4zM13 4v23M23 8v23'
};

function icon(key: keyof typeof glyphs) {
  return '<svg viewBox="0 0 36 36" aria-hidden="true"><path d="' + glyphs[key] + '"/></svg>';
}

export const actions = [
  ['heal','H','KeyH'], ['dash','Shift','ShiftLeft'], ['frost','R','KeyR'],
  ['fire','Q','KeyQ'], ['slash','Space','Space']
] as const;

export function hud(online: boolean) {
  const skills = actions.map(([skill,key]) => {
    const spec = SKILLS[skill];
    return '<button data-skill="'+skill+'" title="'+spec.name+' ['+key+']" style="--c:'+spec.color+'">'+
      icon(skill)+'<span>'+spec.name+'</span><kbd>'+key+'</kbd><i></i></button>';
  }).join('');
  return `
  <div class="wf-labels"></div>
  <button data-radar aria-expanded="false" aria-label="Bản đồ chiến trường" title="Bản đồ chiến trường [M]">
    <canvas width="288" height="288"></canvas>
    <span>Thung lũng tro tàn</span>
    <small>▲ Bạn　<span>● Đồng đội</span>　<b>● Quái</b>　<em>◆ Boss</em>　◇ Vật phẩm</small>
  </button>
  <div class="wf-vitals wf-box">
    <div class="wf-level"><small>LV</small><strong></strong></div>
    <div class="wf-bars"><div><i></i><b></b></div><div><i></i><b></b></div></div>
    <div class="wf-stats"></div>
  </div>
  <div class="wf-hunt wf-box">${icon('boss')}<div><small></small><b></b></div><i></i></div>
  <div class="wf-menu">
    <div class="wf-box">${icon('gold')}<b class="wf-money"></b></div>
    <button data-bag class="wf-box" title="Túi đồ [I hoặc Tab]">${icon('bag')} Túi đồ <kbd>I</kbd></button>
    ${online ? '<button data-exit class="wf-box" title="Về bản đồ [T]">'+icon('map')+' Map</button>' : ''}
  </div>
  <div class="wf-hint wf-box">${online?'':'<b>Chơi đơn</b> · '}<b>WASD</b> di chuyển · <b>Chuột trái</b> chém · <b>E</b> nhặt đồ</div>
  <div class="wf-skills"><button data-pick style="--c:#ffe7b0" title="Nhặt vật phẩm [E]">${icon('pick')}<span>Nhặt đồ</span><kbd>E</kbd></button>${skills}</div>
  <div class="wf-toast" role="status"></div>
  <div class="wf-wait wf-box">Đang vào thung lũng…</div>
  <div class="wf-shade" hidden>
    <section class="wf-bag wf-box" aria-label="Túi đồ" role="dialog">
      <header>${icon('bag')} Túi chiến trường <small></small>
        <button data-collection aria-pressed="false">Thử bộ mới</button>
        <button data-bag aria-label="Đóng">×</button>
      </header>
      <div class="wf-wardrobe">
        <div class="wf-character">
          <div class="wf-model">
          <b>Đang mặc</b>
          <canvas width="1" height="1" tabindex="0" aria-label="Kéo hoặc dùng phím trái, phải để xoay hiệp sĩ"></canvas>
            <span>↔　Kéo để xoay</span>
            <button data-zoom title="Đổi góc xem" aria-pressed="false">Cận cảnh</button>
          </div>
          <div class="wf-switch" role="group" aria-label="Mẫu nhân vật">
            <button data-character="male">Nam</button>
            <button data-character="female">Nữ</button>
            <button data-apply disabled>Lưu</button>
          </div>
        </div>
        <div class="wf-list">
          <div class="wf-equipped"></div>
          <div class="wf-items"></div>
        </div>
        <div class="wf-collection" hidden>
          ${WARDEN_SETS.map(({weapon,armor},tier)=>`
            <button data-set="${tier}" style="--c:${itemColor(tier)}">
              ${icon('armor')}
              <span><small>${RARITIES[tier].name}</small><b>${armor}</b>${weapon}</span>
            </button>`).join('')}
        </div>
      </div>
      <footer role="status"></footer>
    </section>
  </div>`;
}

function describe(g: Gear, current?: Gear | null) {
  const rarity = RARITIES[g.rarity];
  const keys = g.type === 'weapon' ? ['atk','crit'] as const : ['hp','def'] as const;
  const values = keys.map(key => {
    const diff = g[key] - (current?.[key] ?? 0);
    const unit = key === 'crit' ? '%' : '';
    const change = current === undefined || !diff ? '' :
      ' <em class="'+(diff>0?'up':'down')+'">('+(diff>0?'+':'')+diff+unit+')</em>';
    return key.toUpperCase() + ' ' + g[key] + unit + change;
  }).join('　');
  const block = document.createElement('div');
  block.style.setProperty('--c',itemColor(g.rarity));
  block.innerHTML = icon(g.type === 'armor' ? 'armor' : g.name.startsWith('Rìu') ? 'axe' : 'slash') +
    '<div><b></b><small>'+rarity.name+'</small><p>'+values+'</p></div>';
  block.querySelector('b')!.textContent = g.name;
  return block;
}

export function inventory(root: HTMLElement, p: FieldProgress, trials: Gear[]) {
  const caption = root.querySelector<HTMLElement>('.wf-model b')!;
  const single = trials.length===1 ? trials[0] : undefined;
  caption.textContent = single ? 'Thử · '+single.name : trials.length ? 'Thử · Vũ khí và giáp' : 'Đang mặc';
  caption.style.color = single ? itemColor(single.rarity) : '';
  root.querySelector('header small')!.textContent = p.bag.length + ' / 40';
  const equipped = root.querySelector('.wf-equipped')!;
  equipped.replaceChildren();
  for (const slot of ['weapon','armor'] as const) {
    const item = p[slot];
    const el = item ? describe(item) : document.createElement('div');
    if (!item) el.innerHTML = icon(slot==='armor'?'armor':'slash')+(slot==='armor'?'Giáp cơ bản':'Kiếm cơ bản');
    equipped.append(el);
  }
  const items = root.querySelector('.wf-items')!;
  const top = items.scrollTop;
  items.replaceChildren();
  if (!p.bag.length) items.textContent = 'Túi còn trống. Hạ quái rồi nhấn E hoặc chạm vào tên vật phẩm.';
  for (const item of p.bag) {
    const el = describe(item,p[item.type]);
    const selected = trials.includes(item);
    if (selected) el.classList.add('trying');
    for (const action of ['try','equip','sell']) {
      const btn = document.createElement('button');
      btn.dataset.action = action;
      btn.dataset.id = item.id;
      btn.textContent = action === 'try' ? (selected?'Bỏ thử':'Thử') : action === 'equip' ? 'Mặc' : 'Bán · '+item.price+' vàng';
      if (action === 'try') btn.setAttribute('aria-pressed',String(selected));
      el.append(btn);
    }
    items.append(el);
  }
  items.scrollTop = top;
}

export function cooldown(button: HTMLButtonElement, skill: Skill, seconds: number) {
  const text = seconds > 0 ? seconds.toFixed(1) : '';
  const cover = button.querySelector('i')!;
  if (cover.textContent !== text) cover.textContent = text;
  button.style.setProperty('--cd', (360 * seconds / SKILLS[skill].cooldown) + 'deg');
}
