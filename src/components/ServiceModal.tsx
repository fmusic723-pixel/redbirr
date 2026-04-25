import React, { useState } from 'react';
import { ArrowLeft, Send, Store, Smartphone, Landmark, CreditCard, Landmark as BankIcon } from 'lucide-react';
import { collection, addDoc, serverTimestamp, query, where, getDocs, runTransaction, doc } from 'firebase/firestore';
import { db } from '../firebase';
import { handleFirestoreError, OperationType } from '../lib/firestore-errors';

export default function ServiceModal({ type, user, userData, onClose, onSuccess, initialRecipient = '' }: any) {
  const [amount, setAmount] = useState('');
  const [recipient, setRecipient] = useState(initialRecipient);
  const [bankName, setBankName] = useState('BSC (BEP20)');
  const [accountNumber, setAccountNumber] = useState('');
  const [provider, setProvider] = useState('Ethiotelecom');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [loading, setLoading] = useState(false);
  const [recipientName, setRecipientName] = useState<string | null>(null);
  const [recipientId, setRecipientId] = useState<string | null>(null);
  const [memo, setMemo] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'crypto' | 'bank' | 'card'>('crypto');
  const [showConfirm, setShowConfirm] = useState(false);
  
  // Card specific fields
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvv, setCvv] = useState('');
  
  // Bank specific fields
  const [selectedBank, setSelectedBank] = useState('Commercial Bank of Ethiopia (CBE)');
  const [transferRef, setTransferRef] = useState('');
  
  // Withdraw specific fields
  const [withdrawMethod, setWithdrawMethod] = useState<'crypto' | 'bank'>('crypto');
  const [bankAccountNum, setBankAccountNum] = useState('');
  const [bankAccountName, setBankAccountName] = useState('');

  React.useEffect(() => {
    if (initialRecipient) {
      handleVerifyRecipient();
    }
  }, [initialRecipient]);

  const banks = [
    'BSC (BEP20)',
    'TRC20 (TRON)',
    'ERC20 (ETH)',
    'Plasma'
  ];

  const ethiopianBanks = [
    'Commercial Bank of Ethiopia (CBE)',
    'Dashen Bank',
    'Awash Bank',
    'Bank of Abyssinia',
    'Hibret Bank',
    'Telebirr (TeleBirr Wallet)',
    'CBE Birr',
    'Amhara Bank'
  ];

  const adminBankAccounts: Record<string, { account: string, name: string }> = {
    'Commercial Bank of Ethiopia (CBE)': { account: '1000123456789', name: 'RedBirr Financial' },
    'Dashen Bank': { account: '9876543210', name: 'RedBirr Payments' },
    'Awash Bank': { account: '5566778899', name: 'RedBirr Group' },
    'Bank of Abyssinia': { account: '4433221100', name: 'RedBirr Global' },
    'Telebirr (TeleBirr Wallet)': { account: '0912345678', name: 'RedBirr Wallet' },
  };

  const adminAddresses: Record<string, string> = {
    'BSC (BEP20)': '0xa58e95a17fff0b983cd62877ad97e5d33ea1a332',
    'TRC20 (TRON)': 'TUAobuzHBTBZjvLHaCML4hqsmmat6ECutY',
    'ERC20 (ETH)': '0xa58e95a17fff0b983cd62877ad97e5d33ea1a332',
    'Plasma': '0xa58e95a17fff0b983cd62877ad97e5d33ea1a332'
  };

  const config = {
    send: { title: 'Send USDT', icon: Send, color: 'text-blue-400', bg: 'bg-blue-500/20' },
    merchant: { title: 'Merchant Pay', icon: Store, color: 'text-purple-400', bg: 'bg-purple-500/20' },
    airtime: { title: 'Buy Airtime', icon: Smartphone, color: 'text-green-400', bg: 'bg-green-500/20' },
    withdraw: { title: 'USDT Withdrawal', icon: Landmark, color: 'text-orange-400', bg: 'bg-orange-500/20' },
    deposit: { title: 'USDT Deposit', icon: Landmark, color: 'text-emerald-400', bg: 'bg-emerald-500/20' },
  }[type as 'send' | 'merchant' | 'airtime' | 'withdraw' | 'deposit'];

  const handleVerifyRecipient = async () => {
    if (!recipient) return;
    setLoading(true);
    setRecipientName(null);
    setRecipientId(null);
    try {
      if (type === 'send') {
        const cleanRecipient = recipient.replace('@', '');
        const q = query(collection(db, 'public_profiles'), where('username', '==', cleanRecipient));
        const querySnapshot = await getDocs(q);
        
        if (!querySnapshot.empty) {
          const docSnap = querySnapshot.docs[0];
          setRecipientName(docSnap.data().fullName);
          setRecipientId(docSnap.id);
        } else {
          alert('User not found.');
        }
      } else if (type === 'merchant') {
        const q = query(collection(db, 'merchants'), where('merchantId', '==', recipient));
        const querySnapshot = await getDocs(q);
        
        if (!querySnapshot.empty) {
          const docSnap = querySnapshot.docs[0];
          setRecipientName(docSnap.data().name);
          setRecipientId(docSnap.id);
        } else {
          alert('Merchant not found.');
        }
      }
    } catch (error: any) {
      handleFirestoreError(error, OperationType.GET, type === 'send' ? 'public_profiles' : 'merchants');
    } finally {
      setLoading(false);
    }
  };

  const handleInitialSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const isVerified = userData?.nationalId && userData?.nationalId.length > 5;
    if (!isVerified) {
      alert("Verification required. Please link your National ID, Passport, or Driver's License in profile settings.");
      return;
    }
    if ((type === 'send' || type === 'merchant') && !recipientName) {
      alert('Please verify the recipient first.');
      return;
    }
    setShowConfirm(true);
  };

  const confirmSubmit = async () => {
    setShowConfirm(false);
    setLoading(true);

    try {
      if (type === 'send' && recipientId) {
        if (recipientId === user.uid) {
          throw new Error("You cannot send money to yourself.");
        }

        const senderTxData = {
          id: Date.now().toString(), 
          userId: user.uid, 
          amount: parseFloat(amount), 
          type: 'transfer', 
          status: 'pending', 
          recipientId: recipientId,
          description: `Transfer to @${recipientName} (Pending Admin Approval)`, 
          createdAt: serverTimestamp()
        };
        await addDoc(collection(db, 'transactions'), senderTxData);

        const localTx = {
          id: senderTxData.id,
          userId: user.uid,
          amount: parseFloat(amount),
          type: 'transfer',
          status: 'pending',
          description: senderTxData.description,
          createdAt: { toDate: () => new Date() }
        };
        onSuccess(localTx);
        return;
      }

      const txData: any = {
        id: Date.now().toString(),
        userId: user.uid,
        amount: parseFloat(amount),
        status: 'pending',
        createdAt: serverTimestamp(),
      };

      if (type === 'merchant') {
        txData.type = 'payment';
        txData.recipient = recipient;
        txData.merchantName = recipientName;
        txData.description = `Merchant Payment to ${recipientName}`;
      } else if (type === 'airtime') {
        txData.type = 'payment';
        txData.provider = provider;
        txData.phoneNumber = phoneNumber;
        txData.description = `Airtime purchase (${provider}) for ${phoneNumber}`;
      } else if (type === 'withdraw') {
        txData.type = 'withdraw';
        txData.withdrawMethod = withdrawMethod;
        
        if (withdrawMethod === 'crypto') {
          txData.bankName = bankName;
          txData.accountNumber = accountNumber;
          txData.description = `Crypto Withdrawal (${bankName}) to ${accountNumber}`;
        } else {
          txData.bankName = selectedBank;
          txData.accountNumber = bankAccountNum;
          txData.accountName = bankAccountName;
          txData.description = `Bank Withdrawal (${selectedBank}) to ${bankAccountNum} (${bankAccountName})`;
        }
        
        if (memo) txData.memo = memo;
      } else if (type === 'deposit') {
        txData.type = 'deposit';
        txData.paymentMethod = paymentMethod;
        
        if (paymentMethod === 'crypto') {
          txData.bankName = bankName;
          txData.accountNumber = accountNumber;
          txData.description = `Crypto Deposit (${bankName}) - TxID: ${accountNumber}`;
        } else if (paymentMethod === 'bank') {
          txData.bankName = selectedBank;
          txData.accountNumber = transferRef;
          txData.description = `Bank Transfer Deposit (${selectedBank}) - Ref: ${transferRef}`;
        } else if (paymentMethod === 'card') {
          txData.bankName = 'Credit/Debit Card';
          txData.accountNumber = cardNumber.slice(-4).padStart(16, '*');
          txData.description = `Card Deposit (ending in ${cardNumber.slice(-4)})`;
        }
      }

      await addDoc(collection(db, 'transactions'), txData);
      
      // For pending transactions, we also show a receipt
      const localTxPending = {
        ...txData,
        createdAt: { toDate: () => new Date() }
      };
      onSuccess(localTxPending);
    } catch (error: any) {
      handleFirestoreError(error, OperationType.WRITE, 'transactions');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#020617] flex flex-col animate-in slide-in-from-bottom-full duration-300">
      <div className="px-5 pt-12 pb-6 bg-[#020617]/90 backdrop-blur-md sticky top-0 z-10 border-b border-slate-800 flex items-center gap-3">
        <button onClick={onClose} className="p-2 bg-slate-800 rounded-full hover:bg-slate-700 transition-colors">
          <ArrowLeft size={20} className="text-slate-300" />
        </button>
        <div className="flex items-center gap-2">
          <div className={`w-8 h-8 rounded-full ${config.bg} flex items-center justify-center`}>
            <config.icon size={16} className={config.color} />
          </div>
          <h1 className="text-xl font-bold text-white">{config.title}</h1>
        </div>
      </div>

      <div className="p-5 flex-1 overflow-y-auto">
        <div className="bg-slate-900/50 border border-slate-800 rounded-3xl p-6">
          <form onSubmit={handleInitialSubmit} className="space-y-5">
            
            {/* Amount Field (Common) */}
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1 ml-1">Amount (USDT)</label>
              <input 
                type="number" 
                required 
                min="1"
                value={amount} 
                onChange={e => setAmount(e.target.value)} 
                className="w-full bg-slate-800/50 border border-slate-700 rounded-xl px-4 py-3 text-white placeholder-slate-500 focus:outline-none focus:border-blue-500" 
                placeholder="0.00" 
              />
              {(type === 'send' || type === 'merchant') && (
                <p className="text-[10px] text-green-400 mt-1 ml-1">0% Fee applied.</p>
              )}
            </div>

            {/* Deposit Method Selection */}
            {type === 'deposit' && (
              <div className="flex gap-2 p-1 bg-slate-800 rounded-xl border border-slate-700">
                <button 
                  type="button"
                  onClick={() => setPaymentMethod('crypto')}
                  className={`flex-1 flex flex-col items-center gap-1 py-3 rounded-lg transition-all ${paymentMethod === 'crypto' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
                >
                  <Landmark size={18} />
                  <span className="text-[10px] font-bold">Crypto</span>
                </button>
                <button 
                  type="button"
                  onClick={() => setPaymentMethod('bank')}
                  className={`flex-1 flex flex-col items-center gap-1 py-3 rounded-lg transition-all ${paymentMethod === 'bank' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
                >
                  <BankIcon size={18} />
                  <span className="text-[10px] font-bold">Bank</span>
                </button>
                <button 
                  type="button"
                  onClick={() => setPaymentMethod('card')}
                  className={`flex-1 flex flex-col items-center gap-1 py-3 rounded-lg transition-all ${paymentMethod === 'card' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
                >
                  <CreditCard size={18} />
                  <span className="text-[10px] font-bold">Card</span>
                </button>
              </div>
            )}

            {/* Send Money Fields */}
            {type === 'send' && (
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1 ml-1">Recipient App ID / Username</label>
                <div className="flex gap-2">
                  <input 
                    type="text" 
                    required 
                    value={recipient} 
                    onChange={e => { setRecipient(e.target.value); setRecipientName(null); }} 
                    className="flex-1 bg-slate-800/50 border border-slate-700 rounded-xl px-4 py-3 text-white placeholder-slate-500 focus:outline-none focus:border-blue-500" 
                    placeholder="@username" 
                  />
                  <button type="button" onClick={handleVerifyRecipient} className="bg-blue-600 hover:bg-blue-500 text-white px-4 rounded-xl font-medium transition-colors">
                    Verify
                  </button>
                </div>
                {recipientName && (
                  <div className="mt-2 p-3 bg-green-500/10 border border-green-500/20 rounded-xl flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-green-500"></div>
                    <span className="text-sm text-green-400 font-medium">Verified: {recipientName}</span>
                  </div>
                )}
                <p className="text-[10px] text-slate-500 mt-1 ml-1">Send money directly to another user using their App ID.</p>
              </div>
            )}

            {/* Merchant Pay Fields */}
            {type === 'merchant' && (
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1 ml-1">Merchant ID</label>
                <div className="flex gap-2">
                  <input 
                    type="text" 
                    required 
                    value={recipient} 
                    onChange={e => { setRecipient(e.target.value); setRecipientName(null); }} 
                    className="flex-1 bg-slate-800/50 border border-slate-700 rounded-xl px-4 py-3 text-white placeholder-slate-500 focus:outline-none focus:border-blue-500" 
                    placeholder="Enter Merchant ID" 
                  />
                  <button type="button" onClick={handleVerifyRecipient} className="bg-blue-600 hover:bg-blue-500 text-white px-4 rounded-xl font-medium transition-colors">
                    Verify
                  </button>
                </div>
                {recipientName && (
                  <div className="mt-2 p-3 bg-green-500/10 border border-green-500/20 rounded-xl flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-green-500"></div>
                    <span className="text-sm text-green-400 font-medium">Verified: {recipientName}</span>
                  </div>
                )}
              </div>
            )}

            {/* Airtime Fields */}
            {type === 'airtime' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1 ml-1">Provider</label>
                  <select 
                    value={provider} 
                    onChange={e => setProvider(e.target.value)} 
                    className="w-full bg-slate-800/50 border border-slate-700 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-blue-500 appearance-none"
                  >
                    <option value="Ethiotelecom">Ethiotelecom</option>
                    <option value="Safaricom">Safaricom</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1 ml-1">Phone Number</label>
                  <input 
                    type="tel" 
                    required 
                    value={phoneNumber} 
                    onChange={e => setPhoneNumber(e.target.value)} 
                    className="w-full bg-slate-800/50 border border-slate-700 rounded-xl px-4 py-3 text-white placeholder-slate-500 focus:outline-none focus:border-blue-500" 
                    placeholder="09... or 07..." 
                  />
                </div>
              </>
            )}

            {/* Withdraw Method Selection */}
            {type === 'withdraw' && (
              <div className="flex gap-2 p-1 bg-slate-800 rounded-xl border border-slate-700">
                <button 
                  type="button"
                  onClick={() => setWithdrawMethod('crypto')}
                  className={`flex-1 flex flex-col items-center gap-1 py-3 rounded-lg transition-all ${withdrawMethod === 'crypto' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
                >
                  <Landmark size={18} />
                  <span className="text-[10px] font-bold">Crypto</span>
                </button>
                <button 
                  type="button"
                  onClick={() => setWithdrawMethod('bank')}
                  className={`flex-1 flex flex-col items-center gap-1 py-3 rounded-lg transition-all ${withdrawMethod === 'bank' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
                >
                  <BankIcon size={18} />
                  <span className="text-[10px] font-bold">Local Bank</span>
                </button>
              </div>
            )}

            {/* Traditional Deposit Fields */}
            {type === 'deposit' && paymentMethod === 'bank' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1 ml-1">Select Local Bank</label>
                  <select 
                    value={selectedBank} 
                    onChange={e => setSelectedBank(e.target.value)} 
                    className="w-full bg-slate-800/50 border border-slate-700 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-blue-500 appearance-none"
                  >
                    {ethiopianBanks.map(bank => (
                      <option key={bank} value={bank}>{bank}</option>
                    ))}
                  </select>
                </div>
                
                {adminBankAccounts[selectedBank] && (
                  <div className="bg-blue-500/10 border border-blue-500/20 p-4 rounded-xl text-center">
                    <p className="text-xs text-blue-400 font-medium mb-1 tracking-wide uppercase">Transfer to</p>
                    <p className="text-base font-bold text-white mb-0.5">{adminBankAccounts[selectedBank].name}</p>
                    <p className="text-xl font-mono text-blue-400 font-bold select-all">{adminBankAccounts[selectedBank].account}</p>
                    <p className="text-[10px] text-slate-400 mt-2 italic">Please make the transfer and provide the reference ID below.</p>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1 ml-1">Transfer Reference ID</label>
                  <input 
                    type="text" 
                    required 
                    value={transferRef} 
                    onChange={e => setTransferRef(e.target.value)} 
                    className="w-full bg-slate-800/50 border border-slate-700 rounded-xl px-4 py-3 text-white placeholder-slate-500 focus:outline-none focus:border-blue-500" 
                    placeholder="Enter FT number or Ref ID" 
                  />
                </div>
              </div>
            )}

            {type === 'deposit' && paymentMethod === 'card' && (
              <div className="space-y-4">
                <div className="p-4 bg-slate-800/50 border border-slate-700 rounded-2xl">
                  <div className="flex justify-between items-center mb-4">
                    <CreditCard size={20} className="text-slate-400" />
                    <div className="flex gap-2">
                       <div className="w-8 h-5 bg-slate-700 rounded"></div>
                       <div className="w-8 h-5 bg-slate-700 rounded"></div>
                    </div>
                  </div>
                  <div className="space-y-4">
                    <input 
                      type="text" 
                      required 
                      maxLength={16}
                      value={cardNumber}
                      onChange={e => setCardNumber(e.target.value.replace(/\D/g, ''))}
                      placeholder="Card Number" 
                      className="w-full bg-transparent border-b border-slate-600 py-1 text-lg font-mono text-white placeholder-slate-600 focus:outline-none focus:border-blue-500 transition-colors" 
                    />
                    <div className="flex gap-4">
                       <input 
                        type="text" 
                        required 
                        maxLength={5}
                        value={expiry}
                        onChange={e => setExpiry(e.target.value)}
                        placeholder="MM/YY" 
                        className="w-1/2 bg-transparent border-b border-slate-600 py-1 font-mono text-white placeholder-slate-600 focus:outline-none focus:border-blue-500 transition-colors" 
                      />
                       <input 
                        type="password" 
                        required 
                        maxLength={3}
                        value={cvv}
                        onChange={e => setCvv(e.target.value.replace(/\D/g, ''))}
                        placeholder="CVV" 
                        className="w-1/2 bg-transparent border-b border-slate-600 py-1 font-mono text-white placeholder-slate-600 focus:outline-none focus:border-blue-500 transition-colors" 
                      />
                    </div>
                  </div>
                </div>
                <p className="text-[10px] text-slate-500 text-center">Secure 256-bit SSL encrypted payment processing.</p>
              </div>
            )}

            {/* Withdraw Local Bank Fields */}
            {type === 'withdraw' && withdrawMethod === 'bank' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1 ml-1">Select Bank</label>
                  <select 
                    value={selectedBank} 
                    onChange={e => setSelectedBank(e.target.value)} 
                    className="w-full bg-slate-800/50 border border-slate-700 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-blue-500 appearance-none"
                  >
                    {ethiopianBanks.map(bank => (
                      <option key={bank} value={bank}>{bank}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1 ml-1">Account Number</label>
                  <input 
                    type="text" 
                    required 
                    value={bankAccountNum} 
                    onChange={e => setBankAccountNum(e.target.value)} 
                    className="w-full bg-slate-800/50 border border-slate-700 rounded-xl px-4 py-3 text-white placeholder-slate-500 focus:outline-none focus:border-blue-500" 
                    placeholder="Enter account number" 
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1 ml-1">Account Holder Name</label>
                  <input 
                    type="text" 
                    required 
                    value={bankAccountName} 
                    onChange={e => setBankAccountName(e.target.value)} 
                    className="w-full bg-slate-800/50 border border-slate-700 rounded-xl px-4 py-3 text-white placeholder-slate-500 focus:outline-none focus:border-blue-500" 
                    placeholder="Enter full name" 
                  />
                </div>
              </div>
            )}

            {/* Withdraw / Deposit Crypto Fields */}
            {((type === 'withdraw' && withdrawMethod === 'crypto') || (type === 'deposit' && paymentMethod === 'crypto')) && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1 ml-1">Select Network</label>
                  <select 
                    value={bankName} 
                    onChange={e => setBankName(e.target.value)} 
                    className="w-full bg-slate-800/50 border border-slate-700 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-blue-500 appearance-none"
                  >
                    {banks.map(bank => (
                      <option key={bank} value={bank}>{bank}</option>
                    ))}
                  </select>
                </div>
                {type === 'deposit' && (
                  <div className="bg-blue-500/10 border border-blue-500/20 p-4 rounded-xl mt-2 text-center">
                    <p className="text-xs text-blue-400 font-medium mb-2 uppercase tracking-wide">Send USDT to this Address</p>
                    <p className="text-sm font-mono text-white break-all select-all font-bold">
                      {adminAddresses[bankName]}
                    </p>
                    <p className="text-[10px] text-slate-400 mt-2">Make sure you only send USDT via {bankName} network to this address, otherwise your funds may be lost.</p>
                  </div>
                )}
                {type === 'withdraw' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-400 mb-1 ml-1">Wallet Address</label>
                    <input 
                      type="text" 
                      required 
                      value={accountNumber} 
                      onChange={e => setAccountNumber(e.target.value)} 
                      className="w-full bg-slate-800/50 border border-slate-700 rounded-xl px-4 py-3 text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 font-mono text-sm" 
                      placeholder="Enter wallet address" 
                    />
                  </div>
                )}
                {type === 'withdraw' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-400 mb-1 ml-1">Memo (Optional)</label>
                    <input 
                      type="text" 
                      value={memo} 
                      onChange={e => setMemo(e.target.value)} 
                      className="w-full bg-slate-800/50 border border-slate-700 rounded-xl px-4 py-3 text-white placeholder-slate-500 focus:outline-none focus:border-blue-500" 
                      placeholder="Leave blank if not required" 
                    />
                  </div>
                )}
                {type === 'deposit' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-400 mb-1 ml-1">
                      Transaction Hash / TxID
                    </label>
                    <input 
                      type="text" 
                      required 
                      value={accountNumber} 
                      onChange={e => setAccountNumber(e.target.value)} 
                      className="w-full bg-slate-800/50 border border-slate-700 rounded-xl px-4 py-3 text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 font-mono text-sm" 
                      placeholder="Enter transaction hash" 
                    />
                  </div>
                )}
              </>
            )}

            <button 
              type="submit" 
              disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-500 text-white font-semibold py-3.5 rounded-xl transition-colors mt-6 disabled:opacity-50"
            >
              {loading ? 'Processing...' : 'Confirm & Submit'}
            </button>
          </form>
        </div>
      </div>

      {showConfirm && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-[60] animate-in fade-in">
          <div className="bg-[#020617] border border-slate-700 p-6 rounded-3xl w-full max-w-sm shadow-2xl relative">
            <h2 className="text-xl font-bold text-white mb-2">Confirm Transaction</h2>
            <p className="text-slate-400 text-sm mb-6">Are you sure you want to proceed with this transaction? This action cannot be undone.</p>
            <div className="bg-slate-900 rounded-xl p-4 mb-6 border border-slate-800">
              <div className="flex justify-between items-center mb-2">
                <span className="text-slate-500 text-xs font-medium">Type</span>
                <span className="text-slate-300 text-sm capitalize">{type}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500 text-xs font-medium">Amount</span>
                <span className="text-white font-bold">{amount} USDT</span>
              </div>
            </div>
            <div className="flex gap-3">
              <button 
                onClick={() => setShowConfirm(false)}
                className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 text-white rounded-xl font-medium transition-colors"
              >
                Cancel
              </button>
              <button 
                onClick={confirmSubmit}
                disabled={loading}
                className="flex-1 py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-medium transition-colors disabled:opacity-50"
              >
                {loading ? 'Processing...' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
