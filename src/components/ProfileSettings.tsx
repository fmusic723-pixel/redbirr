import React, { useState } from 'react';
import { ArrowLeft, Save, User, Link as LinkIcon, Phone, Hash, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';

export default function ProfileSettings({ user, userData, onBack }: any) {
  const [fullName, setFullName] = useState(userData?.fullName || '');
  const [nationalId, setNationalId] = useState(userData?.nationalId || '');
  const [idType, setIdType] = useState(userData?.idType || 'National ID');
  const [fanNumber, setFanNumber] = useState(userData?.fanNumber || '');
  const [phone, setPhone] = useState(userData?.phone || '');
  const [verificationCode, setVerificationCode] = useState('');
  const [loading, setLoading] = useState(false);

  const isPhoneLinked = userData?.phoneStatus === 'linked';
  const isPhonePending = userData?.phoneStatus === 'pending';
  const isVerified = userData?.status === 'approved';

  const handleSave = async () => {
    setLoading(true);
    try {
      const updates: any = {
        fullName,
        nationalId,
        idType,
        fanNumber,
      };

      if (phone !== userData?.phone && !isPhoneLinked) {
        updates.phone = phone;
        updates.phoneStatus = 'pending';
      }

      await updateDoc(doc(db, 'users', user.uid), updates);
      alert('Profile updated successfully! If you added a phone number, it is pending admin approval.');
    } catch (error: any) {
      console.error(error);
      alert(error.message || 'Failed to update profile');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyCode = async () => {
    if (!verificationCode) return;
    if (userData?.phoneVerificationCode === verificationCode) {
      try {
        await updateDoc(doc(db, 'users', user.uid), { phoneStatus: 'linked', phoneVerificationCode: null });
        alert("Phone verified and linked successfully!");
      } catch (err: any) {
        alert("Failed to link phone.");
      }
    } else {
      alert("Invalid verification code. Please try again.");
    }
  };

  const handleRequestUpgrade = async () => {
    try {
      await updateDoc(doc(db, 'users', user.uid), { upgradeStatus: 'pending' });
      alert("Upgrade request sent to admin!");
    } catch (err: any) {
      alert("Failed to request upgrade.");
    }
  };

  return (
    <div className="pb-6 animate-in fade-in slide-in-from-right-4 duration-300 min-h-screen flex flex-col bg-[#020617] absolute inset-0 z-50">
      <div className="px-5 pt-12 pb-6 bg-[#020617]/90 backdrop-blur-md sticky top-0 z-10 border-b border-slate-800 flex items-center gap-3">
        <button onClick={onBack} className="p-2 bg-slate-800 rounded-full hover:bg-slate-700 transition-colors">
          <ArrowLeft size={20} className="text-slate-300" />
        </button>
        <h1 className="text-2xl font-bold text-white">Profile</h1>
      </div>

      <div className="p-5 space-y-6 flex-1">
        {/* App ID Card */}
        <div className="bg-gradient-to-r from-blue-600 to-blue-800 rounded-2xl p-5 shadow-lg border border-blue-500/30 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full blur-2xl -mr-10 -mt-10"></div>
          <div className="relative z-10 flex items-center justify-between">
            <div>
              <p className="text-blue-200 text-xs font-medium mb-1 uppercase tracking-wider">Your App ID</p>
              <div className="flex items-center gap-2">
                <span className="text-3xl font-bold text-white tracking-tight">@{userData?.username}</span>
              </div>
            </div>
            <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center backdrop-blur-sm">
              <User size={24} className="text-white" />
            </div>
          </div>
          <p className="text-blue-200 text-[10px] mt-3">1 ID = 1 User. Use this ID to receive money or contact support.</p>
        </div>

        <div className="bg-slate-900/50 rounded-2xl border border-slate-800 p-5 space-y-5">
          <div className="flex items-center justify-between p-3 bg-slate-800/20 rounded-xl border border-slate-800">
             <div className="flex items-center gap-3">
               <ShieldAlert size={20} className={userData?.status === 'approved' ? 'text-green-500' : 'text-yellow-500'} />
               <div>
                  <p className="text-xs text-slate-400 font-medium">Verification Status</p>
                  <p className={`text-sm font-bold capitalize ${userData?.status === 'approved' ? 'text-green-500' : 'text-yellow-500'}`}>
                    {userData?.status || 'Unverified'}
                    {userData?.status === 'approved' ? ' (Fully Verified)' : ' (Under Review)'}
                  </p>
               </div>
             </div>
             {userData?.status === 'pending' && (
               <span className="text-[10px] text-slate-500">24h Review</span>
             )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1 ml-1">Full Name</label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                <User size={18} className="text-slate-500" />
              </div>
              <input 
                type="text" 
                value={fullName} 
                onChange={e => setFullName(e.target.value)} 
                className="w-full bg-slate-800/50 border border-slate-700 rounded-xl pl-11 pr-4 py-3 text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-colors" 
                placeholder="Your Full Name" 
              />
            </div>
          </div>
          
          <div className="pt-2 border-t border-slate-800">
            <label className="block text-xs font-medium text-slate-400 mb-1 ml-1">Phone Number</label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                <Phone size={18} className={isPhoneLinked ? "text-green-500" : "text-slate-500"} />
              </div>
              <input 
                type="tel" 
                value={phone} 
                onChange={e => setPhone(e.target.value)} 
                disabled={isPhoneLinked || isPhonePending}
                className="w-full bg-slate-800/50 border border-slate-700 rounded-xl pl-11 pr-4 py-3 text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-colors disabled:opacity-70" 
                placeholder="09..." 
              />
              {isPhoneLinked && <CheckCircle2 size={18} className="absolute right-4 top-3.5 text-green-500" />}
              {isPhonePending && <ShieldAlert size={18} className="absolute right-4 top-3.5 text-yellow-500" />}
            </div>
            {isPhonePending && (
              <div className="mt-3 p-3 bg-yellow-500/10 border border-yellow-500/20 rounded-xl">
                <p className="text-xs text-yellow-500 mb-2">Phone linking is pending. Enter the verification code sent by the admin.</p>
                <div className="flex gap-2">
                  <input 
                    type="text" 
                    value={verificationCode} 
                    onChange={e => setVerificationCode(e.target.value)} 
                    className="flex-1 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-yellow-500" 
                    placeholder="Enter Code" 
                  />
                  <button onClick={handleVerifyCode} className="px-4 bg-yellow-500 text-black font-bold rounded-lg hover:bg-yellow-400 transition-colors">Verify</button>
                </div>
              </div>
            )}
            {!isPhoneLinked && !isPhonePending && (
              <p className="text-[10px] text-red-400 mt-2 ml-1">Phone link required for transactions.</p>
            )}
          </div>

          <div className="pt-2 border-t border-slate-800">
            <label className="block text-xs font-medium text-slate-400 mb-1 ml-1">Identity Verification Document</label>
            <div className="grid grid-cols-2 gap-3 mb-3">
               <button 
                 onClick={() => setIdType('National ID')}
                 className={`py-2 rounded-lg text-xs font-bold border transition-colors ${idType === 'National ID' ? 'bg-blue-600 border-blue-500 text-white' : 'bg-slate-800 border-slate-700 text-slate-400'}`}
               >
                 National ID
               </button>
               <button 
                 onClick={() => setIdType('Passport')}
                 className={`py-2 rounded-lg text-xs font-bold border transition-colors ${idType === 'Passport' ? 'bg-blue-600 border-blue-500 text-white' : 'bg-slate-800 border-slate-700 text-slate-400'}`}
               >
                 Passport
               </button>
            </div>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                <LinkIcon size={18} className="text-slate-500" />
              </div>
              <input 
                type="url" 
                value={nationalId} 
                onChange={e => setNationalId(e.target.value)} 
                className="w-full bg-slate-800/50 border border-slate-700 rounded-xl pl-11 pr-4 py-3 text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-colors" 
                placeholder={`Link to your ${idType}...`} 
              />
            </div>
            <p className="text-[10px] text-slate-500 mt-2 ml-1">Provide a secure link to your {idType} for verification.</p>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1 ml-1">FAN Number</label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                <Hash size={18} className="text-slate-500" />
              </div>
              <input 
                type="text" 
                value={fanNumber} 
                onChange={e => setFanNumber(e.target.value)} 
                className="w-full bg-slate-800/50 border border-slate-700 rounded-xl pl-11 pr-4 py-3 text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-colors" 
                placeholder="Enter FAN Number" 
              />
            </div>
          </div>
        </div>

        {userData?.role !== 'admin' && userData?.role !== 'merchant' && (
          <div className="bg-slate-900 border border-purple-500/30 rounded-2xl p-5 mb-5 space-y-3">
             <div className="flex items-center gap-2 text-purple-400">
               <ShieldAlert size={20} />
               <h3 className="font-bold text-white">Merchant Account</h3>
             </div>
             <p className="text-sm text-slate-400">Upgrade to a Merchant account to access exclusive features, lower fees, and merchant API access.</p>
             <button 
               onClick={handleRequestUpgrade}
               disabled={userData?.upgradeStatus === 'pending'}
               className="w-full bg-purple-600 hover:bg-purple-500 text-white font-bold py-3 rounded-xl disabled:opacity-50 disabled:hover:bg-purple-600 transition-colors"
             >
               {userData?.upgradeStatus === 'pending' ? 'Upgrade Request Pending...' : 'Request Merchant Upgrade'}
             </button>
          </div>
        )}

        <button 
          onClick={handleSave}
          disabled={loading}
          className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold py-3.5 rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Save size={20} />
          {loading ? 'Saving...' : 'Save Changes'}
        </button>
      </div>
    </div>
  );
}
