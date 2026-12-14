import type { TxType } from '../types/crm';

type Currency = 'UZS' | 'USD' | 'EUR' | string;

const groupSpace = (n: string) => n.replace(/,/g, ' ');

export function formatMoney(amount: number | null | undefined, currency: Currency = 'UZS'): string {
  const safe = Number.isFinite(amount as number) ? (amount as number) : 0;
  if (currency === 'UZS') {
    return `${groupSpace(Math.round(safe).toLocaleString('en-US'))} soʻm`;
  }
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  }).format(safe);
}

/** Signed amount for ledgers: "+1 200 000 soʻm" / "−350 USD" (true minus sign). */
export function formatSigned(amount: number, currency: Currency = 'UZS'): string {
  const body = formatMoney(Math.abs(amount), currency);
  return `${amount < 0 ? '−' : '+'}${body}`;
}

export function formatCompact(amount: number | null | undefined, currency: Currency = 'UZS'): string {
  const safe = Number.isFinite(amount as number) ? (amount as number) : 0;
  const abs = Math.abs(safe);
  if (currency === 'UZS') {
    if (abs >= 1_000_000_000_000) return `${(safe / 1_000_000_000_000).toFixed(2)} trln soʻm`;
    if (abs >= 1_000_000_000) return `${(safe / 1_000_000_000).toFixed(2)} mlrd soʻm`;
    if (abs >= 1_000_000) return `${(safe / 1_000_000).toFixed(1)} mln soʻm`;
    return `${groupSpace(Math.round(safe).toLocaleString('en-US'))} soʻm`;
  }
  const sym = currency === 'USD' ? '$' : currency === 'EUR' ? '€' : '';
  if (abs >= 1_000_000) return `${sym}${(safe / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `${sym}${(safe / 1_000).toFixed(1)}K`;
  return `${sym}${Math.round(safe)}`;
}

/** Plain grouped number without currency, for tables whose header names the currency. */
export function formatNumber(amount: number | null | undefined): string {
  const safe = Number.isFinite(amount as number) ? (amount as number) : 0;
  return groupSpace(Math.round(safe).toLocaleString('en-US'));
}

const WEEKDAYS_UZ = ['yakshanba', 'dushanba', 'seshanba', 'chorshanba', 'payshanba', 'juma', 'shanba'];
const WEEKDAYS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS_LONG_UZ = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
const MONTHS_LONG_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** "13 dekabr, yakshanba" — built by hand because browsers often lack the uz-UZ locale. */
export function formatLongDate(d: Date, lang: 'uz' | 'en' = 'uz'): string {
  return lang === 'uz'
    ? `${d.getDate()} ${MONTHS_LONG_UZ[d.getMonth()]}, ${WEEKDAYS_UZ[d.getDay()]}`
    : `${WEEKDAYS_EN[d.getDay()]}, ${d.getDate()} ${MONTHS_LONG_EN[d.getMonth()]}`;
}

export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  return iso.slice(0, 10);
}

const MONTHS_UZ = ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avg', 'sen', 'okt', 'noy', 'dek'];
const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatDateTime(iso: string | null | undefined, lang: 'uz' | 'en' = 'uz'): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const m = (lang === 'uz' ? MONTHS_UZ : MONTHS_EN)[d.getMonth()];
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${d.getDate()} ${m}, ${hh}:${mm}`;
}

export function formatPeriod(period: string, lang: 'uz' | 'en' = 'uz'): string {
  const [y, m] = period.split('-').map(Number);
  if (!y || !m) return period;
  const names =
    lang === 'uz'
      ? ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr']
      : ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  return `${names[m - 1]} ${y}`;
}

export function nextPeriod(period: string): string {
  const [y, m] = period.split('-').map(Number);
  const d = new Date(Date.UTC(y, m, 1));
  return d.toISOString().slice(0, 7);
}

export function formatIban(iban: string | null | undefined): string {
  if (!iban) return '—';
  return iban.replace(/(.{4})/g, '$1 ').trim();
}

export const TX_LABELS: Record<TxType, { uz: string; en: string }> = {
  opening: { uz: 'Hisob ochilishi', en: 'Account opening' },
  deposit: { uz: 'Kirim', en: 'Deposit' },
  withdrawal: { uz: 'Yechib olish', en: 'Withdrawal' },
  transfer_in: { uz: 'Kelgan oʻtkazma', en: 'Incoming transfer' },
  transfer_out: { uz: 'Yuborilgan oʻtkazma', en: 'Outgoing transfer' },
  interest: { uz: 'Foiz', en: 'Interest' },
  fee: { uz: 'Komissiya', en: 'Fee' },
};

export const ACCOUNT_TYPE_LABELS: Record<string, { uz: string; en: string }> = {
  checking: { uz: 'Joriy hisob', en: 'Checking' },
  savings: { uz: 'Jamgʻarma', en: 'Savings' },
  term_deposit: { uz: 'Muddatli depozit', en: 'Term deposit' },
  loan: { uz: 'Kredit', en: 'Loan' },
};

/** Parses user-typed amounts like "1 500 000" or "1,500.50". */
export function parseAmountInput(value: string): number {
  return Number(value.replace(/[\s ,]/g, ''));
}

export function downloadCsv(filename: string, rows: Array<Array<string | number | null | undefined>>): void {
  const escape = (v: string | number | null | undefined) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = '﻿' + rows.map((r) => r.map(escape).join(',')).join('\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
