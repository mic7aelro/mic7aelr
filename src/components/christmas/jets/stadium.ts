import { seededRandom } from '@/lib/paper-tear';

/** Draws a stadium at night: two rows of stands, the lights, the field and small flashes of phones. */
export function createStadium(canvas: HTMLCanvasElement) {
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let base: HTMLCanvasElement | null = null;
  let size = { width: 1, height: 1, scale: 1 };
  /** 1 after a good answer. The crowd then moves and takes pictures. */
  let joy = 0;
  let seats: { x: number; y: number; r: number; color: string; wave: number }[] = [];

  function paint(width: number, height: number) {
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    size = { width, height, scale };
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    base = document.createElement('canvas');
    base.width = canvas.width;
    base.height = canvas.height;
    const ctx = base.getContext('2d');
    if (!ctx) return;
    ctx.scale(scale, scale);
    const random = seededRandom(1969);
    const sky = ctx.createLinearGradient(0, 0, 0, height * 0.4);
    sky.addColorStop(0, '#04100c');
    sky.addColorStop(1, '#0b2b20');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    // The stands curve around the field.
    const middle = width / 2;
    const rim = height * 0.13;
    const bend = (x: number, deep: number) => ((x - middle) / middle) ** 2 * -deep;
    const field = height * 0.46;
    seats = [];
    const tier = (from: number, to: number, deep: number, dark: string) => {
      ctx.fillStyle = dark;
      ctx.beginPath();
      for (let x = 0; x <= width; x += 8) ctx.lineTo(x, from + bend(x, deep));
      for (let x = width; x >= 0; x -= 8) ctx.lineTo(x, to + bend(x, deep * 0.55));
      ctx.fill();
      const rows = Math.max(5, Math.round((to - from) / 6.5));
      for (let row = 0; row < rows; row += 1) {
        const at = (row + 0.6) / rows;
        const space = 5.4 + at * 1.6;
        for (let x = (row % 2) * space * 0.5; x < width; x += space) {
          if (random() < 0.07) continue;
          const y = from + (to - from) * at + bend(x, deep * (1 - at * 0.45));
          const tint = random();
          const light = 0.35 + 0.5 * random();
          const color = tint < 0.62 ? `rgba(${Math.round(30 * light)}, ${Math.round(150 * light)}, ${Math.round(98 * light)}, 0.95)` : tint < 0.88 ? `rgba(${Math.round(225 * light)}, ${Math.round(236 * light)}, ${Math.round(230 * light)}, 0.9)` : `rgba(${Math.round(120 * light)}, ${Math.round(96 * light)}, ${Math.round(82 * light)}, 0.95)`;
          const r = 1.5 + at * 0.7;
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, 6.283);
          ctx.fill();
          if (random() < 0.24) seats.push({ x, y, r, color, wave: random() * 6.283 });
        }
      }
    };
    tier(rim, height * 0.255, height * 0.05, '#071c15');
    ctx.fillStyle = '#0f4a35';
    ctx.beginPath();
    for (let x = 0; x <= width; x += 8) ctx.lineTo(x, height * 0.255 + bend(x, height * 0.0275));
    for (let x = width; x >= 0; x -= 8) ctx.lineTo(x, height * 0.275 + bend(x, height * 0.0275));
    ctx.fill();
    tier(height * 0.278, field - 8, height * 0.03, '#082219');
    ctx.fillStyle = '#e9efec';
    ctx.fillRect(0, field - 9, width, 3);
    ctx.fillStyle = '#0c3626';
    ctx.fillRect(0, field - 6, width, 7);

    // A camera looks at the field, so the stands are a little out of focus. A small copy makes them soft.
    const soft = document.createElement('canvas');
    soft.width = Math.max(1, Math.round(width * 0.62));
    soft.height = Math.max(1, Math.round(field * 0.62));
    const blur = soft.getContext('2d');
    if (blur) {
      blur.imageSmoothingQuality = 'high';
      blur.drawImage(base, 0, 0, canvas.width, field * scale, 0, 0, soft.width, soft.height);
      ctx.imageSmoothingQuality = 'high';
      ctx.globalAlpha = 0.72;
      ctx.drawImage(soft, 0, 0, width, field);
      ctx.drawImage(soft, 0.8, 0.8, width, field);
      ctx.globalAlpha = 1;
    }
    // Light from the towers makes the middle of the stands bright and leaves the corners dark.
    const wash = ctx.createRadialGradient(middle, height * 0.16, 0, middle, height * 0.2, Math.max(width, height) * 0.62);
    wash.addColorStop(0, 'rgba(206, 255, 230, 0.2)');
    wash.addColorStop(0.45, 'rgba(120, 214, 170, 0.05)');
    wash.addColorStop(1, 'rgba(2, 9, 7, 0.55)');
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, width, field);

    // The field comes toward the viewer.
    const near = height + 40;
    const deep = (at: number) => field + (near - field) * at ** 1.75;
    for (let i = 0; i < 12; i += 1) {
      const [a, b] = [deep(i / 12), deep((i + 1) / 12)];
      const grass = ctx.createLinearGradient(0, a, 0, b);
      grass.addColorStop(0, i % 2 ? '#14603f' : '#0f5236');
      grass.addColorStop(1, i % 2 ? '#11573a' : '#0d4a31');
      ctx.fillStyle = grass;
      ctx.fillRect(0, a, width, b - a + 1);
      ctx.fillStyle = `rgba(240, 248, 244, ${0.16 + i * 0.02})`;
      ctx.fillRect(0, a, width, 1 + i * 0.28);
      for (const side of [-0.34, 0.34]) for (let n = 1; n < 5; n += 1) {
        const y = a + ((b - a) * n) / 5;
        const spread = 1 + ((y - field) / (near - field)) * 1.7;
        ctx.fillRect(middle + side * width * 0.5 * spread - 3 - i * 0.3, y, 6 + i * 0.7, 1 + i * 0.12);
      }
    }
    for (let i = 0; i < 2600; i += 1) {
      const y = field + (near - field) * random();
      ctx.fillStyle = random() > 0.5 ? 'rgba(255, 255, 255, 0.035)' : 'rgba(0, 0, 0, 0.09)';
      ctx.fillRect(random() * width, y, 1, 2 + ((y - field) / height) * 7);
    }

    // The towers and their lamps
    for (const at of width > height ? [0.07, 0.3, 0.7, 0.93] : [0.36, 0.64]) {
      const x = width * at;
      const y = 20;
      ctx.strokeStyle = '#16382b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, rim + bend(x, height * 0.05) + 8);
      ctx.stroke();
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const glow = ctx.createRadialGradient(x, y, 0, x, y, height * 0.3);
      glow.addColorStop(0, 'rgba(236, 255, 244, 0.5)');
      glow.addColorStop(0.12, 'rgba(190, 240, 214, 0.2)');
      glow.addColorStop(0.5, 'rgba(120, 220, 175, 0.05)');
      glow.addColorStop(1, 'rgba(120, 220, 175, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height * 0.5);
      ctx.restore();
      // A beam goes through the damp air to the field.
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const beam = ctx.createLinearGradient(x, y, middle, field * 1.25);
      beam.addColorStop(0, 'rgba(222, 255, 238, 0.032)');
      beam.addColorStop(0.5, 'rgba(190, 240, 214, 0.009)');
      beam.addColorStop(1, 'rgba(190, 240, 214, 0)');
      ctx.fillStyle = beam;
      const away = (middle - x) * 0.55;
      // Many thin layers give the beam a soft side.
      for (let layer = 1; layer <= 9; layer += 1) {
        const wide = width * 0.05 * layer;
        ctx.beginPath();
        ctx.moveTo(x - 6 - layer * 1.6, y);
        ctx.lineTo(x + 6 + layer * 1.6, y);
        ctx.lineTo(x + away + wide, field * 1.3);
        ctx.lineTo(x + away - wide, field * 1.3);
        ctx.fill();
      }
      ctx.restore();
      ctx.fillStyle = '#0a1f17';
      ctx.beginPath();
      ctx.roundRect(x - 18.5, y - 11.5, 37, 23, 2);
      ctx.fill();
      for (let row = 0; row < 3; row += 1) for (let n = -2; n <= 2; n += 1) {
        ctx.fillStyle = '#f8fffb';
        ctx.beginPath();
        ctx.arc(x + n * 7, y - 7 + row * 7, 2.5, 0, 6.283);
        ctx.fill();
      }
    }
    // The board needs a calm background.
    const shade = ctx.createLinearGradient(0, height * 0.1, 0, height);
    shade.addColorStop(0, 'rgba(3, 14, 10, 0)');
    shade.addColorStop(0.35, 'rgba(3, 14, 10, 0.5)');
    shade.addColorStop(1, 'rgba(3, 14, 10, 0.72)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, width, height);
  }

  return {
    resize: paint,
    /** The crowd likes the answer. */
    cheer(amount = 1) { joy = Math.min(1.6, joy + amount); },
    draw(seconds: number, dt: number) {
      const ctx = canvas.getContext('2d');
      if (!ctx || !base) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(base, 0, 0);
      if (calm) return;
      ctx.scale(size.scale, size.scale);
      joy = Math.max(0, joy - dt * 0.42);
      if (joy > 0.02) {
        for (const { x, y, r, color, wave } of seats) {
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(x, y - Math.max(0, Math.sin(seconds * 11 + wave)) * 4.5 * Math.min(1, joy), r + 0.3, 0, 6.283);
          ctx.fill();
        }
      }
      ctx.globalCompositeOperation = 'lighter';
      const flashes = Math.round(2 + Math.min(1, joy) * 34);
      for (let i = 0; i < flashes && seats.length; i += 1) {
        const turn = Math.floor(seconds * (1.4 + (i % 5) * 0.5) + i * 0.37);
        const age = (seconds * (1.4 + (i % 5) * 0.5) + i * 0.37) % 1;
        if (age > 0.22) continue;
        const { x, y } = seats[(turn * 7919 + i * 613) % seats.length];
        const light = ctx.createRadialGradient(x, y, 0, x, y, 11);
        light.addColorStop(0, `rgba(255, 255, 255, ${0.95 * (1 - age / 0.22)})`);
        light.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = light;
        ctx.fillRect(x - 11, y - 11, 22, 22);
      }
      ctx.globalCompositeOperation = 'source-over';
    },
  };
}
