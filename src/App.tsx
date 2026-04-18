/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  LayoutDashboard, 
  Image as ImageIcon, 
  Mic, 
  MessageSquare, 
  Hand, 
  Wand2, 
  ShoppingCart, 
  Settings, 
  History as HistoryIcon,
  Volume2,
  StopCircle,
  Camera,
  Upload,
  Sparkles,
  ChevronRight,
  Plus,
  Trash2,
  Info
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { gemini } from './services/gemini.ts';
import { db, HistoryItem } from './lib/db.ts';

// --- Types ---
type ActiveTab = 'dashboard' | 'vision' | 'voice' | 'content' | 'tools' | 'history' | 'about' | 'settings';

// --- Components ---

const Button = ({ children, onClick, variant = 'primary', className = '', block = false, icon: Icon, disabled = false }: any) => {
  const base = "flex items-center justify-center gap-3 px-6 py-4 rounded-xl font-bold transition-all active:scale-95 text-lg shadow-sm";
  const variants: any = {
    primary: "bg-natural-primary text-white hover:opacity-90",
    secondary: "bg-natural-sidebar text-natural-text hover:bg-natural-border",
    accent: "bg-natural-accent text-white hover:opacity-90",
    danger: "bg-red-50 text-red-600 hover:bg-red-100",
    outline: "border border-natural-border text-natural-text hover:bg-natural-sidebar"
  };
  
  return (
    <button 
      onClick={onClick} 
      disabled={disabled}
      className={`${base} ${variants[variant]} ${block ? 'w-full' : ''} ${disabled ? 'opacity-50 cursor-not-allowed' : ''} ${className}`}
    >
      {Icon && <Icon size={24} />}
      {children}
    </button>
  );
};

const Card = ({ children, title, icon: Icon, className = "" }: any) => (
  <div className={`bg-white rounded-[24px] p-6 shadow-sm border border-natural-border h-full ${className}`}>
    <div className="flex items-center gap-3 mb-4">
      {Icon && <div className="p-2 bg-natural-sidebar text-natural-primary rounded-lg"><Icon size={24} /></div>}
      {title && <h3 className="text-xl font-bold text-natural-primary">{title}</h3>}
    </div>
    {children}
  </div>
);

// --- Sub-components to fix Rules of Hooks ---

