import React, { useState, useEffect } from 'react';
import { db } from '../firebase';
import { collection, query, onSnapshot, doc, updateDoc, addDoc, serverTimestamp, getDocs, where } from 'firebase/firestore';
import { Users, Activity, CheckCircle, XCircle, LogOut, LayoutGrid, ArrowLeft, Store, FileText, Send, Eye, Link, Plus, Minus, Filter } from 'lucide-react';
import { auth } from '../firebase';
import ReceiptModal from './ReceiptModal';
import { handleFirestoreError, OperationType } from '../lib/firestore-errors';

export default function AdminPanel({ onLogout, onBack }: { onLogout: () => void, onBack?: () => void }) {
  const [users, setUsers] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [miniApps, setMiniApps] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [merchants, setMerchants] = useState<any[]>([]);
  const [virtualCards, setVirtualCards] = useState<any[]>([]);
  const [p2pAds, setP2pAds] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'users' | 'transactions' | 'miniapps' | 'products' | 'merchants' | 'virtual_cards' | 'p2p_ads'>('users');
  const [userTypeFilter, setUserTypeFilter] = useState<'all' | 'user' | 'merchant' | 'admin'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [newMerchantName, setNewMerchantName] = useState('');
  const [newMerchantBank, setNewMerchantBank] = useState('');
  const [newMerchantWallet, setNewMerchantWallet] = useState('');
  const [newMerchantCategory, setNewMerchantCategory] = useState('Retail');
  const [newMerchantIcon, setNewMerchantIcon] = useState('🛒');
  const [selectedTx, setSelectedTx] = useState<any>(null);
  const [selectedUserDocs, setSelectedUserDocs] = useState<any>(null);
  const [pushMessage, setPushMessage] = useState('');
  const [isSendingPush, setIsSendingPush] = useState(false);
  const [editingBalance, setEditingBalance] = useState<{userId: string, amount: string} | null>(null);

  // Virtual Card Approval Modal State
  const [approveCardModal, setApproveCardModal] = useState<any>(null);
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvc, setCardCvc] = useState('');
  const [cardholderName, setCardholderName] = useState('');

  useEffect(() => {
    const qUsers = query(collection(db, 'users'));
    const unsubUsers = onSnapshot(qUsers, (snapshot) => {
      setUsers(snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id })));
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'users');
    });

    const qTx = query(collection(db, 'transactions'));
    const unsubTx = onSnapshot(qTx, (snapshot) => {
      setTransactions(snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id })));
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'transactions');
    });

    const qApps = query(collection(db, 'miniApps'));
    const unsubApps = onSnapshot(qApps, (snapshot) => {
      setMiniApps(snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id })));
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'miniApps');
    });

    const qProducts = query(collection(db, 'products'));
    const unsubProducts = onSnapshot(qProducts, (snapshot) => {
      setProducts(snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id })));
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'products');
    });

    const qMerchants = query(collection(db, 'merchants'));
    const unsubMerchants = onSnapshot(qMerchants, (snapshot) => {
      setMerchants(snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id })));
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'merchants');
    });

    const qCards = query(collection(db, 'virtual_cards'));
    const unsubCards = onSnapshot(qCards, (snapshot) => {
      setVirtualCards(snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id })));
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'virtual_cards');
    });

    const qAds = query(collection(db, 'p2p_ads'));
    const unsubAds = onSnapshot(qAds, (snapshot) => {
      setP2pAds(snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id })));
    });

    return () => {
      unsubUsers();
      unsubTx();
      unsubApps();
      unsubProducts();
      unsubMerchants();
      unsubCards();
      unsubAds();
    };
  }, []);

  const [editingPhone, setEditingPhone] = useState<{userId: string, phone: string} | null>(null);

  const handleAdStatus = async (adId: string, status: 'open' | 'rejected') => {
    try {
      await updateDoc(doc(db, 'p2p_ads', adId), { status });
      alert('P2P Ad ' + status + ' successfully.');
    } catch(err) {
      alert('Failed to update P2P Ad status.');
    }
  };

  const handleSavePhone = async (userId: string) => {
    if (!editingPhone) return;
    try {
      await updateDoc(doc(db, 'users', userId), { phone: editingPhone.phone, phoneStatus: 'linked' });
      setEditingPhone(null);
      alert('User phone number updated and linked.');
    } catch(err) {
      alert('Failed to update phone number.');
    }
  };

  const handleSendPhoneCode = async (user: any) => {
    const userId = typeof user === 'string' ? user : user.id;
    const userName = typeof user === 'string' ? 'User' : user.fullName;
    
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    try {
      await updateDoc(doc(db, 'users', userId), { 
        phoneVerificationCode: code,
        phoneStatus: 'pending'
      });
      
      // Create notification
      await addDoc(collection(db, 'notifications'), {
        userId: userId,
        title: "Phone Verification Code",
        message: `Your phone verification code is ${code}. Please enter it in your profile settings to link your phone.`,
        type: 'system',
        read: false,
        createdAt: serverTimestamp()
      });
      
      alert(`Verification code ${code} sent to user ${userName}`);
    } catch (err) {
      alert("Failed to send verification code.");
    }
  };

  const handleUserStatus = async (userId: string, status: 'approved' | 'rejected' | 'banned') => {
    try {
      await updateDoc(doc(db, 'users', userId), { status });
      if (status === 'approved') {
        await addDoc(collection(db, 'notifications'), {
          id: Date.now().toString(),
          userId: userId,
          title: 'Account Approved',
          message: 'Congratulations! Your account has been approved by the administrator. Thanks for using redbirr. You can now use all features.',
          type: 'approval',
          read: false,
          createdAt: serverTimestamp()
        });
      } else if (status === 'rejected') {
        await addDoc(collection(db, 'notifications'), {
          id: Date.now().toString(),
          userId: userId,
          title: 'Verification Rejected',
          message: 'Your documents were not correct. Please review your information and try submitting again. Wait for approval from the admin.',
          type: 'system',
          read: false,
          createdAt: serverTimestamp()
        });
      }
    } catch (error) {
      console.error("Error updating user status:", error);
      alert("Failed to update user status.");
    }
  };

  const handleGlobalPush = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pushMessage.trim()) return;
    setIsSendingPush(true);
    try {
      // Create a global notification logic (simplest way is to add to each user)
      const usersSnap = await getDocs(query(collection(db, 'users')));
      
      const promises = usersSnap.docs.map(userDoc => {
        return addDoc(collection(db, 'notifications'), {
          id: Date.now().toString() + Math.random().toString(36).substring(7),
          userId: userDoc.id,
          title: 'Admin Message',
          message: pushMessage,
          type: 'system',
          read: false,
          createdAt: serverTimestamp()
        });
      });
      
      await Promise.all(promises);
      setPushMessage('');
      alert('Message sent to all users successfully!');
    } catch (err) {
      console.error("Error sending push:", err);
      alert('Failed to send push notification.');
    } finally {
      setIsSendingPush(false);
    }
  };

  const handleTransactionStatus = async (txId: string, status: 'approved' | 'rejected') => {
    console.log(`Updating transaction ${txId} to ${status}`);
    try {
      await updateDoc(doc(db, 'transactions', txId), { status });
      console.log("Transaction status updated in Firestore");
      
      const tx = transactions.find(t => t.id === txId);
      if (!tx) {
        console.error("Transaction not found in local state:", txId);
        return;
      }

      if (status === 'approved') {
        const user = users.find(u => u.uid === tx.userId);
        if (user) {
          if ((tx.type === 'withdraw' || tx.type === 'payment' || tx.type === 'transfer') && user.balance < tx.amount) {
            alert(`User has insufficient balance (${user.balance}) for this ${tx.type} of ${tx.amount}.`);
            return;
          }

          let newBalance = user.balance;
          if (tx.type === 'deposit') {
            newBalance += tx.amount;
          } else if (tx.type === 'withdraw' || tx.type === 'payment' || tx.type === 'transfer') {
            newBalance -= tx.amount;
          }
          
          console.log(`Updating user ${user.uid} balance from ${user.balance} to ${newBalance}`);
          await updateDoc(doc(db, 'users', user.uid), { balance: newBalance });
          console.log("User balance updated");

          if (tx.type === 'transfer' && tx.recipientId) {
            const recipient = users.find(u => u.uid === tx.recipientId);
            if (recipient) {
               await updateDoc(doc(db, 'users', recipient.uid), { balance: recipient.balance + tx.amount });
               await addDoc(collection(db, 'notifications'), {
                 id: Date.now().toString(),
                 userId: tx.recipientId,
                 title: 'Money Received',
                 message: `You received ${tx.amount} USDT from ${user.fullName}.`,
                 type: 'transaction',
                 read: false,
                 createdAt: serverTimestamp()
               });
            }
          }
        } else {
          console.warn("User not found for transaction:", tx.userId);
        }
        
        await addDoc(collection(db, 'notifications'), {
          id: Date.now().toString(),
          userId: tx.userId,
          title: 'Transaction Approved',
          message: `Your ${tx.type} of ${tx.amount} USDT has been approved.`,
          type: 'transaction',
          read: false,
          createdAt: serverTimestamp()
        });
      } else if (status === 'rejected') {
        await addDoc(collection(db, 'notifications'), {
          id: Date.now().toString(),
          userId: tx.userId,
          title: 'Transaction Rejected',
          message: `Your ${tx.type} of ${tx.amount} USDT has been rejected.`,
          type: 'system',
          read: false,
          createdAt: serverTimestamp()
        });
      }
      console.log("Transaction processing complete");
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'transactions/users/notifications');
    }
  };


  const handleApproveUpgrade = async (userId: string) => {
    try {
      await updateDoc(doc(db, 'users', userId), { role: 'merchant', upgradeStatus: 'approved' });
      alert('User upgraded to merchant successfully.');
      await addDoc(collection(db, 'notifications'), {
        id: Date.now().toString(),
        userId: userId,
        title: 'Account Upgraded',
        message: `Your request was approved. You're now a Merchant!`,
        type: 'approval',
        read: false,
        createdAt: serverTimestamp()
      });
    } catch(err) {
      alert("Failed to upgrade user.");
    }
  };

  const handleAdjustBalance = async (userId: string, amount: number, type: 'up' | 'down' | 'set') => {
    try {
      const user = users.find(u => u.id === userId);
      if (!user) return;
      
      let newBalance = user.balance;
      if (type === 'up') newBalance += amount;
      else if (type === 'down') newBalance -= amount;
      else if (type === 'set') newBalance = amount;
      
      if (newBalance < 0 && (type === 'down' || type === 'set')) {
        alert("User balance cannot be negative.");
        return;
      }

      await updateDoc(doc(db, 'users', userId), { balance: newBalance });
      
      let actionWord = '';
      if (type === 'up') actionWord = 'added to';
      else if (type === 'down') actionWord = 'deducted from';
      else if (type === 'set') actionWord = 'set for';

      // Simulate sending real-time email from admin gmail
      console.log(`[Email Simulator] Sending actual receipt to ${user.email} from moneypluscredit.me@gmail.com...`);

      await addDoc(collection(db, 'notifications'), {
        id: Date.now().toString(),
        userId: user.id,
        title: 'Balance Adjustment Receipt',
        message: `Admin has ${actionWord} your account: ${amount} USDT.\nAn official receipt has been sent to your registered Gmail address: ${user.email}.`,
        type: 'transaction', // Using transaction type so it might show an icon or look distinct
        read: false,
        createdAt: serverTimestamp()
      });
      
      setEditingBalance(null);
      alert(`Balance updated and receipt notification sent to ${user.fullName}`);
    } catch (error) {
      console.error("Error adjusting balance:", error);
      alert("Failed to adjust balance.");
    }
  };

  const handleVirtualCardApproval = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approveCardModal) return;
    try {
      await updateDoc(doc(db, 'virtual_cards', approveCardModal.id), {
        status: 'active',
        number: cardNumber,
        expiry: cardExpiry,
        cvc: cardCvc,
        cardholderName: cardholderName
      });

      await addDoc(collection(db, 'notifications'), {
        id: Date.now().toString(),
        userId: approveCardModal.userId,
        title: 'Virtual Card Approved',
        message: 'Your virtual card has been approved and is now active.',
        type: 'system',
        read: false,
        createdAt: serverTimestamp()
      });

      setApproveCardModal(null);
      setCardNumber('');
      setCardCvc('');
      setCardExpiry('');
      setCardholderName('');
      alert("Virtual card approved successfully.");
    } catch (err: any) {
      console.error(err);
      alert("Failed to approve virtual card.");
    }
  };

  const handleMiniAppStatus = async (appId: string, status: 'approved' | 'rejected') => {
    console.log(`Updating mini app ${appId} status to ${status}`);
    try {
      await updateDoc(doc(db, 'miniApps', appId), { status });
      console.log("Status updated successfully");
      const app = miniApps.find(a => a.id === appId);
      if (app) {
        console.log(`Sending notification to user ${app.userId}`);
        await addDoc(collection(db, 'notifications'), {
          id: Date.now().toString(),
          userId: app.userId,
          title: `Mini App ${status === 'approved' ? 'Approved' : 'Rejected'}`,
          message: `Your mini app "${app.name}" has been ${status}.`,
          type: 'system',
          read: false,
          createdAt: serverTimestamp()
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'miniApps/notifications');
    }
  };

  const handleToggleCardFreeze = async (card: any) => {
    const newStatus = card.status === 'frozen' ? 'active' : 'frozen';
    try {
      await updateDoc(doc(db, 'virtual_cards', card.id), { status: newStatus });
      
      await addDoc(collection(db, 'notifications'), {
        id: Date.now().toString(),
        userId: card.userId,
        title: `Card ${newStatus === 'frozen' ? 'Frozen' : 'Unfrozen'}`,
        message: `Your virtual card has been ${newStatus} by an administrator.`,
        type: 'system',
        read: false,
        createdAt: serverTimestamp()
      });
      
      alert(`Card ${newStatus} successfully.`);
    } catch (err: any) {
      alert("Failed to update card status.");
    }
  };

  const handleMiniAppUrlUpdate = async (appId: string, url: string) => {
    try {
      await updateDoc(doc(db, 'miniApps', appId), { url });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `miniApps/${appId}`);
    }
  };

  const handleMiniAppIconUpdate = async (appId: string, iconUrl: string) => {
    try {
      await updateDoc(doc(db, 'miniApps', appId), { iconUrl });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `miniApps/${appId}`);
    }
  };

  const handleProductStatus = async (productId: string, status: 'approved' | 'rejected') => {
    try {
      await updateDoc(doc(db, 'products', productId), { status });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `products/${productId}`);
    }
  };

  const handleCreateMerchant = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const merchantId = 'M-' + Date.now().toString().slice(-6);
      await addDoc(collection(db, 'merchants'), {
        id: Date.now().toString(),
        merchantId,
        name: newMerchantName,
        bankAccount: newMerchantBank,
        walletAddress: newMerchantWallet,
        category: newMerchantCategory,
        icon: newMerchantIcon,
        status: 'active',
        createdAt: serverTimestamp()
      });
      setNewMerchantName('');
      setNewMerchantBank('');
      setNewMerchantWallet('');
      setNewMerchantCategory('Retail');
      setNewMerchantIcon('🛒');
      alert(`Merchant created successfully! ID: ${merchantId}`);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'merchants');
    }
  };

  return (
    <div className="min-h-screen bg-[#020617] text-white font-sans p-6">
      <header className="flex flex-col gap-4 mb-8 border-b border-slate-800 pb-6">
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-4">
            {onBack && (
              <button onClick={onBack} className="p-2 bg-slate-800 rounded-full hover:bg-slate-700 transition-colors">
                <ArrowLeft size={20} className="text-slate-300" />
              </button>
            )}
            <div className="w-12 h-12 rounded-full bg-red-600 flex items-center justify-center font-bold text-2xl text-white shadow-lg shadow-red-600/30">
              R
            </div>
            <div>
              <h1 className="text-2xl font-bold text-red-500">Admin Dashboard</h1>
              <p className="text-slate-400 text-sm">Manage users and transactions</p>
            </div>
          </div>
          <button onClick={() => { auth.signOut(); onLogout(); }} className="p-2 bg-slate-800 rounded-full hover:bg-slate-700 transition-colors">
            <LogOut size={20} className="text-slate-300" />
          </button>
        </div>
        
        {/* Send to all push message */}
        <form onSubmit={handleGlobalPush} className="bg-slate-900 border border-slate-800 p-4 rounded-xl flex items-center gap-3 w-full">
          <input 
            type="text" 
            value={pushMessage}
            onChange={(e) => setPushMessage(e.target.value)}
            placeholder="Broadcast message to all users..." 
            className="flex-1 bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-blue-500 text-sm"
          />
          <button 
            type="submit" 
            disabled={isSendingPush || !pushMessage.trim()}
            className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 disabled:opacity-50"
          >
            {isSendingPush ? 'Sending...' : <><Send size={16} /> Push to All</>}
          </button>
        </form>
      </header>

      <div className="flex flex-wrap gap-4 mb-6">
        <button
          onClick={() => setActiveTab('users')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${activeTab === 'users' ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'}`}
        >
          <Users size={18} /> Users
        </button>
        <button
          onClick={() => setActiveTab('transactions')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${activeTab === 'transactions' ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'}`}
        >
          <Activity size={18} /> Transactions
        </button>
        <button
          onClick={() => setActiveTab('miniapps')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${activeTab === 'miniapps' ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'}`}
        >
          <LayoutGrid size={18} /> Mini Apps
        </button>
        <button
          onClick={() => setActiveTab('virtual_cards')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${activeTab === 'virtual_cards' ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'}`}
        >
          <Store size={18} /> Virtual Cards
        </button>
        <button
          onClick={() => setActiveTab('merchants')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${activeTab === 'merchants' ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'}`}
        >
          <Store size={18} /> Merchants
        </button>
      </div>

      {activeTab === 'users' && (
        <>
        <div className="mb-6 flex flex-wrap items-center gap-4 bg-slate-900/40 p-4 rounded-xl border border-slate-800">
          <div className="flex-1 min-w-[200px]">
            <input 
              type="text" 
              placeholder="Search by name, email, or username..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
            />
          </div>
          <div className="flex items-center gap-2">
            <Filter size={16} className="text-slate-500" />
            <select 
              value={userTypeFilter} 
              onChange={(e) => setUserTypeFilter(e.target.value as any)}
              className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
            >
              <option value="all">All Types</option>
              <option value="user">Normal Users</option>
              <option value="merchant">Merchants</option>
              <option value="admin">Admins</option>
            </select>
          </div>
        </div>

        {/* Master Admin Add Admin Form */}
        {(auth.currentUser?.email === 'moneypluscredit.me@gmail.com' || auth.currentUser?.email === 'fmusic723@gmail.com') && (
          <div className="mb-6 p-4 bg-purple-900/10 border border-purple-500/20 rounded-xl flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2 text-purple-400">
              <Users size={18} />
              <span className="text-xs font-bold uppercase tracking-wider">Quick Admin Add</span>
            </div>
            <input 
              id="admin-email-input"
              type="email" 
              placeholder="Enter user email to promote..." 
              className="flex-1 min-w-[200px] bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none"
            />
            <button 
              onClick={async () => {
                const emailInput = document.getElementById('admin-email-input') as HTMLInputElement;
                const email = emailInput.value.trim();
                if (!email) return;
                try {
                  const q = query(collection(db, 'users'), where('email', '==', email));
                  const snap = await getDocs(q);
                  if (snap.empty) {
                    alert('User not found with this email.');
                    return;
                  }
                  const userDoc = snap.docs[0];
                  await updateDoc(doc(db, 'users', userDoc.id), { role: 'admin', status: 'approved' });
                  alert(`${email} is now an admin.`);
                  emailInput.value = '';
                } catch (e) {
                  alert('Error promoting user.');
                }
              }}
              className="bg-purple-600 hover:bg-purple-500 text-white px-4 py-1.5 rounded-lg text-sm font-medium transition-colors"
            >
              Promote to Admin
            </button>
          </div>
        )}
        </>
      )}

      <div className="bg-slate-900/50 border border-slate-800 rounded-2xl overflow-hidden">
        {activeTab === 'users' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-800/50 text-slate-400">
                <tr>
                  <th className="p-4 font-medium">ID</th>
                  <th className="p-4 font-medium">Name</th>
                  <th className="p-4 font-medium">Email</th>
                  <th className="p-4 font-medium">Phone</th>
                  <th className="p-4 font-medium">Balance</th>
                  <th className="p-4 font-medium">Status</th>
                  <th className="p-4 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50">
                {users
                  .filter(u => {
                    const matchesSearch = u.fullName.toLowerCase().includes(searchQuery.toLowerCase()) || 
                                         u.email.toLowerCase().includes(searchQuery.toLowerCase()) || 
                                         u.username.toLowerCase().includes(searchQuery.toLowerCase());
                    const matchesType = userTypeFilter === 'all' || u.role === userTypeFilter;
                    
                    // Master admin can see all admins, other admins only see users/merchants
                    const isMasterAdmin = auth.currentUser?.email === 'moneypluscredit.me@gmail.com' || auth.currentUser?.email === 'fmusic723@gmail.com';
                    if (u.role === 'admin' && !isMasterAdmin) return false;
                    
                    return matchesSearch && matchesType;
                  })
                  .map(user => (
                  <tr key={user.id} className="hover:bg-slate-800/20 transition-colors">
                    <td className="p-4 text-slate-300">#{user.sequentialId}</td>
                    <td className="p-4 font-medium">
                      {user.fullName} 
                      <span className="text-xs text-slate-500 block">@{user.username}</span>
                      <span className={`inline-block mt-1 px-1.5 py-0.5 rounded text-[10px] uppercase font-bold ${
                        user.role === 'admin' ? 'bg-purple-500/10 text-purple-400 border border-purple-500/20' :
                        user.role === 'merchant' ? 'bg-orange-500/10 text-orange-400 border border-orange-500/20' :
                        'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                      }`}>
                        {user.role || 'user'}
                      </span>
                    </td>
                    <td className="p-4 flex flex-col gap-1 text-slate-400">
                      <span>{user.email}</span>
                      <span className="text-xs">{user.phone || 'No phone'}</span>
                    </td>
                    <td className="p-4">
                      {editingPhone?.userId === user.id ? (
                        <div className="flex gap-1 items-center">
                           <input type="text" value={editingPhone.phone} onChange={e => setEditingPhone({...editingPhone, phone: e.target.value})} className="bg-slate-900 border border-slate-700 px-2 py-1 rounded w-24 text-white text-xs" autoFocus />
                           <button onClick={() => handleSavePhone(user.id)} className="bg-green-600 px-2 text-xs py-1 rounded font-bold text-white">Save</button>
                           <button onClick={() => setEditingPhone(null)} className="bg-slate-700 px-2 text-xs py-1 rounded font-bold text-slate-300">X</button>
                        </div>
                      ) : (
                        <div className="flex flex-col gap-2">
                          <div className="flex gap-2 items-center text-xs text-slate-400">
                             <span>{user.phone || 'N/A'} {user.phoneStatus === 'linked' ? '(Linked)' : user.phoneStatus === 'pending' ? '(Pending)' : '(Unlinked)'}</span>
                             <button onClick={() => setEditingPhone({userId: user.id, phone: user.phone || ''})} className="text-blue-500 hover:text-blue-400 underline">Edit</button>
                          </div>
                          {user.phoneStatus !== 'linked' && user.phone && (
                            <button onClick={() => handleSendPhoneCode(user)} className="text-[10px] bg-slate-800 hover:bg-slate-700 text-slate-300 px-2 py-1 rounded w-fit transition-colors">
                              Send Code
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="p-4 font-medium">
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-2">
                          <span className="text-white">{user.balance}</span>
                          <span className="text-[10px] text-slate-500">USDT</span>
                        </div>
                        {editingBalance?.userId === user.id ? (
                          <div className="flex items-center gap-1.5 mt-1 bg-slate-800 p-1 rounded-lg border border-slate-700">
                            <input
                              type="number"
                              value={editingBalance.amount}
                              onChange={(e) => setEditingBalance({ ...editingBalance, amount: e.target.value })}
                              className="w-16 bg-transparent text-xs text-white px-1 outline-none font-mono"
                              placeholder="Amount"
                            />
                            <button onClick={() => handleAdjustBalance(user.id, parseFloat(editingBalance.amount) || 0, 'up')} className="p-1 bg-green-500/20 text-green-400 rounded hover:bg-green-500/30" title="Add"><Plus size={12}/></button>
                            <button onClick={() => handleAdjustBalance(user.id, parseFloat(editingBalance.amount) || 0, 'down')} className="p-1 bg-red-500/20 text-red-500 rounded hover:bg-red-500/30" title="Subtract"><Minus size={12}/></button>
                            <button onClick={() => handleAdjustBalance(user.id, parseFloat(editingBalance.amount) || 0, 'set')} className="p-1 bg-blue-500/20 text-blue-400 rounded hover:bg-blue-500/30" title="Set Exact"><FileText size={12}/></button>
                            <button onClick={() => setEditingBalance(null)} className="p-1 text-slate-500 hover:text-slate-300 ml-1"><XCircle size={12}/></button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 mt-1">
                            <button 
                              onClick={() => setEditingBalance({ userId: user.id, amount: '' })}
                              className="text-[10px] bg-slate-800 hover:bg-slate-700 px-2 py-1 rounded text-slate-300 transition-colors"
                            >
                              Edit Balance
                            </button>
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="p-4">
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                        user.status === 'approved' ? 'bg-green-500/20 text-green-400' :
                        user.status === 'rejected' ? 'bg-yellow-500/20 text-yellow-400' :
                        user.status === 'banned' ? 'bg-red-500/20 text-red-500' :
                        user.status === 'pending' ? 'bg-blue-500/20 text-blue-400' :
                        'bg-slate-500/20 text-slate-400'
                      }`}>
                        {user.status || 'unverified'}
                      </span>
                    </td>
                    <td className="p-4 flex gap-2 flex-wrap items-center">
                      <button 
                        onClick={() => setSelectedUserDocs(user)}
                        className="p-1 px-2 text-xs bg-slate-700/50 hover:bg-slate-700 text-slate-300 rounded-md transition-colors flex items-center gap-1"
                      >
                        <Eye size={12} /> Docs
                      </button>
                      {auth.currentUser?.email === 'moneypluscredit.me@gmail.com' && user.role !== 'admin' && (
                         <button 
                           onClick={async () => {
                             try {
                               await updateDoc(doc(db, 'users', user.id), { role: 'admin', status: 'approved' });
                               alert('User is now an admin');
                             } catch(e) {
                               alert('Error making admin');
                             }
                           }} 
                           className="p-1 px-2 text-xs bg-purple-500/20 text-purple-400 rounded-md hover:bg-purple-500/30 transition-colors"
                         >Make Admin</button>
                      )}
                      {auth.currentUser?.email === 'moneypluscredit.me@gmail.com' && user.role === 'admin' && user.email !== 'moneypluscredit.me@gmail.com' && (
                         <button 
                           onClick={async () => {
                             try {
                               await updateDoc(doc(db, 'users', user.id), { role: 'user' });
                               alert('User is no longer an admin');
                             } catch(e) {
                               alert('Error removing admin status');
                             }
                           }} 
                           className="p-1 px-2 text-xs bg-red-500/20 text-red-400 rounded-md hover:bg-red-500/30 transition-colors"
                         >Remove Admin</button>
                      )}
                      {user.email !== 'moneypluscredit.me@gmail.com' && (
                        <>
                          {user.status !== 'approved' && (
                            <button onClick={() => handleUserStatus(user.id, 'approved')} className="p-1 px-2 text-xs bg-green-500/20 text-green-400 rounded-md hover:bg-green-500/30 transition-colors">Approve</button>
                          )}
                          {user.status !== 'rejected' && (
                            <button onClick={() => handleUserStatus(user.id, 'rejected')} className="p-1 px-2 text-xs bg-yellow-500/20 text-yellow-500 rounded-md hover:bg-yellow-500/30 transition-colors">Reject</button>
                          )}
                          {user.status !== 'banned' && (
                            <button onClick={() => handleUserStatus(user.id, 'banned')} className="p-1 px-2 text-xs bg-red-500/20 text-red-500 rounded-md hover:bg-red-500/30 transition-colors">Ban</button>
                          )}
                          {user.phoneStatus === 'pending' && (
                            <button onClick={() => handleSendPhoneCode(user.id)} className="p-1 px-2 text-xs bg-blue-500/20 text-blue-400 rounded-md hover:bg-blue-500/30 transition-colors">Send Phone Code</button>
                          )}
                          {user.upgradeStatus === 'pending' && (
                            <button onClick={() => handleApproveUpgrade(user.id)} className="p-1 px-2 text-xs bg-purple-500/20 text-purple-400 rounded-md hover:bg-purple-500/30 transition-colors">Approve Merchant</button>
                          )}
                        </>
                      )}
                    </td>
                  </tr>
                ))}
                {users.length === 0 && (
                  <tr><td colSpan={6} className="p-8 text-center text-slate-500">No users found.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'transactions' && (
          <div className="overflow-x-auto">
            <div className="p-3 bg-blue-900/30 border-b border-blue-900/50 flex items-center gap-2 text-sm text-blue-400">
               <Activity size={16} className="animate-pulse" /> Live Transactions Feed
            </div>
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-800/50 text-slate-400">
                <tr>
                  <th className="p-4 font-medium">User ID</th>
                  <th className="p-4 font-medium">Type</th>
                  <th className="p-4 font-medium">Amount</th>
                  <th className="p-4 font-medium">Status</th>
                  <th className="p-4 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50">
                {transactions.map(tx => (
                  <tr key={tx.id} className="hover:bg-slate-800/20 transition-colors">
                    <td className="p-4 text-slate-300">{users.find(u => u.uid === tx.userId)?.fullName || tx.userId}</td>
                    <td className="p-4 capitalize">{tx.type}</td>
                    <td className="p-4 font-medium">{tx.amount} USDT</td>
                    <td className="p-4">
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                        tx.status === 'approved' ? 'bg-green-500/20 text-green-400' :
                        tx.status === 'rejected' ? 'bg-red-500/20 text-red-400' :
                        'bg-yellow-500/20 text-yellow-400'
                      }`}>
                        {tx.status}
                      </span>
                    </td>
                    <td className="p-4">
                      <div className="flex gap-2">
                        <button 
                          onClick={() => setSelectedTx(tx)}
                          className="p-1.5 bg-blue-500/20 text-blue-400 rounded-md hover:bg-blue-500/30 transition-colors"
                          title="View Receipt"
                        >
                          <FileText size={16} />
                        </button>
                        {tx.status === 'pending' && (
                          <>
                            <button onClick={() => handleTransactionStatus(tx.id, 'approved')} className="p-1.5 bg-green-500/20 text-green-400 rounded-md hover:bg-green-500/30 transition-colors"><CheckCircle size={16} /></button>
                            <button onClick={() => handleTransactionStatus(tx.id, 'rejected')} className="p-1.5 bg-red-500/20 text-red-400 rounded-md hover:bg-red-500/30 transition-colors"><XCircle size={16} /></button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {transactions.length === 0 && (
                  <tr><td colSpan={5} className="p-8 text-center text-slate-500">No transactions found.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'miniapps' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-800/50 text-slate-400">
                <tr>
                  <th className="p-4 font-medium">Icon</th>
                  <th className="p-4 font-medium">App Name</th>
                  <th className="p-4 font-medium">Developer (User ID)</th>
                  <th className="p-4 font-medium">URL</th>
                  <th className="p-4 font-medium">Status</th>
                  <th className="p-4 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50">
                {miniApps.map(app => (
                  <tr key={app.id} className="hover:bg-slate-800/20 transition-colors">
                    <td className="p-4">
                      {app.iconUrl ? (
                        <img src={app.iconUrl} alt="" className="w-8 h-8 rounded-lg object-cover" referrerPolicy="no-referrer" />
                      ) : (
                        <div className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center">
                          <LayoutGrid size={14} className="text-slate-500" />
                        </div>
                      )}
                    </td>
                    <td className="p-4 font-medium text-slate-200">{app.name}</td>
                    <td className="p-4 text-slate-400">{users.find(u => u.uid === app.userId)?.fullName || app.userId}</td>
                    <td className="p-4">
                      <div className="space-y-1">
                        <input 
                          type="url" 
                          defaultValue={app.url} 
                          onBlur={(e) => {
                            if (e.target.value !== app.url) {
                              handleMiniAppUrlUpdate(app.id, e.target.value);
                            }
                          }}
                          className="bg-slate-800 border border-slate-700 rounded px-2 py-1 text-[10px] text-slate-300 w-full max-w-[150px]"
                          placeholder="App URL"
                        />
                        <input 
                          type="url" 
                          defaultValue={app.iconUrl} 
                          onBlur={(e) => {
                            if (e.target.value !== app.iconUrl) {
                              handleMiniAppIconUpdate(app.id, e.target.value);
                            }
                          }}
                          className="bg-slate-800 border border-slate-700 rounded px-2 py-1 text-[10px] text-slate-300 w-full max-w-[150px]"
                          placeholder="Icon URL"
                        />
                      </div>
                    </td>
                    <td className="p-4">
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                        app.status === 'approved' ? 'bg-green-500/20 text-green-400' :
                        app.status === 'rejected' ? 'bg-red-500/20 text-red-400' :
                        'bg-yellow-500/20 text-yellow-400'
                      }`}>
                        {app.status}
                      </span>
                    </td>
                    <td className="p-4">
                      {app.status === 'pending' ? (
                        <div className="flex gap-2">
                          <button 
                            onClick={() => handleMiniAppStatus(app.id, 'approved')} 
                            className="flex items-center gap-1 px-3 py-1.5 bg-green-500/20 text-green-400 rounded-lg hover:bg-green-500/30 transition-colors text-xs font-semibold"
                          >
                            <CheckCircle size={14} /> Approve
                          </button>
                          <button 
                            onClick={() => handleMiniAppStatus(app.id, 'rejected')} 
                            className="flex items-center gap-1 px-3 py-1.5 bg-red-500/20 text-red-400 rounded-lg hover:bg-red-500/30 transition-colors text-xs font-semibold"
                          >
                            <XCircle size={14} /> Reject
                          </button>
                        </div>
                      ) : (
                        <div className="flex gap-2">
                          <button 
                            onClick={() => handleMiniAppStatus(app.id, app.status === 'approved' ? 'rejected' : 'approved')} 
                            className="text-[10px] text-slate-500 hover:text-slate-300 underline"
                          >
                            Change Status
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
                {miniApps.length === 0 && (
                  <tr><td colSpan={5} className="p-8 text-center text-slate-500">No mini apps found.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'merchants' && (
          <div className="p-6">
            <div className="mb-8 bg-slate-800/30 p-6 rounded-xl border border-slate-700/50">
              <h3 className="text-lg font-semibold mb-4 text-slate-200">Create New Merchant</h3>
              <form onSubmit={handleCreateMerchant} className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Company Name</label>
                  <input type="text" required value={newMerchantName} onChange={e => setNewMerchantName(e.target.value)} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white focus:border-blue-500 outline-none" placeholder="Acme Corp" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Category</label>
                  <select required value={newMerchantCategory} onChange={e => setNewMerchantCategory(e.target.value)} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white focus:border-blue-500 outline-none">
                    <option value="Retail">Retail</option>
                    <option value="Utilities">Utilities</option>
                    <option value="Food & Dining">Food & Dining</option>
                    <option value="Entertainment">Entertainment</option>
                    <option value="Travel">Travel</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Category Emoji Icon</label>
                  <input type="text" maxLength={2} required value={newMerchantIcon} onChange={e => setNewMerchantIcon(e.target.value)} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white focus:border-blue-500 outline-none" placeholder="🛒" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Bank Account</label>
                  <input type="text" required value={newMerchantBank} onChange={e => setNewMerchantBank(e.target.value)} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white focus:border-blue-500 outline-none" placeholder="1000123456789" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Wallet Address</label>
                  <input type="text" required value={newMerchantWallet} onChange={e => setNewMerchantWallet(e.target.value)} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white focus:border-blue-500 outline-none" placeholder="0x..." />
                </div>
                <div className="md:col-span-2 flex justify-end">
                  <button type="submit" className="bg-blue-600 hover:bg-blue-500 text-white px-6 py-2 rounded-lg font-medium transition-colors">
                    Create Merchant
                  </button>
                </div>
              </form>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-800/50 text-slate-400">
                  <tr>
                    <th className="p-4 font-medium">Icon</th>
                    <th className="p-4 font-medium">Category</th>
                    <th className="p-4 font-medium">Merchant ID</th>
                    <th className="p-4 font-medium">Company Name</th>
                    <th className="p-4 font-medium">Bank Account</th>
                    <th className="p-4 font-medium">Wallet</th>
                    <th className="p-4 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/50">
                  {merchants.map(merchant => (
                    <tr key={merchant.id} className="hover:bg-slate-800/20 transition-colors">
                      <td className="p-4 text-xl">{merchant.icon || '🏪'}</td>
                      <td className="p-4 text-slate-400">{merchant.category || 'Other'}</td>
                      <td className="p-4 font-mono text-blue-400">{merchant.merchantId}</td>
                      <td className="p-4 font-medium text-slate-200">{merchant.name}</td>
                      <td className="p-4 text-slate-400">{merchant.bankAccount}</td>
                      <td className="p-4 text-slate-400 truncate max-w-[150px]">{merchant.walletAddress}</td>
                      <td className="p-4">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                          merchant.status === 'active' ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'
                        }`}>
                          {merchant.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {merchants.length === 0 && (
                    <tr><td colSpan={7} className="p-8 text-center text-slate-500">No merchants found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Virtual Cards View */}
        {activeTab === 'p2p_ads' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-800/50 text-slate-400">
                <tr>
                  <th className="p-4 font-medium">User</th>
                  <th className="p-4 font-medium">Type</th>
                  <th className="p-4 font-medium">Asset</th>
                  <th className="p-4 font-medium">Price/Amt</th>
                  <th className="p-4 font-medium">Method</th>
                  <th className="p-4 font-medium">Status</th>
                  <th className="p-4 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50">
                {p2pAds.map(ad => (
                  <tr key={ad.id} className="hover:bg-slate-800/20 transition-colors">
                    <td className="p-4 font-medium text-white">{ad.userName}</td>
                    <td className="p-4"><span className={`px-2 py-0.5 rounded text-xs font-bold uppercase ${ad.type === 'sell' ? 'bg-red-500/20 text-red-500' : 'bg-green-500/20 text-green-500'}`}>{ad.type}</span></td>
                    <td className="p-4 text-slate-300">{ad.asset || 'USDT'}</td>
                    <td className="p-4 text-slate-300">{ad.price} {ad.fiat} / {ad.amount} Total</td>
                    <td className="p-4 text-slate-300">
                      <div className="flex flex-wrap gap-1">
                        {(ad.paymentMethods || [ad.paymentMethod]).map((pm: string) => (
                          <div key={pm} className="group relative">
                            <span className="cursor-help bg-slate-800 text-slate-300 px-1.5 py-0.5 rounded text-[10px]">
                              {pm}
                            </span>
                            {ad.paymentAccounts?.[pm] && (
                              <div className="absolute bottom-full left-0 mb-1 hidden group-hover:block z-10 bg-slate-900 border border-slate-700 p-2 rounded shadow-xl min-w-[150px]">
                                <p className="text-[10px] text-slate-400 mb-0.5">{pm} Account:</p>
                                <p className="text-xs font-mono text-white break-all">{ad.paymentAccounts[pm]}</p>
                              </div>
                            )}
                          </div>
                        ))}
                        {!ad.paymentMethods && ad.paymentAccount && (
                           <span className="bg-slate-800 text-slate-300 px-1.5 py-0.5 rounded text-[10px]">{ad.paymentAccount}</span>
                        )}
                      </div>
                    </td>
                    <td className="p-4">
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                        ad.status === 'open' ? 'bg-green-500/20 text-green-400' :
                        ad.status === 'closed' ? 'bg-slate-500/20 text-slate-400' :
                        ad.status === 'rejected' ? 'bg-red-500/20 text-red-400' :
                        'bg-blue-500/20 text-blue-400'
                      }`}>
                        {ad.status}
                      </span>
                    </td>
                    <td className="p-4">
                      {ad.status === 'pending' && (
                        <div className="flex gap-2">
                           <button onClick={() => handleAdStatus(ad.id, 'open')} className="p-1 px-2 text-xs bg-green-500/20 text-green-400 rounded-md hover:bg-green-500/30 transition-colors">Approve</button>
                           <button onClick={() => handleAdStatus(ad.id, 'rejected')} className="p-1 px-2 text-xs bg-red-500/20 text-red-400 rounded-md hover:bg-red-500/30 transition-colors">Reject</button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
                {p2pAds.length === 0 && (
                  <tr><td colSpan={7} className="p-8 text-center text-slate-500">No P2P Ads found.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'virtual_cards' && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-800/50 text-slate-400">
                  <tr>
                    <th className="p-4 font-medium">Card ID</th>
                    <th className="p-4 font-medium">User Name</th>
                    <th className="p-4 font-medium">Card Name</th>
                    <th className="p-4 font-medium">Network</th>
                    <th className="p-4 font-medium">Status</th>
                    <th className="p-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/50">
                  {virtualCards.map(card => {
                    const linkedUser = users.find(u => u.id === card.userId);
                    return (
                      <tr key={card.id} className="hover:bg-slate-800/20 transition-colors">
                        <td className="p-4 font-mono text-xs text-slate-400">{card.id.slice(0,8)}...</td>
                        <td className="p-4 font-medium text-slate-200">{card.userName || linkedUser?.fullName || 'Unknown'}</td>
                        <td className="p-4 text-slate-300 uppercase">{card.cardholderName || card.userName}</td>
                        <td className="p-4"><span className="px-2 py-1 bg-slate-800 rounded font-bold uppercase text-[10px]">{card.network || card.type}</span></td>
                        <td className="p-4">
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                            card.status === 'active' ? 'bg-green-500/20 text-green-400' : 
                            card.status === 'frozen' ? 'bg-red-500/20 text-red-500' :
                            'bg-yellow-500/20 text-yellow-400'
                          }`}>
                            {card.status}
                          </span>
                        </td>
                        <td className="p-4 text-right">
                          <div className="flex justify-end gap-2">
                            {card.status === 'pending' && (
                              <button 
                                onClick={() => {
                                  setCardNumber('4' + Math.floor(100000000000000 + Math.random() * 900000000000000).toString());
                                  setCardExpiry('12/28');
                                  setCardCvc(Math.floor(100 + Math.random() * 900).toString());
                                  setCardholderName(card.cardholderName || card.userName || '');
                                  setApproveCardModal(card);
                                }}
                                className="text-xs bg-blue-600 hover:bg-blue-500 text-white px-3 py-1.5 rounded transition-colors"
                              >
                                Approve
                              </button>
                            )}
                            {(card.status === 'active' || card.status === 'frozen') && (
                              <>
                                <button 
                                  onClick={() => alert(`Card Details:\nNumber: ${card.number || card.cardNumber}\nExpiry: ${card.expiry}\nCVC: ${card.cvc}`)}
                                  className="text-xs bg-slate-700 hover:bg-slate-600 text-white px-3 py-1.5 rounded transition-colors"
                                >
                                  View
                                </button>
                                <button 
                                  onClick={() => handleToggleCardFreeze(card)}
                                  className={`text-xs px-3 py-1.5 rounded transition-colors ${card.status === 'frozen' ? 'bg-green-600 hover:bg-green-500' : 'bg-red-600 hover:bg-red-500'} text-white`}
                                >
                                  {card.status === 'frozen' ? 'Unfreeze' : 'Freeze'}
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {virtualCards.length === 0 && (
                    <tr><td colSpan={6} className="p-8 text-center text-slate-500">No virtual cards found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {approveCardModal && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className="bg-[#020617] border border-slate-800 p-6 rounded-2xl w-full max-w-md shadow-2xl relative">
            <button onClick={() => setApproveCardModal(null)} className="absolute top-4 right-4 p-2 bg-slate-800 rounded-full hover:bg-slate-700 transition">
              <XCircle size={20} className="text-slate-400" />
            </button>
            <h2 className="text-xl font-bold mb-4">Approve Virtual Card</h2>
            <form onSubmit={handleVirtualCardApproval} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Cardholder Full Name</label>
                <input required type="text" value={cardholderName} onChange={e => setCardholderName(e.target.value)} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white" placeholder="John Doe" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Card Number (16 digits)</label>
                <input required minLength={16} maxLength={19} type="text" value={cardNumber} onChange={e => setCardNumber(e.target.value)} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono" placeholder="4xxx xxxx xxxx xxxx" />
              </div>
              <div className="flex gap-4">
                <div className="flex-1">
                  <label className="block text-xs font-medium text-slate-400 mb-1">Expiry (MM/YY)</label>
                  <input required maxLength={5} type="text" value={cardExpiry} onChange={e => setCardExpiry(e.target.value)} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono" placeholder="12/28" />
                </div>
                <div className="flex-1">
                  <label className="block text-xs font-medium text-slate-400 mb-1">CVC</label>
                  <input required minLength={3} maxLength={4} type="text" value={cardCvc} onChange={e => setCardCvc(e.target.value)} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono" placeholder="123" />
                </div>
              </div>
              <div className="pt-2">
                <button type="submit" className="w-full bg-blue-600 hover:bg-blue-500 py-3 rounded-lg font-bold text-white transition-colors">Complete Approval</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {selectedTx && (
        <ReceiptModal 
          transaction={selectedTx} 
          onClose={() => setSelectedTx(null)} 
          currentUser={users.find(u => u.uid === selectedTx.userId)} 
        />
      )}

      {/* User Docs Modal */}
      {selectedUserDocs && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className="bg-[#020617] border border-slate-800 p-6 rounded-2xl w-full max-w-lg shadow-2xl relative">
            <button onClick={() => setSelectedUserDocs(null)} className="absolute top-4 right-4 p-2 bg-slate-800 rounded-full hover:bg-slate-700 transition">
              <XCircle size={20} className="text-slate-400" />
            </button>
            <h2 className="text-xl font-bold mb-4">Verification Documents</h2>
            <div className="space-y-4">
              <div className="bg-slate-900 p-3 rounded-lg border border-slate-800">
                <p className="text-xs text-slate-500 font-medium">Real Full Name</p>
                <p className="font-semibold">{selectedUserDocs.fullName}</p>
              </div>
              <div className="bg-slate-900 p-3 rounded-lg border border-slate-800">
                <p className="text-xs text-slate-500 font-medium">National ID Number</p>
                <p className="font-mono">{selectedUserDocs.nationalId || 'N/A'}</p>
              </div>
              <div className="bg-slate-900 p-3 rounded-lg border border-slate-800">
                <p className="text-xs text-slate-500 font-medium mb-2">ID Document Photo Link</p>
                {selectedUserDocs.idPhotoUrl ? (
                  <a href={selectedUserDocs.idPhotoUrl} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-sm text-blue-400 hover:text-blue-300 break-all">
                     <Link size={14} className="shrink-0" /> {selectedUserDocs.idPhotoUrl}
                  </a>
                ) : <span className="text-sm text-slate-500">Not provided</span>}
              </div>
              <div className="bg-slate-900 p-3 rounded-lg border border-slate-800">
                <p className="text-xs text-slate-500 font-medium mb-2">Face Scan Link</p>
                {selectedUserDocs.faceScanUrl ? (
                  <a href={selectedUserDocs.faceScanUrl} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-sm text-blue-400 hover:text-blue-300 break-all">
                     <Link size={14} className="shrink-0" /> {selectedUserDocs.faceScanUrl}
                  </a>
                ) : <span className="text-sm text-slate-500">Not provided</span>}
              </div>
            </div>
            
            <div className="mt-6 flex justify-end gap-3 pt-4 border-t border-slate-800">
              <button 
                onClick={() => {
                  handleUserStatus(selectedUserDocs.id, 'rejected');
                  setSelectedUserDocs(null);
                }} 
                className="px-4 py-2 bg-yellow-500/20 text-yellow-500 rounded-lg hover:bg-yellow-500/30 transition-colors"
              >
                Reject & Request Again
              </button>
              <button 
                onClick={() => {
                  handleUserStatus(selectedUserDocs.id, 'approved');
                  setSelectedUserDocs(null);
                }} 
                className="px-4 py-2 bg-green-500/20 text-green-400 rounded-lg hover:bg-green-500/30 transition-colors"
              >
                Approve User
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
