import React, { useState } from 'react';
import { ArrowLeft, Lock, ShieldCheck } from 'lucide-react';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';

export default function AdminAuth({ userData, onAuthenticated, onBack }: any) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const isSetup = !userData?.adminPin;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (pin.length !== 8 || !/^\d+$/.test(pin)) {
      setError('PIN must be exactly 8 digits.');
      return;
    }

    setLoading(true);
    try {
      if (isSetup) {
        await updateDoc(doc(db, 'users', userData.uid), { adminPin: pin });
        onAuthenticated();
      } else {
        if (pin === userData.adminPin) {
          onAuthenticated();
        } else {
          setError('Incorrect PIN. Access denied.');
        }
      }
    } catch (err: any) {
      console.error(err);
      setError('An error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#020617] text-white flex flex-col items-center justify-center p-5 relative">
      <button onClick={onBack} className="absolute top-12 left-5 p-2 bg-slate-800 rounded-full hover:bg-slate-700 transition-colors">
        <ArrowLeft size={20} className="text-slate-300" />
      </button>

      <div className="w-full max-w-sm bg-slate-900/50 p-8 rounded-3xl border border-slate-800 shadow-2xl text-center">
        <div className="w-16 h-16 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-6 border border-red-500/30">
          {isSetup ? <ShieldCheck size={32} className="text-red-500" /> : <Lock size={32} className="text-red-500" />}
        </div>
        
        <h2 className="text-2xl font-bold mb-2">Admin Security</h2>
        <p className="text-slate-400 text-sm mb-8">
          {isSetup 
            ? "Create an 8-digit PIN to secure your administrator access." 
            : "Enter your 8-digit admin PIN to continue."}
        </p>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <input
              type="password"
              maxLength={8}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
              placeholder="••••••••"
              className="w-full bg-slate-800/50 border border-slate-700 rounded-xl px-4 py-4 text-center text-2xl tracking-[0.5em] text-white placeholder-slate-600 focus:outline-none focus:border-red-500 transition-colors"
            />
          </div>

          {error && <p className="text-red-400 text-sm">{error}</p>}

          <button
            type="submit"
            disabled={loading || pin.length !== 8}
            className="w-full bg-red-600 hover:bg-red-500 text-white font-semibold py-3.5 rounded-xl transition-colors disabled:opacity-50"
          >
            {loading ? 'Processing...' : isSetup ? 'Set PIN & Continue' : 'Unlock Dashboard'}
          </button>
        </form>
      </div>
    </div>
  );
}
