
import React from 'react';
import { Pen, Eraser, Undo, Trash2 } from 'lucide-react';

interface ToolbarProps {
  currentTool: 'pen' | 'eraser';
  setTool: (t: 'pen' | 'eraser') => void;
  size: number;
  setSize: (s: number) => void;
  onUndo: () => void;
  onClear: () => void;
  canUndo: boolean;
}

const Toolbar: React.FC<ToolbarProps> = ({ currentTool, setTool, size, setSize, onUndo, onClear, canUndo }) => {
  return (
    <div className="bg-white/80 backdrop-blur-xl p-5 lg:p-6 rounded-3xl shadow-xl shadow-indigo-100/50 border border-white flex flex-col gap-5 lg:gap-6 w-full max-w-[340px] lg:w-64">
      
      {/* Tools */}
      <div className="flex gap-3">
        <button
          onClick={() => setTool('pen')}
          className={`flex-1 flex flex-col items-center justify-center gap-1.5 py-4 px-2 rounded-2xl font-bold transition-all duration-300 ${
            currentTool === 'pen' 
              ? 'bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 text-white shadow-lg shadow-purple-500/30 scale-105 ring-2 ring-purple-200' 
              : 'bg-white text-slate-300 hover:bg-slate-50 hover:text-slate-500'
          }`}
        >
          <Pen size={22} />
          <span className="text-[10px] uppercase tracking-wider font-black">Pen</span>
        </button>
        <button
          onClick={() => setTool('eraser')}
          className={`flex-1 flex flex-col items-center justify-center gap-1.5 py-4 px-2 rounded-2xl font-bold transition-all duration-300 ${
            currentTool === 'eraser' 
              ? 'bg-gradient-to-br from-orange-400 to-red-400 text-white shadow-lg shadow-orange-500/30 scale-105 ring-2 ring-orange-200' 
              : 'bg-white text-slate-300 hover:bg-slate-50 hover:text-slate-500'
          }`}
        >
          <Eraser size={22} />
          <span className="text-[10px] uppercase tracking-wider font-black">Eraser</span>
        </button>
      </div>

      {/* Size Slider */}
      <div className="space-y-3 bg-indigo-50/50 p-4 rounded-2xl border border-indigo-100/50">
        <div className="flex justify-between text-[10px] font-black text-indigo-300 uppercase tracking-widest">
            <span>Thickness</span>
            <span className="text-indigo-600">{size}px</span>
        </div>
        <div className="relative h-6 flex items-center">
            <input
                type="range"
                min="2"
                max="40"
                value={size}
                onChange={(e) => setSize(Number(e.target.value))}
                className="relative z-10 w-full h-2 bg-indigo-200 rounded-full appearance-none cursor-pointer accent-indigo-500 hover:accent-indigo-600"
            />
        </div>
      </div>

      <div className="h-px bg-slate-100/80" />

      {/* Actions */}
      <div className="flex gap-3">
         <button
            onClick={onUndo}
            disabled={!canUndo}
            className="flex-1 flex items-center justify-center gap-2 py-4 px-4 bg-white hover:bg-indigo-50 text-indigo-300 hover:text-indigo-500 rounded-2xl font-bold text-sm disabled:opacity-30 disabled:cursor-not-allowed transition-all border border-indigo-50 shadow-sm active:scale-95"
         >
            <Undo size={20} />
         </button>
         <button
            onClick={onClear}
            className="flex-1 flex items-center justify-center gap-2 py-4 px-4 bg-white hover:bg-red-50 text-red-300 hover:text-red-500 rounded-2xl font-bold text-sm transition-all border border-red-50 shadow-sm active:scale-95"
         >
            <Trash2 size={20} />
         </button>
      </div>

    </div>
  );
};

export default Toolbar;
