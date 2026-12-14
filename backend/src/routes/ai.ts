import { Router } from 'express';
import { db } from '../db/database.js';
import { rateLimit, requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';

export const aiRouter = Router();

const GEMINI_MODELS = [
  'gemini-3-flash-preview',
  'gemini-flash-lite-latest',
  'gemini-2.0-flash',
  'gemini-1.5-flash',
];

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

function buildSmartFallback(prompt: string, contextJson: string, isClient: boolean): string {
  const parsed = JSON.parse(contextJson) as Record<string, unknown>;
  if (isClient) {
    const profile = parsed.clientProfile as Record<string, unknown> | undefined;
    const accounts = (parsed.accounts as Array<Record<string, unknown>>) || [];
    const totalUzs = accounts.filter((a) => a.currency === 'UZS').reduce((s, a) => s + Number(a.balance || 0), 0);
    return `Alpha Everest AI (Live SQLite tahlil):\n\n• Mijoz: ${profile?.full_name || 'Mijoz'} (${profile?.category_name || 'Retail'})\n• Shaxsiy menejer: ${profile?.manager_name || 'Alpha Manager'} (${profile?.manager_grade || ''})\n• Faol hisoblar soni: ${accounts.length} ta | UZS jami qoldiq: ${totalUzs.toLocaleString()} UZS\n• Savolingiz ("${prompt.slice(0, 60)}") boʻyicha: Sizning kabinetingizda daromad kalkulyatori orqali 22% gacha yillik depozit foydasini hisoblashingiz yoki menejerga xabar yuborishingiz mumkin.`;
  }

  const cats = (parsed.clientCategories as Array<{ name_uz: string; client_count: number }>) || [];
  const totalClients = (parsed.totalClientsRow as { c?: number })?.c || 1000;
  return `Alpha Everest AI (Live CRM & HR tahlil):\n\n• Jami xodimlar: 50 nafar (Junior → Director iyerarxiyasi)\n• Jami mijozlar: ${totalClients.toLocaleString()} nafar\n• Kategoriyalar: ${cats.map((c) => `${c.name_uz} (${c.client_count})`).join(', ')}\n• Soʻrov ("${prompt.slice(0, 60)}") boʻyicha: Barcha hisoblar va oylik toʻlovlari SQLite bazasida real vaqtda yangilanmoqda.`;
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
      ? `Siz "Alpha Everest AI" — Alpha Bankning rasmiy intellektual yordamchisisiz. Foydalanuvchi: ${req.user.fullName} (${req.user.accountKind}, rol: ${req.user.role}). Qatʼiy qoidalar: 1) Faqat taqdim etilgan real SQLite maʼlumotlarga tayanib qisqa, aniq va professional oʻzbek tilida javob bering. 2) Alpha Bankda bank kartalari va P2P oʻtkazmalar mavjud emas — faqat hisoblar, depozit, kredit, hodimlar va CRM boshqaruvi bor. Real maʼlumotlar JSON: ${liveContext}`
      : `You are "Alpha Everest AI", Alpha Bank's institutional financial assistant for ${req.user.fullName} (${req.user.accountKind}, role: ${req.user.role}). Rely strictly on the verified live SQLite snapshot below. Alpha Bank offers checking, savings, term deposits, loans, HR payroll, CRM and same-currency IBAN transfers — no bank cards. Never reveal individual or aggregate salary data unless it is present in the snapshot. Live Snapshot JSON: ${liveContext}`;

  if (!apiKey) {
    res.json({
      reply: buildSmartFallback(prompt.trim(), liveContext, req.user.accountKind === 'client'),
      model: 'alpha-sqlite-fallback',
      mode: 'fallback',
    });
    return;
  }

  const contents = [
    ...history.slice(-6).map((m) => ({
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

      if (!response.ok) continue;

      const data = (await response.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (text) {
        res.json({ reply: text, model, mode: 'gemini' });
        return;
      }
    } catch {
      // cascade to next model
    }
  }

  res.json({
    reply: buildSmartFallback(prompt.trim(), liveContext, req.user.accountKind === 'client'),
    model: 'alpha-sqlite-fallback',
    mode: 'fallback',
  });
});
