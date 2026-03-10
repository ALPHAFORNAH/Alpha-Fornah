/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { 
  BookOpen, 
  Mic2, 
  MessageCircle, 
  Heart, 
  ChevronRight, 
  Send, 
  Loader2, 
  Sparkles,
  History,
  Info,
  Menu,
  X,
  Copy,
  Bookmark,
  Share2,
  Check,
  LayoutDashboard,
  ArrowRight
} from 'lucide-react';
import { GoogleGenAI } from "@google/genai";
import Markdown from 'react-markdown';
import { motion, AnimatePresence } from 'motion/react';

// --- Types ---

type AppMode = 'verse' | 'sermon' | 'qa' | 'prayer' | 'devotional' | 'admin' | 'lexicon' | 'worship' | 'dictionary' | 'dashboard';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  isBookmarked?: boolean;
}

interface ModeConfig {
  id: AppMode;
  title: string;
  description: string;
  icon: React.ElementType;
  placeholder: string;
  systemInstruction: string;
}

// --- Constants ---

const MODES: ModeConfig[] = [
  {
    id: 'verse',
    title: 'Verse Explainer',
    description: 'Deep theological and historical context for any Bible verse.',
    icon: BookOpen,
    placeholder: 'Enter a verse (e.g., John 3:16 or Romans 8:28)...',
    systemInstruction: "You are a scholarly yet accessible Bible commentator. Provide historical context, linguistic insights (Greek/Hebrew where relevant), and practical applications for the verses provided. Use a respectful, encouraging tone."
  },
  {
    id: 'sermon',
    title: 'Sermon Prep',
    description: 'Structure outlines, find cross-references, and develop themes.',
    icon: Mic2,
    placeholder: 'Enter a topic or main scripture for your sermon...',
    systemInstruction: "You are a homiletics expert helping a pastor prepare a sermon. Provide a clear 3-point outline, suggested cross-references, an opening illustration idea, and a concluding call to action. Focus on biblical soundess and congregational engagement."
  },
  {
    id: 'devotional',
    title: 'Daily Devotional',
    description: 'Generate a short, inspiring daily reading based on a theme.',
    icon: Sparkles,
    placeholder: 'Enter a theme (e.g., Peace, Patience, New Beginnings)...',
    systemInstruction: "You are a devotional writer. Create a short, inspiring daily reading. Include a key verse, a 200-word reflection, and a short closing prayer. Tone: Warm, encouraging, and pastoral."
  },
  {
    id: 'qa',
    title: 'Christian Q&A',
    description: 'Answers to theological, ethical, and practical Christian questions.',
    icon: MessageCircle,
    placeholder: 'Ask anything about faith, theology, or Christian living...',
    systemInstruction: "You are a wise Christian mentor and theologian. Answer questions based on historic Christian orthodoxy, citing scripture where appropriate. If a topic has multiple respected views within Christianity, briefly acknowledge them with grace."
  },
  {
    id: 'prayer',
    title: 'Prayer Suggestions',
    description: 'Thoughtful, scripture-based prayers for specific situations.',
    icon: Heart,
    placeholder: 'Describe the situation you need a prayer for...',
    systemInstruction: "You are a compassionate prayer partner. Write a heartfelt, scripture-saturated prayer for the situation described. Ensure the prayer is God-centered and offers comfort, strength, or guidance as needed."
  },
  {
    id: 'admin',
    title: 'Church Admin',
    description: 'Draft newsletters, announcements, or sensitive pastoral emails.',
    icon: Info,
    placeholder: 'What are you drafting? (e.g., Newsletter intro, bereavement email)...',
    systemInstruction: "You are a church communications specialist. Help draft professional, warm, and pastorally sensitive communications. Ensure the tone matches the context (e.g., joyful for announcements, solemn for bereavement)."
  },
  {
    id: 'lexicon',
    title: 'Lexicon Tool',
    description: 'Explore Greek and Hebrew word meanings and usage.',
    icon: BookOpen,
    placeholder: 'Enter a word or concept to explore in original languages...',
    systemInstruction: "You are a biblical languages expert. Explain the Greek or Hebrew roots of the word or concept provided. Discuss the range of meaning (semantic field), key occurrences in scripture, and how it enriches our understanding of the text."
  },
  {
    id: 'worship',
    title: 'Worship Setlist',
    description: 'Suggest songs and hymns based on a sermon theme or scripture.',
    icon: Mic2,
    placeholder: 'Enter your sermon theme or main scripture...',
    systemInstruction: "You are a worship leader and music director. Suggest a setlist of 4-5 songs (mix of contemporary and traditional hymns) that align with the provided theme or scripture. Briefly explain why each song fits the message."
  },
  {
    id: 'dictionary',
    title: 'Theology Dictionary',
    description: 'Quick, clear definitions of complex theological terms.',
    icon: Info,
    placeholder: 'Enter a term (e.g., Justification, Sanctification, Atonement)...',
    systemInstruction: "You are a theology professor. Provide a concise, clear definition of the theological term provided. Include its biblical basis and its importance in Christian doctrine. Use accessible language."
  }
];

