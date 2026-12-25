const fs = require('fs');
const path = require('path');
const CanvasKitInit = require('canvaskit-wasm');

const OUT_DIR = path.join(__dirname, '..', 'assets', 'icons');

const TAB_ACTIVE = '#f6cf63';
const TAB_INACTIVE = '#8da8a0';
const TAB_SIZE = 26;
const GLOW_PAD = 6;
const SCALE = 2;

const TAB_PATHS = {
  'tab-map':
    'M1.8 5.2 L7.2 3.2 V18.6 L1.8 20.6 Z M8.3 3.2 L15.7 5.2 V20.6 L8.3 18.6 Z M16.8 5.2 L22.2 3.2 V18.6 L16.8 20.6 Z M12 7.4 C10.2 7.4 8.9 8.7 8.9 10.4 C8.9 12.7 12 16 12 16 C12 16 15.1 12.7 15.1 10.4 C15.1 8.7 13.8 7.4 12 7.4 Z M12 9.1 A1.35 1.35 0 1 0 12 11.8 A1.35 1.35 0 1 0 12 9.1 Z',
  'tab-games':
    'M6.5 6.5 H17.5 C20.4 6.5 22.5 9.1 22.1 12.6 L21.6 16.5 C21.3 18.4 19.6 19.6 17.8 19.2 C16.9 19 16.2 18.3 15.7 17.4 L14.7 15.6 H9.3 L8.3 17.4 C7.8 18.3 7.1 19 6.2 19.2 C4.4 19.6 2.7 18.4 2.4 16.5 L1.9 12.6 C1.5 9.1 3.6 6.5 6.5 6.5 Z M6.6 9 H8.2 V10.5 H9.7 V12.1 H8.2 V13.6 H6.6 V12.1 H5.1 V10.5 H6.6 Z M15.2 10.9 A1.05 1.05 0 1 0 15.2 13 A1.05 1.05 0 1 0 15.2 10.9 Z M17.9 9.2 A1.05 1.05 0 1 0 17.9 11.3 A1.05 1.05 0 1 0 17.9 9.2 Z',
  'tab-album':
    'M2.5 5.6 C5.2 4.4 8.6 4.6 11.2 6 V19.6 C8.6 18.2 5.2 18 2.5 19.2 Z M21.5 5.6 C18.8 4.4 15.4 4.6 12.8 6 V19.6 C15.4 18.2 18.8 18 21.5 19.2 Z',
  'tab-settings':
    'M19.14 12.94 C19.18 12.64 19.2 12.33 19.2 12 C19.2 11.68 19.18 11.36 19.13 11.06 L21.16 9.48 C21.34 9.34 21.39 9.07 21.28 8.87 L19.36 5.55 C19.24 5.33 18.99 5.26 18.77 5.33 L16.38 6.29 C15.88 5.91 15.35 5.59 14.76 5.35 L14.4 2.81 C14.36 2.57 14.16 2.4 13.92 2.4 H10.08 C9.84 2.4 9.65 2.57 9.61 2.81 L9.25 5.35 C8.66 5.59 8.12 5.92 7.63 6.29 L5.24 5.33 C5.02 5.25 4.77 5.33 4.65 5.55 L2.74 8.87 C2.62 9.08 2.66 9.34 2.86 9.48 L4.89 11.06 C4.84 11.36 4.8 11.69 4.8 12 C4.8 12.31 4.82 12.64 4.87 12.94 L2.84 14.52 C2.66 14.66 2.61 14.93 2.72 15.13 L4.64 18.45 C4.76 18.67 5.01 18.74 5.23 18.67 L7.62 17.71 C8.12 18.09 8.65 18.41 9.24 18.65 L9.6 21.19 C9.65 21.43 9.84 21.6 10.08 21.6 H13.92 C14.16 21.6 14.36 21.43 14.39 21.19 L14.75 18.65 C15.34 18.41 15.88 18.09 16.37 17.71 L18.76 18.67 C18.98 18.75 19.23 18.67 19.35 18.45 L21.27 15.13 C21.39 14.91 21.34 14.66 21.15 14.52 L19.14 12.94 Z M12 8.5 A3.5 3.5 0 1 0 12 15.5 A3.5 3.5 0 1 0 12 8.5 Z',
};

