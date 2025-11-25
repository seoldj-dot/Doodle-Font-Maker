
import React from 'react';
import { CHARACTERS, FontData } from '../types';
import { LayoutGrid } from 'lucide-react';

interface PreviewGridProps {
  fontData: FontData;
  activeChar: string;
  onSelectChar: (char: string) => void;
  status: string;
}

const PreviewGrid: React.FC<PreviewGridProps> = ({ fontData, activeChar, onSelectChar, status }) => {
  
  const filledCount = CHARACTERS.filter(c => fontData[c]?.strokes?.length > 0).length;
  const progress = Math.round((filledCount / CHARACTERS.length) * 100);

  return (
    <div className="flex flex-col h-full bg-white/50 backdrop-blur-md">
      
      {/* Header Panel */}
      <div className="p-6 pb-4 border-b border-white/40 bg-white/60">
        <div className="flex items-center gap-2 mb-4 text-slate-800">
            <div className="p-2 bg-indigo-50 rounded-lg text-indigo-500">
               <LayoutGrid size={20} />
            </div>
            <h2 className="text-lg font-black font-sans tracking-tight">Glyph Collection</h2>
        </div>
        
        <div className="bg-white/60 p-4 rounded-2xl border border-white/60 shadow-sm">
            <div className="flex items-center justify-between text-[10px] font-black text-slate-400 mb-2 uppercase tracking-widest">
                <span>Progress</span>
                <span className="text-indigo-600">{progress}%</span>
            </div>
            <div className="w-full bg-slate-100 h-3 rounded-full overflow-hidden shadow-inner">
                <div 
                    className="h-full rounded-full transition-all duration-700 ease-out bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 shadow-[0_0_10px_rgba(192,132,252,0.5)]" 
                    style={{ width: `${progress}%` }} 
                />
            </div>
        </div>
      </div>

      {/* Grid */}
      <div className="flex-1 overflow-y-auto p-4 custom-scrollbar bg-slate-50/30">
        <div className="grid grid-cols-4 gap-3 pb-24 lg:pb-4">
            {CHARACTERS.map((char) => {
                const isActive = char === activeChar;
                const hasContent = fontData[char]?.strokes?.length > 0;
                const previewUrl = fontData[char]?.previewUrl;

                return (
                    <button
                        key={char}
                        onClick={() => onSelectChar(char)}
                        className={`
                            relative aspect-square rounded-2xl flex items-center justify-center transition-all duration-300 group
                            ${isActive 
                                ? 'bg-white ring-4 ring-indigo-100 shadow-xl scale-105 z-10 border-indigo-200' 
                                : 'bg-white hover:bg-white hover:shadow-lg hover:scale-105 border border-white/60'
                            }
                        `}
                    >
                        {previewUrl ? (
                            <img src={previewUrl} alt={char} className="w-2/3 h-2/3 object-contain opacity-90 group-hover:opacity-100 transition-opacity" />
                        ) : (
                            <span className={`text-sm font-black ${isActive ? 'text-indigo-500' : 'text-slate-200'}`}>
                                {char}
                            </span>
                        )}
                        
                        {hasContent && !isActive && (
                            <div className="absolute top-2 right-2 w-2 h-2 bg-emerald-400 rounded-full ring-2 ring-white" />
                        )}
                    </button>
                );
            })}
        </div>
      </div>
      
      {/* Small status footer if needed */}
      <div className="p-2 text-center">
         <span className="text-[10px] font-bold text-slate-300 uppercase tracking-widest">{status}</span>
      </div>

    </div>
  );
};

export default PreviewGrid;
