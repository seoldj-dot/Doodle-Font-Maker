
import React, { useRef, useEffect, useState } from 'react';
import { Stroke, Point, CANVAS_SIZE, PADDING, MAX_FILE_STEP, CONTINUITY_FACTOR } from '../types';

interface DrawingCanvasProps {
  activeChar: string;
  strokes: Stroke[];
  onStrokesChange: (strokes: Stroke[]) => void;
  tool: 'pen' | 'eraser';
  size: number;
}

const DrawingCanvas: React.FC<DrawingCanvasProps> = ({ activeChar, strokes, onStrokesChange, tool, size }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  
  const getPoint = (e: React.PointerEvent): Point => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (canvas.width / rect.width);
    const y = (e.clientY - rect.top) * (canvas.height / rect.height);
    return { x, y };
  };

  const getQuadraticBezierPoint = (t: number, p0: Point, p1: Point, p2: Point) => {
    const mt = 1 - t;
    return {
        x: mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x,
        y: mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y
    };
  };

  const draw = (currentStrokes: Stroke[]) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Reset
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Background (Clean White)
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Guides
    const w = canvas.width;
    const h = canvas.height;
    
    // Box Guide
    ctx.save();
    ctx.strokeStyle = '#f1f5f9'; // slate-100
    ctx.setLineDash([8, 8]);
    ctx.lineWidth = 2;
    ctx.strokeRect(PADDING, PADDING, w - PADDING * 2, h - PADDING * 2);
    
    // Baseline & Cap Height
    const innerH = CANVAS_SIZE - PADDING * 2;
    const capY = h - PADDING - innerH * 0.8;
    const baseY = h - PADDING - innerH * 0.2;
    
    ctx.strokeStyle = '#c084fc'; // purple-400
    ctx.setLineDash([]);
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.3;
    ctx.beginPath();
    ctx.moveTo(PADDING, capY); ctx.lineTo(w - PADDING, capY);
    ctx.moveTo(PADDING, baseY); ctx.lineTo(w - PADDING, baseY);
    ctx.stroke();
    ctx.restore();

    // Draw Strokes
    for (const s of currentStrokes) {
        const isPen = (s.tool === 'pen');
        const radius = s.w / 2;
        
        ctx.globalCompositeOperation = isPen ? 'source-over' : 'destination-out';
        ctx.fillStyle = isPen ? '#0f172a' : 'rgba(0,0,0,1)';
        
        if (!s.points || s.points.length === 0) continue;
        
        // Single point
        if (s.points.length < 3) { 
            const step = Math.min(MAX_FILE_STEP, s.w * CONTINUITY_FACTOR);
            let prev = s.points[0];
            
            ctx.beginPath();
            ctx.arc(prev.x, prev.y, radius, 0, Math.PI * 2);
            ctx.fill();

            for (let i = 1; i < s.points.length; i++) {
                const cur = s.points[i];
                const segLen = Math.hypot(cur.x - prev.x, cur.y - prev.y);
                const steps = Math.max(1, Math.floor(segLen / step));
                
                for (let s_i = 1; s_i <= steps; s_i++) { 
                    const t = s_i / steps; 
                    const ix = prev.x + (cur.x - prev.x) * t; 
                    const iy = prev.y + (cur.y - prev.y) * t; 
                    ctx.beginPath();
                    ctx.arc(ix, iy, radius, 0, Math.PI * 2);
                    ctx.fill();
                }
                prev = cur;
            }
            continue;
        }

        // Quadratic Bezier Smoothing
        const step = Math.min(MAX_FILE_STEP, s.w * CONTINUITY_FACTOR);
        let prev = s.points[0];
        
        // Draw initial dot
        ctx.beginPath(); ctx.arc(prev.x, prev.y, radius, 0, Math.PI * 2); ctx.fill();

        for (let i = 1; i < s.points.length - 1; i++) {
            const pStart = prev;
            const pControl = s.points[i];
            const pEnd = {
                x: (s.points[i].x + s.points[i + 1].x) / 2,
                y: (s.points[i].y + s.points[i + 1].y) / 2,
            };

            const dist1 = Math.hypot(pControl.x - pStart.x, pControl.y - pStart.y);
            const dist2 = Math.hypot(pEnd.x - pControl.x, pEnd.y - pControl.y);
            const approxLen = dist1 + dist2;
            const steps = Math.max(1, Math.floor(approxLen / step));

            for (let t = 0; t <= 1; t += 1/steps) {
                const pt = getQuadraticBezierPoint(t, pStart, pControl, pEnd);
                ctx.beginPath();
                ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2);
                ctx.fill();
            }
            
            // Ensure end point is drawn to prevent gaps
            ctx.beginPath(); ctx.arc(pEnd.x, pEnd.y, radius, 0, Math.PI * 2); ctx.fill();
            prev = pEnd;
        }

        // Final segment (Linear)
        const lastP = s.points[s.points.length - 1];
        const segLen = Math.hypot(lastP.x - prev.x, lastP.y - prev.y);
        const steps = Math.max(1, Math.floor(segLen / step));
        for (let s_i = 1; s_i <= steps; s_i++) { 
            const t = s_i / steps; 
            const ix = prev.x + (lastP.x - prev.x) * t; 
            const iy = prev.y + (lastP.y - prev.y) * t; 
            ctx.beginPath(); ctx.arc(ix, iy, radius, 0, Math.PI * 2); ctx.fill();
        }
    }
    ctx.globalCompositeOperation = 'source-over';
  };

  useEffect(() => {
    draw(strokes);
  }, [strokes, activeChar]);

  const handlePointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDrawing(true);
    const p = getPoint(e);
    const newStroke: Stroke = {
        points: [p],
        w: size,
        tool: tool
    };
    onStrokesChange([...strokes, newStroke]);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDrawing) return;
    e.preventDefault();
    const p = getPoint(e);
    
    const currentStrokeIndex = strokes.length - 1;
    const currentStroke = strokes[currentStrokeIndex];
    
    const lastP = currentStroke.points[currentStroke.points.length - 1];
    const dx = p.x - lastP.x;
    const dy = p.y - lastP.y;
    // Lower threshold slightly for better curve resolution
    if (dx*dx + dy*dy < 2.0) return; 

    const updatedStroke = {
        ...currentStroke,
        points: [...currentStroke.points, p]
    };
    
    const newStrokes = [...strokes];
    newStrokes[currentStrokeIndex] = updatedStroke;
    onStrokesChange(newStrokes);
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    e.preventDefault();
    setIsDrawing(false);
  };

  return (
    <div className="relative group w-full max-w-[340px] aspect-square mx-auto perspective-1000">
        <canvas
            ref={canvasRef}
            width={CANVAS_SIZE}
            height={CANVAS_SIZE}
            style={{ width: '100%', height: '100%' }}
            className="relative z-10 block bg-white rounded-3xl shadow-xl shadow-indigo-100 border-4 border-white cursor-crosshair touch-none select-none transition-transform duration-300 group-hover:scale-[1.02] group-hover:shadow-2xl group-hover:shadow-indigo-200"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
        />
    </div>
  );
};

export default DrawingCanvas;
