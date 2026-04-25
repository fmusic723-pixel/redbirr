import React, { useState, useEffect } from 'react';
import { auth, db } from './firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, onSnapshot, collection, query, addDoc, serverTimestamp, where, orderBy, limit, updateDoc } from 'firebase/firestore';
import Auth from './components/Auth';
import AdminPanel from './components/AdminPanel';
import SupportChat from './components/SupportChat';
import AccountSettings from './components/AccountSettings';
import VirtualCard from './components/VirtualCard';
import P2PMarket from './components/P2PMarket';
import AdminAuth from './components/AdminAuth';
import ServiceModal from './components/ServiceModal';
import ComingSoonModal from './components/ComingSoonModal';
import NotificationsModal from './components/NotificationsModal';
import QRModal from './components/QRModal';
import ReceiptModal from './components/ReceiptModal';
import PinCode from './components/PinCode';
import VerificationScreen from './components/VerificationScreen';
import { Language, translations } from './translations';
import { handleFirestoreError, OperationType } from './lib/firestore-errors';
import {
  Eye, EyeOff, Bell, User, Send, Smartphone, Store, FileText,
  ArrowDownToLine, ArrowUpFromLine, Landmark, Globe, Car,
  Ticket, Home, History, QrCode, HelpCircle, Search,
  ChevronRight, ShieldCheck, CreditCard, LogOut, ArrowLeft,
  Plane, Zap, Droplet, PlusCircle, ShoppingBag, LayoutGrid, Hand, ArrowRightLeft,
  Megaphone, TrendingUp
} from 'lucide-react';

