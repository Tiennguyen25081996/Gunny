export type DeviceMode = 'desktop' | 'mobile';
export type UIModeSetting = 'auto' | 'desktop' | 'mobile';

export interface DeviceEnvSnapshot {
  userAgent?: string;
  innerWidth?: number;
  maxTouchPoints?: number;
  coarsePointer?: boolean;
}

const MOBILE_UA_REGEX = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i;

export function detectDeviceMode(env?: DeviceEnvSnapshot): DeviceMode {
  const ua = env?.userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  const width = env?.innerWidth ?? (typeof window !== 'undefined' ? window.innerWidth : 1280);
  const touchPoints = env?.maxTouchPoints ?? (typeof navigator !== 'undefined' ? navigator.maxTouchPoints ?? 0 : 0);
  const coarse =
    env?.coarsePointer ??
    (typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(pointer: coarse)').matches
      : false);

  if (MOBILE_UA_REGEX.test(ua)) return 'mobile';
  if ((coarse || touchPoints > 0) && width <= 1024) return 'mobile';
  return 'desktop';
}

export function resolveActiveUIMode(setting: UIModeSetting | undefined, env?: DeviceEnvSnapshot): DeviceMode {
  if (setting === 'mobile') return 'mobile';
  if (setting === 'desktop') return 'desktop';
  return detectDeviceMode(env);
}
