import path from "node:path";
import { env, pipeline } from "@huggingface/transformers";

const modelId = "onnx-community/whisper-small";

env.allowRemoteModels = true;
env.allowLocalModels = false;
env.useBrowserCache = false;
env.useFSCache = true;
env.cacheDir = path.resolve(process.cwd(), ".cache", "whisper-ci");
env.useWasmCache = true;

console.log("Loading Whisper Small (q8) for a real CPU inference smoke test…");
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
  task: "transcribe",
  num_beams: 5
});

if (!result || typeof result.text !== "string") {
  throw new Error("Whisper returned an unexpected result.");
}

console.log("Whisper Small runtime check passed. Result text length: " + result.text.length);
