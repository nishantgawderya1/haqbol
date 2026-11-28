# Round 2 handoff

Prepared 28 November 2026 for Nishant Gawderya's solo Build for Bharat entry.

## Dashboard rules checked

- Deadline: **30 November 2026, 11:59 pm IST**. The dashboard permits **one submission only**.
- The core task must work through voice. A working end-to-end flow is enough; a full product is not required.
- Public GitHub repository, `docker-compose.yml`, roughly 300+ original lines, and a main screen that opens without secret keys or `.env`.
- YouTube demo: public or unlisted, **at most three minutes**. Vimeo and Google Drive links are rejected.
- Pitch: **PDF with readable words** covering problem/solution, users and rough potential count, dependencies and cost/service failure, and launch/growth.
- A public live app is an optional bonus. A loopback URL is not a public live link.
- The FAQ says there is no compulsory Compose template and reiterates that end users give input by voice. It does not state a measured accent-accuracy threshold.

Source: authenticated [Build for Bharat dashboard](https://hackos.scaler.com/wispr/dashboard.html), checked 28 November 2026. The masterclass strip said its recording would be available soon; no claim of watching it is made.

## Prepared materials

**App refresh:** the source now includes the redesigned Hindi/English worker interface and free online Hindi/Indian English test voices. The MP4 and PDF below show the earlier interface and local voice; they have not been regenerated for this refresh. Before the final submission, record the current interface and update the deck's dependency statement: natural online speech sends reply text to Microsoft, has no production SLA and falls back to local eSpeak. Sarvam is optional, disabled without a server key, and untested against a funded account. No paid API was used.

- Project: **HaqBol**, unpaid-wage account preparation for human casework.
- Suggested theme: **Livelihoods and small business**.
- Public source: https://github.com/nishantgawderya1/haqbol
- Pitch: [eight-slide PDF](HaqBol-Round-2-Pitch.pdf).
- Demo: [MP4 preview](HaqBol-Demo.mp4), **1 minute 32.17 seconds**, 1920×1080 H.264, AAC 48 kHz, with burned-in English captions.
- [Subtitle sidecar](HaqBol-Demo.en.srt).

**The GitHub MP4 preview is not the submission video URL.** Upload the reviewed file to YouTube as public or unlisted and use its watch URL in the portal. The demo has not been uploaded to YouTube, and Round 2 has not been submitted.

## Suggested YouTube details

Title: **HaqBol | Voice-first wage-dispute intake | Build for Bharat Round 2**

Description:

> HaqBol is a working prototype for preparing an unpaid-wage account for human support. A worker answers short questions, hears important details read back, corrects them, approves the current version and downloads a case pack.
>
> This demonstration uses fictional details and synthetic recorded speech. The correction sequence exercises the actual browser MediaRecorder and local speech-recognition API; a temporary test driver supplies prerecorded audio rather than accessing a person's microphone. Earlier fields use a prepared fictional test account. Confirmation in the recorded sequence uses an on-screen control. No real worker interview, field pilot or recovered wage is claimed.
>
> The app runs with Docker Compose, without secret API keys or a .env file. Hindi/Hinglish, regional accents and noisy settings remain experimental and need worker testing. The tool does not contact employers, file complaints, determine legal entitlement or guarantee wage recovery.
>
> Code: https://github.com/nishantgawderya1/haqbol
>
> Built by Nishant Gawderya for Scaler × Wispr Build for Bharat, Round 2. AI tools assisted implementation, review and media preparation.

Optional chapters:

```text
0:00 Problem and fictional-demo context
0:20 Guided account and read-back
0:41 Browser-recorder correction
0:52 Confirmed calculation
1:06 Human-review pack
1:18 Keyless runtime and limitations
```

## Validation completed

GitHub's source-check workflow passed. A fresh public clone built with Compose and no `.env`, served the main screen during cold loading, then loaded the public model and transcribed a WebM story with all four wage figures preserved. Domain tests pass. Browser checks covered guided read-back, unknown dates, spoken correction, confirmation, approval and ZIP download. ZIP inspection found three source recordings and no missing files. Mobile layout was checked without horizontal overflow.

The PDF contains selectable text and was visually reviewed. The MP4 decodes without errors; its word timings match the submitted narration script. Speech-recognition verification preserved all amounts in the financial narration excerpt. Visual and technical review were performed; **a full human listening review was not performed**.

## Before the single submission

1. Listen to the entire demo, including the correction and financial figures. Re-record the narration in your own voice if preferred.
2. Try the real microphone in Hindi/Hinglish and English on the machine used for judging. Actual hardware microphone and worker accents have not been validated. The new recognition comparison includes synthetic Hindi and six public human read-speech clips, with remaining failures. The app must not be presented as field validated. The existing MP4/PDF show the earlier recognizer; record the updated flow if demonstrating the upgrade.
3. Upload the accepted MP4 to YouTube as public or unlisted. Check its watch link signed out, the public repository and the PDF.
4. Enter the YouTube watch URL, repository and PDF in Round 2. Leave the optional live URL blank unless a public deployment is actually available.
5. Review all fields before the final submit. The portal permits only one submission.


Recognition update, 28 November 2026: current default on supported desktop Chrome is consented Google-backed Web Speech; local fallback is pinned Whisper large-v3-turbo. No API key is required. See [comparison and privacy limits](asr-comparison.md). The existing presentation assets have not been regenerated for this upgrade.
