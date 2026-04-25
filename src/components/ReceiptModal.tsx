import React, { useRef } from 'react';
import { ArrowLeft, CheckCircle2, Clock, XCircle, Download, Share2 } from 'lucide-react';

export default function ReceiptModal({ transaction, onClose, currentUser }: any) {
  const receiptRef = useRef<HTMLDivElement>(null);
  if (!transaction) return null;

  const handleDownload = () => {
    window.print();
  };

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: 'Redbirr Transaction Receipt',
        text: `Receipt for ${transaction.amount} USDT - ${transaction.description}`,
        url: window.location.href
      }).catch(console.error);
    } else {
      alert('Sharing is not supported on this browser');
    }
  };

  const isPaid = transaction.status === 'approved';
  const isPending = transaction.status === 'pending';
  const isRejected = transaction.status === 'rejected';

  return (
    <div className="fixed inset-0 z-50 bg-[#020617] flex flex-col animate-in slide-in-from-bottom-full duration-300">
      <div className="px-5 pt-12 pb-4 bg-[#020617]/90 backdrop-blur-md sticky top-0 z-10 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={onClose} className="p-2 bg-slate-800 rounded-full hover:bg-slate-700 transition-colors">
            <ArrowLeft size={20} className="text-slate-300" />
          </button>
          <h1 className="text-xl font-bold text-white">Receipt</h1>
        </div>
        <div className="flex gap-2">
          <button onClick={handleShare} className="p-2 bg-slate-800 rounded-full hover:bg-slate-700 transition-colors">
            <Share2 size={18} className="text-slate-300" />
          </button>
          <button onClick={handleDownload} className="p-2 bg-slate-800 rounded-full hover:bg-slate-700 transition-colors">
            <Download size={18} className="text-slate-300" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-5 flex flex-col items-center print:p-0">
        <div ref={receiptRef} className="w-full max-w-md bg-white rounded-3xl p-8 relative overflow-hidden shadow-2xl print:shadow-none print:rounded-none">
          {/* Stamp Animation */}
          {isPaid && (
            <div className="absolute top-10 right-4 border-4 border-green-500 text-green-500 font-bold text-2xl uppercase tracking-widest px-4 py-1 rounded-lg transform rotate-12 opacity-80 animate-in zoom-in duration-500 delay-300">
              PAID
            </div>
          )}
          {isPending && (
            <div className="absolute top-10 right-4 border-4 border-yellow-500 text-yellow-500 font-bold text-xl uppercase tracking-widest px-4 py-1 rounded-lg transform rotate-12 opacity-80 animate-in zoom-in duration-500 delay-300">
              UNPAID
            </div>
          )}
          {isRejected && (
            <div className="absolute top-10 right-4 border-4 border-red-500 text-red-500 font-bold text-xl uppercase tracking-widest px-4 py-1 rounded-lg transform rotate-12 opacity-80 animate-in zoom-in duration-500 delay-300">
              REJECTED
            </div>
          )}

          <div className="text-center mb-8">
            <h2 className="text-slate-400 font-medium uppercase tracking-wider text-sm mb-2">Transaction Amount</h2>
            <div className="text-4xl font-bold text-slate-900">{transaction.amount.toFixed(2)} USDT</div>
            <p className="text-slate-500 text-sm mt-2">{transaction.description}</p>
          </div>

          <div className="space-y-4 border-t border-dashed border-slate-300 pt-6">
            <div className="flex justify-between">
              <span className="text-slate-500 text-sm">Status</span>
              <span className={`text-sm font-bold flex items-center gap-1 ${isPaid ? 'text-green-600' : isPending ? 'text-yellow-600' : 'text-red-600'}`}>
                {isPaid ? <CheckCircle2 size={16} /> : isPending ? <Clock size={16} /> : <XCircle size={16} />}
                {transaction.status.toUpperCase()}
              </span>
            </div>
            
            <div className="flex justify-between">
              <span className="text-slate-500 text-sm">Date & Time</span>
              <span className="text-slate-900 text-sm font-medium">
                {transaction.createdAt?.toDate().toLocaleString()}
              </span>
            </div>

            <div className="flex justify-between">
              <span className="text-slate-500 text-sm">Transaction ID</span>
              <span className="text-slate-900 text-sm font-medium font-mono">{transaction.id}</span>
            </div>

            <div className="flex justify-between">
              <span className="text-slate-500 text-sm">Type</span>
              <span className="text-slate-900 text-sm font-medium capitalize">{transaction.type}</span>
            </div>

            <div className="flex justify-between">
              <span className="text-slate-500 text-sm">Full Name</span>
              <span className="text-slate-900 text-sm font-medium">{currentUser?.fullName || 'N/A'}</span>
            </div>

            {transaction.type === 'transfer' && (
              <>
                {transaction.senderName && (
                  <div className="flex justify-between">
                    <span className="text-slate-500 text-sm">Sender Name</span>
                    <span className="text-slate-900 text-sm font-medium">{transaction.senderName}</span>
                  </div>
                )}
                {transaction.recipientName && (
                  <div className="flex justify-between">
                    <span className="text-slate-500 text-sm">Recipient Name</span>
                    <span className="text-slate-900 text-sm font-medium">{transaction.recipientName}</span>
                  </div>
                )}
              </>
            )}

            {transaction.type === 'withdraw' && (
              <>
                <div className="flex justify-between">
                  <span className="text-slate-500 text-sm">Network</span>
                  <span className="text-slate-900 text-sm font-medium">{transaction.bankName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 text-sm">Wallet Address</span>
                  <span className="text-slate-900 text-sm font-medium font-mono">{transaction.accountNumber}</span>
                </div>
                {transaction.memo && (
                  <div className="flex justify-between">
                    <span className="text-slate-500 text-sm">Memo</span>
                    <span className="text-slate-900 text-sm font-medium">{transaction.memo}</span>
                  </div>
                )}
              </>
            )}

            {transaction.type === 'deposit' && (
              <>
                <div className="flex justify-between">
                  <span className="text-slate-500 text-sm">Network</span>
                  <span className="text-slate-900 text-sm font-medium">{transaction.bankName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 text-sm">TxID / Hash</span>
                  <span className="text-slate-900 text-[10px] font-medium font-mono truncate max-w-[200px]">{transaction.accountNumber}</span>
                </div>
              </>
            )}

            {transaction.type === 'payment' && transaction.merchantName && (
              <div className="flex justify-between">
                <span className="text-slate-500 text-sm">Merchant</span>
                <span className="text-slate-900 text-sm font-medium">{transaction.merchantName}</span>
              </div>
            )}
          </div>

          <div className="mt-8 pt-6 border-t border-slate-200 text-center flex flex-col items-center">
            <div className="mb-4 p-2 bg-slate-50 rounded-xl border border-slate-100">
              <img 
                src={`https://api.qrserver.com/v1/create-qr-code/?size=80x80&data=${transaction.id}`} 
                alt="Transaction QR" 
                className="w-20 h-20"
                referrerPolicy="no-referrer"
              />
            </div>
            <p className="text-xs text-slate-400 font-medium">Redbirr Financial Services</p>
            <p className="text-[10px] text-slate-400 mt-1">Thank you for using our service.</p>
          </div>
        </div>
      </div>

      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }
          .fixed.inset-0.z-50, .fixed.inset-0.z-50 * {
            visibility: visible;
          }
          .fixed.inset-0.z-50 {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            background: white !important;
          }
          button {
            display: none !important;
          }
          .bg-\\[\\#020617\\/90\\] {
            display: none !important;
          }
        }
      `}</style>
    </div>
  );
}
