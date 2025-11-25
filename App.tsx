
import React, { useState, useCallback } from 'react';
import { CHARACTERS, FontData, FontMeta, Stroke, CANVAS_SIZE, PADDING, CONTINUITY_FACTOR, MAX_FILE_STEP } from './types';
import DrawingCanvas from './components/DrawingCanvas';
import Toolbar from './components/Toolbar';
import PreviewGrid from './components/PreviewGrid';
import { generateAndDownloadFont } from './services/fontService';
import { ChevronLeft, ChevronRight, PenTool, LayoutGrid, Sparkles, Type, Check, Download } from 'lucide-react';

const App: React.FC = () => {
  const [activeCharIndex, setActiveCharIndex] = useState(0);
  const [fontData, setFontData] = useState<FontData>({});
  const [currentTool, setCurrentTool] = useState<'pen' | 'eraser'>('pen');
  const [currentSize, setCurrentSize] = useState(12);
  // Default name synchronized
  const [fontMeta, setFontMeta] = useState<FontMeta>({ fontFamily: 'MyDoodleFont', fileName: 'MyDoodleFont' });
  
  // Download Status State
  const [isGenerating, setIsGenerating] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState<number | null>(null);
  const [downloadStatusMsg, setDownloadStatusMsg] = useState('');
  
  // Mobile Tab State
  const [mobileTab, setMobileTab] = useState<'studio' | 'collection'>('studio');

  const activeChar = CHARACTERS[activeCharIndex];
  const currentStrokes = fontData[activeChar]?.strokes || [];
  const hasDrawn = currentStrokes.length > 0;

  const generatePreview = useCallback((strokes: Stroke[]) => {
    const canvas = document.createElement('canvas');
    const size = 100;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const PREVIEW_INNER_SIZE = size - (PADDING * 2 / CANVAS_SIZE) * size;
    const scaleFactor = PREVIEW_INNER_SIZE / (CANVAS_SIZE - PADDING * 2);
    const pad = (PADDING / CANVAS_SIZE) * size;
    
    ctx.clearRect(0,0,size,size);

    const scalePt = (p: any) => ({
        x: (p.x - PADDING) * scaleFactor + pad,
        y: (p.y - PADDING) * scaleFactor + pad
    });

    const getBezierPt = (t: number, p0: any, p1: any, p2: any) => {
        const mt = 1 - t;
        return {
            x: mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x,
            y: mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y
        };
    };
    
    for (const s of strokes) {
        const isPen = (s.tool === 'pen');
        const radius = (s.w / 2) * scaleFactor;
        
        ctx.globalCompositeOperation = isPen ? 'source-over' : 'destination-out';
        ctx.fillStyle = isPen ? '#1e293b' : 'rgba(0,0,0,1)';
        
        if (!s.points || s.points.length === 0) continue;

        if (s.points.length < 3) {
            const step = Math.min(MAX_FILE_STEP, s.w * CONTINUITY_FACTOR) * scaleFactor;
            let prev = s.points[0];
            const startP = scalePt(prev);
            ctx.beginPath(); ctx.arc(startP.x, startP.y, radius, 0, Math.PI*2); ctx.fill();

            for(let i=1; i<s.points.length; i++){
                const cur = s.points[i];
                const segLen = Math.hypot(cur.x - prev.x, cur.y - prev.y);
                const steps = Math.max(1, Math.floor(segLen * scaleFactor / step));
                for(let s_i=1; s_i<=steps; s_i++){
                     const t = s_i/steps;
                     const ix = prev.x + (cur.x - prev.x)*t;
                     const iy = prev.y + (cur.y - prev.y)*t;
                     const p = scalePt({x:ix, y:iy});
                     ctx.beginPath(); ctx.arc(p.x, p.y, radius, 0, Math.PI*2); ctx.fill();
                }
                prev = cur;
            }
        } else {
            // Smooth Preview
            const step = Math.min(MAX_FILE_STEP, s.w * CONTINUITY_FACTOR) * scaleFactor;
            let prev = s.points[0];
            const startP = scalePt(prev);
            ctx.beginPath(); ctx.arc(startP.x, startP.y, radius, 0, Math.PI*2); ctx.fill();

            for (let i = 1; i < s.points.length - 1; i++) {
                const pStart = prev;
                const pControl = s.points[i];
                const pEnd = {
                    x: (s.points[i].x + s.points[i + 1].x) / 2,
                    y: (s.points[i].y + s.points[i + 1].y) / 2,
                };
                
                const dist1 = Math.hypot(pControl.x - pStart.x, pControl.y - pStart.y);
                const dist2 = Math.hypot(pEnd.x - pControl.x, pEnd.y - pControl.y);
                const approxLen = (dist1 + dist2) * scaleFactor;
                const steps = Math.max(1, Math.floor(approxLen / step));

                for (let t = 0; t <= 1; t += 1/steps) {
                    const rawPt = getBezierPt(t, pStart, pControl, pEnd);
                    const pt = scalePt(rawPt);
                    ctx.beginPath(); ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2); ctx.fill();
                }
                prev = pEnd;
            }
            
            // Final segment
            const lastP = s.points[s.points.length - 1];
            const segLen = Math.hypot(lastP.x - prev.x, lastP.y - prev.y);
            const steps = Math.max(1, Math.floor(segLen * scaleFactor / step));
            for (let s_i = 1; s_i <= steps; s_i++) {
                const t = s_i / steps;
                const ix = prev.x + (lastP.x - prev.x) * t;
                const iy = prev.y + (lastP.y - prev.y) * t;
                const p = scalePt({x:ix, y:iy});
                ctx.beginPath(); ctx.arc(p.x, p.y, radius, 0, Math.PI*2); ctx.fill();
            }
        }
    }
    return canvas.toDataURL();
  }, []);

  const handleStrokesChange = (newStrokes: Stroke[]) => {
    const previewUrl = generatePreview(newStrokes) || undefined;
    setFontData(prev => ({
        ...prev,
        [activeChar]: { strokes: newStrokes, previewUrl }
    }));
  };

  const handleClear = () => handleStrokesChange([]);
  const handleUndo = () => { if (currentStrokes.length > 0) handleStrokesChange(currentStrokes.slice(0, -1)); };
  
  const nextChar = () => { 
      if (activeCharIndex < CHARACTERS.length - 1) {
          setActiveCharIndex(prev => prev + 1); 
      }
  };
  
  const prevChar = () => { 
      if (activeCharIndex > 0) {
          setActiveCharIndex(prev => prev - 1); 
      }
  };

  const handleDownload = async () => {
    setIsGenerating(true);
    setDownloadProgress(0);
    setDownloadStatusMsg("Starting...");
    
    await generateAndDownloadFont(fontData, fontMeta, (percent, msg) => {
        setDownloadProgress(percent);
        setDownloadStatusMsg(msg);
    });
    
    setTimeout(() => {
        setIsGenerating(false);
        setDownloadProgress(null);
    }, 2500);
  };

  const selectCharFromGrid = (char: string) => {
    setActiveCharIndex(CHARACTERS.indexOf(char));
    setMobileTab('studio');
  };

  // Render Title - Colorful & Boxless
  const renderTitle = () => {
    const words = [
      ['D', 'O', 'O', 'D', 'L', 'E'],
      ['F', 'O', 'N', 'T'],
      ['M', 'A', 'K', 'E', 'R']
    ];

    return (
      <div className="flex flex-row lg:flex-col items-center justify-center flex-wrap lg:flex-nowrap gap-x-3 lg:gap-1">
        {words.map((word, wIdx) => (
          <div key={wIdx} className="flex items-center">
            {word.map((char, cIdx) => {
              const upperChar = char.toUpperCase();
              const hasDrawn = fontData[upperChar]?.strokes?.length > 0;
              const preview = fontData[upperChar]?.previewUrl;

              // Color cycling for the default text
              const colors = [
                'from-pink-500 to-rose-500',
                'from-purple-500 to-indigo-500',
                'from-blue-500 to-cyan-500',
                'from-orange-500 to-amber-500',
                'from-emerald-500 to-teal-500'
              ];
              const colorClass = colors[(wIdx + cIdx) % colors.length];

              return (
                <div 
                  key={`${wIdx}-${cIdx}`}
                  className="relative flex items-center justify-center mx-[1px] lg:mx-[2px]"
                >
                  {hasDrawn && preview ? (
                    <img 
                      src={preview} 
                      alt={char} 
                      className="h-6 lg:h-16 w-auto object-contain animate-in zoom-in duration-300 drop-shadow-md"
                    />
                  ) : (
                    <span className={`text-2xl lg:text-7xl font-black font-pacifico text-transparent bg-clip-text bg-gradient-to-br ${colorClass} filter drop-shadow-sm`}>
                        {char}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    );
  };

  const filledCount = CHARACTERS.filter(c => fontData[c]?.strokes?.length > 0).length;

  return (
    <div className="h-screen w-full overflow-hidden flex flex-col relative font-inter bg-slate-50">
      
      {/* Background Decor Blobs - More Vibrant */}
      <div className="fixed -top-[30%] -left-[10%] w-[70%] h-[70%] bg-purple-400/30 rounded-full blur-[120px] pointer-events-none mix-blend-multiply animate-pulse" />
      <div className="fixed top-[10%] -right-[20%] w-[60%] h-[80%] bg-blue-400/30 rounded-full blur-[100px] pointer-events-none mix-blend-multiply" />
      <div className="fixed -bottom-[20%] left-[10%] w-[80%] h-[60%] bg-pink-400/30 rounded-full blur-[120px] pointer-events-none mix-blend-multiply" />

      {/* Main Container */}
      <div className="flex-1 flex flex-col lg:flex-row max-w-[1600px] mx-auto w-full h-full lg:p-6 lg:gap-6 z-10">

        {/* SECTION 1: STUDIO */}
        <div className={`
          flex-1 flex flex-col lg:rounded-[2.5rem] overflow-hidden transition-all duration-500 ease-out shadow-none lg:shadow-2xl lg:shadow-indigo-100/50
          bg-transparent lg:bg-white/60 lg:backdrop-blur-2xl lg:border border-white/60
          ${mobileTab === 'studio' ? 'opacity-100 scale-100' : 'absolute opacity-0 scale-95 pointer-events-none lg:relative lg:opacity-100 lg:scale-100 lg:pointer-events-auto'}
        `}>
          
          {/* Header - Compact on mobile */}
          <header className="px-2 py-3 lg:px-8 lg:py-6 flex flex-col items-center justify-center shrink-0 min-h-[50px] lg:min-h-[180px]">
              {renderTitle()}
          </header>

          {/* Canvas Area */}
          <main className="flex-1 flex flex-col items-center relative overflow-y-auto overflow-x-hidden custom-scrollbar pb-32 lg:pb-6">
              
              {/* Navigation Bar */}
              <div className="w-full max-w-2xl px-4 mt-2 lg:mt-6 mb-2 lg:mb-4 flex items-center justify-between z-20 sticky top-0">
                   {/* Previous Button */}
                   <button 
                      onClick={prevChar} 
                      disabled={activeCharIndex === 0}
                      className="w-12 h-12 lg:w-14 lg:h-14 flex items-center justify-center rounded-full bg-white text-slate-400 hover:text-indigo-600 shadow-lg hover:shadow-xl transition-all disabled:opacity-30 active:scale-90 border border-indigo-50"
                   >
                      <ChevronLeft size={24} strokeWidth={3} />
                   </button>
                   
                   {/* Character Indicator */}
                   <div className="flex flex-col items-center">
                       <div className="relative cursor-default">
                           <span className="text-5xl lg:text-7xl font-black text-indigo-900 tracking-tighter drop-shadow-sm font-sans z-10">
                               {activeChar}
                           </span>
                       </div>
                       <span className="text-[10px] lg:text-[11px] font-black text-indigo-400 uppercase tracking-widest bg-white/80 px-3 py-0.5 rounded-full mt-1 lg:mt-2 border border-white shadow-sm">
                            {activeCharIndex + 1} / {CHARACTERS.length}
                       </span>
                   </div>

                   {/* Next Button - Icon Only */}
                   <button 
                      onClick={nextChar} 
                      disabled={activeCharIndex === CHARACTERS.length - 1}
                      className={`
                        w-12 h-12 lg:w-14 lg:h-14 flex items-center justify-center rounded-full transition-all duration-300 active:scale-90 shadow-lg hover:shadow-xl border-2 border-white
                        ${hasDrawn 
                            ? 'bg-gradient-to-tr from-pink-500 via-purple-500 to-indigo-500 text-white shadow-purple-500/40 hover:-translate-y-1' 
                            : 'bg-white text-slate-300 hover:text-indigo-500'
                        }
                      `}
                   >
                      {hasDrawn ? <Check size={24} strokeWidth={4} /> : <ChevronRight size={24} strokeWidth={3} />}
                   </button>
              </div>

              {/* Stage */}
              <div className="flex flex-col lg:flex-row gap-6 lg:gap-8 items-center justify-center w-full px-4 mb-4">
                  <div className="shrink-0 transform transition-transform hover:scale-[1.01]">
                      <DrawingCanvas 
                          activeChar={activeChar}
                          strokes={currentStrokes}
                          onStrokesChange={handleStrokesChange}
                          tool={currentTool}
                          size={currentSize}
                      />
                  </div>
                  
                  <div className="w-full max-w-[320px] lg:max-w-[300px]">
                      <Toolbar 
                          currentTool={currentTool} 
                          setTool={setCurrentTool}
                          size={currentSize}
                          setSize={setCurrentSize}
                          onUndo={handleUndo}
                          onClear={handleClear}
                          canUndo={currentStrokes.length > 0}
                      />
                  </div>
              </div>

               {/* Font Name & Download (Studio Bottom) */}
               <div className="w-full max-w-md px-6 mt-auto">
                    
                    {/* Font Name Input */}
                    <div className="bg-white/80 p-2 rounded-2xl border border-indigo-50 shadow-sm mb-4 flex items-center gap-3">
                         <div className="bg-gradient-to-br from-indigo-100 to-purple-100 p-2.5 rounded-xl text-indigo-600">
                             <Type size={18} />
                         </div>
                         <div className="flex-1">
                             <label className="block text-[10px] font-black text-indigo-300 uppercase tracking-wider mb-0.5">Font Name</label>
                             <div className="flex items-baseline gap-1">
                                <input 
                                    type="text" 
                                    value={fontMeta.fileName}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setFontMeta({ fontFamily: val, fileName: val });
                                    }}
                                    className="bg-transparent text-sm font-bold text-slate-700 outline-none w-full placeholder-indigo-200"
                                    placeholder="MyDoodleFont"
                                />
                                <span className="text-xs text-indigo-300 font-bold">.otf</span>
                             </div>
                         </div>
                    </div>

                    <button
                        onClick={handleDownload}
                        disabled={filledCount === 0 || isGenerating}
                        className="group w-full py-4 relative overflow-hidden rounded-2xl bg-slate-900 text-white shadow-xl shadow-indigo-500/20 hover:shadow-2xl hover:shadow-purple-500/30 transition-all disabled:opacity-50 disabled:cursor-not-allowed active:scale-95"
                    >
                        <div className="absolute inset-0 w-full h-full bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500 opacity-100 animate-gradient-x" />
                        <div className="absolute inset-0 bg-white/20 group-hover:bg-transparent transition-colors" />
                        <div className="relative flex items-center justify-center gap-3 font-bold tracking-wide text-lg">
                            {isGenerating ? <Sparkles className="animate-spin" size={24} /> : <Download size={24} />}
                            <span className="drop-shadow-sm">Download Font</span>
                        </div>
                    </button>
                    <p className="text-center text-xs font-bold text-indigo-300/80 mt-3 uppercase tracking-wider">
                        {filledCount} / {CHARACTERS.length} Glyphs Ready
                    </p>
               </div>

          </main>
        </div>

        {/* SECTION 2: COLLECTION */}
        <div className={`
            lg:w-[400px] flex-shrink-0 z-20 
            rounded-[2.5rem] overflow-hidden shadow-2xl shadow-purple-100/50
            bg-white/70 backdrop-blur-3xl border border-white/60
            transition-all duration-500 ease-[cubic-bezier(0.23,1,0.32,1)]
            ${mobileTab === 'collection' ? 'absolute inset-0 m-0 pt-safe lg:m-0 translate-x-0' : 'absolute inset-0 m-4 lg:m-0 translate-x-[120%] lg:translate-x-0 lg:static'}
        `}>
            <PreviewGrid 
                fontData={fontData} 
                activeChar={activeChar} 
                onSelectChar={selectCharFromGrid}
                status=""
            />
        </div>

      </div>

      {/* MOBILE FLOATING NAV */}
      <div className="lg:hidden fixed bottom-6 left-1/2 transform -translate-x-1/2 z-50 w-auto">
          <div className="bg-slate-900/90 backdrop-blur-2xl text-white p-1.5 rounded-full shadow-2xl shadow-indigo-900/40 border border-white/10 flex items-center gap-1">
            <button 
              onClick={() => setMobileTab('studio')}
              className={`flex items-center gap-2 px-6 py-3.5 rounded-full transition-all duration-300 ${mobileTab === 'studio' ? 'bg-white text-slate-900 font-black shadow-lg' : 'text-slate-400 hover:text-white font-medium'}`}
            >
              <PenTool size={20} strokeWidth={mobileTab === 'studio' ? 2.5 : 2} />
              <span className={`${mobileTab === 'studio' ? 'block' : 'hidden'} text-xs uppercase tracking-wider`}>Studio</span>
            </button>

            <button 
              onClick={() => setMobileTab('collection')}
              className={`flex items-center gap-2 px-6 py-3.5 rounded-full transition-all duration-300 ${mobileTab === 'collection' ? 'bg-gradient-to-r from-purple-500 to-pink-500 text-white font-black shadow-lg shadow-purple-500/30' : 'text-slate-400 hover:text-white font-medium'}`}
            >
              <LayoutGrid size={20} strokeWidth={mobileTab === 'collection' ? 2.5 : 2} />
              <span className={`${mobileTab === 'collection' ? 'block' : 'hidden'} text-xs uppercase tracking-wider`}>Glyphs</span>
            </button>
          </div>
      </div>

      {/* DOWNLOAD PROGRESS OVERLAY */}
      {downloadProgress !== null && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-xl transition-all duration-500">
              <div className="bg-white rounded-[2.5rem] p-10 w-full max-w-sm mx-6 shadow-2xl transform scale-100 animate-in fade-in zoom-in duration-300 border border-white/50 relative overflow-hidden">
                  
                  {/* Decorative blobs inside modal */}
                  <div className="absolute top-0 right-0 w-32 h-32 bg-purple-100 rounded-full blur-2xl -mr-16 -mt-16 opacity-50"></div>
                  <div className="absolute bottom-0 left-0 w-32 h-32 bg-indigo-100 rounded-full blur-2xl -ml-16 -mb-16 opacity-50"></div>

                  <div className="relative z-10">
                      {downloadProgress < 100 ? (
                          <div className="flex flex-col items-center text-center">
                              <div className="w-24 h-24 mb-8 relative">
                                  <svg className="w-full h-full transform -rotate-90">
                                      <circle cx="48" cy="48" r="42" className="text-slate-100" strokeWidth="10" fill="none" stroke="currentColor"/>
                                      <circle 
                                        cx="48" cy="48" r="42" 
                                        className="text-purple-500 transition-all duration-300 ease-out drop-shadow-lg" 
                                        strokeWidth="10" 
                                        strokeLinecap="round" 
                                        fill="none" 
                                        strokeDasharray="264" 
                                        strokeDashoffset={264 - (264 * downloadProgress) / 100}
                                        stroke="currentColor"
                                      />
                                  </svg>
                                  <div className="absolute inset-0 flex items-center justify-center font-black text-slate-800 text-xl">
                                      {downloadProgress}%
                                  </div>
                              </div>
                              <h3 className="text-2xl font-black text-slate-800 mb-2 tracking-tight">Generating Font</h3>
                              <p className="text-slate-400 text-sm font-bold uppercase tracking-wide animate-pulse">{downloadStatusMsg}</p>
                          </div>
                      ) : (
                          <div className="flex flex-col items-center text-center">
                              <div className="w-24 h-24 mb-8 bg-gradient-to-tr from-emerald-400 to-teal-400 text-white rounded-full flex items-center justify-center animate-bounce shadow-xl shadow-emerald-200">
                                  <Check size={48} strokeWidth={4} />
                              </div>
                              <h3 className="text-3xl font-black text-slate-800 mb-2 tracking-tight">Hooray!</h3>
                              <p className="text-slate-500 font-medium mb-8">Your unique font has been created and downloaded successfully.</p>
                              <button 
                                onClick={() => setDownloadProgress(null)}
                                className="bg-slate-900 text-white font-bold py-4 px-10 rounded-2xl hover:bg-slate-800 transition-all shadow-xl shadow-slate-900/20 active:scale-95 w-full"
                              >
                                  Close
                              </button>
                          </div>
                      )}
                  </div>

              </div>
          </div>
      )}

    </div>
  );
};

export default App;
