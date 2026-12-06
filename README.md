# EncoVoice

EncoVoice is a Windows desktop workspace for voice typing and local documents, built with Electron and Vite.

## Available in the current build

- Professional dashboard with light and dark themes
- Voice Studio with English (Philippines) and Filipino language choices
- Editable transcript area and word count
- Local document creation, editing, search, and deletion
- Automatic local saving
- JSON backup export and restore

## Important voice typing note

The current desktop build requests microphone access and uses the browser Speech Recognition API when the runtime provides it. Speech recognition may depend on an available online speech service and an internet connection. **Offline Whisper is not integrated in this version.** Microphone permission by itself does not guarantee speech-to-text support.

If the microphone is blocked, enable **Settings > Privacy & security > Microphone > Microphone access** and **Let desktop apps access your microphone** in Windows.

## Planned features

Translation, writing assistance, smart summaries, lecture notes, meeting notes, and advanced document formatting are not implemented yet. They are shown as planned items in the interface.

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
