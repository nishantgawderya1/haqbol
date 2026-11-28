# HaqBol

**A spoken wage account. A record someone can check.**

HaqBol is a Build for Bharat prototype for a migrant construction worker preparing to seek help with unpaid wages. The worker can speak, answer one short question at a time, hear a read-back, correct a detail, approve the account and download a case pack. A human caseworker decides the next step.

![Refreshed Hindi worker interface](docs/images/worker-home.jpg)

[Pitch PDF](docs/HaqBol-Round-2-Pitch.pdf) · [1:32 demo MP4](docs/HaqBol-Demo.mp4) · [Round 2 handoff](docs/round2-submission.md). These presentation files show the earlier interface and local voice. The current app adds the interface and free online voice described below. The portal requires a YouTube watch link; no upload or final submission is implied.

## Run it in one command

Install Docker Desktop (Linux containers) or Docker Engine with Compose. From this repository:

```sh
docker compose up --build
```

Open **http://127.0.0.1:7860**. The published port serves the application’s main screen.

**No API key, account, `.env` file or paid service is required.** The interface starts while the public multilingual Whisper model downloads in the background. Watch the speech status at the top of the screen. First startup needs internet for Docker images, Python/npm packages and model weights. The model cache survives container recreation in the `speech-models` volume. Server-only recognition runs on the Docker host once its assets are cached. On supported desktop Chrome, the default fast recognition sends audio to Google only after the processing notice and consent; server-only recognition is available in Language & voice. Natural reply speech uses the free online test mode after consent; basic local speech is available without an external voice service.

Use a modern browser. Microphone access needs permission and a secure context. Loopback addresses (`127.0.0.1` or `localhost`) qualify; ordinary HTTP on a LAN address generally does not. On Windows, if `localhost` refuses the connection, use `127.0.0.1`.

Choose Hindi/Hinglish or English before starting. This supplies a language hint for short recordings. Regional accents and code-switching still need user testing. A maximum 60-second recording keeps CPU processing bounded; use shorter answers if recognition struggles.

The local recognizer is now **Whisper large-v3-turbo**, pinned to a tested model revision, using six CPU threads and int8 inference. Its weights are about 1.6 GB. This host used 8 GB of Docker memory; allow 6–8 GB as a starting point, not a measured minimum. Local CPU recognition is substantially slower than the browser option. Changing the model in Compose also requires clearing or replacing `WHISPER_REVISION`. The previous `small` model remains a research baseline, not the default. [The four-way recognition comparison](docs/asr-comparison.md) records 30 actual audio tests, failures and reproducible scripts.

## Try a fictional account

Select **This account uses fictional test data** while evaluating. [Synthetic story audio](public/demo/fictional-story.webm) and a [22-day correction clip](public/demo/twenty-two-days.wav) are included for reproducible audio-upload checks; they do not auto-populate the case.

1. Listen to the explanation and give consent. Start speaking, or use the optional audio-upload fallback.
2. Describe the unpaid work in your own words. The story and original recording are retained in the browser. The prototype then gathers seven fields through follow-up questions rather than guessing everything from the story.
3. Supply a contractor description, worksite/landmark and work period. Say “पता नहीं” or “I do not know” for an unknown date. A month or festival can be retained as free text without inventing an exact date.
4. Say **“सात सौ रुपये” / “seven hundred rupees”** for the daily rate; confirm the read-back.
5. Say **“बीस दिन” / “twenty days”**; confirm.
6. Say **“पांच हजार और तीन हजार रुपये” / “five thousand and three thousand rupees”** received; confirm the ₹8,000 total. Give only payment amounts, without dates or a repeated total. Ambiguous totals, corrections or payment dates trigger a clarification.
7. Describe a **₹1,000 disputed deduction**. It stays separate from the arithmetic, whether agreed or disputed.
8. At review, say **“बाईस दिन” / “twenty two days”** to correct the days, then confirm the new read-back. The balance is unresolved while the change is unconfirmed, then becomes **22 × ₹700 − ₹8,000 = ₹7,400 before deductions**.
9. Say **“सारांश सुनाओ” / “read summary”**, then **“मंज़ूर है” / “approve”** if it reflects your account. Say **“पैक बनाओ” / “download”** to save the ZIP. You can also use the equivalent large controls.

At a confirmation, “हाँ / yes” must stand alone or be a short unambiguous affirmation. “हाँ लेकिन…” is not treated as agreement. “मंजूर नहीं / do not approve” does not approve. A new substantive statement, edit or added supporting file revokes approval. Read and approve the current revision again before exporting.

## What the pack contains

- `index.html` and `summary.txt`: worker-reported account, work-period description, capture chronology, indicative calculation and unanswered fields.
- `case.json`: current facts, confirmation status, source-turn IDs and change history.
- `audio/`: the actual original recordings available in this browser.
- `documents/`: optional worker-supplied files. No OCR or independent verification is performed.
- `media-manifest.json`: portable relative paths and availability of each expected source. Missing browser files cause an explicit incomplete-media warning in the pack and UI.

