import React, { useState, useRef, useEffect } from 'react';
import { GoogleGenAI } from '@google/genai';
import { Send, Bot, User, X, Clock } from 'lucide-react';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export default function SupportChat({ onClose, userData }: any) {
  const [messages, setMessages] = useState<{role: 'user' | 'model', text: string}[]>([
    { role: 'model', text: 'Hello! I am Red Line, your AI support bot. How can I help you today?' }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [isWaitingForAdmin, setIsWaitingForAdmin] = useState(false);
  const [waitTime, setWaitTime] = useState(0);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    let interval: any;
    if (isWaitingForAdmin) {
      interval = setInterval(() => {
        setWaitTime(prev => prev + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isWaitingForAdmin]);

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading || isWaitingForAdmin) return;

    const userMsg = input.trim();
    setInput('');
    setMessages(prev => [...prev, { role: 'user', text: userMsg }]);
    setLoading(true);

    try {
      const lowerInput = userMsg.toLowerCase();
      if (lowerInput.includes('problem') || lowerInput.includes('issue') || lowerInput.includes('not working') || lowerInput.includes('help')) {
        setMessages(prev => [...prev, { role: 'model', text: `I understand you're having an issue. I've recorded your App ID (@${userData?.username}). Since I cannot resolve this automatically, I am transferring you to a human administrator. Please wait.` }]);
        setIsWaitingForAdmin(true);
        setLoading(false);
        return;
      }

      // Build history for context
      const history = messages.map(m => `${m.role === 'user' ? 'User' : 'Red Line'}: ${m.text}`).join('\n');
      const prompt = `You are "Red Line", the official AI support bot for the redbirr app (a telebirr clone). 
You help users with transactions, account issues, and general support. Be polite, concise, and helpful.
If a user asks to contact admin, tell them they are currently speaking to the official Red Line support which can handle most issues, but if needed, the admin email is moneypluscredit.me@gmail.com.
Here is the chat history:
${history}
User: ${userMsg}
Red Line:`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
      });

      setMessages(prev => [...prev, { role: 'model', text: response.text || 'I am sorry, I could not process that.' }]);
    } catch (error) {
      console.error("Error calling Gemini:", error);
      setMessages(prev => [...prev, { role: 'model', text: 'Sorry, I am experiencing technical difficulties right now.' }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#020617] flex flex-col">
      <header className="px-5 py-4 bg-slate-900 border-b border-slate-800 flex justify-between items-center">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-red-600 flex items-center justify-center">
            <Bot size={20} className="text-white" />
          </div>
          <div>
            <h2 className="font-semibold text-white">Red Line Support</h2>
            <p className="text-xs text-green-400 flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-green-400"></span> Online
            </p>
          </div>
        </div>
        <button onClick={onClose} className="p-2 text-slate-400 hover:text-white transition-colors">
          <X size={24} />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto p-5 space-y-4">
        {messages.map((msg, idx) => (
          <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[80%] rounded-2xl p-4 ${msg.role === 'user' ? 'bg-blue-600 text-white rounded-tr-sm' : 'bg-slate-800 text-slate-200 rounded-tl-sm'}`}>
              <p className="text-sm leading-relaxed">{msg.text}</p>
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div className="bg-slate-800 rounded-2xl rounded-tl-sm p-4 flex gap-1">
              <span className="w-2 h-2 bg-slate-500 rounded-full animate-bounce"></span>
              <span className="w-2 h-2 bg-slate-500 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></span>
              <span className="w-2 h-2 bg-slate-500 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></span>
            </div>
          </div>
        )}
        {isWaitingForAdmin && (
          <div className="flex justify-center mt-4">
            <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-xl p-4 flex flex-col items-center text-center max-w-[80%]">
              <Clock size={24} className="text-yellow-500 mb-2 animate-pulse" />
              <p className="text-sm text-yellow-500 font-medium mb-1">Waiting for Administrator</p>
              <p className="text-2xl font-mono text-yellow-400">{formatTime(waitTime)}</p>
              <p className="text-xs text-slate-400 mt-2">You are in the queue. An admin will join this chat shortly.</p>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="p-4 bg-slate-900 border-t border-slate-800 pb-safe">
        <form onSubmit={handleSend} className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isWaitingForAdmin}
            placeholder={isWaitingForAdmin ? "Waiting for admin..." : "Type your message..."}
            className="flex-1 bg-slate-800 border border-slate-700 rounded-full px-5 py-3 text-white placeholder-slate-500 focus:outline-none focus:border-red-500 transition-colors disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={!input.trim() || loading || isWaitingForAdmin}
            className="w-12 h-12 rounded-full bg-red-600 flex items-center justify-center text-white disabled:opacity-50 hover:bg-red-500 transition-colors shrink-0"
          >
            <Send size={20} className="ml-1" />
          </button>
        </form>
      </div>
    </div>
  );
}
