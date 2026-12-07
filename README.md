# EncoVoice

EncoVoice is a Windows desktop workspace for voice typing and local documents, built with Electron and Vite.

## Windows installer

The Windows installer is designed to include the EncoVoice app, its production dependencies, the Whisper Small q8 speech model, and the ONNX Runtime WebAssembly files. Once this bundled build is installed, first-time speech recognition should not need a model download or internet connection. Translation and Grammar Corrector still use their disclosed online services.

The installer is larger because it contains the speech model. Allow the installation to finish before opening EncoVoice. The included model is loaded locally by the app.

## Features

- Professional dashboard with light and dark themes
- Voice Studio with English (Philippines), Filipino, and mixed-language auto-detection
- Whisper Small multilingual speech recognition with enhanced beam-search decoding and speech-focused audio preprocessing
- Editable transcript area and word count
- Local document creation, editing, search, and deletion
- Automatic local saving
- Local document folders (General, Study, Work, Personal), automatic saving, and up to 20 previous versions per document\n- JSON backup export and restore\n- Export the active transcript to DOCX, TXT, or PDF using the Windows print dialog\n- Audio-file transcription with the bundled local Whisper model\n- Text-to-speech using voices installed on Windows\n- Study-kit generator for flashcards and practice quizzes\n- Reusable school and business document templates\n- Personal vocabulary list stored locally\n- Keyboard shortcuts for new document, save, and Smart Toolkit
- Translation using the MyMemory online service
- Writing Assistant, Smart Summary, Lecture Notes, Meeting Notes, and Document Formatting
- Grammar Corrector using the LanguageTool online service for US and UK English

## Voice typing

Voice recordings are processed locally by Whisper Small. The Windows installer includes the model and the ONNX Runtime WebAssembly runtime so the speech engine can work without downloading model files on first launch. Choose English, Filipino, or mixed-language auto-detection. Filipino is mapped to Whisper's Tagalog language setting. EncoVoice uses an 8-beam decoding pass with fallback temperatures, light low-frequency rumble filtering, mono 16 kHz resampling, and level normalization. This prioritizes transcript quality over speed, so processing may take longer. Review names, numbers, accents, and technical terms because no speech recognizer is perfect. For best results, use a close microphone in a quiet room and select the spoken language; choose mixed-language auto-detection for English-Filipino code-switching.

For microphone access, Windows privacy settings must allow desktop apps to use the microphone. EncoVoice requests audio access for its own application window.

## Online features and privacy

- Translation sends the text you submit to the MyMemory online translation service.
- Grammar Corrector sends English text you submit to the LanguageTool online service.
- Voice transcription, document storage, summaries, lecture notes, meeting notes, formatting, and writing cleanup run locally in the app.
- Documents are stored locally on this computer. They are not synced to a cloud account. Export a JSON backup regularly.

## Build from source

Install Node.js 22 LTS, then run:

```bash
npm install
npm run dev
```

To build the self-contained Windows installer, run:

```bash
npm install
npm run dist:win
```

This downloads the model during the build, copies the model and runtime into the installer, and creates the installer in `release`. The installed application itself does not need Node.js or StackBlitz.

GitHub Actions builds and uploads the installer on pushes to `main`.
