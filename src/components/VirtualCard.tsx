import React, { useState, useEffect } from 'react';
import { ArrowLeft, CreditCard, Sparkles, AlertCircle, Clock, ShieldAlert, Eye, EyeOff, RotateCw, CheckCircle, Lock, ArrowDownCircle, Plus } from 'lucide-react';
import { addDoc, collection, serverTimestamp, doc, onSnapshot, query, where, getDocs, updateDoc, increment } from 'firebase/firestore';
import { db } from '../firebase';
import { handleFirestoreError, OperationType } from '../lib/firestore-errors';

export default function VirtualCard({ onBack, userData }: any) {
  const [loading, setLoading] = useState(true);
  const [cardData, setCardData] = useState<any>(null);
  
  // Create card state
  const [cardType, setCardType] = useState<'Visa' | 'Mastercard'>('Mastercard');
  const [creating, setCreating] = useState(false);

  // View card state
  const [isFlipped, setIsFlipped] = useState(false);
  const [showCvc, setShowCvc] = useState(false);
  const [showNumber, setShowNumber] = useState(false);
  const [showPinPrompt, setShowPinPrompt] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinTarget, setPinTarget] = useState<'reveal' | 'flip' | 'deposit' | null>(null);
  const [showDepositModal, setShowDepositModal] = useState(false);
  const [depositAmount, setDepositAmount] = useState('');
  const [showThreeDSecure, setShowThreeDSecure] = useState(false);
  const [threeDStep, setThreeDStep] = useState(0); // 0: none, 1: processing, 2: success
  const [isFreezing, setIsFreezing] = useState(false);
  const [countdown, setCountdown] = useState(60);

  const isVerified = userData?.status === 'approved';

  useEffect(() => {
    let timer: any;
    if (cardData?.status === 'pending') {
      timer = setInterval(() => {
        setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [cardData?.status]);

  useEffect(() => {
    if (!userData?.uid) return;
    
    setLoading(true);
    const q = query(collection(db, 'virtual_cards'), where('userId', '==', userData.uid));
    
    const unsub = onSnapshot(q, (snapshot) => {
      if (!snapshot.empty) {
        setCardData({ id: snapshot.docs[0].id, ...snapshot.docs[0].data() });
      } else {
        setCardData(null);
      }
      setLoading(false);
    }, (error) => {
      console.error(error);
      setLoading(false);
    });

    return () => unsub();
  }, [userData?.uid]);

  const handleRequestCard = async () => {
    if (!isVerified) {
      alert("Verification required. Your account must be approved by an administrator.");
      return;
    }
    
    setCreating(true);
    try {
      await addDoc(collection(db, 'virtual_cards'), {
        userId: userData.uid,
        userName: userData.fullName || userData.username || 'User',
        cardholderName: userData.fullName || userData.username || 'User',
        type: cardType,
        network: cardType,
        status: 'pending', // pending, active, frozen
        balance: 0,
        createdAt: serverTimestamp()
      });
    } catch (error: any) {
      handleFirestoreError(error, OperationType.WRITE, 'virtual_cards');
    } finally {
      setCreating(false);
    }
  };

  const verifyPin = () => {
    if (pinInput === userData?.appPin) {
      if (pinTarget === 'reveal') setShowNumber(true);
      if (pinTarget === 'flip') setIsFlipped(true);
      if (pinTarget === 'deposit') {
        setShowDepositModal(true);
      }
      setShowPinPrompt(false);
      setPinInput('');
    } else {
      alert("Incorrect PIN");
      setPinInput('');
    }
  };

  const handleDeposit = async () => {
    const amount = parseFloat(depositAmount);
    if (!amount || amount <= 0) return;
    if (amount > (userData?.balance || 0)) {
      alert("Insufficient wallet balance.");
      return;
    }

    // Start 3D Secure Simulation
    setShowThreeDSecure(true);
    setThreeDStep(1);
    
    // Simulate processing
    setTimeout(async () => {
      setThreeDStep(2);
      
      // Verification success, now complete the deposit
      setLoading(true);
      try {
        const cardRef = doc(db, 'virtual_cards', cardData.id);
        const userRef = doc(db, 'users', userData.uid);

        await updateDoc(cardRef, {
          balance: increment(amount)
        });

        await updateDoc(userRef, {
          balance: increment(-amount)
        });

        // Transaction log
        await addDoc(collection(db, 'transactions'), {
          userId: userData.uid,
          amount: amount,
          type: 'transfer',
          status: 'completed',
          description: 'Fund Virtual Card',
          createdAt: serverTimestamp()
        });

        setTimeout(() => {
          setShowThreeDSecure(false);
          setThreeDStep(0);
          setShowDepositModal(false);
          setDepositAmount('');
          alert("Card funded successfully!");
        }, 1500);
      } catch (error) {
        console.error(error);
        setShowThreeDSecure(false);
        setThreeDStep(0);
        alert("Failed to fund card.");
      } finally {
        setLoading(false);
      }
    }, 2500);
  };

  const toggleFreezeCard = async () => {
    if (!cardData) return;
    const newStatus = cardData.status === 'active' ? 'frozen' : 'active';
    const confirmMsg = newStatus === 'frozen' 
      ? "Are you sure you want to freeze this card? You won't be able to use it for transactions." 
      : "Unfreeze this card for transactions?";
      
    if (!window.confirm(confirmMsg)) return;

    setIsFreezing(true);
    try {
      const cardRef = doc(db, 'virtual_cards', cardData.id);
      await updateDoc(cardRef, {
        status: newStatus
      });
      alert(`Card ${newStatus === 'frozen' ? 'frozen' : 'unfrozen'} successfully.`);
    } catch (error) {
      console.error(error);
      alert("Failed to update card status.");
    } finally {
      setIsFreezing(false);
    }
  };

  const handleCardAction = (action: 'reveal' | 'flip' | 'deposit') => {
    if (action === 'reveal' && showNumber) {
      setShowNumber(false);
      return;
    }
    if (action === 'flip' && isFlipped) {
      setIsFlipped(false);
      return;
    }
    
    setPinTarget(action);
    setShowPinPrompt(true);
  };

  const formatCardNumber = (number: string, reveal: boolean) => {
    if (!number) return '**** **** **** ****';
    if (!reveal) {
      return `**** **** **** ${number.slice(-4)}`;
    }
    return number.match(/.{1,4}/g)?.join(' ') || number;
  };

  if (loading) {
    return (
      <div className="pb-6 min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  return (
    <div className="pb-6 animate-in fade-in slide-in-from-bottom-4 duration-300 min-h-[100dvh] flex flex-col bg-[#020617]">
      <div className="px-5 pt-12 pb-6 bg-[#020617]/90 backdrop-blur-md sticky top-0 z-10 border-b border-slate-800 flex items-center gap-3">
        <button onClick={onBack} className="p-2 bg-slate-800 rounded-full hover:bg-slate-700 transition-colors">
          <ArrowLeft size={20} className="text-slate-300" />
        </button>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          Virtual Card
        </h1>
      </div>

      <div className="flex-1 flex flex-col items-center justify-start p-6 text-center mt-6">
        {!isVerified ? (
          <div className="bg-red-500/10 border border-red-500/20 rounded-2xl p-6 w-full max-w-sm text-center mt-10">
            <ShieldAlert className="mx-auto text-red-500 mb-4" size={48} />
            <h3 className="text-red-500 font-bold text-lg mb-2">Verification Required</h3>
            <p className="text-slate-400 text-sm mb-6">Your account must be fully verified and approved by an administrator before you can create a virtual card.</p>
            <button onClick={onBack} className="w-full bg-red-600 hover:bg-red-500 text-white font-bold py-3 rounded-xl transition-colors">
              Go Back
            </button>
          </div>
        ) : !cardData ? (
          <div className="w-full max-w-sm text-left mt-4">
            <div className="bg-blue-500/10 border border-blue-500/20 p-5 rounded-2xl mb-8">
              <h2 className="text-white font-bold text-lg mb-2 flex items-center gap-2">
                <Sparkles size={18} className="text-blue-400" />
                Get a Virtual Card
              </h2>
              <p className="text-slate-400 text-sm mb-4">Create a virtual card for fast and secure online payments. Limits apply stringently to verified accounts.</p>
              
              <div className="space-y-3 mt-6">
                <label className="block text-xs font-medium text-slate-400">Select Card Type</label>
                <div className="grid grid-cols-2 gap-3">
                  <button 
                    onClick={() => setCardType('Visa')}
                    className={`p-4 rounded-xl border flex flex-col items-center gap-2 transition-all ${cardType === 'Visa' ? 'bg-blue-600/20 border-blue-500 text-white' : 'bg-slate-800 border-slate-700 text-slate-400 hover:bg-slate-700'}`}
                  >
                    <div className="font-bold text-xl italic tracking-tighter">VISA</div>
                  </button>
                  <button 
                    onClick={() => setCardType('Mastercard')}
                    className={`p-4 rounded-xl border flex flex-col items-center gap-2 transition-all ${cardType === 'Mastercard' ? 'bg-orange-600/20 border-orange-500 text-white' : 'bg-slate-800 border-slate-700 text-slate-400 hover:bg-slate-700'}`}
                  >
                    <div className="flex -space-x-2">
                       <div className="w-6 h-6 rounded-full bg-red-500 mix-blend-screen mix-blend-difference"></div>
                       <div className="w-6 h-6 rounded-full bg-yellow-500 mix-blend-screen mix-blend-difference"></div>
                    </div>
                    <span className="font-medium text-sm mt-1">Mastercard</span>
                  </button>
                </div>
              </div>

              <button 
                onClick={handleRequestCard}
                disabled={creating}
                className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-3.5 rounded-xl mt-6 transition-colors disabled:opacity-50"
              >
                {creating ? 'Requesting...' : 'Request Card'}
              </button>
            </div>
          </div>
        ) : cardData.status === 'pending' ? (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 w-full max-w-sm text-center mt-10">
            <Clock className="mx-auto text-yellow-500 mb-4 animate-pulse" size={48} />
            <h3 className="text-yellow-500 font-bold text-xl mb-2">Pending Admin Approval</h3>
            <p className="text-slate-400 text-sm mb-4">Your virtual card request is pending approval by administrators. This usually takes a short while.</p>
            <div className="mx-auto w-16 h-16 rounded-full border-4 border-slate-800 border-t-yellow-500 animate-spin relative flex items-center justify-center">
               <span className="absolute text-yellow-500 font-mono text-sm animate-none" style={{ animation: 'none' }}>{countdown}s</span>
            </div>
          </div>
        ) : cardData.status === 'frozen' ? (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 w-full max-w-sm text-center mt-10">
            <ShieldAlert className="mx-auto text-red-500 mb-4" size={48} />
            <h3 className="text-red-500 font-bold text-xl mb-2">Card Frozen</h3>
            <p className="text-slate-400 text-sm mb-4">This virtual card has been frozen by an administrator. Please contact support for more information.</p>
            <button onClick={onBack} className="w-full bg-slate-800 hover:bg-slate-700 text-white font-bold py-3 rounded-xl transition-colors">
              Go Back
            </button>
          </div>
        ) : (
          <div className="w-full max-w-sm perspective-1000 mt-4">
            <div className="bg-slate-900/50 border border-slate-800 rounded-2xl p-5 mb-8 flex justify-between items-center group hover:border-slate-700 transition-colors">
              <div className="flex items-center gap-4">
                 <div className="w-12 h-12 rounded-xl bg-blue-600/10 flex items-center justify-center border border-blue-500/20">
                    <CreditCard className="text-blue-500" size={24} />
                 </div>
                 <div>
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mb-0.5">Card Balance</p>
                    <div className="flex items-baseline gap-1">
                      <span className="text-2xl font-bold text-white tracking-tight">${cardData.balance || 0}</span>
                      <span className="text-xs text-slate-500 font-medium tracking-tight">USD</span>
                    </div>
                 </div>
              </div>
              <button 
                onClick={() => handleCardAction('deposit')}
                className="w-10 h-10 bg-blue-600 hover:bg-blue-500 text-white rounded-xl flex items-center justify-center transition-all shadow-lg hover:shadow-blue-600/20"
              >
                <Plus size={20} />
              </button>
            </div>

            <div className="flex justify-between items-center mb-6">
              <h2 className="text-white font-bold text-sm uppercase tracking-[0.2em] opacity-40">Security</h2>
              <div className="flex gap-2">
                <button 
                  onClick={() => handleCardAction('reveal')}
                  className="flex items-center gap-2 px-3 py-1.5 bg-slate-800/80 rounded-lg text-slate-300 text-xs font-bold border border-slate-700 hover:bg-slate-700 transition-all"
                >
                  {showNumber ? <EyeOff size={14} /> : <Eye size={14} />}
                  {showNumber ? 'MASK' : 'REVEAL'}
                </button>
                <button 
                  onClick={() => handleCardAction('flip')}
                  className="flex items-center gap-2 px-3 py-1.5 bg-slate-800/80 rounded-lg text-slate-300 text-xs font-bold border border-slate-700 hover:bg-slate-700 transition-all"
                >
                  <RotateCw size={14} />
                  FLIP
                </button>
              </div>
            </div>

            {/* Security PIN Modal */}
            {showPinPrompt && (
              <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-black/90 backdrop-blur-md">
                <div className="bg-[#020617] border border-slate-800 rounded-[2.5rem] p-8 w-full max-w-sm text-center shadow-2xl relative overflow-hidden">
                  <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-blue-600 to-transparent opacity-50"></div>
                  <div className="w-20 h-20 bg-blue-600/10 rounded-3xl flex items-center justify-center mx-auto mb-6 rotate-3 border border-blue-500/20">
                    <Lock size={36} className="text-blue-500" />
                  </div>
                  <h3 className="text-2xl font-bold text-white mb-2">Verification Required</h3>
                  <p className="text-slate-400 text-sm mb-10 leading-relaxed">Enter your 6-digit application PIN to unlock card details and actions.</p>
                  
                  <input 
                    type="password" 
                    maxLength={6}
                    value={pinInput}
                    onChange={e => setPinInput(e.target.value)}
                    className="w-full bg-slate-900/50 border border-slate-800 rounded-2xl px-4 py-5 text-center text-3xl tracking-[0.5em] font-mono font-bold text-white focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 mb-8 transition-all"
                    placeholder="••••••"
                    autoFocus
                  />
                  
                  <div className="flex gap-4">
                    <button 
                      onClick={() => { setShowPinPrompt(false); setPinInput(''); }}
                      className="flex-1 bg-slate-800 hover:bg-slate-700 text-white font-bold py-4 rounded-2xl transition-all"
                    >
                      Cancel
                    </button>
                    <button 
                      onClick={verifyPin}
                      disabled={pinInput.length !== 6}
                      className="flex-1 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 disabled:opacity-30 disabled:grayscale text-white font-bold py-4 rounded-2xl transition-all shadow-xl shadow-blue-600/20"
                    >
                      Verify
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Deposit Modal */}
            {showDepositModal && (
              <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-black/90 backdrop-blur-md">
                <div className="bg-[#020617] border border-slate-800 rounded-[2.5rem] p-8 w-full max-w-sm shadow-2xl relative">
                  <div className="flex items-center gap-4 mb-8">
                     <div className="w-12 h-12 bg-green-500/10 rounded-2xl flex items-center justify-center border border-green-500/20">
                        <ArrowDownCircle size={28} className="text-green-500" />
                     </div>
                     <div>
                        <h3 className="text-xl font-bold text-white">Deposit to Card</h3>
                        <p className="text-slate-500 text-xs font-medium">Instantly fund your virtual card balance.</p>
                     </div>
                  </div>
                  
                  <div className="bg-slate-900/80 border border-slate-800 p-5 rounded-2xl mb-8">
                    <div className="flex justify-between items-center">
                      <div>
                        <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mb-1">Available Funds</p>
                        <p className="text-lg font-bold text-white tracking-tight">${userData?.balance?.toLocaleString() || 0}</p>
                      </div>
                      <div className="px-2 py-1 bg-slate-800 rounded-lg text-[10px] text-slate-400 font-bold">WALLET</div>
                    </div>
                  </div>

                  <div className="space-y-6">
                    <div className="relative">
                      <label className="block text-[10px] text-slate-500 font-bold uppercase tracking-[0.2em] mb-2 ml-1">Transfer Amount (USD)</label>
                      <div className="relative">
                         <span className="absolute left-5 top-1/2 -translate-y-1/2 text-2xl font-bold text-slate-500">$</span>
                         <input 
                          type="number" 
                          value={depositAmount} 
                          onChange={e => setDepositAmount(e.target.value)}
                          className="w-full bg-slate-900/50 border border-slate-800 rounded-2xl pl-11 pr-5 py-5 text-2xl font-bold text-white focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all" 
                          placeholder="0.00"
                        />
                      </div>
                    </div>
                    
                    <div className="flex gap-4 pt-2">
                      <button 
                        onClick={() => setShowDepositModal(false)}
                        className="flex-1 bg-slate-800 hover:bg-slate-700 text-white font-bold py-5 rounded-2xl transition-all"
                      >
                        Cancel
                      </button>
                      <button 
                        onClick={() => {
                          if (window.confirm(`Are you sure you want to transfer $${depositAmount} to your virtual card?`)) {
                            handleDeposit();
                          }
                        }}
                        disabled={loading || !depositAmount || parseFloat(depositAmount) <= 0}
                        className="flex-1 bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 disabled:opacity-30 disabled:grayscale text-white font-bold py-5 rounded-2xl transition-all shadow-xl shadow-blue-600/20"
                      >
                        Confirm
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 3D Secure Modal Simulation */}
            {showThreeDSecure && (
              <div className="fixed inset-0 z-[110] flex items-center justify-center p-6 bg-black/95 backdrop-blur-xl">
                 <div className="bg-white rounded-[2rem] w-full max-w-sm overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200">
                    <div className="bg-[#f8f9fa] border-b border-gray-200 p-6 flex justify-between items-center">
                       <div className="flex items-center gap-2">
                          <ShieldAlert size={24} className="text-blue-600" />
                          <span className="font-bold text-gray-800">3D Secure Verification</span>
                       </div>
                       <div className="flex -space-x-1">
                          <div className="w-5 h-5 rounded-full bg-red-500 opacity-80"></div>
                          <div className="w-5 h-5 rounded-full bg-yellow-500 opacity-80"></div>
                       </div>
                    </div>
                    
                    <div className="p-8 text-center">
                       {threeDStep === 1 ? (
                          <div className="space-y-6">
                             <div className="w-16 h-16 border-4 border-blue-100 border-t-blue-600 rounded-full animate-spin mx-auto"></div>
                             <div>
                                <h4 className="text-xl font-bold text-gray-900 mb-2">Verifying Transaction</h4>
                                <p className="text-gray-500 text-sm">We are communicating with your bank to verify this transaction. Please do not close this window.</p>
                             </div>
                             <div className="bg-gray-50 rounded-xl p-4 text-left border border-gray-100">
                                <div className="flex justify-between text-xs mb-2">
                                   <span className="text-gray-400">Merchant:</span>
                                   <span className="text-gray-700 font-bold">REDBIRR VIRTUAL CARD</span>
                                </div>
                                <div className="flex justify-between text-xs">
                                   <span className="text-gray-400">Amount:</span>
                                   <span className="text-gray-700 font-bold">${depositAmount} USD</span>
                                </div>
                             </div>
                          </div>
                       ) : (
                          <div className="space-y-6 animate-in fade-in zoom-in-95">
                             <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto">
                                <CheckCircle size={32} className="text-green-600" />
                             </div>
                             <div>
                                <h4 className="text-xl font-bold text-gray-900 mb-2">Verification Successful</h4>
                                <p className="text-gray-500 text-sm">Your transaction has been verified and processed securely.</p>
                             </div>
                          </div>
                       )}
                    </div>
                    
                    <div className="p-6 bg-gray-50 border-t border-gray-100 text-[10px] text-gray-400 leading-tight">
                       This is a simulated 3D Secure verification flow for security demonstration purposes.
                    </div>
                 </div>
              </div>
            )}

            {/* The 3D flip container */}
            <div className={`relative w-full aspect-[1.586] transition-transform duration-700 preserve-3d cursor-pointer ${isFlipped ? 'rotate-y-180' : ''}`} onClick={() => setIsFlipped(!isFlipped)}>
              
              {/* FRONT OF CARD */}
              <div className="absolute inset-0 backface-hidden w-full h-full">
                <div className={`w-full h-full rounded-2xl p-6 shadow-2xl border border-slate-400/20 backdrop-blur-xl flex flex-col justify-between overflow-hidden relative ${cardData.type === 'Visa' ? 'bg-gradient-to-br from-blue-900/80 to-blue-600/40' : 'bg-gradient-to-br from-slate-900/90 to-orange-900/40'}`}>
                  {/* Glass reflections */}
                  <div className="absolute top-0 right-0 w-40 h-40 bg-white/10 rounded-full blur-2xl -mr-10 -mt-10 pointer-events-none"></div>
                  <div className="absolute bottom-0 left-0 w-32 h-32 bg-white/5 rounded-full blur-xl -ml-5 -mb-5 pointer-events-none"></div>
                  
                  <div className="relative z-10 flex justify-between items-start">
                    <div className="flex flex-col">
                      <div className="text-white/90 font-bold tracking-wider">Virtual</div>
                      <div className="flex items-center gap-1 mt-1">
                        <CheckCircle size={10} className="text-blue-400" />
                        <span className="text-[8px] text-white/60 font-bold uppercase tracking-widest leading-none mt-0.5">3D Secured</span>
                      </div>
                    </div>
                    {cardData.type === 'Visa' ? (
                      <div className="font-bold text-2xl italic tracking-tighter text-white">VISA</div>
                    ) : (
                      <div className="flex -space-x-2">
                         <div className="w-8 h-8 rounded-full bg-red-500 opacity-80 mix-blend-screen"></div>
                         <div className="w-8 h-8 rounded-full bg-yellow-500 opacity-80 mix-blend-screen"></div>
                      </div>
                    )}
                  </div>
                  
                  <div className="relative z-10 text-left mt-8">
                    <div className="static-noise opacity-20 absolute inset-0 mix-blend-overlay pointer-events-none"></div>
                    <div className="text-white font-mono text-xl tracking-[0.15em] mb-4 text-shadow font-medium">
                      {formatCardNumber(cardData.cardNumber || cardData.number, showNumber)}
                    </div>
                    <div className="flex justify-between items-end">
                      <div className="text-white/70 text-[10px] uppercase tracking-wider">
                        Cardholder Name
                        <div className="text-white font-medium text-sm mt-0.5 uppercase tracking-wide">{cardData.cardholderName || cardData.userName}</div>
                      </div>
                      <div className="text-white/70 text-[10px] uppercase tracking-wider text-right">
                        Valid Thru
                        <div className="text-white font-mono text-sm mt-0.5">{cardData.expiry || '**/**'}</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* BACK OF CARD */}
              <div className="absolute inset-0 backface-hidden w-full h-full rotate-y-180">
                <div className={`w-full h-full rounded-2xl shadow-2xl border border-slate-400/20 backdrop-blur-xl overflow-hidden relative ${cardData.type === 'visa' ? 'bg-gradient-to-br from-blue-900/80 to-blue-700/60' : 'bg-gradient-to-br from-slate-900/90 to-orange-950/60'}`}>
                  {/* Magnetic Strip */}
                  <div className="w-full h-12 bg-black/80 mt-6"></div>
                  
                  <div className="px-6 py-4">
                     <div className="w-full bg-slate-200 h-10 rounded-lg flex items-center justify-end px-3 mt-2 relative">
                        <div className="absolute left-3 text-slate-400 text-xs repeating-linear-gradient">Authorized Signature /////////////</div>
                        <div className="bg-white px-2 py-1 flex items-center gap-2 rounded z-10">
                          <span className="font-mono text-black font-bold text-sm tracking-widest">{showCvc ? (cardData.cvc || '***') : '***'}</span>
                        </div>
                     </div>
                     <p className="text-right mt-1">
                        <button 
                          onClick={(e) => { e.stopPropagation(); setShowCvc(!showCvc); }}
                          className="inline-flex items-center gap-1.5 text-[10px] text-white/70 hover:text-white transition-colors uppercase tracking-wider font-medium bg-black/20 px-2 py-1 rounded"
                        >
                          {showCvc ? <EyeOff size={12} /> : <Eye size={12} />}
                          {showCvc ? 'Hide CVC' : 'Show CVC'}
                        </button>
                     </p>
                  </div>
                  
                  <div className="px-6 text-[8px] text-white/50 text-left mt-2 leading-tight">
                    This card is issued by RedBirr Financial pursuant to a license. Use constitutes acceptance of applicable terms and conditions.
                  </div>
                </div>
              </div>
              
            </div>

            <div className="mt-8 bg-slate-900 border border-slate-800 rounded-2xl p-5 text-left">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-white font-bold text-sm">Card Settings</h3>
                <button 
                  onClick={toggleFreezeCard}
                  disabled={isFreezing}
                  className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase transition-all ${cardData.status === 'frozen' ? 'bg-green-600/20 text-green-500 hover:bg-green-600/30' : 'bg-red-600/20 text-red-500 hover:bg-red-600/30'}`}
                >
                  {isFreezing ? '...' : cardData.status === 'frozen' ? 'Unfreeze' : 'Freeze'}
                </button>
              </div>
              <div className="space-y-3">
                <div className="flex justify-between items-center py-2 border-b border-slate-800">
                  <span className="text-slate-400 text-xs">Status</span>
                  <span className={`flex items-center gap-1 text-xs font-bold uppercase ${cardData.status === 'active' ? 'text-green-400' : 'text-red-400'}`}>
                    {cardData.status === 'active' ? <CheckCircle size={14} /> : <ShieldAlert size={14} />} {cardData.status === 'active' ? 'Active' : 'Frozen'}
                  </span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-slate-800">
                  <span className="text-slate-400 text-xs">Card Network</span>
                  <span className="text-white text-xs">{cardData.network}</span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-slate-800">
                  <span className="text-slate-400 text-xs">Billing Address</span>
                  <span className="text-white text-xs font-medium">Addis Ababa, Ethiopia</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