export default function App() {
  const [user, setUser] = useState<any>(null);
  const [userData, setUserData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showBalance, setShowBalance] = useState(false);
  const [showSupport, setShowSupport] = useState(false);
  const [miniApps, setMiniApps] = useState<any[]>([]);
  const [showMiniAppModal, setShowMiniAppModal] = useState(false);
  const [newMiniAppName, setNewMiniAppName] = useState('');
  const [newMiniAppUrl, setNewMiniAppUrl] = useState('');
  const [newMiniAppIconUrl, setNewMiniAppIconUrl] = useState('');
  const [currentTab, setCurrentTab] = useState<'home' | 'history' | 'account' | 'virtualcard' | 'p2p'>('home');
  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const [adminAuthenticated, setAdminAuthenticated] = useState(false);
  const [activeService, setActiveService] = useState<'send' | 'merchant' | 'airtime' | 'withdraw' | 'deposit' | null>(null);
  const [scannedRecipient, setScannedRecipient] = useState('');
  const [comingSoonTitle, setComingSoonTitle] = useState<string | null>(null);
  const [showAllServices, setShowAllServices] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [transactions, setTransactions] = useState<any[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showQRModal, setShowQRModal] = useState(false);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [selectedTx, setSelectedTx] = useState<any>(null);
  const [isPinAuthenticated, setIsPinAuthenticated] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeMiniApp, setActiveMiniApp] = useState<{ name: string, url: string } | null>(null);
  const [language, setLanguage] = useState<Language>('en');

  const t = translations[language];

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      if (!currentUser) {
        setUserData(null);
        setIsPinAuthenticated(false);
        setLoading(false);
      }
    });
    return () => unsubscribeAuth();
  }, []);

  useEffect(() => {
    if (user) {
      const unsubDoc = onSnapshot(doc(db, 'users', user.uid), (docSnap) => {
        if (docSnap.exists()) {
          setUserData(docSnap.data());
        }
        setLoading(false);
      }, (error) => {
        handleFirestoreError(error, OperationType.GET, `users/${user.uid}`);
        setLoading(false);
      });

      const qApps = query(collection(db, 'miniApps'));
      const unsubApps = onSnapshot(qApps, (snapshot) => {
        const apps = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as any));
        setMiniApps(apps.filter(app => app.status === 'approved'));
      }, (error) => {
        handleFirestoreError(error, OperationType.LIST, 'miniApps');
      });

      const qTx = query(
        collection(db, 'transactions'),
        where('userId', '==', user.uid),
        orderBy('createdAt', 'desc'),
        limit(50)
      );
      const unsubTx = onSnapshot(qTx, (snapshot) => {
        setTransactions(snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id })));
      }, (error) => {
        handleFirestoreError(error, OperationType.LIST, 'transactions');
      });

      const qNotif = query(
        collection(db, 'notifications'),
        where('userId', '==', user.uid),
        orderBy('createdAt', 'desc'),
        limit(20)
      );
      const unsubNotif = onSnapshot(qNotif, (snapshot) => {
        const notifs = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id }));
        setUnreadNotifications(notifs.filter((n: any) => !n.read).length);
      }, (error) => {
        handleFirestoreError(error, OperationType.LIST, 'notifications');
      });

      return () => {
        unsubDoc();
        unsubApps();
        unsubTx();
        unsubNotif();
      };
    }
  }, [user]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#020617] flex flex-col items-center justify-center text-white p-6 text-center">
        <div className="w-16 h-16 bg-red-600 rounded-full flex items-center justify-center mb-4 shadow-lg shadow-red-600/30 animate-pulse">
          <span className="text-white text-4xl font-bold">R</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Auth onLogin={() => {}} />;
  }

  if (!isPinAuthenticated) {
    return <PinCode user={user} userData={userData} onAuthenticated={() => setIsPinAuthenticated(true)} language={language} />;
  }

  if (showAdminPanel && userData?.role === 'admin') {
    if (!adminAuthenticated) {
      return <AdminAuth userData={userData} onAuthenticated={() => setAdminAuthenticated(true)} onBack={() => setShowAdminPanel(false)} />;
    }
    return <AdminPanel onLogout={() => { setUser(null); setAdminAuthenticated(false); }} onBack={() => setShowAdminPanel(false)} />;
  }

  if (userData?.status === 'unverified' || userData?.status === 'pending') {
    return <VerificationScreen user={user} userData={userData} onComplete={() => {}} />;
  }

  if (userData?.status === 'rejected' || userData?.status === 'banned') {
    return (
      <div className="min-h-screen bg-[#020617] text-white flex flex-col items-center justify-center p-5 text-center">
        <ShieldCheck size={48} className="text-red-500 mb-4" />
        <h1 className="text-2xl font-bold mb-2">Account {userData.status === 'banned' ? 'Banned' : 'Rejected'}</h1>
        <p className="text-slate-400 mb-8">Your account has been {userData.status === 'banned' ? 'banned' : 'rejected'} by the administrator.</p>
        <button onClick={() => auth.signOut()} className="px-6 py-2 bg-slate-800 rounded-full hover:bg-slate-700 transition-colors">
          Sign Out
        </button>
      </div>
    );
  }

  const quickActions = [
    { id: 'send', icon: Send, label: t.send, color: 'bg-blue-600' },
    { id: 'airtime', icon: Smartphone, label: t.airtime, color: 'bg-blue-600' },
    { id: 'merchant', icon: Store, label: t.merchant, color: 'bg-blue-600' },
    { id: 'withdraw', icon: ArrowDownToLine, label: t.withdraw, color: 'bg-blue-600' },
  ];

  const services = [
    { id: 'withdraw', icon: ArrowDownToLine, label: t.withdraw },
    { id: 'deposit', icon: ArrowUpFromLine, label: t.deposit },
    { id: 'p2p', icon: ArrowRightLeft, label: 'P2P Market', special: true },
    { id: 'airtime', icon: Smartphone, label: 'Ethiotelecom' },
    { id: 'airtime', icon: Smartphone, label: 'Safaricom' },
    { id: 'tickets', icon: Plane, label: 'Airplane Tickets', comingSoon: true },
    { id: 'electric', icon: Zap, label: 'Electric Bill', comingSoon: true },
    { id: 'water', icon: Droplet, label: 'Water Bill', comingSoon: true },
    { id: 'tax', icon: FileText, label: 'Tax Payment', comingSoon: true },
  ];

  const displayedServices = showAllServices ? services : services.slice(0, 4);

  const handleServiceClick = (service: any) => {
    if (service.comingSoon) {
      setComingSoonTitle(service.label);
    } else if (service.id === 'p2p') {
      setCurrentTab('p2p');
    } else {
      setActiveService(service.id);
    }
  };

  const handleSubmitMiniApp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    
    try {
      await addDoc(collection(db, 'miniApps'), {
        id: Date.now().toString(),
        name: newMiniAppName,
        url: newMiniAppUrl,
        iconUrl: newMiniAppIconUrl,
        status: 'pending',
        userId: user.uid,
        createdAt: serverTimestamp()
      });
      setShowMiniAppModal(false);
      setNewMiniAppName('');
      setNewMiniAppUrl('');
      setNewMiniAppIconUrl('');
      alert('Mini app submitted successfully! Waiting for admin approval.');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'miniApps');
    }
  };

  return (
    <div className={`min-h-screen ${theme === 'light' ? 'bg-slate-100' : 'bg-[#020617]'} text-white font-sans pb-24 selection:bg-blue-500/30`}>
      {/* Dynamic Theme Styles */}
      <style>{`
        ${theme === 'light' ? `
          .bg-\\[\\#020617\\] { background-color: #f1f5f9 !important; }
          .bg-slate-900 { background-color: #ffffff !important; }
          .bg-slate-800 { background-color: #e2e8f0 !important; }
          .text-white { color: #0f172a !important; }
          .text-slate-400 { color: #64748b !important; }
          .text-slate-300 { color: #475569 !important; }
          .border-slate-800 { border-color: #cbd5e1 !important; }
        ` : ''}
        
        @keyframes scroll-marquee {
          0% { transform: translateX(100%); }
          100% { transform: translateX(-100%); }
        }
        .animate-marquee {
          animation: scroll-marquee 20s linear infinite;
        }
      `}</style>
      
      {currentTab === 'home' && (
        <>
      {/* Header */}
      <header className="px-5 pt-12 pb-4 flex justify-between items-center sticky top-0 bg-[#020617]/90 backdrop-blur-md z-10">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-full bg-red-600 flex items-center justify-center font-bold text-2xl text-white shadow-lg shadow-red-600/30">
            R
          </div>
          <div>
            <h1 className="text-sm text-slate-400">Good Morning,</h1>
            <h2 className="text-lg font-semibold">{userData?.fullName || 'User'}</h2>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={() => setShowNotifications(true)} className="relative p-2 rounded-full bg-slate-800/50 hover:bg-slate-800 transition-colors text-slate-400">
            <Bell size={20} />
            {unreadNotifications > 0 && (
              <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-[#020617]"></span>
            )}
          </button>
          <div className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center font-bold text-sm uppercase text-slate-300">
            {userData?.fullName?.charAt(0) || 'U'}
          </div>
          <button onClick={() => auth.signOut()} className="relative p-2 rounded-full bg-slate-800/50 hover:bg-slate-800 transition-colors text-slate-400">
            <LogOut size={20} />
          </button>
        </div>
      </header>

      <main className="px-5 space-y-6">
        {/* Ads and Marquee Panel */}
        <div className="space-y-2 mb-2">
          {/* Small Red Ads Panel */}
          <div className="bg-gradient-to-r from-red-600 to-red-800 rounded-xl p-3 flex items-center justify-between text-white shadow-lg shadow-red-600/20">
            <div className="flex items-center gap-2">
              <Megaphone size={16} className="text-red-200 shrink-0" />
              <span className="text-[11px] font-bold uppercase tracking-wide">Special Offer: Earn 0.50 USDT on Referral!</span>
            </div>
            <button onClick={() => setCurrentTab('account')} className="text-[10px] bg-white/20 hover:bg-white/30 px-3 py-1.5 rounded-lg font-medium transition-colors shrink-0">
              Invite
            </button>
          </div>

          {/* Real-time Crypto Ticker */}
          <div className="bg-slate-900/80 rounded-xl p-2 border border-slate-800 flex overflow-hidden relative text-[11px] font-mono">
            <div className="absolute left-0 top-0 bottom-0 w-8 bg-gradient-to-r from-slate-900 to-transparent z-10"></div>
            <div className="absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-slate-900 to-transparent z-10"></div>
            <div className="flex whitespace-nowrap animate-marquee items-center gap-8 text-slate-400 font-medium">
              <span className="flex items-center gap-1.5"><span className="text-slate-300">BTC</span> <span className="text-green-400">$64,230.50</span> <TrendingUp size={12} className="text-green-400" /></span>
              <span className="flex items-center gap-1.5"><span className="text-slate-300">ETH</span> <span className="text-green-400">$3,450.20</span> <TrendingUp size={12} className="text-green-400" /></span>
              <span className="flex items-center gap-1.5"><span className="text-slate-300">USDT</span> <span className="text-slate-400">$1.00</span></span>
              <span className="flex items-center gap-1.5"><span className="text-slate-300">SOL</span> <span className="text-red-400">$142.10</span></span>
              <span className="flex items-center gap-1.5"><span className="text-slate-300">BNB</span> <span className="text-green-400">$590.80</span> <TrendingUp size={12} className="text-green-400" /></span>
            </div>
          </div>
        </div>

        {/* Balance Card */}
        <div className="bg-gradient-to-br from-blue-900 to-slate-900 rounded-2xl p-6 shadow-lg border border-slate-800 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/10 rounded-full blur-2xl -mr-10 -mt-10"></div>
          <div className="relative z-10">
            <div className="flex justify-between items-center mb-2">
              <span className="text-slate-300 text-sm font-medium">{t.balance}</span>
              <button onClick={() => setShowBalance(!showBalance)} className="text-slate-400 hover:text-white transition-colors">
                {showBalance ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            <div className="flex flex-col gap-1">
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-bold tracking-tight min-w-[140px]">
                  {showBalance ? (userData?.balance || 0).toFixed(2) : '••••••••'}
                </span>
                <span className="text-lg text-slate-400 font-medium">USDT</span>
                {showBalance && (
                  <span className="text-xs text-slate-500 font-medium ml-2">
                    ≈ {((userData?.balance || 0) * 10000).toLocaleString()} RGC
                  </span>
                )}
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-xl font-bold tracking-tight text-red-500">
                  {showBalance ? (userData?.rgcBalance || 0).toFixed(0) : '••••••••'}
                </span>
                <span className="text-sm text-red-400/80 font-medium">RGC (Red Gold Coin)</span>
              </div>
            </div>
            <div className="mt-6 flex justify-between items-center">
              <div className="flex items-center gap-2 text-sm text-blue-400 font-medium">
                <ShieldCheck size={16} />
                <span>Protected by {t.appName} Security</span>
              </div>
              <button 
                onClick={() => {
                  const action = prompt('Enter "buy" to use USDT to buy RGC, or "sell" to sell RGC for USDT:');
                  if (!action) return;
                  if (action.toLowerCase() === 'buy') {
                    const amount = prompt('How much USDT to convert into RGC? (Rate: 1 USDT = 10,000 RGC)');
                    if (!amount || isNaN(parseFloat(amount))) return;
                    const usdt = parseFloat(amount);
                    if ((userData?.balance || 0) < usdt) return alert('Insufficient USDT balance');
                    updateDoc(doc(db, 'users', user.uid), {
                      balance: (userData?.balance || 0) - usdt,
                      rgcBalance: (userData?.rgcBalance || 0) + (usdt * 10000)
                    });
                    alert('Purchased ' + (usdt * 10000) + ' RGC successfully!');
                  } else if (action.toLowerCase() === 'sell') {
                    const amount = prompt('How much RGC to sell for USDT? (Rate: 10,000 RGC = 1 USDT)');
                    if (!amount || isNaN(parseFloat(amount))) return;
                    const rgc = parseFloat(amount);
                    if ((userData?.rgcBalance || 0) < rgc) return alert('Insufficient RGC balance');
                    updateDoc(doc(db, 'users', user.uid), {
                      balance: (userData?.balance || 0) + (rgc / 10000),
                      rgcBalance: (userData?.rgcBalance || 0) - rgc
                    });
                    alert('Sold ' + rgc + ' RGC correctly!');
                  }
                }}
                className="text-xs bg-red-600 hover:bg-red-500 text-white px-3 py-1.5 rounded-lg transition-colors font-bold"
              >
                Buy RGC
              </button>
            </div>
          </div>
        </div>

        {/* Quick Actions */}
        <div>
          <h3 className="text-lg font-semibold mb-4 text-slate-100">{t.send}</h3>
          <div className="grid grid-cols-4 gap-4">
            {quickActions.map((action, idx) => (
              <button key={idx} onClick={() => setActiveService(action.id as any)} className="flex flex-col items-center gap-2 group">
                <div className={`w-14 h-14 rounded-2xl ${action.color} flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform`}>
                  <action.icon size={24} className="text-white" />
                </div>
                <span className="text-xs text-center text-slate-300 font-medium leading-tight">{action.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* All Services */}
        <div>
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-semibold text-slate-100">{t.viewAll}</h3>
            <button onClick={() => setShowAllServices(!showAllServices)} className="text-sm text-blue-400 flex items-center hover:text-blue-300 transition-colors">
              {showAllServices ? 'Show Less' : t.viewAll} <ChevronRight size={16} className={`transform transition-transform ${showAllServices ? 'rotate-90' : ''}`} />
            </button>
          </div>
          <div className="grid grid-cols-4 gap-y-6 gap-x-4 bg-slate-900/50 rounded-2xl p-4 border border-slate-800/50">
            {displayedServices.map((service, idx) => (
              <button key={idx} onClick={() => handleServiceClick(service)} className="flex flex-col items-center gap-2 group">
                <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center group-hover:bg-slate-700 transition-colors">
                  <service.icon size={20} className="text-blue-400" />
                </div>
                <span className="text-[11px] text-center text-slate-400 font-medium leading-tight">{service.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* My Virtual Card Section */}
        <div className="mt-8">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-semibold text-slate-100">{t.virtualCard}</h3>
            <button onClick={() => setCurrentTab('virtualcard')} className="text-sm text-blue-400 flex items-center hover:text-blue-300 transition-colors">
              Manage <ChevronRight size={16} />
            </button>
          </div>
          <div 
            onClick={() => setCurrentTab('virtualcard')}
            className="cursor-pointer group relative overflow-hidden h-40 rounded-3xl bg-gradient-to-br from-[#0f172a] to-[#1e293b] border border-slate-800 p-6 flex flex-col justify-between transition-all hover:border-blue-500/50 hover:shadow-2xl hover:shadow-blue-500/10 active:scale-[0.98]"
          >
             <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/10 rounded-full blur-2xl -mr-10 -mt-10 group-hover:bg-blue-500/20 transition-all"></div>
             
             <div className="flex justify-between items-start">
               <div className="flex items-center gap-3">
                 <div className="w-10 h-10 rounded-xl bg-blue-500/20 flex items-center justify-center border border-blue-500/20">
                   <CreditCard className="text-blue-400" size={20} />
                 </div>
                 <span className="text-xs font-bold text-white/50 tracking-[0.2em] uppercase">Red Line Card</span>
               </div>
               <div className="text-white font-bold italic tracking-tighter opacity-40">Visa / Mastercard</div>
             </div>

             <div className="space-y-4">
               <div className="flex items-center gap-2">
                 <div className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse"></div>
                 <span className="text-xs font-medium text-slate-400 uppercase tracking-widest">Active Virtual Account</span>
               </div>
               <div className="flex justify-between items-end">
                 <div>
                   <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mb-0.5">Card Number</p>
                   <p className="text-lg font-mono text-white/90 tracking-[0.2em]">**** **** **** 8842</p>
                 </div>
                 <div className="px-3 py-1 bg-white/5 rounded-lg border border-white/10 text-[10px] font-bold text-white/70">VIEW DETAILS</div>
               </div>
             </div>
          </div>
        </div>

        {/* Mini Apps */}
        <div className="mt-8">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-semibold text-slate-100">{t.miniApps}</h3>
            {userData?.role === 'admin' && (
              <button onClick={() => setShowMiniAppModal(true)} className="text-sm text-blue-400 flex items-center hover:text-blue-300 transition-colors">
                <PlusCircle size={16} className="mr-1" /> Add App
              </button>
            )}
          </div>
          <div className="grid grid-cols-4 gap-4 bg-slate-900/50 rounded-2xl p-4 border border-slate-800/50">
            {/* Dynamic Mini Apps */}
            {miniApps.map(app => (
              <button key={app.id} onClick={() => setActiveMiniApp({ name: app.name, url: app.url })} className="flex flex-col items-center gap-2 group">
                <div className="w-12 h-12 rounded-2xl bg-slate-800 flex items-center justify-center shadow-lg border border-slate-700 group-hover:border-blue-500 transition-colors overflow-hidden">
                  {app.iconUrl ? (
                    <img src={app.iconUrl} alt={app.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  ) : (
                    <LayoutGrid size={20} className="text-slate-400 group-hover:text-blue-400 transition-colors" />
                  )}
                </div>
                <span className="text-[10px] text-center text-slate-300 font-medium truncate w-full px-1">{app.name}</span>
              </button>
            ))}
          </div>
        </div>
      </main>
      </>
      )}

      {currentTab === 'history' && (
        <div className="pb-24 animate-in fade-in slide-in-from-bottom-4 duration-300">
          <div className="px-5 pt-12 pb-6 bg-[#020617]/90 backdrop-blur-md sticky top-0 z-10 border-b border-slate-800">
            <h1 className="text-2xl font-bold text-white">{t.transactionHistory}</h1>
            <p className="text-sm text-slate-400 mt-1">{t.tagline}</p>
            
            <div className="mt-4 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
              <input 
                type="text"
                placeholder={t.searchPlaceholder}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-slate-900/50 border border-slate-800 rounded-xl py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-colors"
              />
            </div>
          </div>
          
          <div className="p-5 space-y-3">
            {(() => {
              const filteredTxs = transactions.filter(tx => {
                const searchLower = searchTerm.toLowerCase();
                const dateStr = tx.createdAt?.toDate().toLocaleString().toLowerCase() || '';
                const amountStr = tx.amount.toString();
                const descLower = tx.description.toLowerCase();
                
                return descLower.includes(searchLower) || 
                       amountStr.includes(searchLower) || 
                       dateStr.includes(searchLower);
              });

              if (filteredTxs.length === 0) {
                return (
                  <div className="text-center py-20">
                    <History size={48} className="mx-auto mb-4 opacity-10" />
                    <p className="text-slate-500">
                      {searchTerm ? `${t.noMatchingTransactions} "${searchTerm}"` : t.noTransactions}
                    </p>
                  </div>
                );
              }

              return filteredTxs.map((tx) => (
                <button 
                  key={tx.id} 
                  onClick={() => setSelectedTx(tx)}
                  className="w-full flex items-center justify-between p-4 bg-slate-900/50 border border-slate-800/50 rounded-2xl hover:bg-slate-800 transition-colors group"
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-12 h-12 rounded-full flex items-center justify-center ${
                      tx.type === 'deposit' ? 'bg-green-500/10 text-green-500' : 
                      tx.type === 'withdraw' ? 'bg-red-500/10 text-red-500' : 
                      'bg-blue-500/10 text-blue-500'
                    }`}>
                      {tx.type === 'deposit' ? <ArrowUpFromLine size={20} /> : 
                       tx.type === 'withdraw' ? <ArrowDownToLine size={20} /> : 
                       <Send size={20} />}
                    </div>
                    <div className="text-left">
                      <p className="text-base font-semibold text-white group-hover:text-blue-400 transition-colors">{tx.description}</p>
                      <p className="text-xs text-slate-500">{tx.createdAt?.toDate().toLocaleString()}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className={`text-base font-bold ${
                      tx.type === 'deposit' ? 'text-green-500' : 'text-white'
                    }`}>
                      {tx.type === 'deposit' ? '+' : '-'}{tx.amount.toFixed(2)} USDT
                    </p>
                    <div className="flex items-center justify-end gap-1 mt-1">
                      <span className={`w-1.5 h-1.5 rounded-full ${
                        tx.status === 'approved' ? 'bg-green-500' : 
                        tx.status === 'pending' ? 'bg-yellow-500' : 'bg-red-500'
                      }`}></span>
                      <span className={`text-[10px] font-medium uppercase tracking-wider ${
                        tx.status === 'approved' ? 'text-green-500' : 
                        tx.status === 'pending' ? 'text-yellow-500' : 'text-red-500'
                      }`}>
                        {tx.status}
                      </span>
                    </div>
                  </div>
                </button>
              ));
            })()}
          </div>
        </div>
      )}

      {currentTab === 'account' && (
        <AccountSettings 
          user={user} 
          userData={userData} 
          onAdminClick={() => setShowAdminPanel(true)} 
          onNavigate={(tab: string) => setCurrentTab(tab as any)}
          theme={theme}
          toggleTheme={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          language={language}
          setLanguage={setLanguage}
        />
      )}

      {currentTab === 'p2p' && (
        <P2PMarket 
          user={user}
          userData={userData}
          onBack={() => setCurrentTab('home')} 
        />
      )}

      {currentTab === 'virtualcard' && (
        <VirtualCard 
          onBack={() => setCurrentTab('home')} 
          userData={userData}
        />
      )}

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 w-full bg-[#020617]/95 backdrop-blur-lg border-t border-slate-800 pb-safe pt-2 px-6 flex justify-between items-center z-40">
        <button onClick={() => setCurrentTab('home')} className={`flex flex-col items-center gap-1 p-2 transition-colors ${currentTab === 'home' ? 'text-blue-500' : 'text-slate-500 hover:text-slate-300'}`}>
          <Home size={24} />
          <span className="text-[10px] font-medium">{t.home}</span>
        </button>
        <button onClick={() => setCurrentTab('history')} className={`flex flex-col items-center gap-1 p-2 transition-colors ${currentTab === 'history' ? 'text-blue-500' : 'text-slate-500 hover:text-slate-300'}`}>
          <History size={24} />
          <span className="text-[10px] font-medium">{t.history}</span>
        </button>
        
        {/* QR Scan Button - Prominent */}
        <div className="relative -top-6">
          <button onClick={() => setShowQRModal(true)} className="w-14 h-14 rounded-full bg-blue-600 flex items-center justify-center shadow-lg shadow-blue-600/30 border-4 border-[#020617] hover:scale-105 transition-transform">
            <QrCode size={28} className="text-white" />
          </button>
          <span className="absolute -bottom-5 left-1/2 -translate-x-1/2 text-[10px] font-medium text-slate-300">{t.scan}</span>
        </div>

        <button onClick={() => setShowSupport(true)} className="flex flex-col items-center gap-1 p-2 text-slate-500 hover:text-red-400 transition-colors">
          <HelpCircle size={24} />
          <span className="text-[10px] font-medium">{t.support}</span>
        </button>
        <button onClick={() => setCurrentTab('account')} className={`flex flex-col items-center gap-1 p-2 transition-colors ${currentTab === 'account' ? 'text-blue-500' : 'text-slate-500 hover:text-slate-300'}`}>
          <User size={24} />
          <span className="text-[10px] font-medium">{t.account}</span>
        </button>
      </nav>

      {showSupport && <SupportChat onClose={() => setShowSupport(false)} userData={userData} />}

      {selectedTx && (
        <ReceiptModal 
          transaction={selectedTx} 
          onClose={() => setSelectedTx(null)} 
          currentUser={userData} 
        />
      )}

      {activeMiniApp && (
        <div className="fixed inset-0 z-[60] bg-[#020617] flex flex-col animate-in slide-in-from-bottom-full duration-300">
          <div className="px-5 pt-12 pb-4 bg-[#020617]/90 backdrop-blur-md border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button onClick={() => setActiveMiniApp(null)} className="p-2 bg-slate-800 rounded-full hover:bg-slate-700 transition-colors">
                <ArrowLeft size={20} className="text-slate-300" />
              </button>
              <h1 className="text-lg font-bold text-white truncate max-w-[200px]">{activeMiniApp.name}</h1>
            </div>
            <div className="flex items-center gap-2">
              <button 
                onClick={() => window.open(activeMiniApp.url, '_blank')}
                className="p-2 bg-slate-800 rounded-full hover:bg-slate-700 transition-colors"
                title="Open in Browser"
              >
                <Globe size={18} className="text-slate-300" />
              </button>
              <button onClick={() => setActiveMiniApp(null)} className="p-2 bg-slate-800 rounded-full hover:bg-slate-700 transition-colors">
                <LayoutGrid size={18} className="text-slate-300" />
              </button>
            </div>
          </div>
          <div className="flex-1 bg-white">
            <iframe 
              src={activeMiniApp.url} 
              className="w-full h-full border-none"
              title={activeMiniApp.name}
              allow="camera; microphone; geolocation"
            />
          </div>
        </div>
      )}

      {showNotifications && <NotificationsModal user={user} onClose={() => setShowNotifications(false)} />}

      {showQRModal && (
        <QRModal 
          userData={userData} 
          onClose={() => setShowQRModal(false)} 
          onScan={(scannedId: string) => {
            setShowQRModal(false);
            setScannedRecipient(scannedId);
            setActiveService('send');
          }} 
        />
      )}

      {activeService && ['send', 'merchant', 'airtime', 'withdraw', 'deposit'].includes(activeService) && (
        <ServiceModal 
          type={activeService} 
          user={user} 
          userData={userData}
          onClose={() => {
            setActiveService(null);
            setScannedRecipient('');
          }} 
          onSuccess={(tx: any) => {
            setSelectedTx(tx);
            setActiveService(null);
            setScannedRecipient('');
          }}
          initialRecipient={scannedRecipient}
        />
      )}

      {comingSoonTitle && (
        <ComingSoonModal 
          title={comingSoonTitle} 
          onClose={() => setComingSoonTitle(null)} 
        />
      )}

      {/* Mini App Modal */}
      {showMiniAppModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-5">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 w-full max-w-sm">
            <h3 className="text-xl font-bold mb-2">Submit Mini App</h3>
            <p className="text-sm text-slate-400 mb-6">Contact the administrator via Red Line support to add your mini app. Submit your app details below for approval.</p>
            <form onSubmit={handleSubmitMiniApp} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1 ml-1">App Name</label>
                <input type="text" required value={newMiniAppName} onChange={e => setNewMiniAppName(e.target.value)} className="w-full bg-slate-800/50 border border-slate-700 rounded-xl px-4 py-3 text-white placeholder-slate-500 focus:outline-none focus:border-blue-500" placeholder="My Awesome App" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1 ml-1">App URL</label>
                <input type="url" required value={newMiniAppUrl} onChange={e => setNewMiniAppUrl(e.target.value)} className="w-full bg-slate-800/50 border border-slate-700 rounded-xl px-4 py-3 text-white placeholder-slate-500 focus:outline-none focus:border-blue-500" placeholder="https://myapp.com" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1 ml-1">Icon URL (Optional)</label>
                <input type="url" value={newMiniAppIconUrl} onChange={e => setNewMiniAppIconUrl(e.target.value)} className="w-full bg-slate-800/50 border border-slate-700 rounded-xl px-4 py-3 text-white placeholder-slate-500 focus:outline-none focus:border-blue-500" placeholder="https://myapp.com/icon.png" />
              </div>
              <div className="flex gap-3 mt-6">
                <button type="button" onClick={() => setShowMiniAppModal(false)} className="flex-1 py-3 rounded-xl font-medium bg-slate-800 text-slate-300 hover:bg-slate-700">Cancel</button>
                <button type="submit" className="flex-1 py-3 rounded-xl font-medium bg-blue-600 text-white hover:bg-blue-500">Submit</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
