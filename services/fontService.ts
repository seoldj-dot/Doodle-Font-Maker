
import { Stroke, Point, FontData, FontMeta, CANVAS_SIZE, PADDING, EM, UP_EM, DOWN_EM, MAX_FILE_STEP, CONTINUITY_FACTOR, CHARACTERS } from '../types';

declare global {
  interface Window {
    opentype: any;
  }
}

// Helper: Convert Pixel coordinates to EM coordinates
const pxToEmLen = (lenPx: number) => {
  const inner = CANVAS_SIZE - PADDING * 2;
  return (lenPx / inner) * EM;
};

const toEM = (px: Point) => {
  const inner = CANVAS_SIZE - PADDING * 2;
  const nx = (px.x - PADDING) / inner;
  const ny = 1 - (px.y - PADDING) / inner;
  return { x: nx * EM, y: ny * UP_EM };
};

const getQuadraticBezierPoint = (t: number, p0: Point, p1: Point, p2: Point) => {
    const mt = 1 - t;
    return {
        x: mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x,
        y: mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y
    };
};

// Helper: Add a circle to an OpenType path (used to simulate the round stroke)
const addCircle = (path: any, cx: number, cy: number, r: number) => {
  const k = 0.552284749831;
  const x0 = cx - r, y0 = cy, x1 = cx, y1 = cy - r, x2 = cx + r, y2 = cy, x3 = cx, y3 = cy + r;
  path.moveTo(x0, y0);
  path.curveTo(x0, y0 - k * r, x1 - k * r, y1, x1, y1);
  path.curveTo(x1 + k * r, y1, x2, y2 - k * r, x2, y2);
  path.curveTo(x2, y2 + k * r, x3 + k * r, y3, x3, y3);
  path.curveTo(x3 - k * r, y3, x0, y0 + k * r, x0, y0);
  path.close();
};

// Logic to convert strokes to an OpenType Path
const strokesToPath = (strokes: Stroke[], opentype: any) => {
  const path = new opentype.Path();

  for (const s of strokes) {
    if (s.tool !== 'pen') continue;
    const pts = s.points;
    if (!pts || pts.length === 0) continue;

    const radEm = pxToEmLen(s.w / 2);

    if (pts.length < 3) {
        // Linear Fallback for short strokes
        const step = Math.min(MAX_FILE_STEP, s.w * CONTINUITY_FACTOR);
        let prev = pts[0];
        let pEm = toEM(prev);
        addCircle(path, pEm.x, pEm.y, radEm);

        for (let i = 1; i < pts.length; i++) {
            const cur = pts[i];
            const segLen = Math.hypot(cur.x - prev.x, cur.y - prev.y);
            const steps = Math.max(1, Math.floor(segLen / step));
            for (let s_i = 1; s_i <= steps; s_i++) {
                const t = s_i / steps;
                const ix = prev.x + (cur.x - prev.x) * t;
                const iy = prev.y + (cur.y - prev.y) * t;
                pEm = toEM({ x: ix, y: iy });
                addCircle(path, pEm.x, pEm.y, radEm);
            }
            prev = cur;
        }
    } else {
        // Quadratic Bezier Smoothing
        const step = Math.min(MAX_FILE_STEP, s.w * CONTINUITY_FACTOR);
        let prev = pts[0];
        let pEm = toEM(prev);
        addCircle(path, pEm.x, pEm.y, radEm);

        for (let i = 1; i < pts.length - 1; i++) {
            const pStart = prev;
            const pControl = pts[i];
            const pEnd = {
                x: (pts[i].x + pts[i + 1].x) / 2,
                y: (pts[i].y + pts[i + 1].y) / 2,
            };

            // Estimate curve length
            const dist1 = Math.hypot(pControl.x - pStart.x, pControl.y - pStart.y);
            const dist2 = Math.hypot(pEnd.x - pControl.x, pEnd.y - pControl.y);
            const approxLen = dist1 + dist2;
            const steps = Math.max(1, Math.floor(approxLen / step));

            for (let t = 0; t <= 1; t += 1/steps) {
                const pt = getQuadraticBezierPoint(t, pStart, pControl, pEnd);
                pEm = toEM(pt);
                addCircle(path, pEm.x, pEm.y, radEm);
            }
            prev = pEnd;
        }

        // Final Linear Segment
        const lastP = pts[pts.length - 1];
        const segLen = Math.hypot(lastP.x - prev.x, lastP.y - prev.y);
        const steps = Math.max(1, Math.floor(segLen / step));
        for (let s_i = 1; s_i <= steps; s_i++) { 
            const t = s_i / steps; 
            const ix = prev.x + (lastP.x - prev.x) * t; 
            const iy = prev.y + (lastP.y - prev.y) * t; 
            pEm = toEM({ x: ix, y: iy });
            addCircle(path, pEm.x, pEm.y, radEm);
        }
    }
  }
  return path;
};

