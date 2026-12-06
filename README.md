# EncoVoice

EncoVoice is a Windows desktop workspace for voice typing and local documents, built with Electron and Vite.

## Available in the current build

- Professional dashboard with light and dark themes
- Voice Studio with English (Philippines) and Filipino language choices
- Editable transcript area and word count
- Local document creation, editing, search, and deletion
- Automatic local saving
- JSON backup export and restore

## Voice typing and local Whisper

Voice Studio records audio locally and transcribes it with the multilingual Whisper Base model using WebAssembly. It does not use the browser's online Speech Recognition service.

- The first transcription requires an internet connection to download the Whisper model (larger than the Tiny model; exact size depends on the model files).
- The model is cached by the app. After the first successful download, transcription can run locally without an internet connection.
- Choose English (Philippines) or Filipino before recording. Filipino uses Whisper's Tagalog language setting.
- Press **Start voice typing**, speak, then press **Stop voice typing**. EncoVoice transcribes the recording after you finish.
- Whisper Base is more accurate than Tiny in many cases, but it needs more memory and processing time. EncoVoice converts recordings to mono 16 kHz audio and normalizes quiet input before transcription. Clear speech and a suitable microphone still matter; review names and technical terms.

If microphone access is blocked, enable **Settings > Privacy & security > Microphone > Microphone access** and **Let desktop apps access your microphone** in Windows.

## Productivity tools

- Translation uses the free MyMemory online service. Text entered in Translation is sent to that third-party service when you press Translate; do not submit private or sensitive text.
- Writing Assistant performs local text cleanup and selected wording changes. It is not a full AI writer or a complete grammar checker.
- Smart Summary creates an extractive summary from the source text.
- Lecture Notes organizes lesson text into main ideas, terms, and review questions.
- Meeting Notes separates discussion points, likely decisions, and follow-up items. Review the result for accuracy.
- Document Formatting cleans paragraphs and can create bullet lists, numbered outlines, or a title section.

All tools except Translation process text locally. Their outputs should be reviewed before use.

## Local documents and backups

Documents are stored locally in the app's browser storage on this computer. EncoVoice does not currently sync documents to a cloud account. Export a JSON backup regularly and keep a copy somewhere safe. Restoring a backup replaces the current document collection.

## Beginner setup

1. Install Node.js 22 LTS or a compatible current LTS release.
2. Download or clone this repository.
3. Open a terminal in the project folder.
4. Run `npm install`.
5. Run `npm run dev` to launch the desktop development app.

## Build a Windows installer

Run:

```bash
npm install
npm run dist:win
```

The installer is created in the `release` folder. GitHub Actions also builds the Windows installer on pushes to the `main` branch and uploads it as a workflow artifact.

## Security

Never commit API keys, passwords, cloud credentials, or private user data to this public repository.
