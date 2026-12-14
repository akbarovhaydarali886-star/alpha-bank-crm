import React, { useEffect, useState } from 'react';
import { Bot, KeyRound, Send, Sparkles, X } from 'lucide-react';
import { useCrm } from '../../context/CrmContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { api, getGeminiOverride, setGeminiOverride } from '../../services/api';

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  model?: string;
}

export const AiAssistantPanel: React.FC = () => {
  const { user, notify } = useCrm();
  const { bi, lang } = useLanguage();

  const [open, setOpen] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [sending, setSending] = useState(false);
  const [showKeyConfig, setShowKeyConfig] = useState(false);
  const [overrideInput, setOverrideInput] = useState(getGeminiOverride());
  const [status, setStatus] = useState<{ configured: boolean; keyMasked: string; activeModel: string } | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      text:
        user?.accountKind === 'client'
          ? 'Salom! Men Alpha Everest AI yordamchisiman. Sizning hisoblaringiz, yillik foiz daromadi va shaxsiy menejeringiz boʻyicha savollarga javob beraman.'
          : 'Salom! Men Alpha Everest AI. 50 nafar hodim, oylik jadvali va 1,000 nafar mijoz boʻyicha real SQLite tahlilini beraman.',
    },
  ]);

  useEffect(() => {
    if (!open) return;
    api.getAiStatus().then(setStatus).catch(() => {});
  }, [open]);

  const quickPrompts =
    user?.accountKind === 'client'
      ? [
          bi('Hisoblarim qoldigʻini hisoblab ber', 'Summarize my account balances'),
          bi('Depozitdan qancha foyda olaman?', 'Estimate annual deposit return'),
          bi('Shaxsiy menejerim kim?', 'Who is my assigned advisor?'),
        ]
      : [
          bi('Kategoriyalar boʻyicha mijozlar soni', 'Client breakdown by category'),
          bi('Dekabr oylik fondi tahlili', 'Analyze December payroll budget'),
          bi('Eng katta portfelga ega menejerlar', 'Top relationship managers'),
        ];

  const handleSend = async (textOverride?: string) => {
    const q = (textOverride ?? prompt).trim();
    if (!q || sending) return;

    const userMsg: ChatMessage = { role: 'user', text: q };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setPrompt('');
    setSending(true);

    try {
      const res = await api.askAi(q, lang, nextHistory);
      setMessages((prev) => [...prev, { role: 'assistant', text: res.reply, model: res.model }]);
    } catch (err) {
      notify(bi('AI xatosi', 'AI Error'), (err as Error).message, 'error');
    } finally {
      setSending(false);
    }
  };

  const saveOverrideKey = () => {
    setGeminiOverride(overrideInput);
    setShowKeyConfig(false);
    api.getAiStatus().then(setStatus).catch(() => {});
    notify(bi('API kalit saqlandi', 'API Key Updated'));
  };

  return (
    <>
      {/* Right-Edge Docked Trigger */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="no-print fixed right-4 bottom-5 sm:right-6 sm:bottom-6 z-40 inline-flex items-center gap-2 rounded-2xl bg-[#0e2a47] dark:bg-amber-400 text-white dark:text-slate-950 px-4 py-3 text-xs font-bold shadow-2xl border border-slate-700/60 dark:border-amber-300 hover:scale-[1.02] transition-transform cursor-pointer"
      >
        <Sparkles className="h-4 w-4 text-amber-400 dark:text-slate-950" />
        <span>Alpha Everest AI</span>
      </button>

      {/* Right-Side Slide-Over Drawer */}
      {open && (
        <div className="no-print fixed inset-0 z-50 flex justify-end bg-slate-950/40 backdrop-blur-xs">
          <div className="w-full max-w-md h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-slate-950 dark:bg-amber-400 text-white dark:text-slate-950 flex items-center justify-center">
                  <Bot className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-display text-sm font-bold text-slate-950 dark:text-white">Alpha Everest AI</h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                    {status?.configured ? `Gemini Ready · ${status.keyMasked}` : 'SQLite Smart Assistant'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowKeyConfig((s) => !s)}
                  title="Gemini API Key"
                  className="rounded-lg p-2 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800"
                >
                  <KeyRound className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-lg p-2 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {showKeyConfig && (
              <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-amber-50/70 dark:bg-amber-950/30 space-y-2">
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  {bi('Ixtiyoriy shaxsiy Gemini API Key:', 'Optional Custom Gemini API Key:')}
                </p>
                <div className="flex gap-2">
                  <input
                    type="password"
                    value={overrideInput}
                    onChange={(e) => setOverrideInput(e.target.value)}
                    placeholder="AQ.Ab8R..."
                    className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={saveOverrideKey}
                    className="rounded-xl bg-slate-950 dark:bg-white text-white dark:text-slate-950 px-3 py-1.5 text-xs font-semibold"
                  >
                    {bi('Saqlash', 'Save')}
                  </button>
                </div>
              </div>
            )}

            {/* Wrapped Quick Prompts */}
            <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex flex-wrap gap-1.5">
              {quickPrompts.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void handleSend(q)}
                  className="rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:border-slate-400 dark:hover:border-slate-500 transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                      m.role === 'user'
                        ? 'bg-slate-950 dark:bg-amber-400 text-white dark:text-slate-950'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100'
                    }`}
                  >
                    {m.text}
                  </div>
                  {m.model && (
                    <span className="text-[10px] font-mono text-slate-400 mt-1 px-1">{m.model}</span>
                  )}
                </div>
              ))}
              {sending && (
                <div className="text-xs text-slate-400 px-2">{bi('Tahlil qilinmoqda...', 'Thinking...')}</div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSend();
              }}
              className="p-4 border-t border-slate-200 dark:border-slate-800 flex gap-2"
            >
              <input
                type="text"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder={bi('Alpha Bank boʻyicha savol bering...', 'Ask Alpha Everest AI...')}
                className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-xs text-slate-950 dark:text-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={sending || !prompt.trim()}
                className="rounded-xl bg-slate-950 dark:bg-white text-white dark:text-slate-950 px-4 py-2.5 text-xs font-semibold disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
