"use client";
// "Deep mode": a small open model that runs 100% in the browser through WebGPU (WebLLM).
// The model weights download once from Hugging Face and are cached by the browser; after that it
// works offline. No API key, no per-message cost, nothing leaves the device.
export const MODELS = [
  { id: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC", label: "Qwen 2.5 1.5B — balanced (≈1.6 GB)", vram: 1630 },
  { id: "Qwen2.5-Math-1.5B-Instruct-q4f16_1-MLC", label: "Qwen 2.5 Math 1.5B — maths & numericals (≈1.6 GB)", vram: 1630 },
  { id: "Llama-3.2-1B-Instruct-q4f16_1-MLC", label: "Llama 3.2 1B — fastest (≈0.9 GB)", vram: 880 },
  { id: "Phi-3.5-mini-instruct-q4f16_1-MLC", label: "Phi 3.5 mini — smartest, needs a good GPU (≈3.7 GB)", vram: 3670 },
];

let engine = null;
let loadedId = null;

export function webgpuSupported() {
  return typeof navigator !== "undefined" && "gpu" in navigator;
}

export async function loadModel(id, onProgress) {
  if (engine && loadedId === id) return engine;
  const { CreateMLCEngine } = await import("@mlc-ai/web-llm");
  if (engine) await engine.unload().catch(() => {});
  engine = await CreateMLCEngine(id, { initProgressCallback: (p) => onProgress?.(p) });
  loadedId = id;
  return engine;
}

export function isLoaded() {
  return Boolean(engine);
}

export async function* streamAnswer({ question, context, history = [], profile }) {
  if (!engine) throw new Error("Model not loaded");
  const sys = [
    "You are the Smart Student Hub study assistant for engineering students at RV College of Engineering (RVCE), Bengaluru.",
    profile ? `The student is in ${profile.branch || ""} semester ${profile.sem || ""}, section ${profile.section || ""}.` : "",
    "Explain clearly and step by step like a helpful senior. Show working for numericals. Use short paragraphs, bullet points and markdown tables where useful.",
    "If the provided CONTEXT contains a computed solution, trust its numbers and explain them rather than recomputing.",
    "If you are unsure, say so and suggest asking the faculty via the anonymous doubts page.",
  ].join(" ");
  const messages = [
    { role: "system", content: sys },
    ...history.slice(-6),
    { role: "user", content: context ? `CONTEXT (from the syllabus/notes/solver):\n${context.slice(0, 3500)}\n\nQUESTION: ${question}` : question },
  ];
  const stream = await engine.chat.completions.create({ messages, stream: true, temperature: 0.4, max_tokens: 900 });
  for await (const chunk of stream) {
    const d = chunk.choices?.[0]?.delta?.content;
    if (d) yield d;
  }
}
