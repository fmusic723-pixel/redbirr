import React from 'react';
import { ArrowLeft, Sparkles } from 'lucide-react';

export default function ComingSoonModal({ title, onClose }: any) {
  return (
    <div className="fixed inset-0 z-50 bg-[#020617] flex flex-col animate-in slide-in-from-bottom-full duration-300">
      <div className="px-5 pt-12 pb-6 bg-[#020617]/90 backdrop-blur-md sticky top-0 z-10 border-b border-slate-800 flex items-center gap-3">
        <button onClick={onClose} className="p-2 bg-slate-800 rounded-full hover:bg-slate-700 transition-colors">
          <ArrowLeft size={20} className="text-slate-300" />
        </button>
        <h1 className="text-xl font-bold text-white">{title}</h1>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
        <div className="w-24 h-24 bg-blue-500/10 rounded-full flex items-center justify-center mb-6 border border-blue-500/20">
          <Sparkles size={40} className="text-blue-400" />
        </div>
        <h2 className="text-2xl font-bold text-white mb-3">Coming Soon</h2>
        <p className="text-slate-400 max-w-xs mx-auto leading-relaxed">
          We are currently working on bringing {title} to Redbirr. Stay tuned for updates!
        </p>
        <button 
          onClick={onClose}
          className="mt-8 bg-slate-800 hover:bg-slate-700 text-white px-8 py-3 rounded-full font-medium transition-colors"
        >
          Go Back
        </button>
      </div>
    </div>
  );
}
