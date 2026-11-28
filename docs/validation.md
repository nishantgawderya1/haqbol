# Prototype validation

## Recognition upgrade · 28 November 2026

The shipped recognizers are now consented desktop Chrome Web Speech (fast default on supported browsers) and pinned local Whisper large-v3-turbo. The [30-clip comparison](asr-comparison.md) contains current results. The sections below retain earlier validation history; references there to small, base or server-only recognition describe those earlier versions.

The latest browser check used a separate fictional account and supplied prerecorded audio to a real MediaStream track. The app’s actual MediaRecorder and Chrome recognizer heard Hindi rate, days, payments, yes, no and approval. A spoken no cleared the pending day count; an unbound yes did not restore it. A spoken refusal at review left the case unapproved. After a new readback, spoken approval enabled export. The inspected ZIP had revision-matched approval (39), 11 original audio files and no missing media paths. The confirmed calculation was 22 × ₹700 − ₹8,000 = ₹7,400, with an unknown work period and disputed deduction kept separate.

A browser-only injected network error, with no transcript substituted, triggered the actual Whisper server retry of the original WebM recording and produced the ₹700 readback. The test driver and error override were removed by closing the test tab. The main-origin account was not edited. This does not test a hardware microphone, worker accents, background conversations or real internet outages.


Observed 28 November 2026 on Windows with Docker Desktop Linux containers. These checks verify a prototype, not readiness for real legal casework.

## Hindi wording and ElevenLabs integration

The app now includes an optional ElevenLabs Multilingual v2 adapter with a server-side key and account Hindi/Indian voice discovery. The API request format, private errors, consent gate, explicit provider selection, voice choice, audio validation and absence of cross-cloud fallback have automated checks. The public account-check script refuses to generate a sample without sufficient existing allowance and confirmed disabled metered overages. No account settings are changed.

Hindi confirmations now use complete conversational sentences. Numeric days and amounts in generated read-backs use a deterministic Hindi integer conversion, including the 22 × ₹700 − ₹8,000 example. Stored facts and arithmetic remain numeric and unchanged. Unit checks cover the ₹15,400 gross and ₹7,400 balance, unknown versus zero, large Indian place values and negative balances.

The Docker build passed. Browser review showed the new provider option disabled when no key is configured, and the expanded Hindi read-back matched the unchanged ₹7,400 account. No console errors were observed. Live HTTP requests to the unconfigured ElevenLabs mode returned 403 without cloud consent and 503 with consent; no external ElevenLabs speech was generated.

At this check the private key was not yet supplied. Native voice availability, live ElevenLabs sound quality and latency remain untested. The currently working speech mode is still Edge. Do not present the provider contract tests as a successful live ElevenLabs demonstration.

## Interface and free voice refresh

The refreshed application was rebuilt with Docker Compose without a `.env` file. The speech model cache loaded successfully and the main service reported ready. Eight domain test groups and six provider-boundary tests passed. The frontend production build passed.

Live HTTP tests generated all four Edge test voices: Hindi Swara and Madhur, Indian English Neerja and Prabhat. Responses were MP3 with `X-Voice-Provider: edge`, about 69–84 KB for the short samples, taking 3.0–3.9 seconds on this host. These are individual synthetic samples, not a latency benchmark or a human listening assessment. Basic local WAV also succeeded. Both online providers rejected requests without consent (403); an invalid persona was rejected (422). No Sarvam account or credits were used.

Browser checks covered the Hindi voice dialog, public sample, playback state, the 390-pixel mobile speaking screen, readable controls and no horizontal overflow. An unnamed mobile navigation control and the scroll position after tapping a lower detail were fixed. Temporary viewport overrides were reset.

A separate fictional account on the local development origin used the real transcription server. The included story recording produced a recognisable account with the four wage figures. Follow-up fields were supplied through the optional helper input and explicitly confirmed; this was **not an entirely spoken user test**. An unknown work period stayed unknown. Uploading the actual correction recording produced “22 days”; the balance disappeared until confirmation, then became ₹7,400. The “No, let me change it” control was exercised. Approval and download succeeded. The inspected ZIP contained approved revision 37, both original recordings and valid included-media paths. The existing account on the main app origin was not edited.

A browser-only intercepted 503 response simulated an online speech outage. The app displayed “Basic fallback”, requested local WAV speech with a spoken explanation and kept the account intact. Raw interception was cleared and the test tab closed. No interception or test driver is shipped in the app.

