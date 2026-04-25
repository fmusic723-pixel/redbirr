import React, { useState, useEffect, useRef } from 'react';
import { db } from '../firebase';
import { collection, query, onSnapshot, doc, addDoc, serverTimestamp, where, orderBy, updateDoc, increment } from 'firebase/firestore';
import { ArrowLeft, ArrowRightLeft, Plus, Search, Send, Image as ImageIcon, MessageSquare, Check, X, Building2 } from 'lucide-react';

export default function P2PMarket({ user, userData, onBack, onNavigate }: any) {
  const [ads, setAds] = useState<any[]>([]);
  const [showPostModal, setShowPostModal] = useState(false);
  const [type, setType] = useState<'buy' | 'sell'>('sell');
  const [asset, setAsset] = useState<'USDT' | 'RGC' | 'TikTok Coin'>('USDT');
  const [paymentMethods, setPaymentMethods] = useState<string[]>(['CBE']);
  const [paymentAccounts, setPaymentAccounts] = useState<{[key: string]: string}>({});
  const [price, setPrice] = useState('');
  const [amount, setAmount] = useState('');
  const [fiat, setFiat] = useState('ETB');
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [tradeModal, setTradeModal] = useState<any>(null);
  const [tradeAmount, setTradeAmount] = useState('');
  const [tradePaymentMethod, setTradePaymentMethod] = useState('');
  const [editingAd, setEditingAd] = useState<any>(null);

  const banks = [
    'CBE', 'CBE Birr', 'Telebirr', 'Awash Bank', 'Dashen Bank', 'Bank of Abyssinia', 'Oromia Bank', 'M-Pesa', 'Zemen Bank', 'Nib Bank'
  ];

  const togglePaymentMethod = (bank: string) => {
    setPaymentMethods(prev => 
      prev.includes(bank) 
        ? prev.filter(b => b !== bank)
        : [...prev, bank]
    );
  };

  const [activeTab, setActiveTab] = useState<'market' | 'my_trades'>('market');
  const [marketTab, setMarketTab] = useState<'buy' | 'sell'>('buy');
  const [myTrades, setMyTrades] = useState<any[]>([]);

  // Chat State
  const [activeTradeChat, setActiveTradeChat] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (activeTradeChat) {
      const q = query(
        collection(db, 'p2p_trades', activeTradeChat.id, 'messages'),
        orderBy('createdAt', 'asc')
      );
      const unsub = onSnapshot(q, (snapshot) => {
        setMessages(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
        setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
      });
      return () => unsub();
    }
  }, [activeTradeChat]);

  const handleSendMessage = async (e: React.FormEvent, isImage = false, imageUrl = '') => {
    e.preventDefault();
    if (!activeTradeChat || (!newMessage.trim() && !isImage)) return;

    try {
      await addDoc(collection(db, 'p2p_trades', activeTradeChat.id, 'messages'), {
        senderId: user.uid,
        senderName: userData.fullName,
        text: isImage ? '' : newMessage.trim(),
        imageUrl: isImage ? imageUrl : null,
        createdAt: serverTimestamp()
      });
      setNewMessage('');
    } catch (err) {
      console.error(err);
      alert('Failed to send message.');
    }
  };

  const handleSendScreenshot = () => {
    const url = prompt("Paste the image URL of your payment screenshot/receipt:");
    if (url) {
      handleSendMessage({ preventDefault: () => {} } as React.FormEvent, true, url);
    }
  };

  const completeTrade = async (trade: any) => {
    if (window.confirm("Are you sure you want to mark this trade as completed? This will release the crypto to the buyer.")) {
      try {
        await updateDoc(doc(db, 'p2p_trades', trade.id), {
          status: 'completed',
          completedAt: serverTimestamp()
        });

        // Balance updates
        const sellerRef = doc(db, 'users', trade.sellerId);
        const buyerRef = doc(db, 'users', trade.buyerId);
        const amount = trade.amount;
        const balanceField = trade.asset === 'RGC' ? 'rgcBalance' : 'balance';

        await updateDoc(sellerRef, {
          [balanceField]: increment(-amount)
        });

        await updateDoc(buyerRef, {
          [balanceField]: increment(amount)
        });

        // Log transactions
        await addDoc(collection(db, 'transactions'), {
          userId: trade.sellerId,
          amount: amount,
          type: 'p2p_trade',
          status: 'completed',
          description: `Sold ${amount} ${trade.asset} via P2P`,
          createdAt: serverTimestamp()
        });

        await addDoc(collection(db, 'transactions'), {
          userId: trade.buyerId,
          amount: amount,
          type: 'p2p_trade',
          status: 'completed',
          description: `Bought ${amount} ${trade.asset} via P2P`,
          createdAt: serverTimestamp()
        });
        
        alert('Trade completed successfully! Crypto released.');
        setActiveTradeChat(null);
      } catch (err: any) {
        console.error(err);
        alert(err.message || 'Failed to complete trade');
      }
    }
  };

  const handleReleaseCrypto = async (trade: any) => {
    if (user.uid !== trade.sellerId) {
      alert("Only the seller can release crypto."); return;
    }
    completeTrade(trade);
  };

  useEffect(() => {
    // Existing ads listener
    const q = query(collection(db, 'p2p_ads'), where('status', '==', 'open'));
    const unsub = onSnapshot(q, (snapshot) => {
      setAds(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, (error) => {
      console.error("Error fetching P2P ads:", error);
    });

    if (user?.uid) {
      // My trades listener
      const qTrades = query(collection(db, 'p2p_trades'), where('participants', 'array-contains', user.uid));
      const unsubTrades = onSnapshot(qTrades, (snapshot) => {
        setMyTrades(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      });
      return () => { unsub(); unsubTrades(); };
    }

    return () => unsub();
  }, [user?.uid]);

  const handlePostAd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (paymentMethods.length === 0) {
      alert("At least one payment method is required to post an ad.");
      return;
    }
    
    // Check if all selected payment methods have account details
    for (const bank of paymentMethods) {
      if (!paymentAccounts[bank] || !paymentAccounts[bank].trim()) {
        alert(`Account details for ${bank} are required.`);
        return;
      }
    }

    setLoading(true);
    try {
      if (type === 'sell' && !editingAd) {
        if (asset === 'USDT' && (userData?.balance || 0) < parseFloat(amount)) {
          throw new Error("Insufficient USDT balance for selling.");
        }
        if (asset === 'RGC' && (userData?.rgcBalance || 0) < parseFloat(amount)) {
          throw new Error("Insufficient RGC balance for selling.");
        }
        if (asset === 'TikTok Coin') {
           throw new Error("TikTok Coin P2P is coming soon!");
        }
      }

      if (editingAd) {
         await updateDoc(doc(db, 'p2p_ads', editingAd.id), {
           type,
           asset,
           paymentMethods,
           paymentAccounts,
           fiat,
           price: parseFloat(price),
           amount: parseFloat(amount),
           remaining: parseFloat(amount)
         });
         alert('Ad updated successfully!');
      } else {
        const adData = {
          userId: user.uid,
          userName: userData.fullName || userData.username || 'User',
          type,
          asset,
          paymentMethods,
          paymentAccounts,
          fiat,
          price: parseFloat(price),
          amount: parseFloat(amount),
          remaining: parseFloat(amount),
          status: 'pending',
          createdAt: serverTimestamp()
        };
        await addDoc(collection(db, 'p2p_ads'), adData);
        alert('P2P Ad submitted for Admin approval!');
      }
      
      setShowPostModal(false);
      setEditingAd(null);
      setPrice(''); setAmount(''); setPaymentAccounts({}); setPaymentMethods(['CBE']);
    } catch (error: any) {
      console.error(error);
      alert(error.message || 'Failed to post Ad');
    } finally {
      setLoading(false);
    }
  };

  const handleCloseAd = async () => {
     if (!editingAd) return;
     if (!window.confirm("Are you sure you want to close this ad?")) return;
     try {
       await updateDoc(doc(db, 'p2p_ads', editingAd.id), { status: 'closed' });
       alert("Ad closed.");
       setShowPostModal(false);
       setEditingAd(null);
     } catch(err: any) {
       alert("Failed to close ad.");
     }
  };

  const handleTrade = async (e: React.FormEvent) => {
    e.preventDefault();
    const tradeAssetAmount = parseFloat(tradeAmount);
    if (!tradeModal || isNaN(tradeAssetAmount) || tradeAssetAmount <= 0) return;
    if (tradeAssetAmount > tradeModal.remaining) {
      alert('Amount exceeds available ad amount.');
      return;
    }

    if (!tradePaymentMethod && tradeModal.type === 'sell') {
      alert('Please select a payment method.');
      return;
    }

    const sellerId = tradeModal.type === 'sell' ? tradeModal.userId : user.uid;
    
    // If I am the seller, check my balance
    if (sellerId === user.uid) {
      const balanceToCheck = tradeModal.asset === 'RGC' ? (userData?.rgcBalance || 0) : (userData?.balance || 0);
      if (tradeAssetAmount > balanceToCheck) {
        alert(`Insufficient ${tradeModal.asset} balance. You have ${balanceToCheck} ${tradeModal.asset}.`);
        setLoading(false);
        return;
      }
    }

    setLoading(true);
    try {
      const tradeData = {
        adId: tradeModal.id,
        sellerId: tradeModal.type === 'sell' ? tradeModal.userId : user.uid,
        buyerId: tradeModal.type === 'sell' ? user.uid : tradeModal.userId,
        sellerName: tradeModal.type === 'sell' ? tradeModal.userName : userData.fullName,
        buyerName: tradeModal.type === 'sell' ? userData.fullName : tradeModal.userName,
        asset: tradeModal.asset || 'USDT',
        amount: tradeAssetAmount,
        fiatAmount: tradeAssetAmount * tradeModal.price,
        fiat: tradeModal.fiat,
        price: tradeModal.price,
        paymentMethod: tradePaymentMethod || (tradeModal.paymentMethods?.[0]) || tradeModal.paymentMethod || 'CBE',
        paymentAccount: tradeModal.paymentAccounts?.[tradePaymentMethod || (tradeModal.paymentMethods?.[0]) || tradeModal.paymentMethod] || tradeModal.paymentAccount || 'N/A',
        participants: [tradeModal.userId, user.uid],
        status: 'pending_payment',
        createdAt: serverTimestamp()
      };

      await addDoc(collection(db, 'p2p_trades'), tradeData);
      setTradeModal(null);
      setTradeAmount('');
      setActiveTab('my_trades');
      alert('Trade order created! Please proceed to My Trades to chat and complete payment.');
    } catch (err: any) {
      console.error(err);
      alert('Failed to submit trade.');
    } finally {
      setLoading(false);
    }
  };

  // If user wants to BUY, they need to see ads where someone is SELLING, and vice versa.
  const displayType = marketTab === 'buy' ? 'sell' : 'buy';
  const filteredAds = ads.filter(ad => ad.type === displayType && ad.fiat.toLowerCase().includes(searchTerm.toLowerCase()));

  // Simulated ratings
  const getRatingString = (userId: string) => {
    // We can simulate a consistent rating based on the first few chars of userId
    const code = userId.charCodeAt(0) || 100;
    const rating = Math.floor(85 + (code % 15)); // 85-99%
    const orders = Math.floor((code % 50) * 12 + 10);
    return `${rating}% | ${orders} trades`;
  };

  return (
    <div className="pb-6 animate-in fade-in slide-in-from-bottom-4 duration-300 min-h-screen flex flex-col bg-[#020617]">
      <div className="px-5 pt-12 pb-6 bg-[#020617]/90 backdrop-blur-md sticky top-0 z-10 border-b border-slate-800 flex justify-between items-center">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="p-2 bg-slate-800 rounded-full hover:bg-slate-700 transition-colors">
            <ArrowLeft size={20} className="text-slate-300" />
          </button>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <ArrowRightLeft size={24} className="text-blue-500" /> P2P Market
          </h1>
        </div>
        <button 
          onClick={() => setShowPostModal(true)}
          className="flex items-center gap-1 bg-blue-600 hover:bg-blue-500 text-white px-3 py-1.5 rounded-lg text-sm font-medium transition-colors"
        >
          <Plus size={16} /> Post Ad
        </button>
      </div>

      <div className="flex bg-slate-900 border-b border-slate-800">
        <button onClick={() => setActiveTab('market')} className={`flex-1 py-3 text-sm font-bold transition-colors ${activeTab === 'market' ? 'text-blue-400 border-b-2 border-blue-400' : 'text-slate-500'}`}>Market</button>
        <button onClick={() => setActiveTab('my_trades')} className={`flex-1 py-3 text-sm font-bold transition-colors ${activeTab === 'my_trades' ? 'text-blue-400 border-b-2 border-blue-400' : 'text-slate-500'}`}>My Trades {myTrades.length > 0 && `(${myTrades.length})`}</button>
      </div>

      <div className="p-5 space-y-4">
        {activeTab === 'market' ? (
          <>
            <div className="relative mb-4">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
              <input 
                type="text"
                placeholder="Search by fiat (e.g. ETB, USD)..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-slate-900/50 border border-slate-800 rounded-xl py-3 pl-10 pr-4 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>
            
            <div className="flex bg-slate-800 p-1 rounded-xl mb-4">
               <button onClick={() => setMarketTab('buy')} className={`flex-1 py-1.5 text-sm font-bold rounded-lg transition-colors ${marketTab === 'buy' ? 'bg-green-600 text-white' : 'text-slate-400'}`}>Buy</button>
               <button onClick={() => setMarketTab('sell')} className={`flex-1 py-1.5 text-sm font-bold rounded-lg transition-colors ${marketTab === 'sell' ? 'bg-red-600 text-white' : 'text-slate-400'}`}>Sell</button>
            </div>

            {filteredAds.length === 0 ? (
              <div className="text-center py-10 text-slate-500">
                <ArrowRightLeft size={48} className="mx-auto mb-4 opacity-20" />
                <p>No open {marketTab} ads right now.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredAds.map((ad: any) => (
                  <div key={ad.id} className="bg-slate-900/50 border border-slate-800 rounded-2xl p-4">
                    <div className="flex justify-between items-center mb-3">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center text-sm font-bold text-slate-300">{ad.userName.charAt(0)}</div>
                        <div>
                          <h3 className="text-sm font-bold text-white flex items-center gap-2">
                            {ad.userName} <Check size={12} className="text-yellow-500" />
                          </h3>
                          <div className="flex flex-wrap gap-1 mt-0.5 items-center">
                            <span className="text-[10px] text-slate-400 font-medium">{getRatingString(ad.userId)}</span>
                            {(ad.paymentMethods || [ad.paymentMethod]).map((pm: string) => (
                              <span key={pm} className="text-[10px] bg-slate-800 text-slate-300 px-1.5 py-0.5 rounded font-medium">
                                {pm}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-slate-400">Price / {ad.asset || 'USDT'}</p>
                        <p className="text-lg font-bold text-white">{ad.price} {ad.fiat}</p>
                      </div>
                    </div>
                    <div className="flex justify-between items-end border-t border-slate-800/50 pt-3">
                      <div>
                        <p className="text-xs text-slate-400 mb-1">Available</p>
                        <p className="text-sm font-bold text-white uppercase">{ad.remaining} {ad.asset || 'USDT'}</p>
                      </div>
                      {ad.userId !== user.uid && (
                        <button 
                          onClick={() => setTradeModal(ad)}
                          className={`px-6 py-2 rounded-lg font-bold transition-colors ${marketTab === 'buy' ? 'bg-green-600 hover:bg-green-500 text-white' : 'bg-red-600 hover:bg-red-500 text-white'}`}
                        >
                          {marketTab === 'buy' ? 'Buy' : 'Sell'}
                        </button>
                      )}
                      {ad.userId === user.uid && (
                        <button onClick={() => {
                          setShowPostModal(true);
                          setEditingAd(ad);
                          setType(ad.type);
                          setAsset(ad.asset || 'USDT');
                          setFiat(ad.fiat);
                          setPrice(ad.price.toString());
                          setAmount(ad.amount.toString());
                          setPaymentMethods(ad.paymentMethods || [ad.paymentMethod]);
                          setPaymentAccounts(ad.paymentAccounts || { [ad.paymentMethod]: ad.paymentAccount });
                        }} className="px-6 py-2 rounded-lg font-bold bg-slate-800 text-white hover:bg-slate-700">Edit Ad</button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        ) : (
          <div className="space-y-4">
             {myTrades.length === 0 ? (
               <div className="text-center py-10 text-slate-500">
                 <p>No active trades.</p>
               </div>
             ) : (
               myTrades.map((trade: any) => {
                 const isBuyer = trade.buyerId === user.uid;
                 return (
                   <div key={trade.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                     <div className="flex justify-between items-center mb-2">
                       <span className={`text-[10px] px-2 py-0.5 rounded font-medium ${isBuyer ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>
                         {isBuyer ? 'BUYING' : 'SELLING'} {trade.asset}
                       </span>
                       <span className="text-[10px] text-slate-400 bg-slate-800 px-2 py-0.5 rounded capitalize">{trade.status.replace('_', ' ')}</span>
                     </div>
                     <div className="mb-4">
                       <p className="text-sm text-slate-300">Trading with: <strong>{isBuyer ? trade.sellerName : trade.buyerName}</strong></p>
                       <p className="text-xl font-bold text-white mt-1">{trade.amount} {trade.asset} <span className="text-sm font-normal text-slate-500">for {trade.fiatAmount} {trade.fiat}</span></p>
                       <p className="text-xs text-slate-400 mt-2">Payment: {trade.paymentMethod} - {trade.paymentAccount}</p>
                     </div>
                     <button onClick={() => setActiveTradeChat(trade)} className="w-full bg-blue-600 hover:bg-blue-500 py-2 rounded-xl text-white font-medium">Open Trade Chat</button>
                   </div>
                 );
               })
             )}
          </div>
        )}
      </div>

      {/* Trade Chat Modal */}
      {activeTradeChat && (
        <div className="fixed inset-0 z-50 bg-black/80 flex flex-col justify-end sm:items-center sm:p-5">
          <div className="bg-slate-900 border border-slate-800 sm:rounded-3xl w-full h-[90vh] sm:h-[85vh] sm:max-w-md flex flex-col overflow-hidden animate-in slide-in-from-bottom-full duration-300">
            {/* Header */}
            <div className="px-4 py-3 border-b border-slate-800 bg-slate-800/50 flex justify-between items-center shrink-0">
              <div className="flex items-center gap-3">
                <button onClick={() => setActiveTradeChat(null)} className="p-2 hover:bg-slate-700 rounded-full text-slate-300 transition-colors">
                  <ArrowLeft size={20} />
                </button>
                <div>
                  <h3 className="font-bold text-white">Trade Chat</h3>
                  <p className="text-xs text-slate-400">Order ID: {activeTradeChat.id.slice(-6)}</p>
                </div>
              </div>
              <div className="flex gap-2">
                {activeTradeChat.status === 'pending_payment' && activeTradeChat.buyerId === user.uid && (
                  <button 
                    onClick={async () => {
                      if (window.confirm("Are you sure you have already sent the money?")) {
                        await updateDoc(doc(db, 'p2p_trades', activeTradeChat.id), { status: 'payment_confirmed' });
                        alert("Merchant notified. Please wait for crypto release.");
                      }
                    }} 
                    className="bg-blue-600 hover:bg-blue-500 text-white px-3 py-1 rounded text-xs font-bold transition-colors"
                  >
                    Mark as Paid
                  </button>
                )}
                {activeTradeChat.status !== 'completed' && activeTradeChat.sellerId === user.uid && (
                  <button 
                    onClick={() => handleReleaseCrypto(activeTradeChat)} 
                    className={`${activeTradeChat.status === 'payment_confirmed' ? 'bg-green-600 hover:bg-green-500 animate-pulse' : 'bg-slate-700 hover:bg-slate-600'} text-white px-3 py-1 rounded text-xs font-bold transition-colors`}
                  >
                    Release Crypto
                  </button>
                )}
                <span className={`px-2 py-1 rounded text-xs font-bold uppercase ${activeTradeChat.status === 'completed' ? 'bg-green-500/20 text-green-400' : 'bg-slate-700 text-slate-300'}`}>
                  {activeTradeChat.status.replace('_', ' ')}
                </span>
              </div>
            </div>

            {/* Chat Body */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              <div className="bg-blue-900/20 border border-blue-800/30 rounded-xl p-3 text-sm text-blue-200">
                <p><strong>Secure P2P Trade</strong></p>
                <p className="text-xs mt-1 opacity-80">Do not release crypto until you have successfully received payment in your bank account.</p>
                <div className="mt-2 text-xs bg-slate-900/50 p-2 rounded">
                  <p><strong>Bank:</strong> {activeTradeChat.paymentMethod}</p>
                  <p><strong>Account:</strong> {activeTradeChat.paymentAccount}</p>
                  <p><strong>Amount to Send/Receive:</strong> {activeTradeChat.fiatAmount} {activeTradeChat.fiat}</p>
                </div>
              </div>

              {messages.map(msg => {
                const isMine = msg.senderId === user.uid;
                return (
                  <div key={msg.id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[80%] rounded-2xl p-3 ${isMine ? 'bg-blue-600 text-white rounded-br-none' : 'bg-slate-800 text-slate-200 rounded-bl-none'}`}>
                      {!isMine && <p className="text-[10px] font-medium text-slate-400 mb-1">{msg.senderName}</p>}
                      {msg.imageUrl && (
                        <div className="mb-2">
                           <a href={msg.imageUrl} target="_blank" rel="noreferrer">
                             <img src={msg.imageUrl} alt="Attachment" className="rounded-lg max-h-48 object-cover cursor-pointer" />
                           </a>
                        </div>
                      )}
                      {msg.text && <p className="text-sm break-words">{msg.text}</p>}
                    </div>
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>

            {/* Chat Input */}
            {activeTradeChat.status !== 'completed' && (
              <div className="p-3 bg-slate-900 border-t border-slate-800 shrink-0">
                <form onSubmit={handleSendMessage} className="flex gap-2 items-end">
                  <button type="button" onClick={handleSendScreenshot} className="p-3 bg-slate-800 rounded-xl text-slate-400 hover:text-white hover:bg-slate-700 transition-colors shrink-0">
                    <ImageIcon size={20} />
                  </button>
                  <div className="flex-1 bg-slate-800 rounded-xl border border-slate-700 focus-within:border-blue-500 transition-colors overflow-hidden">
                    <textarea 
                      rows={1}
                      value={newMessage}
                      onChange={e => setNewMessage(e.target.value)}
                      placeholder="Type a message or send receipt..."
                      className="w-full bg-transparent text-sm text-white px-4 py-3 focus:outline-none resize-none max-h-32"
                      style={{ minHeight: '44px' }}
                    />
                  </div>
                  <button type="submit" disabled={!newMessage.trim()} className="p-3 bg-blue-600 rounded-xl text-white hover:bg-blue-500 disabled:opacity-50 disabled:hover:bg-blue-600 transition-colors shrink-0">
                    <Send size={20} />
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      )}

      {showPostModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-5">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 w-full max-w-sm">
            <h3 className="text-xl font-bold mb-4 text-white">
              {editingAd ? 'Edit P2P Ad' : 'Post P2P Ad'}
            </h3>
            <form onSubmit={handlePostAd} className="space-y-4">
              <div className="flex bg-slate-800 p-1 rounded-xl">
                <button type="button" disabled={!!editingAd} onClick={() => setType('buy')} className={`flex-1 py-1.5 text-sm font-bold rounded-lg transition-colors ${type === 'buy' ? 'bg-blue-600 text-white' : 'text-slate-400 disabled:opacity-50'}`}>Buy Ad</button>
                <button type="button" disabled={!!editingAd} onClick={() => setType('sell')} className={`flex-1 py-1.5 text-sm font-bold rounded-lg transition-colors ${type === 'sell' ? 'bg-blue-600 text-white' : 'text-slate-400 disabled:opacity-50'}`}>Sell Ad</button>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Asset</label>
                <select disabled={!!editingAd} value={asset} onChange={(e: any) => setAsset(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-white disabled:opacity-50">
                  <option value="USDT">USDT</option>
                  <option value="RGC">Red Gold Coin (RGC)</option>
                  <option value="TikTok Coin">TikTok Coin (Soon)</option>
                </select>
              </div>

              <div className="flex gap-2">
                <div className="flex-1">
                  <label className="block text-xs font-medium text-slate-400 mb-1">Fiat (e.g. ETB)</label>
                  <input type="text" required value={fiat} onChange={e => setFiat(e.target.value.toUpperCase())} className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-white" placeholder="ETB" />
                </div>
                <div className="flex-1">
                  <label className="block text-xs font-medium text-slate-400 mb-1">Price</label>
                  <input type="number" step="0.01" required value={price} onChange={e => setPrice(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-white" placeholder="115" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-2">Accepted Payment Banks (Select multiple)</label>
                <div className="grid grid-cols-2 gap-2">
                  {banks.map(bank => (
                    <button
                      key={bank}
                      type="button"
                      onClick={() => togglePaymentMethod(bank)}
                      className={`px-3 py-2 rounded-xl text-xs font-medium border transition-colors ${
                        paymentMethods.includes(bank)
                          ? 'bg-blue-600/20 border-blue-500 text-white'
                          : 'bg-slate-800 border-slate-700 text-slate-400 hover:bg-slate-700'
                      }`}
                    >
                      {bank}
                    </button>
                  ))}
                </div>
              </div>

              {paymentMethods.length > 0 && (
                <div className="space-y-3">
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-2 ml-1">Account Details for Selected Banks</label>
                  {paymentMethods.map(bank => (
                    <div key={bank} className="animate-in slide-in-from-left-2 duration-200">
                      <div className="flex justify-between items-center mb-1 ml-1">
                        <span className="text-xs font-medium text-slate-300">{bank}</span>
                      </div>
                      <input 
                        type="text" 
                        required 
                        value={paymentAccounts[bank] || ''} 
                        onChange={e => setPaymentAccounts(prev => ({...prev, [bank]: e.target.value}))} 
                        className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-white focus:border-blue-500 focus:outline-none transition-colors" 
                        placeholder={`Account no / Phone for ${bank}`} 
                      />
                    </div>
                  ))}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Total Amount ({asset})</label>
                <input type="number" required value={amount} onChange={e => setAmount(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-white" placeholder={`Amount of ${asset}`} />
              </div>

              <div className="flex gap-3 mt-6">
                <button type="button" onClick={() => { setShowPostModal(false); setEditingAd(null); }} className="flex-1 py-3 rounded-xl font-medium bg-slate-800 text-slate-300 hover:bg-slate-700">Cancel</button>
                {editingAd && (
                  <button type="button" onClick={handleCloseAd} disabled={loading} className="py-3 px-4 rounded-xl font-medium bg-red-600/20 text-red-500 border border-red-500/20 hover:bg-red-600/30">Close Ad</button>
                )}
                <button type="submit" disabled={loading} className="flex-1 py-3 rounded-xl font-medium bg-blue-600 text-white hover:bg-blue-500 disabled:opacity-50">{editingAd ? 'Save Edit' : 'Post Ad'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {tradeModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-5">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 w-full max-w-sm">
            <h3 className="text-xl font-bold mb-2 text-white">
              {tradeModal.type === 'sell' ? 'Buy ' : 'Sell '} {tradeModal.asset || 'USDT'} {tradeModal.type === 'sell' ? 'from ' : 'to '} {tradeModal.userName}
            </h3>
            <p className="text-sm text-slate-400 mb-4">Price: {tradeModal.price} {tradeModal.fiat}/{tradeModal.asset || 'USDT'}</p>
            <form onSubmit={handleTrade} className="space-y-4">
              {tradeModal.type === 'sell' && (
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-2">Select Your Payment Bank</label>
                  <div className="grid grid-cols-2 gap-2">
                    {(tradeModal.paymentMethods || [tradeModal.paymentMethod]).map((bank: string) => (
                      <button
                        key={bank}
                        type="button"
                        onClick={() => setTradePaymentMethod(bank)}
                        className={`px-3 py-2 rounded-xl text-xs font-medium border transition-colors ${
                          tradePaymentMethod === bank
                            ? 'bg-blue-600/20 border-blue-500 text-white'
                            : 'bg-slate-800 border-slate-700 text-slate-400 hover:bg-slate-700'
                        }`}
                      >
                        {bank}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Amount to Trade ({tradeModal.asset || 'USDT'})</label>
                <input type="number" step="0.01" max={tradeModal.remaining} required value={tradeAmount} onChange={e => setTradeAmount(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-white" placeholder={`Max ${tradeModal.remaining} ${tradeModal.asset || 'USDT'}`} />
              </div>
              <div className="p-3 bg-slate-800/50 rounded-xl border border-slate-700">
                <p className="text-xs text-slate-400 mb-1">You will {tradeModal.type === 'sell' ? 'pay' : 'receive'}:</p>
                <p className="text-lg font-bold text-white">{(parseFloat(tradeAmount || '0') * tradeModal.price).toFixed(2)} {tradeModal.fiat}</p>
              </div>
              <div className="flex gap-3 mt-6">
                <button type="button" onClick={() => { setTradeModal(null); setTradeAmount(''); }} className="flex-1 py-3 rounded-xl font-medium bg-slate-800 text-slate-300 hover:bg-slate-700">Cancel</button>
                <button type="submit" disabled={loading} className="flex-1 py-3 rounded-xl font-medium bg-blue-600 text-white hover:bg-blue-500 disabled:opacity-50">Submit Trade</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
