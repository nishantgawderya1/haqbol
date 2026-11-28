# Prototype validation

Observed 28 November 2026 on Windows with Docker Desktop Linux containers. These checks verify a prototype, not readiness for real legal casework.

## Completed checks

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

The current version supplies an explicit Hindi/Hinglish or English language hint and uses multilingual **small**, with base available only by editing Compose for a lower-resource experiment. Small improved the full English story, but short synthetic Hindi remained unreliable. A longer synthetic Hindi story preserved 20 days and the two payment amounts while mishearing other words, including the rate phrase. This is a failed stress test, not evidence of usable Hindi accuracy. Both eSpeak and a synthetic multilingual voice were tested; neither substitutes for human participants.

On this host, small took roughly 3.8 seconds for a 12.4-second English story and 6.7 seconds for a 9.6-second synthetic Hindi story. Some unintelligible synthetic inputs took much longer. These are individual observations, not a latency guarantee or benchmark. The final configuration disables repeated temperature fallback and rejects poor-score or highly repetitive decodes, so old timings do not establish final-version performance.

Hindi, Hinglish, regional accents, background noise, low-end devices and actual microphone conditions have **not** been validated with workers. Audio scoring is not a calibrated measure of accuracy. A confident-looking transcript can still be wrong; read-back and correction are essential. Human listening review of generated demo narration has not been performed.

## Boundaries

No interviews, field pilot, partners, wage recovery, preparation-time improvement or legal-admissibility result is claimed. No employer or support organisation was contacted. All evaluation cases are fictional. No public live backend is claimed; the required run path is Docker Compose.

The source is built around one daily-wage dispute and integer inputs. Non-daily agreements, fractional days/amounts, disputed entitlements and uncertain figures need human review. Local browser storage is not an audited secure case-management system. No authentication, encryption-at-rest implementation or shared database is included.

The PDF deck uses selectable text. Planned pilot and reach figures are explicitly assumptions or future targets. Final repository/video URLs and clean-checkout results are recorded in the Round 2 handoff after verification.
