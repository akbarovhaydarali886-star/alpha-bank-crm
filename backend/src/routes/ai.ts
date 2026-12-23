import { Router } from 'express';
import { db } from '../db/database.js';
import { rateLimit, requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';

export const aiRouter = Router();

// "-latest" aliases follow Google's current Flash models, so retired model ids don't break the chat.
// GEMINI_MODEL lets the deploy pin a specific model first.
const GEMINI_MODELS = [
  ...(process.env.GEMINI_MODEL ? [process.env.GEMINI_MODEL.trim()] : []),
  'gemini-flash-latest',
  'gemini-flash-lite-latest',
  'gemini-2.5-flash',
].filter((m, i, all) => m && all.indexOf(m) === i);

function getGeminiKey(req?: AuthenticatedRequest): string {
  const override = req?.headers['x-gemini-key'];
  if (typeof override === 'string' && override.trim().length > 10) {
    return override.trim();
  }
  return (process.env.GEMINI_API_KEY || '').trim();
}

function maskKey(key: string): string {
  if (!key) return '';
  if (key.length <= 10) return '••••••';
  return `${key.slice(0, 7)}••••••${key.slice(-4)}`;
}

function buildLiveContext(user: NonNullable<AuthenticatedRequest['user']>): string {
  if (user.accountKind === 'client') {
    const client = db
      .prepare(`
        SELECT c.id, c.full_name, c.email, c.city, c.category_slug, c.crm_stage, c.risk_level, c.kyc_status,
               cat.name as category_name, e.full_name as manager_name, e.grade as manager_grade, e.phone as manager_phone
        FROM clients c
        JOIN client_categories cat ON cat.slug = c.category_slug
        LEFT JOIN employees e ON e.id = c.manager_id
        WHERE c.id = ?
      `)
      .get(user.id) as Record<string, unknown> | undefined;

    const accounts = db
      .prepare('SELECT account_number, currency, account_type, balance, interest_rate, status FROM client_accounts WHERE client_id = ?')
      .all(user.id);

    return JSON.stringify({
      userRole: 'client',
      clientProfile: client,
      accounts,
      bankPolicyNote: 'Alpha Bank supports checking, savings, term deposits, and loans. No card products. Clients can send same-currency IBAN transfers between active checking/savings accounts.',
    });
  }

  const canSeePay = user.role === 'director' || user.role === 'hr';
  const empSummary = db
    .prepare('SELECT grade, COUNT(*) as count, ROUND(AVG(base_salary)) as avg_salary FROM employees GROUP BY grade ORDER BY rank_level DESC')
    .all();

  const catSummary = db
    .prepare(`
      SELECT cat.name, cat.name_uz, COUNT(c.id) as client_count
      FROM client_categories cat
      LEFT JOIN clients c ON c.category_slug = cat.slug
      GROUP BY cat.slug
      ORDER BY client_count DESC
    `)
    .all();

  const payrollSummary = db
    .prepare("SELECT period, SUM(net_salary) as total_net, SUM(CASE WHEN status='paid' THEN 1 ELSE 0 END) as paid_count FROM payroll_records GROUP BY period ORDER BY period DESC LIMIT 2")
    .all();

  const topManager = db
    .prepare(`
      SELECT e.full_name, e.grade, e.department, COUNT(c.id) as assigned_clients
      FROM employees e
      LEFT JOIN clients c ON c.manager_id = e.id
      GROUP BY e.id
      ORDER BY assigned_clients DESC
      LIMIT 3
    `)
    .all();

  return JSON.stringify({
    userRole: user.role,
    userName: user.fullName,
    department: user.department,
    grade: user.grade,
    totalEmployees: (db.prepare('SELECT COUNT(*) as c FROM employees').get() as { c: number }).c,
    totalClientsRow: db.prepare('SELECT COUNT(*) as c FROM clients').get(),
    // Pay data only reaches the model for roles that may see it.
    employeeGrades: canSeePay ? empSummary : (empSummary as Array<Record<string, unknown>>).map(({ avg_salary: _a, ...rest }) => rest),
    clientCategories: catSummary,
    payrollSummary: canSeePay ? payrollSummary : 'restricted: director/HR only',
    topManagersByPortfolio: topManager,
  });
}

const fmt = (n: unknown) => Math.round(Number(n || 0)).toLocaleString('ru-RU').replace(/,/g, ' ');

/**
 * Used when no Gemini key is configured or every model call fails.
 * Answers from the live database by topic, and says plainly that the AI model is offline.
 */
function buildSmartFallback(prompt: string, contextJson: string, isClient: boolean, lang: 'uz' | 'en'): string {
  const uz = lang === 'uz';
  const q = prompt.toLowerCase();
  const has = (...words: string[]) => words.some((w) => q.includes(w));
  const parsed = JSON.parse(contextJson) as Record<string, unknown>;
  const note = uz
    ? '(AI model hozir ulanmagan — javob bazadagi maʼlumotlardan tuzildi.)'
    : '(The AI model is offline — this answer was built from the database.)';

  if (isClient) {
    const profile = (parsed.clientProfile || {}) as Record<string, unknown>;
    const accounts = (parsed.accounts as Array<Record<string, unknown>>) || [];
    const active = accounts.filter((a) => a.status === 'active');
    const byCurrency = new Map<string, number>();
    for (const a of active) byCurrency.set(String(a.currency), (byCurrency.get(String(a.currency)) || 0) + Number(a.balance || 0));
    const totals = [...byCurrency].map(([c, v]) => `${fmt(v)} ${c}`).join(', ') || '0';

    if (has('menejer', 'manager', 'aloqa', 'contact', 'telefon', 'phone')) {
      return uz
        ? `Shaxsiy menejeringiz: ${profile.manager_name || '—'}${profile.manager_phone ? `, tel: ${profile.manager_phone}` : ''}. Kabinetdagi "Xabar" boʻlimi orqali ham yozishingiz mumkin.\n\n${note}`
        : `Your personal manager: ${profile.manager_name || '—'}${profile.manager_phone ? `, phone: ${profile.manager_phone}` : ''}. You can also write from the Message section of your portal.\n\n${note}`;
    }
    if (has('oʻtkaz', "o'tkaz", 'otkaz', 'transfer', 'iban', 'yubor', 'send')) {
      return uz
        ? `Pul oʻtkazish: kabinetda "Oʻtkazma" tugmasini bosing, qabul qiluvchining IBAN raqamini kiriting. Oʻtkazma faqat bir xil valyutadagi faol hisoblar orasida ishlaydi. Faol hisoblaringiz: ${active.length} ta.\n\n${note}`
        : `To send money, press Transfer in your portal and enter the recipient's IBAN. Transfers work between active accounts in the same currency. Your active accounts: ${active.length}.\n\n${note}`;
    }
    const list = active.map((a) => `• ${a.account_type} ${a.currency}: ${fmt(a.balance)}${Number(a.interest_rate) ? ` (${a.interest_rate}%)` : ''}`).join('\n');
    return uz
      ? `${profile.full_name || 'Mijoz'}, sizda ${active.length} ta faol hisob bor. Jami qoldiq: ${totals}.\n${list}\n\n${note}`
      : `${profile.full_name || 'Client'}, you have ${active.length} active accounts. Total balance: ${totals}.\n${list}\n\n${note}`;
  }

  const totalClients = (parsed.totalClientsRow as { c?: number })?.c || 0;
  const totalEmployees = Number(parsed.totalEmployees || 0);
  const cats = (parsed.clientCategories as Array<{ name_uz: string; name: string; client_count: number }>) || [];
  const managers = (parsed.topManagersByPortfolio as Array<{ full_name: string; assigned_clients: number }>) || [];
  const payroll = parsed.payrollSummary;

  if (has('oylik', 'maosh', 'payroll', 'salary', 'ish haqi')) {
    if (!Array.isArray(payroll)) {
      return uz ? `Oylik maʼlumotlari faqat direktor va HR uchun ochiq.\n\n${note}` : `Payroll data is available to the director and HR only.\n\n${note}`;
    }
    const lines = (payroll as Array<{ period: string; total_net: number; paid_count: number }>)
      .map((p) => (uz ? `• ${p.period}: jami ${fmt(p.total_net)} UZS (sof), ${p.paid_count} ta toʻlangan` : `• ${p.period}: ${fmt(p.total_net)} UZS net, ${p.paid_count} paid`))
      .join('\n');
    return `${uz ? 'Oxirgi oylik davrlari:' : 'Latest payroll periods:'}\n${lines || '—'}\n\n${note}`;
  }
  if (has('menejer', 'manager', 'portfel', 'portfolio')) {
    const lines = managers.map((m) => `• ${m.full_name}: ${m.assigned_clients}`).join('\n');
    return `${uz ? 'Eng koʻp mijozi bor menejerlar:' : 'Managers with the most clients:'}\n${lines}\n\n${note}`;
  }
  if (has('mijoz', 'client', 'kategoriya', 'category', 'segment')) {
    const lines = cats.map((c) => `• ${uz ? c.name_uz : c.name}: ${c.client_count}`).join('\n');
    return `${uz ? `Jami mijozlar: ${fmt(totalClients)}. Kategoriyalar boʻyicha:` : `Total clients: ${fmt(totalClients)}. By category:`}\n${lines}\n\n${note}`;
  }
  return uz
    ? `Bankda ${totalEmployees} xodim va ${fmt(totalClients)} mijoz bor. Mijozlar, menejerlar yoki oylik haqida aniqroq soʻrang.\n\n${note}`
    : `The bank has ${totalEmployees} employees and ${fmt(totalClients)} clients. Ask about clients, managers or payroll for details.\n\n${note}`;
}

aiRouter.get('/status', requireAuth, (req: AuthenticatedRequest, res) => {
  const key = getGeminiKey(req);
  res.json({
    configured: Boolean(key),
    keyMasked: maskKey(key),
    activeModel: GEMINI_MODELS[0],
    fallbackModels: GEMINI_MODELS.slice(1),
    databaseReady: true,
  });
});

aiRouter.post('/chat', requireAuth, rateLimit({ windowMs: 60_000, max: 12 }), async (req: AuthenticatedRequest, res) => {
  if (!req.user) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  const { prompt, lang = 'uz', history = [] } = req.body as {
    prompt?: string;
    lang?: 'uz' | 'en';
    history?: Array<{ role: 'user' | 'assistant'; text: string }>;
  };

  if (!prompt?.trim()) {
    res.status(400).json({ error: 'Savol matnini kiriting' });
    return;
  }

  const apiKey = getGeminiKey(req);
  const liveContext = buildLiveContext(req.user);

  const systemInstruction =
    lang === 'uz'
      ? `Siz "Alpha Everest AI" — Alpha Bankning rasmiy intellektual yordamchisisiz. Foydalanuvchi: ${req.user.fullName} (${req.user.accountKind}, rol: ${req.user.role}). Qatʼiy qoidalar: 1) Faqat taqdim etilgan real SQLite maʼlumotlarga tayanib qisqa, aniq va professional oʻzbek tilida javob bering. 2) Alpha Bankda bank kartalari yoʻq. Bor xizmatlar: joriy va jamgʻarma hisoblar, muddatli depozit, kredit, bir xil valyutadagi IBAN oʻtkazmalar, xodimlar oyligi va CRM. 3) Oylik maʼlumotlari JSON ichida boʻlmasa, ularni oshkor qilmang. 4) Savolga toʻgʻridan-toʻgʻri javob bering, har safar umumiy statistika takrorlamang. Real maʼlumotlar JSON: ${liveContext}`
      : `You are "Alpha Everest AI", Alpha Bank's institutional financial assistant for ${req.user.fullName} (${req.user.accountKind}, role: ${req.user.role}). Rely strictly on the verified live SQLite snapshot below. Alpha Bank offers checking, savings, term deposits, loans, HR payroll, CRM and same-currency IBAN transfers — no bank cards. Never reveal individual or aggregate salary data unless it is present in the snapshot. Live Snapshot JSON: ${liveContext}`;

  if (!apiKey) {
    res.json({
      reply: buildSmartFallback(prompt.trim(), liveContext, req.user.accountKind === 'client', lang === 'en' ? 'en' : 'uz'),
      model: 'alpha-sqlite-fallback',
      mode: 'fallback',
    });
    return;
  }

  // Clean the history: drop a trailing copy of the current question and any leading assistant
  // greeting, because Gemini expects the conversation to start with a user turn.
  const past = (Array.isArray(history) ? history : [])
    .filter((m) => m && typeof m.text === 'string' && m.text.trim())
    .slice(-8);
  const lastPast = past[past.length - 1];
  if (lastPast?.role === 'user' && lastPast.text.trim() === prompt.trim()) past.pop();
  while (past.length && past[0].role !== 'user') past.shift();

  const contents = [
    ...past.slice(-6).map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.text }],
    })),
    { role: 'user', parts: [{ text: prompt.trim() }] },
  ];

  for (const model of GEMINI_MODELS) {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemInstruction }] },
            contents,
            generationConfig: { temperature: 0.4, maxOutputTokens: 600 },
          }),
        },
      );

      if (!response.ok) {
        console.warn(`[ai] ${model} failed: HTTP ${response.status}`);
        continue;
      }

      const data = (await response.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (text) {
        res.json({ reply: text, model, mode: 'gemini' });
        return;
      }
    } catch (err) {
      console.warn(`[ai] ${model} error: ${(err as Error).message}`);
    }
  }

  res.json({
    reply: buildSmartFallback(prompt.trim(), liveContext, req.user.accountKind === 'client', lang === 'en' ? 'en' : 'uz'),
    model: 'alpha-sqlite-fallback',
    mode: 'fallback',
  });
});