A generated Hindi sample was also sent through Whisper. It misheard ordinary words and the rate phrase. Better reply speech **does not establish better recognition**. No worker interviews, human listening assessment, regional-accent results or real hardware microphone test is claimed.

The current default is consented online test speech; eSpeak is the local fallback. The following checks describe the earlier local-voice version unless stated otherwise.

## Earlier baseline checks

- `docker compose up --build -d` built the app and opened the main interface at `http://127.0.0.1:7860` without API keys or a `.env` file. The public model loaded asynchronously; `/api/health` distinguished server availability from speech readiness.
- Eight domain test groups pass, with assertions for Hindi/English numbers, corrections, ambiguity, decimal rejection, unknown versus zero, confirmed-only arithmetic, deduction separation, overpayments and approval invalidation.
- A browser test completed all seven follow-up fields, including an unknown work date, ₹700/day, 20 days, ₹8,000 received and a disputed ₹1,000 deduction. Read-backs and confirmation states were observed. The confirmed pre-deduction balance was ₹6,000.
- Actual synthetic audio was uploaded through the browser and transcribed by the same API used by MediaRecorder. The recognised story was shown before the follow-up questions. It was not a canned transcript.
- A local browser-only test driver supplied synthetic recorded speech to a MediaStream, exercising the real MediaRecorder WebM/Opus upload and ASR path without accessing a hardware microphone. “Twenty two days” was recognised as “22 days”; the draft became unconfirmed, its balance was blank, and confirmation restored a ₹7,400 balance. The correction/confirmation sequence was captured continuously. The test driver is not shipped in the application.
- Worker approval enabled ZIP download. Inspection confirmed revision-matched approval, the fictional-data flag, three included original audio files, no missing sources and valid portable relative paths. The actual hardware microphone and human accent accuracy remain untested.
- An anonymous HTTPS clone of the public GitHub repository built with `docker compose up --build -d`, with no `.env`. The main page returned HTTP 200 during cold model loading. The new model volume finished downloading, became ready and transcribed the included WebM story with 700, 20, 5000 and 3000 preserved. Comma formatting differed, so the value check normalised punctuation.
- The 390-pixel mobile layout was checked in the browser without horizontal overflow; the viewport override was reset afterwards. Only local browser speech voices are selected, otherwise eSpeak runs on the app server.
- The speech service transcribed an unrelated request for tea and rejected a three-second silent WAV with HTTP 422. It did not replace either with a wage example.
- The initial npm audit findings were resolved by updating Vite, Vitest and fflate. The resulting dependency audit reported zero known vulnerabilities at that time. This is not a security audit.

## Speech findings and limits

English synthetic story audio preserved ₹700/day, 20 days and ₹5,000 plus ₹3,000. The base model sometimes misheard ordinary words. Short synthetic Hindi and mixed-language clips failed badly, including incorrect automatic language detection.

That earlier version supplied an explicit Hindi/Hinglish or English language hint and uses multilingual **small**, with base available only by editing Compose for a lower-resource experiment. Small improved the full English story, but short synthetic Hindi remained unreliable. A longer synthetic Hindi story preserved 20 days and the two payment amounts while mishearing other words, including the rate phrase. This is a failed stress test, not evidence of usable Hindi accuracy. Both eSpeak and a synthetic multilingual voice were tested; neither substitutes for human participants.

On this host, small took roughly 3.8 seconds for a 12.4-second English story and 6.7 seconds for a 9.6-second synthetic Hindi story. Some unintelligible synthetic inputs took much longer. These are individual observations, not a latency guarantee or benchmark. The final configuration disables repeated temperature fallback and rejects poor-score or highly repetitive decodes, so old timings do not establish final-version performance.

Hindi, Hinglish, regional accents, background noise, low-end devices and actual microphone conditions have **not** been validated with workers. Audio scoring is not a calibrated measure of accuracy. A confident-looking transcript can still be wrong; read-back and correction are essential. Human listening review of generated demo narration has not been performed.

## Boundaries

No interviews, field pilot, partners, wage recovery, preparation-time improvement or legal-admissibility result is claimed. No employer or support organisation was contacted. All evaluation cases are fictional. No public live backend is claimed; the required run path is Docker Compose.

The source is built around one daily-wage dispute and integer inputs. Non-daily agreements, fractional days/amounts, disputed entitlements and uncertain figures need human review. Local browser storage is not an audited secure case-management system. No authentication, encryption-at-rest implementation or shared database is included.

The PDF deck uses selectable text. Planned pilot and reach figures are explicitly assumptions or future targets. Final repository/video URLs and clean-checkout results are recorded in the Round 2 handoff after verification.