export const generateAndDownloadFont = async (
  fontData: FontData,
  meta: FontMeta,
  onProgress: (percent: number, message: string) => void
) => {
  if (!window.opentype) {
    alert("OpenType.js library failed to load.");
    return;
  }
  const opentype = window.opentype;

  onProgress(5, "Initializing font engine...");
  
  // Yield to UI
  await new Promise(r => setTimeout(r, 50));

  // Create Glyphs
  const glyphs = [];
  
  // .notdef glyph
  const nd = new opentype.Path();
  nd.moveTo(499, 499); nd.lineTo(501, 499); nd.lineTo(501, 501); nd.lineTo(499, 501); nd.close();
  glyphs.push(new opentype.Glyph({ name: '.notdef', unicode: 0, advanceWidth: EM, path: nd }));

  const totalSteps = CHARACTERS.length;
  
  // User drawn characters
  for (let i = 0; i < totalSteps; i++) {
    const ch = CHARACTERS[i];
    const g = fontData[ch];
    const path = (g && g.strokes && g.strokes.length) ? strokesToPath(g.strokes, opentype) : new opentype.Path();
    glyphs.push(new opentype.Glyph({ name: ch, unicode: ch.charCodeAt(0), advanceWidth: EM, path }));
    
    // Update progress every few characters to keep UI responsive
    if (i % 3 === 0) {
        const percent = 10 + Math.round((i / totalSteps) * 70);
        onProgress(percent, `Processing glyph '${ch}'...`);
        await new Promise(r => setTimeout(r, 0));
    }
  }

  onProgress(85, "Finalizing lowercase maps...");

  // Handle lowercase mapping (auto-map uppercase to lowercase if not present)
  const lowerChars = "abcdefghijklmnopqrstuvwxyz";
  for (const ch of lowerChars) {
      const up = ch.toUpperCase();
      const g = fontData[up];
      const path = (g && g.strokes && g.strokes.length) ? strokesToPath(g.strokes, opentype) : new opentype.Path();
      glyphs.push(new opentype.Glyph({ name: ch, unicode: ch.charCodeAt(0), advanceWidth: EM, path }));
  }

  // Space
  glyphs.push(new opentype.Glyph({ name: 'space', unicode: 32, advanceWidth: 500, path: new opentype.Path() }));

  onProgress(95, "Packaging OTF file...");
  await new Promise(r => setTimeout(r, 200));

  // Create Font
  const font = new opentype.Font({
    familyName: meta.fontFamily || 'MyDoodleFont',
    styleName: 'Regular',
    unitsPerEm: EM,
    ascender: UP_EM,
    descender: DOWN_EM,
    glyphs
  });

  const exportFileName = (meta.fileName || 'MyDoodleName') + '.otf';
  const exportOptions = {
    data: { outlinesFormat: 'cff' } // OTF
  };

  try {
     const ab = font.toArrayBuffer(exportOptions);
     const blob = new Blob([ab], { type: 'font/otf' });
     const url = URL.createObjectURL(blob);
     const a = document.createElement('a');
     a.href = url;
     a.download = exportFileName;
     document.body.appendChild(a);
     a.click();
     a.remove();
     setTimeout(() => URL.revokeObjectURL(url), 1200);
     
     onProgress(100, "Done!");
  } catch (e: any) {
    console.error(e);
    alert(`Error: ${e.message}`);
  }
};
