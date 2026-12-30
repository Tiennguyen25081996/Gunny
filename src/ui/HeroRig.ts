import type { HeroPose } from './HeroMotion';

// Contours and joint anchors in each 320px-tall outfit's own texture coordinates.
// The edge of a sleeve or boot tucks under the next rigid piece at its pivot.
const rigs = {
  dragon: {
    torso: 'M0 0H247L232 88L194 76L188 120L236 201L201 182L174 163L172 213L142 260L111 220L117 189L62 212L37 254L19 275L0 259L0 205L58 179L100 126L91 93L0 80Z',
    left: 'M0 27L67 10L119 55L92 105L49 181L0 195Z',
    right: 'M176 41L213 49L267 105V192L220 174L192 138L187 97Z',
    legs: ['M73 179L131 163L116 214L115 266L87 320H5L15 285L51 226Z', 'M176 168L204 188L231 252L262 286V320H152L158 228Z'],
    shoulders: [75, 61, 204, 69], elbow: [45, 109], hip: [87, 185, 188, 183], seam: '#482331'
  },
  mage: {
    torso: 'M0 0H264L221 94L197 88L202 134L282 236V274L236 277L221 245L198 211L154 216L148 268L116 259L94 248L56 276L0 273L0 210L60 184L110 131L113 96L0 38Z',
    left: 'M0 66L91 38L128 80L101 140L46 193H0Z',
    right: 'M179 46L222 51L278 138V207L218 158L201 129Z',
    legs: ['M68 232L117 237L113 288L103 320H38L51 276Z', 'M161 207L202 197L224 249L261 291V320H168Z'],
    shoulders: [97, 71, 209, 77], elbow: [60, 119], hip: [93, 216, 192, 206], seam: '#292044'
  },
  paladin: {
    torso: 'M0 0H244L239 91L196 73L194 125L263 213L247 266L200 185L193 215L174 263L147 234L121 201L94 224L55 244L35 279L0 276L0 217L72 177L101 129L95 95L0 60Z',
    left: 'M0 47L72 4L126 55L82 111L46 188H0Z',
    right: 'M188 32L232 72L275 134V203L216 158L195 128Z',
    legs: ['M66 224L128 190L133 258L87 320H37L48 270Z','M194 195L226 220L263 293V320H175L171 248Z'],
    shoulders: [75, 57, 208, 71], elbow: [46, 109], hip: [99, 190, 201, 195], seam: '#30335c'
  },
  plain: {
    torso: 'M0 0H222L207 85L187 87L191 119L221 195L169 214L147 179L120 185L100 231L41 205L75 144L106 117L104 80L0 44Z',
    left: 'M0 50L75 29L115 61L57 176L0 193Z',
    right: 'M180 41L212 57L263 140V199L205 161L181 105Z',
    legs: ['M62 184L116 211L81 299L70 320H11L26 247Z','M145 185L198 164L224 261L262 303V320H142L137 221Z'],
    shoulders: [83, 61, 193, 68], elbow: [48, 106], hip: [83, 187, 173, 185], seam: '#3b211e'
  }
};

type Rig = typeof rigs.dragon;
const paths = new Map<string, Path2D>();
function contour(key: string): Path2D {
  const cached = paths.get(key);
  if (cached) return cached;
  const path = new Path2D(key);
  paths.set(key, path);
  return path;
}

export function drawOutfit(ctx: CanvasRenderingContext2D, body: HTMLImageElement, style: string, pose: HeroPose) {
  const rig: Rig = rigs[style as keyof typeof rigs] ?? rigs.plain;
  const { step, height, wave, swing, portal, squat } = pose;
  const w = body.naturalWidth;
  ctx.save();
  ctx.scale(0.1, 0.1);
  ctx.translate(-w / 2, -100);

  function pivot(x: number, y: number, angle: number) {
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.translate(-x, -y);
  }
  function part(path: string) {
    ctx.save();
    ctx.clip(contour(path));
    ctx.drawImage(body, 0, 0);
    ctx.restore();
  }

  // Moving a boot around the hip shortens the supporting leg during push-off.
  for (let i = 0; i < 2; i++) {
    const side = i ? 1 : -1;
    const stride = step * side;
    const hipX = rig.hip[i * 2], hipY = rig.hip[i * 2 + 1];
    const lift = Math.max(0, -stride) * 29 + height * (i ? 33 : 15) + squat * 13;
    const advance = stride * 49 - side * Math.abs(step) * 21 + height * (i ? 25 : -9);
    ctx.save();
    ctx.fillStyle = rig.seam;
    ctx.beginPath();
    ctx.ellipse(hipX + advance * 0.4, hipY + 26 - lift / 2, 24, 40, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(advance * 0.64, -lift - pose.bob * 9);
    pivot(hipX, hipY, -advance / 290);
    part(rig.legs[i]);
    ctx.restore();
  }

  const [lx, ly, rx, ry] = rig.shoulders;
  ctx.save();
  pivot(rx, ry, -swing * 0.72 - height * 0.3 - portal * 0.6);
  part(rig.right);
  ctx.restore();
  part(rig.torso);
  ctx.save();
  pivot(lx, ly, swing + wave * 0.96 + height * 0.5 + portal * 0.65);
  if (wave > 0) {
    const [ex, ey] = rig.elbow;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, ey + 10);
    ctx.clip();
    part(rig.left);
    ctx.restore();
    pivot(ex, ey, pose.waveAngle);
    ctx.beginPath();
    ctx.rect(0, ey - 15, w, 320);
    ctx.clip();
  }
  part(rig.left);
  ctx.restore();
  ctx.restore();
}