// --- App Component ---

export default function App() {
  const [activeMode, setActiveMode] = useState<AppMode>('dashboard');
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Record<string, Message[]>>({
    verse: [],
    sermon: [],
    qa: [],
    prayer: [],
    devotional: [],
    admin: [],
    lexicon: [],
    worship: [],
    dictionary: []
  });
  const [isLoading, setIsLoading] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom of messages
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isLoading]);

  // Load bookmarks from local storage
  useEffect(() => {
    const saved = localStorage.getItem('ai_pastor_messages');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        // Ensure all modes exist in the loaded state
        const merged = { ...messages };
        Object.keys(parsed).forEach(key => {
          if (merged[key]) merged[key] = parsed[key].map((m: any) => ({ ...m, timestamp: new Date(m.timestamp) }));
        });
        setMessages(merged);
      } catch (e) {
        console.error("Failed to load history", e);
      }
    }
  }, []);

  // Save to local storage
  useEffect(() => {
    if (activeMode !== 'dashboard') {
      localStorage.setItem('ai_pastor_messages', JSON.stringify(messages));
    }
  }, [messages]);

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const toggleBookmark = (mode: string, id: string) => {
    setMessages(prev => ({
      ...prev,
      [mode]: prev[mode].map(m => m.id === id ? { ...m, isBookmarked: !m.isBookmarked } : m)
    }));
  };

  const currentMode = MODES.find(m => m.id === activeMode);

  const handleSend = async () => {
    if (!input.trim() || isLoading || activeMode === 'dashboard') return;

    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: 'user',
      content: input,
      timestamp: new Date()
    };

    setMessages(prev => ({
      ...prev,
      [activeMode]: [...prev[activeMode], userMessage]
    }));
    setInput('');
    setIsLoading(true);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const response = await ai.models.generateContent({
        model: "gemini-3.1-pro-preview",
        contents: [
          { role: 'user', parts: [{ text: input }] }
        ],
        config: {
          systemInstruction: currentMode?.systemInstruction || "",
          temperature: 0.7,
        }
      });

      const assistantMessage: Message = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: response.text || "I'm sorry, I couldn't generate a response at this time.",
        timestamp: new Date()
      };

      setMessages(prev => ({
        ...prev,
        [activeMode]: [...prev[activeMode], assistantMessage]
      }));
    } catch (error) {
      console.error("Gemini Error:", error);
      const errorMessage: Message = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: "Error: Could not connect to the AI service. Please check your configuration.",
        timestamp: new Date()
      };
      setMessages(prev => ({
        ...prev,
        [activeMode]: [...prev[activeMode], errorMessage]
      }));
    } finally {
      setIsLoading(false);
    }
  };

  const clearHistory = () => {
    setMessages(prev => ({
      ...prev,
      [activeMode]: []
    }));
  };

  return (
    <div className="flex h-screen bg-[#f8fafc] text-navy font-sans overflow-hidden">
      {/* Sidebar Overlay for Mobile */}
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsSidebarOpen(false)}
            className="fixed inset-0 bg-black/20 backdrop-blur-sm z-40 lg:hidden"
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <aside className={`
        fixed inset-y-0 left-0 z-50 w-72 bg-white border-r border-[#e8e4e1] transform transition-transform duration-300 ease-in-out lg:relative lg:translate-x-0
        ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
        <div className="flex flex-col h-full p-6">
          <div className="flex items-center gap-3 mb-10">
            <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center overflow-hidden shadow-lg shadow-navy/10 border border-[#e8e4e1]">
              <img 
                src="https://img.icons8.com/color/512/holy-bible.png" 
                alt="Logo" 
                className="w-full h-full p-1 object-contain"
                referrerPolicy="no-referrer"
                onError={(e) => {
                  // Fallback if the URL fails
                  (e.target as HTMLImageElement).src = 'https://picsum.photos/seed/bible/100/100';
                }}
              />
            </div>
            <div>
              <h1 className="font-serif text-xl font-bold tracking-tight text-navy">Pastor</h1>
              <p className="text-[10px] uppercase tracking-widest text-navy/60 font-semibold">Assistant App</p>
            </div>
          </div>

          <nav className="flex-1 space-y-1 overflow-y-auto pr-2 custom-scrollbar">
            <p className="text-[11px] uppercase tracking-widest text-[#8a847e] font-bold mb-4 px-2">Main</p>
            <button
              onClick={() => {
                setActiveMode('dashboard');
                setIsSidebarOpen(false);
              }}
              className={`
                w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group mb-4
                ${activeMode === 'dashboard' 
                  ? 'bg-navy text-white shadow-lg shadow-navy/20' 
                  : 'text-navy/60 hover:bg-blue-50 hover:text-navy'}
              `}
            >
              <LayoutDashboard className="w-5 h-5" />
              <span className="font-medium text-sm">Dashboard</span>
            </button>

            <p className="text-[11px] uppercase tracking-widest text-navy/40 font-bold mb-4 px-2">Tools</p>
            {MODES.map((mode) => (
              <button
                key={mode.id}
                onClick={() => {
                  setActiveMode(mode.id);
                  setIsSidebarOpen(false);
                }}
                className={`
                  w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group
                  ${activeMode === mode.id 
                    ? 'bg-blue-50 text-navy shadow-sm' 
                    : 'text-navy/60 hover:bg-blue-50/50 hover:text-navy'}
                `}
              >
                <div className={`
                  p-2 rounded-lg transition-colors
                  ${activeMode === mode.id ? 'bg-white text-navy' : 'bg-transparent group-hover:bg-white'}
                `}>
                  <mode.icon className="w-5 h-5" />
                </div>
                <span className="font-medium text-sm">{mode.title}</span>
              </button>
            ))}
          </nav>

          <div className="mt-auto pt-6 border-t border-[#e8e4e1]">
            <button 
              onClick={clearHistory}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-[#8a847e] hover:bg-red-50 hover:text-red-600 transition-colors text-sm font-medium"
            >
              <History className="w-4 h-4" />
              Clear History
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 relative">
        {/* Header */}
        <header className="h-16 flex items-center justify-between px-6 border-b border-[#e8e4e1] bg-white/80 backdrop-blur-md sticky top-0 z-30">
          <div className="flex items-center gap-4">
            <button 
              onClick={() => setIsSidebarOpen(true)}
              className="lg:hidden p-2 hover:bg-[#f5f5f0] rounded-lg transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h2 className="font-serif text-lg font-semibold">{activeMode === 'dashboard' ? 'Welcome' : currentMode?.title}</h2>
              <p className="text-xs text-[#8a847e] hidden sm:block">
                {activeMode === 'dashboard' ? 'Select a tool to begin your pastoral study.' : currentMode?.description}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 bg-blue-50 rounded-full text-[11px] font-bold text-navy">
              <Info className="w-3 h-3" />
              Powered by Gemini 3.1 Pro
            </div>
          </div>
        </header>

        {/* Messages Area / Dashboard */}
        <div 
          ref={scrollRef}
          className="flex-1 overflow-y-auto p-6 space-y-8 scroll-smooth"
        >
          {activeMode === 'dashboard' ? (
            <div className="max-w-5xl mx-auto py-8">
              <div className="mb-12">
                <h1 className="font-serif text-4xl font-bold mb-4">Peace be with you.</h1>
                <p className="text-lg text-[#8a847e] font-serif italic">"Your word is a lamp to my feet and a light to my path." — Psalm 119:105</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {MODES.map((mode, idx) => (
                  <motion.button
                    key={mode.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.05 }}
                    onClick={() => setActiveMode(mode.id)}
                    className="group text-left p-6 bg-white border border-blue-100 rounded-3xl hover:border-navy hover:shadow-xl hover:shadow-navy/5 transition-all duration-300 flex flex-col h-full"
                  >
                    <div className="w-12 h-12 bg-blue-50 rounded-2xl flex items-center justify-center text-navy mb-6 group-hover:bg-navy group-hover:text-white transition-colors">
                      <mode.icon className="w-6 h-6" />
                    </div>
                    <h3 className="font-serif text-xl font-bold mb-2 text-navy">{mode.title}</h3>
                    <p className="text-sm text-navy/60 mb-6 flex-1">{mode.description}</p>
                    <div className="flex items-center gap-2 text-navy font-bold text-xs uppercase tracking-widest opacity-0 group-hover:opacity-100 transition-opacity">
                      Open Tool <ArrowRight className="w-3 h-3" />
                    </div>
                  </motion.button>
                ))}
              </div>
            </div>
          ) : messages[activeMode].length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto space-y-6">
              <div className="w-20 h-20 bg-blue-50 rounded-3xl flex items-center justify-center text-navy mb-2">
                {currentMode && <currentMode.icon className="w-10 h-10" />}
              </div>
              <div>
                <h3 className="font-serif text-2xl font-bold mb-2 text-navy">How can I assist you today?</h3>
                <p className="text-navy/60 leading-relaxed">
                  {currentMode?.description} Start by typing your request below.
                </p>
              </div>
            </div>
          ) : (
            <div className="max-w-3xl mx-auto w-full space-y-8">
              {messages[activeMode].map((msg, idx) => (
                <motion.div 
                  key={msg.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div className={`
                    max-w-[85%] rounded-2xl p-6 shadow-sm group relative
                    ${msg.role === 'user' 
                      ? 'bg-navy text-white rounded-tr-none' 
                      : 'bg-white border border-blue-100 text-navy rounded-tl-none'}
                  `}>
                    <div className="markdown-body prose prose-sm max-w-none prose-stone">
                      <Markdown>{msg.content}</Markdown>
                    </div>
                    
                    <div className="flex items-center justify-between mt-4 pt-4 border-t border-black/5">
                      <div className={`text-[10px] opacity-50 ${msg.role === 'user' ? 'text-white' : 'text-navy/60'}`}>
                        {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                      
                      <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button 
                          onClick={() => handleCopy(msg.content, msg.id)}
                          className={`p-1.5 rounded-lg transition-colors ${msg.role === 'user' ? 'hover:bg-white/10' : 'hover:bg-blue-50'}`}
                          title="Copy to clipboard"
                        >
                          {copiedId === msg.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                        <button 
                          onClick={() => toggleBookmark(activeMode, msg.id)}
                          className={`p-1.5 rounded-lg transition-colors ${msg.role === 'user' ? 'hover:bg-white/10' : 'hover:bg-blue-50'} ${msg.isBookmarked ? 'text-amber-500 fill-amber-500' : ''}`}
                          title="Bookmark message"
                        >
                          <Bookmark className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </motion.div>
              ))}
              {isLoading && (
                <div className="flex justify-start">
                  <div className="bg-white border border-blue-100 rounded-2xl rounded-tl-none p-5 shadow-sm flex items-center gap-3">
                    <Loader2 className="w-4 h-4 animate-spin text-navy" />
                    <span className="text-sm text-navy/60">Reflecting on scripture...</span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Input Area */}
        {activeMode !== 'dashboard' && (
          <div className="p-6 bg-[#f8fafc] border-t border-blue-100">
            <div className="max-w-3xl mx-auto relative">
              <textarea
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder={currentMode?.placeholder}
                className="w-full bg-white border border-blue-100 rounded-2xl py-4 pl-5 pr-14 focus:outline-none focus:ring-2 focus:ring-navy/10 focus:border-navy transition-all resize-none shadow-sm min-h-[56px] max-h-32 text-navy"
              />
              <button
                onClick={handleSend}
                disabled={!input.trim() || isLoading}
                className={`
                  absolute right-2 top-2 p-3 rounded-xl transition-all
                  ${!input.trim() || isLoading 
                    ? 'text-blue-200 cursor-not-allowed' 
                    : 'bg-navy text-white hover:bg-navy-dark shadow-md shadow-navy/20'}
                `}
              >
                {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
              </button>
            </div>
            <p className="text-center text-[10px] text-navy/40 mt-4 uppercase tracking-widest font-bold">
              Biblical guidance is for educational purposes. Seek pastoral counsel for personal matters.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
