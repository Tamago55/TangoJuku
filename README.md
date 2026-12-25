# TangoJuku

[Open TangoJuku](https://tamago55.github.io/TangoJuku/) · [Sample ZIP](public/Sample.zip)

Tango (単語, word) and Juku (塾, study school). Study German vocabulary with English meanings. Your decks, review history, settings and audio stay in your browser.

## Install

Open the site online once. On iPhone use Safari → Share → Add to Home Screen. On Android use Chrome → Install app. Open the installed app online before importing. Browsers and installed apps may have separate storage. Use Settings → Manage Storage to request persistence. Keep regular full backups outside the browser, especially before clearing site data or changing devices. Other applications on the same GitHub Pages origin share its storage security boundary.

## Import

Choose Import Deck ZIP to select a ZIP or CSV directly. If the file picker is unavailable, choose Paste CSV instead, paste the header and rows, and tap Preview CSV. For ZIP files, include one UTF-8 vocabulary.csv and optionally manifest.json (name, deck_id, version, description) and audio/. Map alternate column names in the preview. Quoted commas and newlines are supported.

~~~csv
id,german,english
0001,die Straße,street
0002,das Haus,house
~~~

Only german and english are required. Stable id values are recommended. Without them, the normalized German and English pair identifies the word. Select the destination deck before updating. Matching IDs retain their learning history. Use audio_german and audio_english paths or audio/0001_de.mp3 and audio/0001_en.mp3. Optional tts_german and tts_english override pronunciation. ZIP limits are 300 MB compressed, 500 MB expanded and 100020 entries. Large imports and backups require additional free RAM.

## Study

Auto Study schedules due reviews first, then a pre-test, focused groups, checkpoints and a final test. Batches default to 100 with unlimited batches. Use New words only to bypass a backlog. Space reveals an answer, arrows grade, P plays German and Ctrl/Cmd+Z undoes a grade. Free practice and listening leave FSRS untouched. Initial completion requires a correct final answer. Long-term mastery additionally requires at least 30 days of FSRS stability. Priorities use estimated recall below 60%, below 85% and the remainder. Stats use local calendar days and UTC storage.

## Data

Full Backup creates TangoJuku_Backup_YYYY-MM-DD.zip with a UTC date, versioned manifest, UTF-8 CSV tables (id and reversible JSON record) and audio. Restore accepts format 1 regardless of filename. Merge retains existing IDs on conflict. Replace All Data requires confirmation and performs one database transaction. Export Deck produces reusable vocabulary. Export Learning Data includes the selected deck and history without audio. Partial archives support merge only. Only restore trusted archives.

## Development

Use Node 24, npm ci, npm run dev. Run npm test and npm run build. Start npx vite preview and run node tests/browser.mjs with Chrome installed. Push main to deploy via GitHub Actions with Pages set to GitHub Actions.

React views use Dexie and IndexedDB. src/core.ts manages session transitions and ts-fsrs. src/files.ts handles ZIP files. src/audio.ts and src/player.tsx isolate playback. The service worker caches the application shell.

## Limits

Web Speech depends on installed voices and may require connectivity. Pausing resumes from the current word. Background playback, media keys, OS installation and locked-screen playback depend on device support and have not been verified on physical phones. Full-scale 50000-word performance is unverified. Session queues are embedded in studySessions. Backups from unrelated schemas require conversion. No previous release was available for migration testing.

## Changing pronunciation

Select the original deck in Decks and import its new ZIP. Choose **Update Audio Only** to replace recordings for matching IDs and unchanged German and English text. Other words and study history stay intact. Skip Duplicates keeps existing recordings. For a first import choose Create New Deck.

Settings → Listening → Prefer device voices switches both study and listening to system speech first. Leave this off to hear ZIP audio. Test German and Test English always preview the system voices.
