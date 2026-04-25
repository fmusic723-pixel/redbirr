import React, { useState, useEffect } from 'react';
import { ShieldCheck, Lock, Unlock, RefreshCw, LogOut, Mail, Key } from 'lucide-react';
import { doc, updateDoc, serverTimestamp, Timestamp } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { signOut } from 'firebase/auth';
import { translations } from '../translations';

interface PinCodeProps {
  user: any;
  userData: any;
  onAuthenticated: () => void;
  language: string;
}

export default function PinCode({ user, userData, onAuthenticated, language }: PinCodeProps) {
  const [pin, setPin] = useState('');
  const [mode, setMode] = useState<'entry' | 'setup' | 'reset' | 'otp'>('entry');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [lockTimeLeft, setLockTimeLeft] = useState<number | null>(null);
  const [otp, setOtp] = useState('');
  const [generatedOtp, setGeneratedOtp] = useState<string | null>(null);

  const t = translations[language as 'en' | 'am'];

  useEffect(() => {
    if (!userData?.appPin) {
      setMode('setup');
    } else {
      setMode('entry');
    }
  }, [userData]);

  useEffect(() => {
    if (userData?.lockUntil) {
      const lockDate = userData.lockUntil.toDate();
      const now = new Date();
      if (lockDate > now) {
        const diff = Math.ceil((lockDate.getTime() - now.getTime()) / 1000);
        setLockTimeLeft(diff);
      }
    }
  }, [userData]);

  useEffect(() => {
    let timer: any;
    if (lockTimeLeft && lockTimeLeft > 0) {
      timer = setInterval(() => {
        setLockTimeLeft(prev => (prev && prev > 0 ? prev - 1 : null));
      }, 1000);
    } else if (lockTimeLeft === 0) {
      setLockTimeLeft(null);
    }
    return () => clearInterval(timer);
  }, [lockTimeLeft]);

  const handlePinEntry = async (digit: string) => {
    if (pin.length >= 6 || lockTimeLeft) return;
    const newPinValue = pin + digit;
    setPin(newPinValue);

    if (newPinValue.length === 6) {
      setLoading(true);
      try {
        if (newPinValue === userData.appPin) {
          // Success
          await updateDoc(doc(db, 'users', user.uid), {
            pinAttempts: 0,
            lockUntil: null
          });
          onAuthenticated();
        } else {
          const attempts = (userData.pinAttempts || 0) + 1;
          if (attempts >= 4) {
            const lockUntil = new Date(Date.now() + 3 * 60 * 1000); // 3 mins
            await updateDoc(doc(db, 'users', user.uid), {
              pinAttempts: attempts,
              lockUntil: Timestamp.fromDate(lockUntil)
            });
            setError('Too many attempts. Locked for 3 minutes.');
          } else {
            await updateDoc(doc(db, 'users', user.uid), {
              pinAttempts: attempts
            });
            setError(`Wrong PIN. ${4 - attempts} attempts left.`);
            setPin('');
          }
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
  };

  const handleSetupPin = async () => {
    if (newPin.length !== 6 || newPin !== confirmPin) {
      setError('PINs do not match or are not 6 digits.');
      return;
    }
    setLoading(true);
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        appPin: newPin,
        pinAttempts: 0,
        lockUntil: null
      });
      onAuthenticated();
    } catch (err) {
      console.error(err);
      setError('Failed to set PIN.');
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = () => {
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    setGeneratedOtp(code);
    setMode('otp');
    // In a real app, send email here. For now, we simulate.
    alert(`DEBUG: Your OTP is ${code}. (In production, this would be sent to ${user.email})`);
  };

  const handleVerifyOtp = () => {
    if (otp === generatedOtp) {
      setMode('setup');
      setPin('');
      setNewPin('');
      setConfirmPin('');
      setError(null);
    } else {
      setError('Invalid OTP.');
    }
  };

  const renderKeypad = (onPress: (val: string) => void) => (
    <div className="grid grid-cols-3 gap-4 w-full max-w-[280px] mt-8">
      {[1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, 'delete'].map((val, idx) => (
        <button
          key={idx}
          onClick={() => {
            if (val === 'delete') {
              setPin(prev => prev.slice(0, -1));
            } else if (val !== '') {
              onPress(val.toString());
            }
          }}
          disabled={loading || !!lockTimeLeft}
          className={`h-16 w-16 rounded-full flex items-center justify-center text-2xl font-semibold transition-all ${
            val === '' ? 'invisible' : 'bg-slate-800/50 text-white hover:bg-slate-700 active:scale-95 disabled:opacity-50'
          }`}
        >
          {val === 'delete' ? <RefreshCw size={20} /> : val}
        </button>
      ))}
    </div>
  );

  return (
    <div className="fixed inset-0 z-[100] bg-black flex flex-col items-center justify-center p-6 text-center">
      <div className="mb-6">
        <span className="text-red-600 text-4xl font-black tracking-tighter">redbirr</span>
      </div>

      {mode === 'entry' && (
        <>
          <p className="text-slate-400 text-sm mb-8">{t.enterPinDesc}</p>
          
          <div className="flex gap-3 mb-4">
            {[...Array(6)].map((_, i) => (
              <div
                key={i}
                className={`w-4 h-4 rounded-full border-2 transition-all duration-200 ${
                  pin.length > i ? 'bg-red-600 border-red-600 scale-110' : 'border-slate-700'
                }`}
              />
            ))}
          </div>

          {error && <p className="text-red-500 text-sm mb-4 animate-bounce">{error}</p>}
          {lockTimeLeft && (
            <div className="bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-2 mb-4">
              <p className="text-red-400 text-xs font-medium">
                Locked: {Math.floor(lockTimeLeft / 60)}:{(lockTimeLeft % 60).toString().padStart(2, '0')}
              </p>
            </div>
          )}

          {renderKeypad(handlePinEntry)}

          <div className="mt-12 flex flex-col gap-4 w-full max-w-xs">
            <button
              onClick={() => setMode('reset')}
              className="text-blue-400 text-sm font-medium hover:text-blue-300 transition-colors"
            >
              {t.forgotPin}
            </button>
            <button
              onClick={() => signOut(auth)}
              className="flex items-center justify-center gap-2 text-slate-500 text-sm hover:text-slate-400 transition-colors"
            >
              <LogOut size={16} /> {t.signOut}
            </button>
          </div>
        </>
      )}

      {mode === 'setup' && (
        <div className="w-full max-w-xs space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-white mb-2">{t.setPin}</h2>
            <p className="text-slate-400 text-sm">{t.setPinDesc}</p>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1 text-left ml-1">{t.newPin}</label>
              <input
                type="password"
                maxLength={6}
                value={newPin}
                onChange={e => setNewPin(e.target.value.replace(/\D/g, ''))}
                className="w-full bg-slate-800/50 border border-slate-700 rounded-xl px-4 py-3 text-white text-center text-2xl tracking-[1em] focus:outline-none focus:border-red-600"
                placeholder="••••••"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1 text-left ml-1">{t.confirmPin}</label>
              <input
                type="password"
                maxLength={6}
                value={confirmPin}
                onChange={e => setConfirmPin(e.target.value.replace(/\D/g, ''))}
                className="w-full bg-slate-800/50 border border-slate-700 rounded-xl px-4 py-3 text-white text-center text-2xl tracking-[1em] focus:outline-none focus:border-red-600"
                placeholder="••••••"
              />
            </div>
          </div>

          {error && <p className="text-red-500 text-sm">{error}</p>}

          <button
            onClick={handleSetupPin}
            disabled={loading || newPin.length !== 6 || newPin !== confirmPin}
            className="w-full bg-red-600 hover:bg-red-500 text-white font-bold py-4 rounded-xl transition-all disabled:opacity-50"
          >
            {loading ? 'Processing...' : t.createPin}
          </button>
          
          <button
            onClick={() => signOut(auth)}
            className="w-full text-slate-500 text-sm py-2"
          >
            {t.signOut}
          </button>
        </div>
      )}

      {mode === 'reset' && (
        <div className="w-full max-w-xs space-y-6">
          <div className="w-16 h-16 bg-blue-600/20 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Mail size={32} className="text-blue-400" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-white mb-2">{t.resetPin}</h2>
            <p className="text-slate-400 text-sm">We will send a verification code to your email:</p>
            <p className="text-white font-medium mt-1">{user.email}</p>
          </div>

          <button
            onClick={handleSendOtp}
            className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-4 rounded-xl transition-all"
          >
            {t.sendResetCode}
          </button>
          
          <button
            onClick={() => setMode('entry')}
            className="w-full text-slate-500 text-sm py-2"
          >
            {t.home}
          </button>
        </div>
      )}

      {mode === 'otp' && (
        <div className="w-full max-w-xs space-y-6">
          <div className="w-16 h-16 bg-green-600/20 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Key size={32} className="text-green-400" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-white mb-2">{t.verifyCode}</h2>
            <p className="text-slate-400 text-sm">Enter the 6-digit code sent to your email</p>
          </div>

          <input
            type="text"
            maxLength={6}
            value={otp}
            onChange={e => setOtp(e.target.value.replace(/\D/g, ''))}
            className="w-full bg-slate-800/50 border border-slate-700 rounded-xl px-4 py-3 text-white text-center text-2xl tracking-[0.5em] focus:outline-none focus:border-green-500"
            placeholder="000000"
          />

          {error && <p className="text-red-500 text-sm">{error}</p>}

          <button
            onClick={handleVerifyOtp}
            className="w-full bg-green-600 hover:bg-green-500 text-white font-bold py-4 rounded-xl transition-all"
          >
            {t.verifyReset}
          </button>
          
          <button
            onClick={() => setMode('reset')}
            className="w-full text-slate-500 text-sm py-2"
          >
            {t.resendCode}
          </button>
        </div>
      )}
    </div>
  );
}
