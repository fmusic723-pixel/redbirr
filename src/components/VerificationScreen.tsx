import React, { useState } from 'react';
import { doc, updateDoc, collection, query, where, getDocs, runTransaction, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { ShieldCheck, Upload, AlertCircle } from 'lucide-react';
import { handleFirestoreError, OperationType } from '../lib/firestore-errors';

export default function VerificationScreen({ user, userData, onComplete }: any) {
  const [documentType, setDocumentType] = useState('national_id');
  const [fullName, setFullName] = useState(userData?.fullName || '');
  const [idNumber, setIdNumber] = useState('');
  const [idPhotoUrl, setIdPhotoUrl] = useState('');
  const [faceScanUrl, setFaceScanUrl] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName || !idNumber || !idPhotoUrl || !faceScanUrl) {
      setError('Please fill in all fields and provide document links.');
      return;
    }
    setLoading(true);
    try {
      let referrerId = null;
      if (referralCode && !userData.referredBy) {
        const q = query(collection(db, 'public_profiles'), where('username', '==', referralCode));
        const querySnapshot = await getDocs(q);
        if (!querySnapshot.empty) {
          const referrerDoc = querySnapshot.docs[0];
          referrerId = referrerDoc.id;
          
          await runTransaction(db, async (transaction) => {
            const referrerUserRef = doc(db, 'users', referrerId);
            const userSnap = await transaction.get(referrerUserRef);
            if (userSnap.exists()) {
              transaction.update(referrerUserRef, { balance: (userSnap.data().balance || 0) + 0.50 });
              
              const txRef = doc(collection(db, 'transactions'));
              transaction.set(txRef, {
                id: txRef.id,
                userId: referrerId,
                amount: 0.50,
                type: 'deposit',
                status: 'approved',
                description: `Referral bonus for inviting ${userData.username}`,
                createdAt: serverTimestamp()
              });
            }
          });
        }
      }

      await updateDoc(doc(db, 'users', user.uid), {
        fullName,
        documentType,
        nationalId: idNumber,
        idPhotoUrl,
        faceScanUrl,
        referredBy: referrerId || userData?.referredBy || null,
        status: 'pending' // Send to admin for approval
      });
      onComplete(); // Triggers a reload in App.tsx or just lets it pass
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
      setError('An error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (userData?.status === 'pending') {
    return (
      <div className="min-h-screen bg-[#020617] text-white flex flex-col items-center justify-center p-6 text-center">
        <div className="w-20 h-20 bg-yellow-500/20 rounded-full flex items-center justify-center mb-6">
          <AlertCircle size={40} className="text-yellow-500 animate-pulse" />
        </div>
        <h1 className="text-2xl font-bold mb-3">Verification Under Review</h1>
        <p className="text-slate-400 max-w-sm mb-6 leading-relaxed">
          Your documents have been submitted and are currently under review by our administrators. This process typically takes up to 24 hours (working days), but can be approved in as little as 1 minute during active hours.
        </p>
        <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl max-w-sm w-full text-left">
          <div className="flex justify-between items-center mb-2">
            <span className="text-sm text-slate-400">Account Name</span>
            <span className="text-sm font-medium">{userData.fullName}</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-sm text-slate-400">Status</span>
            <span className="text-sm font-medium text-yellow-500 border border-yellow-500/30 bg-yellow-500/10 px-2 py-0.5 rounded-md">Pending Review</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#020617] text-white flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 p-6 rounded-3xl shadow-2xl">
        <div className="flex flex-col items-center mb-6">
          <div className="w-16 h-16 bg-blue-600/20 rounded-full flex items-center justify-center mb-4">
            <ShieldCheck size={32} className="text-blue-500" />
          </div>
          <h1 className="text-xl font-bold">Identity Verification</h1>
          <p className="text-slate-400 text-sm mt-2 text-center">
            To ensure the highest level of security, Ethiopian law requires identity verification before you can use redbirr.
          </p>
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-sm p-3 rounded-xl mb-4">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Document Type</label>
            <select 
              value={documentType}
              onChange={(e) => setDocumentType(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-blue-500 appearance-none"
            >
              <option value="national_id">National ID</option>
              <option value="passport">Passport</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Real Full Name</label>
            <input 
              type="text" 
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-blue-500"
              placeholder="As per your ID"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">National ID / Passport Number</label>
            <input 
              type="text" 
              required
              value={idNumber}
              onChange={(e) => setIdNumber(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-blue-500"
              placeholder="Your ID Number"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">ID Document Photo (Link)</label>
            <div className="relative">
              <Upload size={18} className="absolute left-3 top-3.5 text-slate-500" />
              <input 
                type="url" 
                required
                value={idPhotoUrl}
                onChange={(e) => setIdPhotoUrl(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-10 pr-4 py-3 text-white focus:outline-none focus:border-blue-500"
                placeholder="https://link-to-id-photo.com"
              />
            </div>
            <p className="text-[10px] text-slate-500 mt-1">Provide a secure link to a clear photo of your ID.</p>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Face Scan / Selfie (Link)</label>
            <div className="relative">
              <Upload size={18} className="absolute left-3 top-3.5 text-slate-500" />
              <input 
                type="url" 
                required
                value={faceScanUrl}
                onChange={(e) => setFaceScanUrl(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-10 pr-4 py-3 text-white focus:outline-none focus:border-blue-500"
                placeholder="https://link-to-selfie.com"
              />
            </div>
            <p className="text-[10px] text-slate-500 mt-1">Provide a secure link to a selfie holding your ID.</p>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Referral Code (Optional)</label>
            <input 
              type="text" 
              value={referralCode}
              onChange={(e) => setReferralCode(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-blue-500"
              placeholder="Referrer's username"
            />
          </div>

          <button 
            type="submit" 
            disabled={loading}
            className="w-full mt-4 bg-blue-600 hover:bg-blue-500 text-white font-bold py-3.5 rounded-xl transition-colors disabled:opacity-50"
          >
            {loading ? 'Submitting...' : 'Submit Documents'}
          </button>
        </form>
      </div>
    </div>
  );
}