Unzip the **whole** pack before opening `index.html`. Source links are relative files, not temporary browser `blob:` URLs. The chronology records when accounts were captured; it must not be mistaken for a verified timeline of employment. Supporting files remain separate from worker statements.

Nothing is sent to a contractor, support organisation or government department. The worker chooses whether and where to share the downloaded files. The tool does not file a complaint, give a legal determination or guarantee recovery.

## Voice, uncertainty and failure

The browser records WebM/Opus (or the available MediaRecorder format). On desktop Chrome 135+, the fast option also supplies the same live audio track to Chrome’s Google-backed [Web Speech recognizer](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition/start). It needs internet, is browser-dependent and is not the supported Google Cloud Speech API. Original recordings remain available for the case pack. If recognition fails, ends early or returns no final text, the app explicitly announces a retry using the original recording on this server. It never accepts a partial response after a service error. Other browsers and the server-only option use FastAPI/faster-whisper CPU int8 inference. PyAV decodes uploaded audio. Helper-uploaded files always use the server. Neither option guesses a missing transcript. The server uses temporary files and removes them after transcription; request access logging is disabled. It does not persist case records. This is a local prototype, not an audited production security system.

A conservative TypeScript parser supports common Hindi/English integer phrases. It does not use an LLM. Unknown is distinct from zero. Unconfirmed figures cannot drive the balance. Decimal, approximate, ambiguous or non-daily arrangements remain unresolved for human review. Unsupported numeric wording prompts a short repeat rather than using a partially recognised number.

Saathi is clearly identified as an AI assistant. The redesigned worker screen uses one short question at a time, a large microphone, spoken read-backs and explicit yes/change controls. Hindi and English have their own reply wording rather than duplicate bilingual system messages.

