import React, { useState } from 'react';
import { ArrowLeft, QrCode, ScanLine, Copy, CheckCircle2 } from 'lucide-react';
import QRCode from 'react-qr-code';

export default function QRModal({ userData, onClose, onScan }: any) {
  const [activeTab, setActiveTab] = useState<'myqr' | 'scan'>('myqr');
  const [scanInput, setScanInput] = useState('');
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(`@${userData.username}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleScanSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (scanInput.trim()) {
      onScan(scanInput.trim());
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#020617] flex flex-col animate-in slide-in-from-bottom-full duration-300">
      <div className="px-5 pt-12 pb-4 bg-[#020617]/90 backdrop-blur-md sticky top-0 z-10 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={onClose} className="p-2 bg-slate-800 rounded-full hover:bg-slate-700 transition-colors">
            <ArrowLeft size={20} className="text-slate-300" />
          </button>
          <h1 className="text-xl font-bold text-white">QR Code</h1>
        </div>
      </div>

      <div className="flex p-2 bg-slate-900 m-5 rounded-xl border border-slate-800">
        <button 
          onClick={() => setActiveTab('myqr')}
          className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors ${activeTab === 'myqr' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-300'}`}
        >
          My QR Code
        </button>
        <button 
          onClick={() => setActiveTab('scan')}
          className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors ${activeTab === 'scan' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-300'}`}
        >
          Scan Code
        </button>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center p-5">
        {activeTab === 'myqr' ? (
          <div className="bg-white p-8 rounded-3xl flex flex-col items-center shadow-2xl">
            <div className="bg-slate-100 p-4 rounded-2xl mb-6">
              <QRCode value={`@${userData.username}`} size={200} level="H" />
            </div>
            <h2 className="text-xl font-bold text-slate-900 mb-1">{userData.fullName}</h2>
            <div className="flex items-center gap-2 text-slate-500 bg-slate-100 px-4 py-2 rounded-full cursor-pointer hover:bg-slate-200 transition-colors" onClick={handleCopy}>
              <span className="font-medium">@{userData.username}</span>
              {copied ? <CheckCircle2 size={16} className="text-green-500" /> : <Copy size={16} />}
            </div>
            <p className="text-xs text-slate-400 mt-6 text-center max-w-[200px]">
              Show this QR code to receive money from other users instantly.
            </p>
          </div>
        ) : (
          <div className="w-full max-w-sm flex flex-col items-center">
            <div className="w-64 h-64 border-2 border-dashed border-slate-600 rounded-3xl flex flex-col items-center justify-center mb-8 bg-slate-900/50 relative overflow-hidden">
              <div className="absolute inset-0 bg-blue-500/5 animate-pulse"></div>
              <ScanLine size={48} className="text-slate-500 mb-4" />
              <p className="text-sm text-slate-400 text-center px-6">
                Camera access is required for live scanning.
              </p>
            </div>
            
            <div className="w-full bg-slate-900/80 p-6 rounded-3xl border border-slate-800">
              <h3 className="text-sm font-medium text-slate-300 mb-4 text-center">Or enter App ID manually</h3>
              <form onSubmit={handleScanSubmit} className="flex gap-2">
                <input 
                  type="text" 
                  value={scanInput}
                  onChange={e => setScanInput(e.target.value)}
                  placeholder="@username"
                  className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                />
                <button 
                  type="submit"
                  disabled={!scanInput.trim()}
                  className="bg-blue-600 hover:bg-blue-500 text-white px-6 rounded-xl font-medium transition-colors disabled:opacity-50"
                >
                  Go
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