const VisionView = ({ loading, setLoading, speak, stopSpeaking, isSpeaking, loadData }: any) => {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) {
      setFile(f);
      const reader = new FileReader();
      reader.onloadend = () => setPreview(reader.result as string);
      reader.readAsDataURL(f);
    }
  };

  const runAnalysis = async () => {
    if (!preview) return;
    setLoading(true);
    try {
      const base64 = preview.split(',')[1];
      const res = await gemini.analyzeImage(base64, file?.type || 'image/jpeg');
      setAnalysis(res || "Gagal menganalisis.");
      await db.addHistory('vision', "Analisis Gambar", res || "", { mime: file?.type });
      loadData();
    } catch (err) {
      setAnalysis("Maaf, terjadi kesalahan saat menganalisis gambar.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <Card title="Analisis Gambar ke Teks & Suara" icon={ImageIcon}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="space-y-4">
            <div 
              onClick={() => fileInputRef.current?.click()}
              className="aspect-square border-4 border-dashed border-gray-200 rounded-3xl flex flex-col items-center justify-center cursor-pointer hover:border-blue-400 hover:bg-blue-50 transition-all overflow-hidden"
            >
              {preview ? (
                <img src={preview} alt="Preview" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
              ) : (
                <>
                  <Upload size={48} className="text-gray-400 mb-2" />
                  <p className="text-gray-500 font-bold">Ketuk untuk Pilih Gambar</p>
                </>
              )}
            </div>
            <input type="file" ref={fileInputRef} onChange={handleFile} accept="image/*" className="hidden" />
            <Button onClick={runAnalysis} block disabled={!file || loading} icon={Sparkles}>
              {loading ? "Sedang Menganalisis..." : "Jelaskan Gambar Ini"}
            </Button>
          </div>
          
          <div className="space-y-4">
            <div className="bg-gray-50 p-6 rounded-3xl min-h-[300px] border border-gray-100">
              <h4 className="font-bold text-gray-400 uppercase text-xs tracking-widest mb-4">Hasil Analisis</h4>
              {analysis ? (
                <div className="space-y-4">
                  <p className="text-xl leading-relaxed text-gray-800">{analysis}</p>
                  <div className="flex gap-2">
                    <Button variant="accent" onClick={() => speak(analysis)} icon={Volume2}>Bacakan</Button>
                    {isSpeaking && <Button variant="danger" onClick={stopSpeaking} icon={StopCircle}>Berhenti</Button>}
                  </div>
                </div>
              ) : (
                <p className="text-gray-400 italic">Analisis akan muncul di sini... Pilih gambar terlebih dahulu.</p>
              )}
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
};

const VoiceChatView = ({ loading, setLoading, speak, setIsRecording, isRecording, loadData }: any) => {
  const [messages, setMessages] = useState<any[]>([]);
  const [input, setInput] = useState("");
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    // Setup Web Speech API for Recognition
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.lang = 'id-ID';
      recognitionRef.current.continuous = false;
      recognitionRef.current.onresult = (e: any) => {
        const text = e.results[0][0].transcript;
        setInput(text);
        sendMessage(text);
      };
      recognitionRef.current.onend = () => setIsRecording(false);
    }
  }, []);

  const toggleMic = () => {
    if (isRecording) {
      recognitionRef.current?.stop();
    } else {
      setIsRecording(true);
      recognitionRef.current?.start();
    }
  };

  const sendMessage = async (text: string) => {
    if (!text) return;
    const userMsg = { role: 'user', parts: [{ text }] };
    setMessages(prev => [...prev, userMsg]);
    setLoading(true);
    try {
      const res = await gemini.chat(text, messages);
      const modelMsg = { role: 'model', parts: [{ text: res }] };
      setMessages(prev => [...prev, modelMsg]);
      speak(res || "");
      await db.addHistory('chat', text, res || "");
      loadData();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
      setInput("");
    }
  };

  return (
    <div className="max-w-2xl mx-auto flex flex-col h-[calc(100vh-160px)]">
      <Card title="Ngobrol Seru dengan InklusiAI" icon={MessageSquare} className="flex-1 flex flex-col overflow-hidden">
        <div className="flex-1 overflow-y-auto mb-4 space-y-4 p-2 custom-scrollbar">
          {messages.length === 0 && (
            <div className="text-center py-12">
              <Mic size={64} className="mx-auto text-blue-100 mb-4" />
              <p className="text-gray-400 text-lg">Tekan tombol Mikrofon dan mulailah bicara.</p>
            </div>
          )}
          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[85%] p-5 rounded-2xl shadow-sm ${m.role === 'user' ? 'bg-natural-primary text-white rounded-tr-none' : 'bg-natural-sidebar text-natural-text rounded-tl-none'}`}>
                <p className="text-lg">{m.parts[0].text}</p>
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex justify-start">
              <div className="bg-gray-50 p-4 rounded-2xl animate-pulse flex items-center gap-2">
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce delay-100"></div>
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce delay-200"></div>
              </div>
            </div>
          )}
        </div>
        
        <div className="flex items-center gap-3">
          <input 
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && sendMessage(input)}
            placeholder="Ketik pesan di sini..."
            className="flex-1 p-4 bg-gray-100 rounded-2xl focus:outline-none focus:ring-2 focus:ring-blue-400 text-lg"
          />
          <button 
            onClick={toggleMic}
            className={`p-5 rounded-full shadow-lg transition-all ${isRecording ? 'bg-red-500 text-white animate-pulse scale-110' : 'bg-blue-600 text-white hover:bg-blue-700'}`}
          >
            {isRecording ? <StopCircle size={24} /> : <Mic size={24} />}
          </button>
          <Button onClick={() => sendMessage(input)} disabled={!input || loading} variant="accent" icon={ChevronRight}></Button>
        </div>
      </Card>
    </div>
  );
};

const ContentGeneratorView = ({ loading, setLoading, loadData }: any) => {
  const [product, setProduct] = useState("");
  const [style, setStyle] = useState<any>('santai');
  const [results, setResults] = useState<any>(null);
  const [genImage, setGenImage] = useState<string | null>(null);

  const generate = async () => {
    setLoading(true);
    setGenImage(null);
    try {
      const res = await gemini.generateSalesContent(product, style);
      setResults(res);
      await db.addHistory('content', product, JSON.stringify(res), { style });
      
      if (res.poster_prompt) {
        const img = await gemini.generateImage(res.poster_prompt);
        setGenImage(img);
      }
      loadData();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card title="Generator Poster & Konten Jualan" icon={ShoppingCart}>
        <div className="max-w-3xl space-y-4 mb-8">
          <h4 className="font-bold">Apa yang ingin kamu jual?</h4>
          <div className="flex gap-4">
            <input 
              value={product}
              onChange={(e) => setProduct(e.target.value)}
              placeholder="Contoh: Keripik Singkong Pedas, Tas Rajut Tangan..."
              className="flex-1 p-5 bg-gray-50 border-2 border-gray-100 rounded-2xl focus:border-blue-300 outline-none text-xl"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {['santai', 'formal', 'lucu', 'hardselling'].map(s => (
              <button 
                key={s} 
                onClick={() => setStyle(s)}
                className={`px-6 py-2 rounded-full font-bold capitalize border-2 transition-all ${style === s ? 'bg-blue-100 border-blue-600 text-blue-700' : 'bg-white border-gray-100 text-gray-500'}`}
              >
                {s}
              </button>
            ))}
          </div>
          <Button onClick={generate} block disabled={!product || loading} icon={Wand2} variant="accent">
            {loading ? "Sedang Meracik Konten..." : "Buat Konten Sekarang"}
          </Button>
        </div>

        <AnimatePresence>
          {results && (
            <motion.div 
              initial={{ opacity: 0, y: 20 }} 
              animate={{ opacity: 1, y: 0 }} 
              className="grid grid-cols-1 lg:grid-cols-2 gap-8"
            >
              <div className="space-y-6">
                <Card title="Konsep Poster" icon={ImageIcon} className="bg-amber-50 border-amber-200">
                  <p className="text-amber-900 mb-4">{results.poster_concept}</p>
                  <div className="aspect-square bg-white rounded-2xl overflow-hidden shadow-inner flex items-center justify-center border-2 border-amber-100">
                    {loading ? (
                      <div className="flex flex-col items-center gap-2">
                        <Sparkles className="animate-spin text-amber-500" />
                        <p className="text-amber-500 font-bold">Menggambar Poster...</p>
                      </div>
                    ) : genImage ? (
                      <img src={genImage} alt="AI Generated Poster" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    ) : (
                      <div className="text-center p-6 space-y-2">
                        <p className="text-gray-400 italic">Gambar poster akan muncul di sini.</p>
                        <p className="text-xs text-gray-300">Prompt: {results.poster_prompt}</p>
                      </div>
                    )}
                  </div>
                </Card>
              </div>

              <div className="space-y-4">
                <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm relative group">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-xs font-bold text-pink-500 uppercase tracking-widest">Instagram & FB</span>
                    <Button variant="outline" className="scale-75 origin-right" onClick={() => {navigator.clipboard.writeText(results.instagram)}}>Salin</Button>
                  </div>
                  <p className="text-gray-700 whitespace-pre-wrap">{results.instagram}</p>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm relative group">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-xs font-bold text-black uppercase tracking-widest">TikTok</span>
                    <Button variant="outline" className="scale-75 origin-right" onClick={() => {navigator.clipboard.writeText(results.tiktok)}}>Salin</Button>
                  </div>
                  <p className="text-gray-700 whitespace-pre-wrap">{results.tiktok}</p>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm relative group">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-xs font-bold text-green-500 uppercase tracking-widest">WhatsApp</span>
                    <Button variant="outline" className="scale-75 origin-right" onClick={() => {navigator.clipboard.writeText(results.whatsapp)}}>Salin</Button>
                  </div>
                  <p className="text-gray-700 whitespace-pre-wrap">{results.whatsapp}</p>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm relative group">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-xs font-bold text-orange-500 uppercase tracking-widest">Marketplace</span>
                    <Button variant="outline" className="scale-75 origin-right" onClick={() => {navigator.clipboard.writeText(results.marketplace)}}>Salin</Button>
                  </div>
                  <p className="text-gray-700 whitespace-pre-wrap">{results.marketplace}</p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </Card>
    </div>
  );
};

const ToolsView = ({ loading, setLoading, loadData, speak, setActiveTab }: any) => {
  const [idea, setIdea] = useState("");
  const [result, setResult] = useState<any>(null);
  const [toolType, setToolType] = useState<'prompt' | 'sign'>('prompt');

  const runTool = async () => {
    setLoading(true);
    try {
      const res = await (toolType === 'prompt' ? gemini.improvePrompt(idea) : gemini.refineText(idea));
      setResult(res);
      await db.addHistory('tool', idea, res || "", { toolType });
      loadData();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex gap-4">
        <Button variant={toolType === 'prompt' ? 'primary' : 'outline'} onClick={() => {setToolType('prompt'); setResult(null)}} icon={Plus}>Pembuat Prompt</Button>
        <Button variant={toolType === 'sign' ? 'primary' : 'outline'} onClick={() => {setToolType('sign'); setResult(null)}} icon={Sparkles}>Perbaiki Teks</Button>
        <Button variant="secondary" onClick={() => setActiveTab('tools')} icon={Hand} className="opacity-50 cursor-not-allowed">Bahasa Isyarat (Beta)</Button>
      </div>

      <Card title={toolType === 'prompt' ? "Ubah Ide Jadi Prompt Detail" : "Sempurnakan Teks/Tata Bahasa"} icon={toolType === 'prompt' ? Wand2 : Sparkles}>
        <div className="space-y-4">
          <textarea 
            value={idea}
            onChange={(e) => setIdea(e.target.value)}
            placeholder={toolType === 'prompt' ? "Masukkan ide singkatmu..." : "Masukkan teks yang ingin diperbaiki..."}
            className="w-full p-6 bg-gray-50 rounded-3xl min-h-[150px] outline-none border-2 border-gray-100 focus:border-blue-300 text-xl"
          />
          <Button onClick={runTool} block disabled={!idea || loading} icon={Sparkles} variant="accent">
            {loading ? "Sedang Mengolah..." : (toolType === 'prompt' ? "Buat Prompt Super" : "Perbaiki Teks Sekarang")}
          </Button>

          {result && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-8 p-6 bg-blue-50 rounded-3xl border border-blue-100">
              <h5 className="font-bold text-blue-700 mb-2">Hasil:</h5>
              <p className="text-gray-800 text-lg whitespace-pre-wrap leading-relaxed">{result}</p>
              <div className="flex gap-2 mt-4">
                <Button variant="outline" onClick={() => navigator.clipboard.writeText(result)}>Salin Hasil</Button>
                <Button variant="outline" onClick={() => speak(result)} icon={Volume2}>Bacakan</Button>
              </div>
            </motion.div>
          )}
        </div>
      </Card>

      <div className="p-8 border-4 border-dashed border-gray-200 rounded-3xl text-center space-y-4">
        <Hand size={48} className="mx-auto text-gray-300" />
        <h3 className="text-2xl font-bold text-gray-400">Prototype: Deteksi Bahasa Isyarat</h3>
        <p className="text-gray-400 max-w-lg mx-auto">Kami sedang mengembangkan fitur deteksi kamera untuk mengubah gerakan tangan menjadi teks dan suara secara real-time.</p>
        <div className="aspect-video bg-gray-100 rounded-2xl flex items-center justify-center">
          <div className="text-center">
            <Camera size={32} className="mx-auto text-gray-300 mb-2" />
            <p className="text-gray-300 font-bold uppercase tracking-widest">Kamera Preview (Simulasi)</p>
          </div>
        </div>
      </div>
    </div>
  );
};

const SettingsView = () => {
  const [tempKey, setTempKey] = useState(localStorage.getItem('GEMINI_API_KEY_OVERRIDE') || "");
  
  const save = () => {
    localStorage.setItem('GEMINI_API_KEY_OVERRIDE', tempKey);
    alert('Pengaturan disimpan! Halaman akan dimuat ulang.');
    window.location.reload();
  };

  return (
    <div className="max-w-2xl mx-auto">
      <Card title="Pengaturan & Akun" icon={Settings}>
        <div className="space-y-6">
          <div className="space-y-2">
            <label className="font-bold text-gray-700">API Key Gemini (Opsional - Untuk Demo)</label>
            <input 
              type="password"
              value={tempKey}
              onChange={(e) => setTempKey(e.target.value)}
              placeholder="Masukkan API Key untuk override..."
              className="w-full p-4 bg-gray-50 border border-gray-200 rounded-2xl outline-none focus:border-blue-300"
            />
            <p className="text-xs text-gray-400 italic font-medium">Catatan: Secara default, aplikasi menggunakan key dari server AI Studio. Gunakan ini jika ingin mendemonstrasikan integrasi key lain di local storage.</p>
          </div>
          
          <div className="space-y-2 pt-4 border-t border-gray-100">
            <label className="font-bold text-gray-700">Mode Aksesibilitas</label>
            <div className="flex items-center justify-between p-4 bg-gray-50 rounded-2xl">
              <span className="font-medium">Kontras Tinggi</span>
              <div className="w-12 h-6 bg-natural-primary rounded-full flex items-center px-1">
                <div className="w-4 h-4 bg-white rounded-full"></div>
              </div>
            </div>
            <div className="flex items-center justify-between p-4 bg-gray-50 rounded-2xl">
              <span className="font-medium">Ukuran Teks Besar</span>
              <div className="w-12 h-6 bg-natural-primary rounded-full flex items-center justify-end px-1">
                <div className="w-4 h-4 bg-white rounded-full"></div>
              </div>
            </div>
          </div>

          <Button onClick={save} block variant="primary">Simpan Pengaturan</Button>
        </div>
      </Card>
    </div>
  );
};

// --- Main App ---

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [isRecording, setIsRecording] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [appSettings, setAppSettings] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Load history & settings
  useEffect(() => {
    loadData();
    if (!process.env.GEMINI_API_KEY && !localStorage.getItem('GEMINI_API_KEY_OVERRIDE')) {
      setErrorMsg("Peringatan: API Key Gemini belum terpasang. Beberapa fitur AI mungkin tidak berfungsi. Silakan cek menu Setelan.");
    }
  }, []);

  const loadData = async () => {
    try {
      const h = await db.getHistory();
      const s = await db.getSettings();
      setHistory(h);
      setAppSettings(s);
    } catch (err) {
      console.error(err);
    }
  };

  // --- Voice Utils ---
  const speak = (text: string) => {
    if (!text) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'id-ID';
    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utterance);
  };

  const stopSpeaking = () => {
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
  };

  // --- Feature Renderers ---

  const renderDashboard = () => (
    <div className="space-y-6">
      <div className="bg-natural-primary p-8 rounded-[24px] text-white shadow-lg overflow-hidden relative">
        <Sparkles className="absolute -top-4 -right-4 w-32 h-32 opacity-10 rotate-12" />
        <h1 className="text-4xl font-extrabold mb-2">Halo! Selamat Datang di InklusiAI.</h1>
        <p className="text-gray-200 text-lg max-w-2xl">Partner cerdas untuk membantu teman-teman penyandang disabilitas dan siswa PKBM belajar, berkreasi, dan jualan online dengan mudah.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <Card title="Analisis Gambar" icon={ImageIcon}>
          <p className="text-gray-600 mb-6">Punya gambar tapi kurang jelas isinya? Biar AI jelaskan lewat suara untuk kamu.</p>
          <Button onClick={() => setActiveTab('vision')} block icon={ChevronRight}>Mulai Analisis</Button>
        </Card>
        <Card title="Chat Suara" icon={Mic}>
          <p className="text-gray-600 mb-4">Ingin ngobrol atau tanya-tanya? Cukup bicara, AI akan membalas dengan suara juga.</p>
          <Button onClick={() => setActiveTab('voice')} block icon={ChevronRight} variant="accent">Buka Mic</Button>
        </Card>
        <Card title="Konten Jualan" icon={ShoppingCart}>
          <p className="text-gray-600 mb-4">Mau jualan online? Buat poster dan caption otomatis untuk IG, WA, dan TikTok.</p>
          <Button onClick={() => setActiveTab('content')} block icon={ChevronRight}>Buat Konten</Button>
        </Card>
      </div>
    </div>
  );

  const renderHistory = () => (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold">Riwayat Aktivitas</h2>
        <Button variant="outline" onClick={() => loadData()}>Segarkan</Button>
      </div>
      <div className="grid grid-cols-1 gap-4">
        {history.length === 0 && <p className="text-center py-20 text-gray-400">Belum ada riwayat aktivitas.</p>}
        {history.map((h) => (
          <div key={h.id} className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 flex justify-between items-start gap-4">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-2">
                <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase ${
                  h.type === 'vision' ? 'bg-purple-100 text-purple-600' :
                  h.type === 'chat' ? 'bg-blue-100 text-blue-600' :
                  h.type === 'content' ? 'bg-green-100 text-green-600' :
                  'bg-gray-100 text-gray-600'
                }`}>
                  {h.type}
                </span>
                <span className="text-xs text-gray-400">{new Date(h.timestamp).toLocaleString()}</span>
              </div>
              <h4 className="font-bold text-gray-900 mb-1">{h.input}</h4>
              <div className="text-gray-600 line-clamp-3">
                {h.type === 'content' ? (
                  <span className="text-sm italic">Konten Jualan Berhasil Dibuat</span>
                ) : (
                  h.output
                )}
              </div>
            </div>
            <div className="flex gap-2">
              <button 
                onClick={() => {
                  if (confirm('Hapus item ini?')) {
                    db.deleteHistory(h.id);
                    setHistory(prev => prev.filter(p => p.id !== h.id));
                  }
                }}
                className="p-2 text-red-300 hover:text-red-500 transition-colors"
              >
                <Trash2 size={20} />
              </button>
              <button 
                onClick={() => speak(h.output)}
                className="p-2 text-blue-300 hover:text-blue-500 transition-colors"
                title="Bacakan"
              >
                <Volume2 size={20} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  const renderAbout = () => (
    <div className="max-w-4xl mx-auto space-y-8 pb-12">
      <div className="text-center space-y-4">
        <div className="w-24 h-24 bg-blue-600 text-white rounded-[2rem] flex items-center justify-center mx-auto shadow-xl ring-8 ring-blue-50 mb-6">
          <Sparkles size={48} />
        </div>
        <h1 className="text-5xl font-black text-gray-900">InklusiAI</h1>
        <p className="text-xl text-gray-500 font-medium italic">"Semua Bisa Berkreasi Tanpa Batas"</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-12">
        <Card title="Konsep Produk" icon={Info}>
          <p className="text-lg text-gray-700 leading-relaxed">
            InklusiAI adalah asisten pintar berbasis kecerdasan buatan (Gemini Multimodal AI) yang dirancang khusus untuk memfasilitasi kebutuhan teman-teman disabilitas dan warga belajar PKBM. Kami percaya bahwa teknologi harus dapat diakses oleh siapa saja.
          </p>
        </Card>
        <Card title="Fitur Utama" icon={Sparkles}>
          <ul className="space-y-3 text-gray-700 font-medium">
            <li className="flex gap-2">✅ Analisis Gambar ke Suara</li>
            <li className="flex gap-2">✅ Chat Berbasis Suara (STT/TTS)</li>
            <li className="flex gap-2">✅ Generator Konten Jualan Otomatis</li>
            <li className="flex gap-2">✅ AI Gambar & Poster</li>
            <li className="flex gap-2">✅ Prototype Bahasa Isyarat</li>
          </ul>
        </Card>
      </div>

      <div className="bg-gray-100 p-8 rounded-[2.5rem] space-y-6">
        <h3 className="text-2xl font-bold text-center">User Flow Inklusif</h3>
        <div className="flex flex-col md:flex-row items-center justify-center gap-4 text-center">
          <div className="bg-white p-5 rounded-3xl shadow-sm w-full">Unggah Gambar / Suara</div>
          <ChevronRight className="rotate-90 md:rotate-0 text-gray-300" />
          <div className="bg-blue-600 text-white p-5 rounded-3xl shadow-sm w-full">AI Mengolah (Gemini)</div>
          <ChevronRight className="rotate-90 md:rotate-0 text-gray-300" />
          <div className="bg-white p-5 rounded-3xl shadow-sm w-full">Hasil Teks & Suara / Gambar</div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-natural-bg text-natural-text font-sans selection:bg-natural-accent selection:text-white">
      {/* --- Sidebar / Nav --- */}
      <nav className="fixed left-0 bottom-0 md:top-0 w-full md:w-28 bg-natural-sidebar border-t md:border-t-0 md:border-r border-natural-border z-50 flex md:flex-col items-center justify-around md:justify-center gap-4 md:py-8 lg:w-64 lg:items-start lg:px-6">
        <div className="hidden lg:flex items-center gap-3 mb-12 px-2">
          <div className="w-10 h-10 bg-natural-primary rounded-xl flex items-center justify-center text-white shadow-lg">
            <Sparkles size={20} />
          </div>
          <span className="text-2xl font-black tracking-tighter text-natural-primary">InklusiAI</span>
        </div>
        
        <NavItem icon={LayoutDashboard} label="Beranda" active={activeTab === 'dashboard'} onClick={() => setActiveTab('dashboard')} />
        <NavItem icon={ImageIcon} label="Analisis" active={activeTab === 'vision'} onClick={() => setActiveTab('vision')} />
        <NavItem icon={Mic} label="Chat Suara" active={activeTab === 'voice'} onClick={() => setActiveTab('voice')} />
        <NavItem icon={ShoppingCart} label="Jualan" active={activeTab === 'content'} onClick={() => setActiveTab('content')} />
        <NavItem icon={Wand2} label="Alat Bantu" active={activeTab === 'tools'} onClick={() => setActiveTab('tools')} />
        <NavItem icon={HistoryIcon} label="Riwayat" active={activeTab === 'history'} onClick={() => setActiveTab('history')} className="hidden lg:flex" />
        
        <div className="md:mt-auto flex md:flex-col gap-4">
          <NavItem icon={Info} label="Tentang" active={activeTab === 'about'} onClick={() => setActiveTab('about')} />
          <NavItem icon={Settings} label="Setelan" active={activeTab === 'settings'} onClick={() => setActiveTab('settings')} />
        </div>
      </nav>

      {/* --- Main Content --- */}
      <main className="pb-32 md:pb-8 md:pl-28 lg:pl-64 pt-8 px-6 min-h-screen">
        <div className="max-w-7xl mx-auto">
          {errorMsg && (
            <div className="mb-6 p-4 bg-red-50 border border-red-100 text-red-600 rounded-2xl flex items-center gap-3">
              <Info size={20} />
              <p className="font-medium">{errorMsg}</p>
              <button onClick={() => setErrorMsg(null)} className="ml-auto opacity-50 hover:opacity-100">✕</button>
            </div>
          )}
          <AnimatePresence mode="wait">
            <motion.div 
              key={activeTab}
              initial={{ opacity: 0, x: 10 }} 
              animate={{ opacity: 1, x: 0 }} 
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.2 }}
            >
              {activeTab === 'dashboard' && renderDashboard()}
              {activeTab === 'vision' && <VisionView loading={loading} setLoading={setLoading} speak={speak} stopSpeaking={stopSpeaking} isSpeaking={isSpeaking} loadData={loadData} />}
              {activeTab === 'voice' && <VoiceChatView loading={loading} setLoading={setLoading} speak={speak} setIsRecording={setIsRecording} isRecording={isRecording} loadData={loadData} />}
              {activeTab === 'content' && <ContentGeneratorView loading={loading} setLoading={setLoading} loadData={loadData} />}
              {activeTab === 'tools' && <ToolsView loading={loading} setLoading={setLoading} loadData={loadData} speak={speak} setActiveTab={setActiveTab} />}
              {activeTab === 'history' && renderHistory()}
              {activeTab === 'about' && renderAbout()}
              {activeTab === 'settings' && <SettingsView />}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      {/* --- Global Speaking Indicator --- */}
      {isSpeaking && (
        <motion.div 
          initial={{ opacity: 0, y: 50 }} 
          animate={{ opacity: 1, y: 0 }} 
          className="fixed bottom-24 right-6 md:bottom-8 bg-amber-400 text-white p-4 rounded-3xl shadow-xl flex items-center gap-4 z-[100]"
        >
          <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center animate-pulse">
            <Volume2 size={24} />
          </div>
          <div className="pr-4">
            <p className="text-xs uppercase font-black opacity-80">AI Sedang Berbicara</p>
            <p className="font-bold">Mendengarkan...</p>
          </div>
          <button onClick={stopSpeaking} className="p-2 hover:bg-white/20 rounded-xl transition-colors">
            <StopCircle size={24} />
          </button>
        </motion.div>
      )}
    </div>
  );
}

const NavItem = ({ icon: Icon, label, active, onClick, className = "" }: any) => (
  <button 
    onClick={onClick}
    className={`flex items-center gap-4 p-4 rounded-xl w-full transition-all group ${active ? 'bg-white/50 text-natural-primary shadow-sm border border-natural-border' : 'text-gray-500 hover:text-natural-primary hover:bg-black/5'} ${className}`}
  >
    <div className={`p-2 rounded-lg transition-all ${active ? 'bg-natural-primary text-white shadow-lg' : 'bg-transparent'}`}>
      <Icon size={24} />
    </div>
    <span className={`hidden lg:block font-bold text-lg`}>{label}</span>
    {active && <motion.div layoutId="nav-bg" className="absolute left-0 w-1.5 h-8 bg-natural-primary rounded-r-full hidden lg:block" />}
  </button>
);
