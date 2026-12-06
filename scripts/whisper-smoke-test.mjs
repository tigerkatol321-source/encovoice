import path from "node:path";
import { env, pipeline } from "@huggingface/transformers";

const modelId = "onnx-community/whisper-base";

env.allowRemoteModels = true;
env.allowLocalModels = false;
env.useBrowserCache = false;
env.useFSCache = true;
env.cacheDir = path.resolve(process.cwd(), ".cache", "whisper-ci");
env.useWasmCache = true;

console.log("Loading Whisper Base (q8) for a real CPU inference smoke test…");
const transcriber = await pipeline("automatic-speech-recognition", modelId, {
  device: "cpu",
  dtype: "q8",
  progress_callback: (event) => {
    if (event?.status === "progress_total" && Number.isFinite(event.progress)) {
      console.log("Model download: " + Math.round(event.progress) + "%");
    }
  }
});

console.log("Running a short silent-audio inference check…");
const silence = new Float32Array(16000);
const result = await transcriber(silence, {
  language: "english",
  task: "transcribe"
});

if (!result || typeof result.text !== "string") {
  throw new Error("Whisper returned an unexpected result.");
}

console.log("Whisper runtime check passed. Result text length: " + result.text.length);
