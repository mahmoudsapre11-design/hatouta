export const CURRENCY = (import.meta.env.VITE_CURRENCY as string | undefined) ?? 'USD';

const num = 'ar-u-nu-latn'; // Arabic text, Latin digits (what readers in the Levant expect)
export const money = (v: string | number, cur = CURRENCY) => `${Number(v).toFixed(2)} ${cur}`;
export const date = (s?: string | null) => (s ? new Date(s).toLocaleDateString(num, { year: 'numeric', month: 'long', day: 'numeric' }) : '—');
export const dateTime = (s?: string | null) => (s ? new Date(s).toLocaleString(num, { dateStyle: 'medium', timeStyle: 'short' }) : '—');
export const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
export const minutes = (sec: number) => `${Math.max(1, Math.round(sec / 60))} د`;
export const ageOf = (birthYear: number) => new Date().getFullYear() - birthYear;
export const ageText = (y: number) => { const a = ageOf(y); return a <= 0 ? 'أقل من سنة' : a === 1 ? 'سنة' : a === 2 ? 'سنتان' : a <= 10 ? `${a} سنوات` : `${a} سنة`; };

export type Tone = 'gray' | 'moon' | 'lagoon' | 'berry' | 'ink';
export const REQUEST_STATUS: Record<string, [string, Tone]> = {
  draft: ['مسودة', 'gray'], script_review: ['مراجعة النص', 'moon'], recording: ['قيد التسجيل', 'ink'], audio_review: ['مراجعة الصوت', 'moon'], ready: ['جاهزة', 'lagoon'], cancelled: ['ملغاة', 'gray'],
};
export const ORDER_STATUS: Record<string, [string, Tone]> = {
  pending: ['بانتظار الدفع', 'moon'], paid: ['مدفوع', 'lagoon'], failed: ['فشل الدفع', 'berry'], refunded: ['مسترجع', 'gray'], cancelled: ['ملغى', 'gray'],
};
export const PRINT_STATUS: Record<string, [string, Tone]> = {
  awaiting_payment: ['بانتظار الدفع', 'moon'], queued: ['بانتظار الطباعة', 'moon'], printed: ['طُبعت', 'ink'], shipped: ['في الشحن', 'ink'], delivered: ['وصلت', 'lagoon'], cancelled: ['ملغاة', 'gray'],
};
export const SUB_STATUS: Record<string, [string, Tone]> = { active: ['فعّال', 'lagoon'], paused: ['متوقف مؤقتاً', 'moon'], cancelled: ['ملغى', 'gray'], expired: ['منتهٍ', 'gray'] };
export const GIFT_STATUS: Record<string, [string, Tone]> = { active: ['بانتظار الاستخدام', 'moon'], redeemed: ['استُخدمت', 'lagoon'], expired: ['منتهية', 'gray'], cancelled: ['ملغاة', 'gray'] };
export const ORG_STATUS: Record<string, [string, Tone]> = { pending: ['بانتظار الموافقة', 'moon'], active: ['فعّالة', 'lagoon'], suspended: ['موقوفة', 'berry'] };
export const ROLE_LABEL: Record<string, string> = { parent: 'ولي أمر', school_admin: 'مدرسة / حضانة', editor: 'محرر', narrator: 'راوٍ', admin: 'مدير' };
export const PLAN_KIND: Record<string, string> = { single_story: 'قصص فردية', subscription: 'اشتراكات شهرية', school_package: 'باقات المدارس', print_card: 'بطاقات مطبوعة' };
