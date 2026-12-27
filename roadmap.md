# Current tasks

Finished work before the move to this project is recorded in `imports/roadmap-previous.md`.

- [x] Web apps, phone app, Windows wrapper, catalog export and 740 stored files moved into this project.
- [ ] Turn on Lovable Cloud, then apply the nine structure files in `imports/schema` in order and create the five private storage areas (waits on the owner's go-ahead).
- [ ] Import the catalog export in `imports/catalog/database`, then delete the bundled list (`src/lib/catalog/bundled-library.*`).
- [ ] Import customers, conversations, quotes, stations, engineers and social posts (waits on the owner's table exports).
- [ ] ACTES Cloud accounts: import identities; first visit confirms email and sets a new password (waits on the user export).
- [ ] Enter the keys listed in `setup/requirements.json` through the secure form, then check each service.
- [ ] Cutover: domain actes.app, n8n bot addresses, station polling schedule. Do not start polling here while the old project still polls.
- [ ] Phone app opens actes.app, so it shows the old site until the domain moves.
- [ ] 7 tests on the saved bot copy (battery-model-rules, night-voltage, customer-document-workflow header) already failed in the source project; they need the tests re-based on the live bot.
