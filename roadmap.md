# Current tasks

Finished work before the move to this project is recorded in `imports/roadmap-previous.md`.

- [x] Web apps, phone app, Windows wrapper, catalog export and 740 stored files moved into this project.
- [x] Lovable Cloud on; the nine structure files applied in order; five private storage areas created.
- [x] Owner's export loaded: all 61 tables (12,083 rows plus 926 catalog pages); row counts match the files. Bundled catalog list removed.
- [x] Entry code, administrator password, service keys, n8n connection and the four session keys are saved.
- [ ] Private files are not moved yet: 2 catalogs point at private PDF files and customer documents/attachments live in the old project's storage (waits on the owner sending the files).
- [ ] ACTES Cloud accounts: the export had no accounts, so customers register again (first visit confirms email).
- [ ] Check each outside service (SMS, Google, Solis, Deye, Huawei, LiPower) with a live call.
- [x] Published; station polling runs every minute here (`desk-telemetry-poll`); the live bot's 32 file links now open from this project's published address.
- [ ] Domain actes.app is still connected to the old project in another workspace; the bot's `actes.app/api/public/bot-*` calls reach this project only after the owner moves it.
- [ ] `BOT_INGEST_SECRET` saved here differs from the value the live bot sends (`x-bot-secret`); the owner must re-enter it, then publish again, or every bot call is refused after the domain moves.
- [ ] Phone app temporarily opens this project's published address (`phone_app_site_url`); set `SITE_ORIGIN` and that value back to https://actes.app once the domain is connected here (needs a paid plan).
- [ ] 7 tests on the saved bot copy (battery-model-rules, night-voltage, customer-document-workflow header) already failed in the source project; they need the tests re-based on the live bot.
- [x] Sunsynk replaces Pylontech in station monitoring; 6 Sunsynk Connect stations added and read live.
- [x] n8n reconnected after the workspace move.
- [x] حذف سهم الخروج المتجه للأعلى (`app-exit`) نهائياً من شاشات إدارة العملاء والمبيعات؛ يبقى سهم الرجوع الواحد فقط.
- [ ] شعار ACTES Cloud: عُرضت 4 نماذج لتكبير كلمة Cloud وموضعها (`actes-cloud-logo-options.png` في الملفات)؛ ينتظر اختيار المالك ثم يُطبَّق على أيقونة القائمة وشاشات Cloud.
