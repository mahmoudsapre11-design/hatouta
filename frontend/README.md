# حكاية باسمك — الواجهة (Frontend)

React 18 + Vite + TypeScript، عربية (RTL)، تتصل بالـ API في المجلد الأب.

```bash
npm install
npm run dev      # http://localhost:5173  (الـ API يجب أن يعمل على :3000)
npm run build    # يفحص الأنواع ثم ينتج dist/
```

## الهيكل

```
src/lib/        api.ts (الاتصال، تجديد الـ token تلقائياً، ملفات خاصة) · auth.tsx · ui.tsx (مكونات مشتركة) · format.ts (تسميات عربية) · types.ts
src/layout/     Shell.tsx (القائمة الجانبية حسب الدور + جرس الإشعارات)
src/pages/      Auth · parent/* · school/* · staff/* · admin/* · Public (صفحة الاستماع بدون حساب)
src/styles.css  نظام التصميم (ألوان، خطوط، أزرار، نماذج، المشغّل)
```

- كل نص يظهر للمستخدم بالعربية، ورسائل أخطاء الـ API الشائعة مترجمة في `lib/api.ts`.
- لإضافة شاشة: صفحة جديدة في `src/pages/` + سطر في `App.tsx` (مع `Guard` للأدوار) + عنصر في `NAV` داخل `Shell.tsx`.
- ألوان الهوية وأحجام الزوايا متغيرات CSS في أعلى `styles.css`.