const EMBLEMS = {
  memory: { fg: '#e9e5ff', svg: 'M4 6a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6ZM15 8h3a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2' },
  missingPiece: { fg: '#fff1d6', svg: 'M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6ZM12 12h6v6h-6v-6Z' },
  sudoku: { fg: '#dcfbff', svg: 'M4 4h16v16H4V4ZM12 4v16M4 12h16M7 8h2M15 16h2' },
  sliding: { fg: '#ffe7e0', svg: 'M4 4h6v6H4V4ZM14 4h6v6h-6V4ZM4 14h6v6H4v-6ZM13 17h6m-2-2 2 2-2 2' },
  maze: { fg: '#defce8', svg: 'M4 4h16v16H4V4ZM4 10h6V4M14 4v6h6M8 20v-6h8v6M12 10v4' },
  differences: { fg: '#ffe3ef', svg: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM20 20l-4.6-4.6M10.5 7.5v6M7.5 10.5h6' },
  jars: { fg: '#e0f1ff', svg: 'M8 4h8v2H8V4ZM7 6h10l1 3v9a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V9l1-3ZM9 15h6M9.5 11.5h5' },
  links: { fg: '#f3e5ff', svg: 'M6 9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM18 20a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM8.5 6.5H13a2 2 0 0 1 2 2V15.5a2 2 0 0 0 2 2' },
  wordSearch: { fg: '#e0fff2', svg: 'M5 5h14v14H5V5ZM5 9.67h14M5 14.33h14M9.67 5v14M14.33 5v14M6.5 6.5l11 11' },
  dots: { fg: '#d6d0de', svg: 'M5 17a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM10 8a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM19 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM16 19a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM6 14.5 9.2 8M11.5 6.8l6 .9M18.3 10l-1.8 6' },
};

async function main() {
  const ck = await CanvasKitInit();
  fs.mkdirSync(OUT_DIR, { recursive: true });

  // Tab icons (inactive + active with glow)
  for (const [name, svg] of Object.entries(TAB_PATHS)) {
    for (const active of [false, true]) {
      const color = active ? TAB_ACTIVE : TAB_INACTIVE;
      const pad = active ? GLOW_PAD : 0;
      const pxTotal = Math.round((TAB_SIZE + pad * 2) * SCALE);
      const pxIcon = Math.round(TAB_SIZE * SCALE);
      const surface = ck.MakeSurface(pxTotal, pxTotal);
      const canvas = surface.getCanvas();
      canvas.clear(ck.TRANSPARENT);
      canvas.translate(pad * SCALE, pad * SCALE);
      canvas.scale(pxIcon / 24, pxIcon / 24);
      const skPath = ck.Path.MakeFromSVGString(svg);
      skPath.setFillType(ck.FillType.EvenOdd);
      if (active) {
        const glowPaint = new ck.Paint();
        glowPaint.setAntiAlias(true);
        glowPaint.setStyle(ck.PaintStyle.Fill);
        const c = ck.parseColorString(color);
        glowPaint.setColor(ck.Color4f(c[0], c[1], c[2], 0.45));
        glowPaint.setMaskFilter(ck.MaskFilter.MakeBlur(ck.BlurStyle.Normal, 2.2, true));
        canvas.drawPath(skPath, glowPaint);
        glowPaint.delete();
      }
      const paint = new ck.Paint();
      paint.setAntiAlias(true);
      paint.setStyle(ck.PaintStyle.Fill);
      paint.setColor(ck.parseColorString(color));
      canvas.drawPath(skPath, paint);
      paint.delete();
      skPath.delete();
      surface.flush();
      const img = surface.makeImageSnapshot();
      const bytes = img.encodeToBytes(ck.ImageFormat.PNG, 100);
      const file = path.join(OUT_DIR, `${name}${active ? '-active' : ''}.png`);
      fs.writeFileSync(file, bytes);
      img.delete();
      surface.delete();
    }
  }

  // Puzzle emblems (64x64 transparent PNG)
  const EMBLEM_PX = 64;
  for (const [id, { fg, svg }] of Object.entries(EMBLEMS)) {
    const surface = ck.MakeSurface(EMBLEM_PX, EMBLEM_PX);
    const canvas = surface.getCanvas();
    canvas.clear(ck.TRANSPARENT);
    canvas.scale(EMBLEM_PX / 24, EMBLEM_PX / 24);
    const skPath = ck.Path.MakeFromSVGString(svg);
    const paint = new ck.Paint();
    paint.setAntiAlias(true);
    paint.setStyle(ck.PaintStyle.Stroke);
    paint.setStrokeWidth(1.9);
    paint.setStrokeCap(ck.StrokeCap.Round);
    paint.setStrokeJoin(ck.StrokeJoin.Round);
    paint.setColor(ck.parseColorString(fg));
    canvas.drawPath(skPath, paint);
    paint.delete();
    skPath.delete();
    surface.flush();
    const img = surface.makeImageSnapshot();
    const bytes = img.encodeToBytes(ck.ImageFormat.PNG, 100);
    fs.writeFileSync(path.join(OUT_DIR, `emblem-${id}.png`), bytes);
    img.delete();
    surface.delete();
  }

  console.log('Generated icons in', OUT_DIR);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
