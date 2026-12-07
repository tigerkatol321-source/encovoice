import { env, pipeline } from "@huggingface/transformers";

// The Windows installer includes the model and ONNX Runtime files. In the
// packaged app, load everything from its app:// origin with no network need.
// Vite development mode keeps remote fallback enabled for local testing.
const packagedApp = globalThis.location?.protocol === "app:";
env.allowLocalModels = true;
env.allowRemoteModels = !packagedApp;
env.localModelPath = new URL("../models/", import.meta.url).href;
env.backends.onnx.wasm.wasmPaths = new URL("../onnx/", import.meta.url).href;
env.useBrowserCache = !packagedApp;
env.useWasmCache = !packagedApp;

const MODEL_ID = "onnx-community/whisper-small";
let transcriberPromise = null;

function reportProgress(info) {
  self.postMessage({
    type: "progress",
    status: info?.status || "loading",
    file: info?.file || "",
    progress: Number.isFinite(info?.progress) ? info.progress : null
  });
}

async function getTranscriber() {
  if (!transcriberPromise) {
    transcriberPromise = pipeline(
      "automatic-speech-recognition",
      MODEL_ID,
      {
        device: "wasm",
        dtype: "q8",
        progress_callback: reportProgress
      }
    ).catch((error) => {
      transcriberPromise = null;
      throw error;
    });
  }
  return transcriberPromise;
}

self.addEventListener("message", async (event) => {
  const message = event.data || {};
  if (message.type !== "transcribe") return;

  const { id, audio, language } = message;
  try {
    self.postMessage({ type: "status", id, message: "Preparing EncoVoice's included speech model…" });
    const transcriber = await getTranscriber();
    self.postMessage({ type: "status", id, message: "Transcribing locally on this computer…" });

    const transcriptionOptions = {
      task: "transcribe",
      chunk_length_s: 30,
      stride_length_s: 5,
      num_beams: 8,
      temperature: [0, 0.2, 0.4],
      repetition_penalty: 1.05,
      no_repeat_ngram_size: 3,
      condition_on_prev_tokens: true,
      return_timestamps: false,
      compression_ratio_threshold: 2.4,
      logprob_threshold: -1.0,
      no_speech_threshold: 0.6
    };

    if (language !== "auto") {
      transcriptionOptions.language = language === "fil-PH" ? "tagalog" : "english";
    }

    const result = await transcriber(audio, transcriptionOptions);
    self.postMessage({ type: "result", id, text: (result?.text || "").trim() });
  } catch (error) {
    transcriberPromise = null;
    self.postMessage({
      type: "error",
      id,
      message: error?.message || "The included Whisper model could not process this recording."
    });
  }
});
