"""FastAPI service serving the Qwen model (GGUF) via llama.cpp.

Endpoints:
  GET  /health    -> status + whether the model is loaded
  POST /generate   -> generate text from a list of messages (chat)
"""
import os
import re
from contextlib import asynccontextmanager

from fastapi import FastAPI
from llama_cpp import Llama
from pydantic import BaseModel, Field

# GGUF model on HuggingFace. Defaults to Qwen3-4B (the "real" 4B variant of Qwen).
MODEL_REPO = os.getenv("MODEL_REPO", "Qwen/Qwen3-4B-GGUF")
MODEL_FILE = os.getenv("MODEL_FILE", "Qwen3-4B-Q4_K_M.gguf")
# Number of layers offloaded to GPU/Metal: -1 = all (Apple Silicon / NVIDIA), 0 = CPU only.
N_GPU_LAYERS = int(os.getenv("N_GPU_LAYERS", "-1"))
# Context window size (tokens).
N_CTX = int(os.getenv("N_CTX", "8192"))

MODEL_NAME = f"{MODEL_REPO}/{MODEL_FILE}"

STATE: dict = {"llm": None}

# Qwen3 is a "thinking" model: it may insert a <think>...</think> block at the start of the output.
# Strip this block to return a clean answer.
_THINK_RE = re.compile(r"<think>.*?</think>", re.DOTALL)


@asynccontextmanager
async def lifespan(_: FastAPI):
    print(f"[model] Loading {MODEL_NAME} (n_gpu_layers={N_GPU_LAYERS}) ...", flush=True)
    # from_pretrained automatically downloads the GGUF file from HuggingFace and caches it.
    STATE["llm"] = Llama.from_pretrained(
        repo_id=MODEL_REPO,
        filename=MODEL_FILE,
        n_gpu_layers=N_GPU_LAYERS,
        n_ctx=N_CTX,
        verbose=False,
    )
    print("[model] Ready.", flush=True)
    yield
    STATE["llm"] = None


app = FastAPI(title="Qwen GGUF model service", lifespan=lifespan)


class Message(BaseModel):
    role: str = Field(..., examples=["user", "assistant", "system"])
    content: str


class GenerateRequest(BaseModel):
    messages: list[Message]
    max_new_tokens: int = 512
    temperature: float = 0.7
    top_p: float = 0.8


class GenerateResponse(BaseModel):
    text: str
    model: str
    prompt_tokens: int = 0
    completion_tokens: int = 0


@app.get("/health")
def health():
    return {"status": "ok", "loaded": STATE["llm"] is not None, "model": MODEL_NAME}


@app.post("/generate", response_model=GenerateResponse)
def generate(req: GenerateRequest):
    llm = STATE["llm"]

    # llama.cpp applies the chat template (embedded in the GGUF file) to the list of messages.
    out = llm.create_chat_completion(
        messages=[m.model_dump() for m in req.messages],
        max_tokens=req.max_new_tokens,
        temperature=req.temperature,
        top_p=req.top_p,
    )
    text = out["choices"][0]["message"]["content"]
    text = _THINK_RE.sub("", text).strip()
    usage = out.get("usage", {})
    return GenerateResponse(
        text=text,
        model=MODEL_NAME,
        prompt_tokens=usage.get("prompt_tokens", 0),
        completion_tokens=usage.get("completion_tokens", 0),
    )
