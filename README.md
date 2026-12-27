# تطبيقات أكتس — ACTES Apps

مشروع واحد يضم تطبيقات أكتس كلها: قائمة التطبيقات، إدارة العملاء والمبيعات، بوابة المهندسين، الكتالوجات ودليل المنتجات، أدوات مكتب أكتس، ACTES Cloud، مواقع التواصل الاجتماعي ومسار العملاء.

- العنوان المعتمد حاليًا: https://actes.app — يمكن تغييره لاحقًا.
- كل الروابط تتبع النطاق المفتوح حاليًا؛ لا عنوان ثابت لأي مشروع آخر في الكود.
- **نقل المشروع أو استيراده:** اقرأ [`SETUP.md`](SETUP.md)؛ قائمة المفاتيح والخزائن والجدولة في `setup/requirements.json`.

## أين يقع كل تطبيق

| التطبيق | الصفحات | الكود |
| --- | --- | --- |
| قائمة التطبيقات | `/` | `src/routes/index.tsx`، `src/lib/launcher-apps.ts` |
| إدارة العملاء والمبيعات، بوابة المهندسين، ACTES Cloud، مسار العملاء | `/desk`، `/engineers`، `/cloud`، `/customer` | `src/lib/desk`، `src/components/desk` |
| الكتالوجات | `/catalogs` | `src/lib/catalog`، `src/components/catalog` |
| أدوات المكتب | `/office` | `src/lib/office`، `src/components/office` |
| مواقع التواصل | `/social` | `src/lib/social`، `src/components/social` |

## التشغيل والفحص

```text
bun install
bun run dev
bun run test
```