The default **natural online test voice** uses [edge-tts](https://github.com/rany2/edge-tts), a third-party client for Microsoft's Edge speech service. No key or paid account is required for this test. Hindi offers Swara (female) and Madhur (male); Indian English offers Neerja (female) and Prabhat (male). Speech is slightly slower than the provider default. These are voice choices, not impersonations of real caseworkers. This is **not the supported Azure Speech API**; no continued free access, availability or production SLA is promised.

Online voice requires consent: reply text, including any account details read back, is sent to the selected provider (Microsoft, ElevenLabs or Sarvam). Worker audio goes to Google in fast browser recognition mode, or only to this app's server in server-only mode. The processing notice covers a local retry if browser recognition fails. These recognition choices are independent of the reply-voice provider. The voice dialog offers a public sample before starting. Choosing a different provider clears consent. With basic local voice selected, replies use eSpeak NG on this server, without an external speech provider. If online speech fails or times out, the app displays an explicit fallback notice and requests basic speech. It never silently switches to another cloud service. If both fail, the reply stays visible with an error; nothing is filled in by a canned answer.

An **optional ElevenLabs adapter** now uses [Eleven Multilingual v2](https://elevenlabs.io/docs/models), with a Hindi/Indian voice from the account, speed 0.95, stability 0.65 and style 0.0. The [speech API](https://elevenlabs.io/docs/api-reference/text-to-speech/convert) does not support `language_code` for Multilingual v2, so this adapter uses Devanagari text and a suitable voice instead. Generated financial read-backs spell integers in Hindi words using a fixed conversion table; stored figures, calculations and original worker statements stay unchanged. Hindi follow-ups use short, conversational sentences.

To test ElevenLabs, privately set `ELEVENLABS_API_KEY` in an ignored `.env` file. Leave `ELEVENLABS_VOICE_ID` blank to discover an account voice labelled Hindi/Indian, preferring verified Hindi. Alternatively, set an account voice ID explicitly. No voice is cloned, purchased or added. Native-voice metadata is a selection aid, not a quality guarantee. If no suitable voice is available, the adapter reports that instead of choosing a generic American voice.

```sh
python scripts/check_elevenlabs.py --voices
python scripts/check_elevenlabs.py --sample ../haqbol-hindi-test.mp3
docker compose up --build -d
```

The sample command checks existing account allowance and confirms metered overages are disabled before generating one fixed public Hindi example with sufficient headroom. It does not purchase credits or enable overages. The key needs voice-list and usage-read access for automatic selection and this check, plus text-to-speech access. The running app uses provider credits when ElevenLabs is selected; quota and access failures trigger the explicit local fallback. Set `VOICE_PROVIDER=elevenlabs` in the private `.env` to make it the selected mode on startup after testing; otherwise keyless Edge remains the default. Recreate the container after changing `.env`. The main app still starts without any `.env` or key.

The key is never returned by the API, stored in the browser or committed. ElevenLabs receives reply text, including details read back. Provider/account retention settings apply; no zero-retention promise is made. No live ElevenLabs quality result is claimed until a real key and permitted voice have been tested.

An **optional Sarvam adapter** is included but disabled unless `SARVAM_API_KEY` is configured on the server. No key is needed for the submitted Docker startup, and no Sarvam calls were made in free testing. It uses the [documented text-to-speech API](https://docs.sarvam.ai/api-reference/text-to-speech/convert) with Bulbul v4 Flash and Hindi/Indian English personas. This adapter has mocked boundary checks but has not been validated against a funded account. A key must never be placed in frontend code or committed. Sarvam quotas, credits, terms and voice quality require separate verification before enabling it.

Speech recognition can be wrong, including on names, accents, noise and mixed languages. Better reply speech does not fix recognition accuracy. Each answer must be read back and confirmed. After repeated failures, the interface offers unknown/skip and trusted-helper options without requiring typing or English. The new comparison improved short numeric recognition from 5/14 with small to 13/14 with both Chrome and large-v3-turbo. All candidates still failed some inputs, including the rate in a longer Hinglish account. Six public human Hindi read-speech clips were also tested; they are not wage interviews or field validation. See the comparison for complete results and timing limits.

Model loading/downloading, ready and error states are explicit. A failed model download leaves the main screen usable. Consented fast Chrome recognition can still work; server-only recognition, helper uploads and local retries need the model to be ready. Retry is offered. No canned transcript is substituted. Silence returns an error without filling a fact. The original recording is processed only after consent. Text entry and uploaded audio are optional fallbacks for permission failures or a helper.

Cases use localStorage and recordings/files use IndexedDB in this browser profile. They are not encrypted at rest by this app. Avoid shared devices for real records, export only with consent, and use **Delete local account** when finished. Clearing browser data loses local sources; the export warns if files are missing. Use fictional data while evaluating the prototype.

## Development and checks

Node 22+ and Python 3.11 are used by Docker. For frontend development against the running speech container:

```sh
npm ci
npm run dev
```

```sh
npm test
npm run build
python -m unittest discover -s tests -p "test_*.py"
python scripts/check_speech.py http://127.0.0.1:7860
```

The domain tests cover multilingual numbers, ambiguity, unknowns, corrections, confirmed-input arithmetic, deductions, overpayment warnings, negated consent and approval invalidation. `check_speech.py` generates explicitly synthetic eSpeak fixtures and sends actual audio through the HTTP endpoint, including silence and unrelated speech. That verifies plumbing, **not accuracy on human Hindi/Hinglish or regional accents**. Read `docs/validation.md` for observed results and remaining limitations.

## Scope, costs and launch plan

One worker, one daily-wage dispute at a time. No authentication, shared backend case database, OCR, legal-rule engine, employer messaging or production integrations. Production deployment would need access controls, secure transport/storage, retention rules, consent review and real user evaluation.

The first proposed pilot is **20 workers and 2 caseworkers** at one support desk; no partner or pilot is secured. Future targets are 18/20 no-typing completion and 30% less median preparation time, with no increase in critical-field errors. These are plans, not results. A possible next test is three desks, 60 workers and six caseworkers in total. No national TAM is claimed. Worker access would remain free under an untested institutional-funding hypothesis.

The default test path has no metered API charges, but CPU, hosting, storage, bandwidth and support cost money. Optional ElevenLabs and Sarvam use configured accounts and may incur charges. They are not selected automatically unless the operator explicitly configures the default provider. Free Edge speech is a test dependency with uncertain availability. Measure per-intake processing and retention; cap duration/concurrency and consider desk-local deployment if costs rise. Chrome recognition and Edge speech are free test dependencies without an availability guarantee. Server-only recognition and basic local replies provide a self-hosted alternative after download. A cached tested model and pinned dependencies reduce reliance on upstream availability. Replacing a discontinued component still requires new accuracy and performance checks. Cold installations need the model download for server-only recognition and local retries.

## Context and attribution

- [Aajeevika Bureau](https://aajeevika.org/what-we-do-program/) documents thin employment records and human legal-aid/casework support. Its June 2026 India Labourline case count describes service volume, not HaqBol users or market size.
- [faster-whisper](https://github.com/SYSTRAN/faster-whisper), [Whisper](https://github.com/openai/whisper), [tested Turbo weights](https://huggingface.co/dropbox-dash/faster-whisper-large-v3-turbo), [eSpeak NG](https://github.com/espeak-ng/espeak-ng), React, FastAPI, Vite, Lucide and fflate retain their upstream licences. Our original application code is MIT licensed; dependencies are separately licensed. eSpeak NG is a separate GPL-licensed executable distributed through Debian packages; its source is available from the upstream project and Debian.
- [Microphone secure-context requirements](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia), [browser voice availability](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis/getVoices).

Built for Scaler × Wispr Build for Bharat, Round 2. All public demo material uses fictional data. AI tools assisted implementation, review and presentation preparation; no user research or human-written authorship is fabricated.
