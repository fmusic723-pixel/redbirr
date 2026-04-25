import React, { useState, useEffect } from 'react';
import { ArrowLeft, Bell, CheckCircle2, AlertCircle, Info, Store, ArrowDownToLine, ArrowUpFromLine, Send, Smartphone } from 'lucide-react';
import { collection, query, where, onSnapshot, doc, updateDoc, writeBatch } from 'firebase/firestore';
import { db } from '../firebase';

export default function NotificationsModal({ user, onClose }: any) {
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, 'notifications'), where('userId', '==', user.uid));
    const unsub = onSnapshot(q, (snapshot) => {
      const notifs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      notifs.sort((a: any, b: any) => b.createdAt?.toMillis() - a.createdAt?.toMillis());
      setNotifications(notifs);
      setLoading(false);
    }, (error) => {
      console.error("Error fetching notifications:", error);
      setLoading(false);
    });
    return () => unsub();
  }, [user]);

  const handleMarkAllRead = async () => {
    const unread = notifications.filter(n => !n.read);
    if (unread.length === 0) return;
    
    const batch = writeBatch(db);
    unread.forEach(n => {
      const ref = doc(db, 'notifications', n.id);
      batch.update(ref, { read: true });
    });
    await batch.commit();
  };

  const handleNotificationClick = async (notif: any) => {
    if (!notif.read) {
      await updateDoc(doc(db, 'notifications', notif.id), { read: true });
    }
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'approval': return <CheckCircle2 size={20} className="text-green-400" />;
      case 'transaction': return <ArrowUpFromLine size={20} className="text-blue-400" />;
      case 'system': return <Info size={20} className="text-purple-400" />;
      default: return <Bell size={20} className="text-slate-400" />;
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#020617] flex flex-col animate-in slide-in-from-right-full duration-300">
      <div className="px-5 pt-12 pb-6 bg-[#020617]/90 backdrop-blur-md sticky top-0 z-10 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={onClose} className="p-2 bg-slate-800 rounded-full hover:bg-slate-700 transition-colors">
            <ArrowLeft size={20} className="text-slate-300" />
          </button>
          <h1 className="text-xl font-bold text-white">Notifications</h1>
        </div>
        {notifications.some(n => !n.read) && (
          <button onClick={handleMarkAllRead} className="text-sm text-blue-400 font-medium hover:text-blue-300">
            Mark all read
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-5">
        {loading ? (
          <div className="text-center py-10 text-slate-400">Loading...</div>
        ) : notifications.length === 0 ? (
          <div className="text-center py-20 text-slate-400 flex flex-col items-center">
            <Bell size={48} className="mb-4 opacity-20" />
            <p>You have no notifications.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {notifications.map(notif => (
              <div 
                key={notif.id} 
                onClick={() => handleNotificationClick(notif)}
                className={`p-4 rounded-2xl border transition-colors cursor-pointer flex gap-4 ${notif.read ? 'bg-slate-900/30 border-slate-800/50' : 'bg-slate-800/50 border-slate-700'} ${notif.type === 'transaction' ? 'bg-blue-900/10 border-blue-500/20' : ''}`}
              >
                <div className="shrink-0 mt-1">
                  {getIcon(notif.type)}
                </div>
                <div className="flex-1">
                  <div className="flex justify-between items-start mb-1">
                    <h3 className={`font-semibold text-sm ${notif.read && notif.type !== 'transaction' ? 'text-slate-300' : 'text-white'}`}>{notif.title}</h3>
                    <span className="text-[10px] text-slate-500 whitespace-nowrap ml-2">
                      {notif.createdAt?.toDate().toLocaleDateString()}
                    </span>
                  </div>
                  {notif.type === 'transaction' && notif.message.includes('\n') ? (
                    <div className="mt-2 space-y-2">
                      <p className={`text-xs leading-relaxed font-mono bg-slate-950 p-2 rounded-lg border border-slate-800 text-slate-300`}>
                        {notif.message.split('\n')[0]}
                      </p>
                      <p className="text-[10px] text-slate-500 flex items-center gap-1">
                        <Send size={10} className="text-blue-400" />
                        {notif.message.split('\n')[1]}
                      </p>
                    </div>
                  ) : (
                    <p className={`text-xs leading-relaxed ${notif.read ? 'text-slate-500' : 'text-slate-400'}`}>
                      {notif.message}
                    </p>
                  )}
                </div>
                {!notif.read && (
                  <div className="shrink-0 flex items-center">
                    <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
