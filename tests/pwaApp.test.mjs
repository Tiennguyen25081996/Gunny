import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

describe('PWA App Manifest, Icon & Service Worker', () => {
  it('đủ file PWA trong public/ với display standalone và không cache API/WebSocket', () => {
    const pubDir = path.resolve(process.cwd(), 'public');
    const manifestPath = path.join(pubDir, 'manifest.webmanifest');
    const swPath = path.join(pubDir, 'sw.js');
    const iconPath = path.join(pubDir, 'icon-app.svg');

    expect(fs.existsSync(manifestPath)).toBe(true);
    expect(fs.existsSync(swPath)).toBe(true);
    expect(fs.existsSync(iconPath)).toBe(true);

    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    expect(manifest.display).toBe('standalone');
    expect(manifest.name).toBe('Gunny Classic Web');
    expect(manifest.icons[0].src).toBe('/icon-app.svg');

    const swText = fs.readFileSync(swPath, 'utf8');
    expect(swText).toContain('/ws');
    expect(swText).toContain('/api/');
  });
});
