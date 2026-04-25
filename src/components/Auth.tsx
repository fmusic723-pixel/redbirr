import React, { useState } from 'react';
import { auth, db } from '../firebase';
import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { doc, setDoc, getDoc, runTransaction, serverTimestamp } from 'firebase/firestore';
import { ShieldCheck } from 'lucide-react';
import { handleFirestoreError, OperationType } from '../lib/firestore-errors';

export default function Auth({ onLogin }: { onLogin: () => void }) {
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleGoogleAuth = async () => {
    setError('');
    setLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      const user = result.user;

      // Check if user document already exists
      const userDocRef = doc(db, 'users', user.uid);
      const userDoc = await getDoc(userDocRef);

      if (!userDoc.exists()) {
        // Generate sequential ID
        const counterRef = doc(db, 'counters', 'userIdCounter');
        let newId = 1;

        await runTransaction(db, async (transaction) => {
          const counterDoc = await transaction.get(counterRef);
          if (!counterDoc.exists()) {
            transaction.set(counterRef, { count: 1 });
          } else {
            newId = counterDoc.data().count + 1;
            transaction.update(counterRef, { count: newId });
          }
        });

        // Create user document
        const userEmail = user.email || '';
        const isAdminEmail = userEmail === 'moneypluscredit.me@gmail.com' || userEmail === 'fmusic723@gmail.com';
        const role = isAdminEmail ? 'admin' : 'user';
        const status = isAdminEmail ? 'approved' : 'unverified'; // Start as unverified for users to fill the form
        
        await setDoc(userDocRef, {
          uid: user.uid,
          email: userEmail,
          fullName: user.displayName || 'Google User',
          username: userEmail.split('@')[0] || `user${newId}`,
          sequentialId: newId,
          role,
          balance: 0,
          status,
          createdAt: serverTimestamp()
        });

        await setDoc(doc(db, 'public_profiles', user.uid), {
          uid: user.uid,
          username: userEmail.split('@')[0] || `user${newId}`,
          fullName: user.displayName || 'Google User'
        });
      }
      onLogin();
    } catch (err: any) {
      if (err.code === 'permission-denied' || err.message.includes('permission')) {
        handleFirestoreError(err, OperationType.WRITE, 'users/google-registration');
      }
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-blue-950 text-white flex flex-col items-center justify-center p-5">
      <div className="w-full max-w-md bg-slate-900/50 p-8 rounded-3xl border border-slate-800 shadow-2xl">
        <div className="flex flex-col items-center mb-8">
          <div className="w-16 h-16 bg-red-600 rounded-full flex items-center justify-center mb-4 shadow-lg shadow-red-600/30">
            <span className="text-white text-4xl font-bold">R</span>
          </div>
          <h1 className="text-2xl font-bold">redbirr</h1>
          <p className="text-blue-500 text-[10px] font-bold tracking-[0.2em] uppercase mt-1 mb-2">High Secured Digital Wallet</p>
          <div className="flex items-center gap-1.5 text-slate-500 text-[10px] font-medium uppercase tracking-wider">
            <ShieldCheck size={12} className="text-green-500" />
            <span>High Protocol Security</span>
          </div>
          <p className="text-slate-400 text-sm mt-4 text-center">
            Log in or create an account securely using your Google account to get started.
          </p>
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/50 text-red-400 p-3 rounded-xl mb-6 text-sm text-center">
            {error}
          </div>
        )}

        <button
          onClick={handleGoogleAuth}
          disabled={loading}
          className="w-full bg-white hover:bg-slate-100 text-slate-900 font-semibold py-4 rounded-xl transition-colors flex items-center justify-center gap-3 disabled:opacity-50 text-lg shadow-xl shadow-white/5"
        >
          {loading ? (
            'Processing...'
          ) : (
            <>
              <svg className="w-6 h-6" viewBox="0 0 24 24">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
              </svg>
              Continue with Google
            </>
          )}
        </button>
      </div>
    </div>
  );
}
