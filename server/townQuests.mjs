import { FLOWERS, TOWN_QUESTS } from '../shared/townRules.mjs';

// Quests reset at midnight in Vietnam. Only the current day's entries are needed.
const today = () => Math.floor((Date.now() + 7 * 3600000) / 86400000);

export function updateTownQuest(manager, client, event) {
  const zone = client.town?.zone;
  const account = manager.authStore?.getAccountById(client.accountId);
  if (!zone || zone === 'field' || !account) return;
  const quest = TOWN_QUESTS[zone];
  const day = today();
  const log = account.townQuests?.day === day ? account.townQuests : { day };
  const prev = log[zone] ?? { accepted: false, steps: [], claimed: false };
  const next = { ...prev };
  let reward = 0;
  const complete = prev.steps.length >= quest.target;
  if (event === 'accept' && !prev.accepted) {
    next.accepted = true;
  } else if (prev.accepted && !prev.claimed) {
    if (complete && event === 'claim') {
      next.claimed = true;
      reward = quest.gold;
    } else if (!complete) {
      if (zone === 'park' && event === 'move') {
        const index = FLOWERS.findIndex(p => Math.hypot(p.x - client.town.x, p.y - client.town.y) <= 42);
        if (index >= 0 && !prev.steps.includes(index)) next.steps = [...prev.steps, index];
      } else if ((zone === 'casino' && event === 'say') || (zone === 'mall' && event === 'dress')) {
        next.steps = [0];
      }
    }
  }

  const changed = next.steps !== prev.steps || prev.accepted !== next.accepted || prev.claimed !== next.claimed;
  if (!changed && event !== 'open' && event !== 'accept' && event !== 'claim' && client.town.day === day) return;
  client.town.day = day;
  const saved = !changed || manager.authStore.commitWallet(account, {
    ...account, gold: account.gold + reward, townQuests: { ...log, [zone]: next }
  });
  manager.sendTo(client.id, {
    type: 'town_quest', zone, quest: saved ? next : prev,
    ...(changed && saved ? manager.walletSnapshot(client.id) : {}),
    ...(!saved ? { error: 'Chưa lưu được nhiệm vụ. Hãy thử lại.' } : {})
  });
}
