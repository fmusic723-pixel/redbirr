import React, { useState } from 'react';
import { 
  User, Shield, Key, Lock, Info, TrendingUp, Globe,
  Activity, LayoutGrid, Palette, Settings, ChevronRight, LogOut, ArrowLeft, CheckCircle2, AlertCircle, Share2, Copy, Gift
} from 'lucide-react';
import { auth, db } from '../firebase';
import { doc, updateDoc } from 'firebase/firestore';
import ProfileSettings from './ProfileSettings';
import { translations } from '../translations';

export default function AccountSettings({ user, userData, onAdminClick, onNavigate, theme, toggleTheme, language, setLanguage }: any) {
  const [highSecured, setHighSecured] = useState(false);
  const [currentView, setCurrentView] = useState('main');
  const [upgradeLoading, setUpgradeLoading] = useState(false);

  const t = translations[language as 'en' | 'am'];

  if (currentView === 'profile') {
    return <ProfileSettings user={user} userData={userData} onBack={() => setCurrentView('main')} />;
  }

  const handleToggle2FA = async () => {
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        twoFactorEnabled: !userData?.twoFactorEnabled
      });
    } catch (error) {
      console.error(error);
      alert('Failed to update security settings.');
    }
  };

  if (currentView === 'security') {
    return (
      <div className="pb-6 animate-in fade-in slide-in-from-right-4 duration-300 min-h-screen flex flex-col bg-[#020617] absolute inset-0 z-50">
        <div className="px-5 pt-12 pb-6 bg-[#020617]/90 backdrop-blur-md sticky top-0 z-10 border-b border-slate-800 flex items-center gap-3">
          <button onClick={() => setCurrentView('main')} className="p-2 bg-slate-800 rounded-full hover:bg-slate-700 transition-colors">
            <ArrowLeft size={20} className="text-slate-300" />
          </button>
          <h1 className="text-2xl font-bold text-white">{t.security}</h1>
        </div>
        <div className="p-5 space-y-6">
          <div className="bg-slate-900/50 rounded-2xl border border-slate-800 overflow-hidden">
            <div className="p-4 flex items-center justify-between border-b border-slate-800/50">
              <div className="flex items-center gap-3">
                <Shield size={20} className="text-blue-400" />
                <div>
                  <p className="text-slate-200 font-medium">Two-Step Verification</p>
                  <p className="text-xs text-slate-500">Require PIN for every login</p>
                </div>
              </div>
              <div 
                onClick={handleToggle2FA}
                className={`w-12 h-6 rounded-full p-1 cursor-pointer transition-colors ${userData?.twoFactorEnabled ? 'bg-blue-600' : 'bg-slate-700'}`}
              >
                <div className={`w-4 h-4 rounded-full bg-white transition-transform ${userData?.twoFactorEnabled ? 'translate-x-6' : 'translate-x-0'}`} />
              </div>
            </div>
            <button 
              onClick={() => {
                if (window.confirm('Are you sure you want to reset your PIN? You will be logged out.')) {
                  updateDoc(doc(db, 'users', user.uid), { appPin: null }).then(() => auth.signOut());
                }
              }}
              className="w-full flex items-center gap-3 p-4 hover:bg-slate-800/50 transition-colors text-red-400"
            >
              <Key size={20} />
              <span className="font-medium">{t.resetPin}</span>
            </button>
          </div>
          
          <div className="bg-blue-500/10 border border-blue-500/20 rounded-2xl p-4 flex gap-3">
            <Info size={20} className="text-blue-400 shrink-0" />
            <p className="text-xs text-blue-300 leading-relaxed">
              Two-step verification adds an extra layer of security to your account. When enabled, you'll need to enter your 6-digit PIN every time you sign in.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const handleLevelUpgrade = async () => {
    if (userData?.phoneStatus !== 'linked' || !userData?.nationalId) {
      alert('You must link your phone number and attach a National ID to upgrade your level.');
      return;
    }
    
    const currentLevel = userData?.level || 1;
    if (currentLevel >= 10) {
      alert('You are already at the maximum level (10).');
      return;
    }

    setUpgradeLoading(true);
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        level: currentLevel + 1
      });
      alert(`Congratulations! You have been upgraded to Level ${currentLevel + 1}.`);
    } catch (error) {
      console.error(error);
      alert('Failed to upgrade level.');
    } finally {
      setUpgradeLoading(false);
    }
  };

  if (currentView === 'level') {
    const currentLevel = userData?.level || 1;
    const canUpgrade = userData?.phoneStatus === 'linked' && userData?.nationalId;

    return (
      <div className="pb-6 animate-in fade-in slide-in-from-right-4 duration-300 min-h-screen flex flex-col bg-[#020617] absolute inset-0 z-50">
        <div className="px-5 pt-12 pb-6 bg-[#020617]/90 backdrop-blur-md sticky top-0 z-10 border-b border-slate-800 flex items-center gap-3">
          <button onClick={() => setCurrentView('main')} className="p-2 bg-slate-800 rounded-full hover:bg-slate-700 transition-colors">
            <ArrowLeft size={20} className="text-slate-300" />
          </button>
          <h1 className="text-2xl font-bold text-white">Level Upgrade</h1>
        </div>
        <div className="p-5 flex-1 flex flex-col items-center justify-center text-center pb-20">
          <div className="w-32 h-32 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-5xl font-bold text-white shadow-2xl shadow-blue-500/20 mb-6 border-4 border-slate-800 shrink-0">
            {currentLevel}
          </div>
          <h2 className="text-2xl font-bold text-white mb-2">Current Level</h2>
          <p className="text-slate-400 mb-8 max-w-xs text-sm">Upgrade your level up to Level 10 to unlock higher transaction limits and premium features.</p>

          <div className="w-full max-w-sm bg-slate-900/50 rounded-2xl border border-slate-800 p-5 mb-6 text-left space-y-4">
            <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-2">Requirements</h3>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {userData?.phoneStatus === 'linked' ? <CheckCircle2 size={20} className="text-green-500 shrink-0" /> : <AlertCircle size={20} className="text-yellow-500 shrink-0" />}
                <span className="text-sm text-slate-300">Phone Number Linked</span>
              </div>
              {userData?.phoneStatus !== 'linked' && (
                <button onClick={() => setCurrentView('profile')} className="text-xs text-blue-400 hover:text-blue-300 font-medium bg-blue-500/10 px-3 py-1.5 rounded-lg transition-colors">Link Phone</button>
              )}
            </div>
            <div className="pt-2 border-t border-slate-800">
              <div className="flex justify-between items-center mb-2">
                <div className="flex items-center gap-3">
                  {userData?.nationalId && userData.nationalId.length > 5 ? <CheckCircle2 size={20} className="text-green-500 shrink-0" /> : <AlertCircle size={20} className="text-yellow-500 shrink-0" />}
                  <span className="text-sm text-slate-300">Identity Document Provided</span>
                </div>
              </div>
              <div className="flex gap-2">
                <input 
                  type="text" 
                  placeholder="Link to ID/Passport" 
                  defaultValue={userData?.nationalId || ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    // Debounce update
                    clearTimeout((window as any).idUpdateTimer);
                    (window as any).idUpdateTimer = setTimeout(() => {
                      updateDoc(doc(db, 'users', user.uid), { nationalId: val }).catch(console.error);
                    }, 1000);
                  }}
                  className="w-full bg-slate-800/80 border border-slate-700 rounded-lg px-3 py-2 text-white placeholder-slate-500 text-sm focus:outline-none focus:border-blue-500"
                />
              </div>
              <p className="text-[10px] text-slate-500 mt-2 leading-relaxed">Provide a secure link to your Ethiopian National ID, Passport, or Driver's License for verification. Auto-saves.</p>
            </div>
          </div>

          <button 
            onClick={handleLevelUpgrade}
            disabled={!canUpgrade || currentLevel >= 10 || upgradeLoading}
            className="w-full max-w-sm bg-blue-600 hover:bg-blue-500 text-white font-semibold py-4 rounded-xl transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
          >
            <TrendingUp size={20} />
            {upgradeLoading ? 'Upgrading...' : currentLevel >= 10 ? 'Max Level Reached' : `Upgrade to Level ${currentLevel + 1}`}
          </button>
        </div>
      </div>
    );
  }

  if (currentView === 'refer') {
    return (
      <div className="pb-6 animate-in fade-in slide-in-from-right-4 duration-300 min-h-screen flex flex-col bg-[#020617] absolute inset-0 z-50">
        <div className="px-5 pt-12 pb-6 bg-[#020617]/90 backdrop-blur-md sticky top-0 z-10 border-b border-slate-800 flex items-center gap-3">
          <button onClick={() => setCurrentView('main')} className="p-2 bg-slate-800 rounded-full hover:bg-slate-700 transition-colors">
            <ArrowLeft size={20} className="text-slate-300" />
          </button>
          <h1 className="text-2xl font-bold text-white">Refer & Earn</h1>
        </div>
        <div className="p-5 flex-1 flex flex-col items-center justify-center text-center">
          <div className="w-24 h-24 rounded-3xl bg-red-600/20 flex items-center justify-center mb-6 border border-red-500/30">
            <Gift size={48} className="text-red-500" />
          </div>
          <h2 className="text-2xl font-bold text-white mb-2">Get 0.50 USDT</h2>
          <p className="text-slate-400 mb-8 max-w-xs">Invite your friends to RedBirr and get 0.50 USDT for every friend who joins using your referral code.</p>
          
          <div className="w-full max-w-sm bg-slate-900/50 rounded-2xl border border-slate-800 p-6 mb-8">
            <label className="block text-xs font-medium text-slate-500 uppercase tracking-wider mb-2 text-left">Your Referral Code</label>
            <div className="flex items-center gap-3 bg-slate-800/50 p-4 rounded-xl border border-slate-700">
              <span className="flex-1 text-xl font-mono font-bold text-white tracking-widest">{userData?.username}</span>
              <button 
                onClick={() => {
                  navigator.clipboard.writeText(userData?.username);
                  alert('Referral code copied!');
                }}
                className="p-2 bg-blue-600 rounded-lg text-white hover:bg-blue-500 transition-colors"
              >
                <Copy size={18} />
              </button>
            </div>
          </div>

          <button 
            onClick={() => {
              const text = `Join me on RedBirr! Use my referral code: ${userData?.username} to get started. https://redbirr.app`;
              if (navigator.share) {
                navigator.share({ title: 'RedBirr Referral', text });
              } else {
                navigator.clipboard.writeText(text);
                alert('Referral message copied to clipboard!');
              }
            }}
            className="w-full max-w-sm bg-blue-600 hover:bg-blue-500 text-white font-semibold py-4 rounded-xl transition-colors flex items-center justify-center gap-2"
          >
            <Share2 size={20} />
            Share Referral Link
          </button>
        </div>
      </div>
    );
  }

  const SettingItem = ({ icon: Icon, label, onClick, rightElement, className = "" }: any) => (
    <button onClick={onClick} className={`w-full flex items-center justify-between p-4 hover:bg-slate-800/50 transition-colors border-b border-slate-800/50 last:border-0 ${className}`}>
      <div className="flex items-center gap-3">
        <Icon size={20} className="text-slate-400" />
        <span className="text-slate-200 font-medium">{label}</span>
      </div>
      {rightElement || <ChevronRight size={18} className="text-slate-500" />}
    </button>
  );

  return (
    <div className="pb-6 animate-in fade-in slide-in-from-bottom-4 duration-300">
      <div className="px-5 pt-12 pb-6 bg-[#020617]/90 backdrop-blur-md sticky top-0 z-10 border-b border-slate-800">
        <h1 className="text-2xl font-bold text-white">{t.account}</h1>
      </div>

      <div className="p-5 space-y-6">
        {/* Profile Card */}
        <div className="bg-gradient-to-br from-slate-800 to-slate-900 rounded-2xl p-5 border border-slate-700 flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-blue-600 flex items-center justify-center text-2xl font-bold text-white shadow-lg">
            {userData?.fullName?.charAt(0) || 'U'}
          </div>
          <div className="flex-1">
            <h2 className="text-lg font-bold text-white">{userData?.fullName}</h2>
            <p className="text-sm text-slate-400">{userData?.email}</p>
            <div className="mt-1 inline-block px-2 py-0.5 bg-blue-500/20 text-blue-400 text-xs font-medium rounded-full border border-blue-500/20">
              Level {userData?.level || 1} User
            </div>
          </div>
        </div>

        {/* Settings Group */}
        <div className="bg-slate-900/50 rounded-2xl border border-slate-800 overflow-hidden">
          <div className="px-4 py-3 bg-slate-800/30 border-b border-slate-800 text-xs font-semibold text-slate-400 uppercase tracking-wider">
            {t.language}
          </div>
          <SettingItem 
            icon={Globe} 
            label={t.language} 
            rightElement={<span className="text-xs text-blue-400 font-bold">{language === 'en' ? 'English' : 'አማርኛ'}</span>}
            onClick={() => setLanguage(language === 'en' ? 'am' : 'en')} 
          />
        </div>

        <div className="bg-slate-900/50 rounded-2xl border border-slate-800 overflow-hidden">
          <div className="px-4 py-3 bg-slate-800/30 border-b border-slate-800 text-xs font-semibold text-slate-400 uppercase tracking-wider">
            {t.security}
          </div>
          <SettingItem icon={User} label={t.profile} onClick={() => setCurrentView('profile')} />
          <SettingItem icon={Shield} label={t.security} onClick={() => setCurrentView('security')} />
          <SettingItem icon={Key} label={t.passwordChange} />
          <SettingItem 
            icon={Lock} 
            label={t.highSecuredMode} 
            rightElement={
              <div 
                onClick={(e) => { e.stopPropagation(); setHighSecured(!highSecured); }}
                className={`w-12 h-6 rounded-full p-1 cursor-pointer transition-colors ${highSecured ? 'bg-blue-600' : 'bg-slate-700'}`}
              >
                <div className={`w-4 h-4 rounded-full bg-white transition-transform ${highSecured ? 'translate-x-6' : 'translate-x-0'}`} />
              </div>
            }
            onClick={() => setHighSecured(!highSecured)}
          />
          <SettingItem icon={Info} label={t.about} />
        </div>

        {/* More Group */}
        <div className="bg-slate-900/50 rounded-2xl border border-slate-800 overflow-hidden">
          <div className="px-4 py-3 bg-slate-800/30 border-b border-slate-800 text-xs font-semibold text-slate-400 uppercase tracking-wider">
            {t.viewAll}
          </div>
          <SettingItem icon={Gift} label={t.referEarn} onClick={() => setCurrentView('refer')} />
          <SettingItem icon={TrendingUp} label={t.levelUpgrade} onClick={() => setCurrentView('level')} />
          <SettingItem icon={Activity} label={t.history} onClick={() => onNavigate('history')} />
          <SettingItem icon={LayoutGrid} label={t.miniApps} onClick={() => onNavigate('home')} />
          <SettingItem 
            icon={Palette} 
            label={t.theme} 
            rightElement={<span className="text-xs text-slate-500 uppercase">{theme}</span>}
            onClick={toggleTheme} 
          />
        </div>

        {/* Admin Group */}
        {userData?.role === 'admin' && (
          <div className="bg-slate-900/50 rounded-2xl border border-slate-800 overflow-hidden border-l-4 border-l-red-500">
            <div className="px-4 py-3 bg-slate-800/30 border-b border-slate-800 text-xs font-semibold text-red-400 uppercase tracking-wider">
              Administration
            </div>
            <SettingItem icon={Settings} label={t.adminSettings} onClick={onAdminClick} />
          </div>
        )}

        {/* Logout */}
        <button 
          onClick={() => auth.signOut()}
          className="w-full flex items-center justify-center gap-2 p-4 rounded-2xl bg-red-500/10 text-red-500 font-semibold hover:bg-red-500/20 transition-colors border border-red-500/20 mt-4"
        >
          <LogOut size={20} />
          {t.signOut}
        </button>
      </div>
    </div>
  );
}
