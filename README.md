# VinFast AI — Multi-model virtual assistant + cost dashboard

A virtual assistant SPA for VinFast electric vehicles: switch flexibly between
**cloud** models (Claude, GPT, Gemini) and **local** models (Qwen3-4B), with a
dashboard that tracks API cost in real time and automatically **locks / switches
models** when the daily budget is exceeded.

```
Browser ─▶ web (Next.js :3000) ─▶ api (NestJS :4000) ─┬▶ local model (llama.cpp :8000)  Qwen
  Chat + Dashboard   proxy /api/*      ProvidersService ├▶ Anthropic API                   Claude
                                          │             ├▶ OpenAI API                      GPT
                                          │             └▶ Google Gemini API               Gemini
                                          ▼
                                   MySQL 8 (host :3308 → 3306)
                                   conversations · messages · usage_records · budget_settings
```

- **web/** — Next.js 14 (App Router). 2 tabs: **Chat** (model selection, lock/switch
  banner) and **Dashboard** (cost, charts, budget configuration).
- **api/** — NestJS + TypeORM. `ProvidersService` orchestrates 4 providers,
  counts tokens → computes cost from the price table, stores `usage_records`, and
  **enforces the budget policy** before each chat turn.
- **model/** — FastAPI + llama.cpp serving Qwen GGUF (free, runs locally).
- **db** — MySQL 8 (`synchronize` creates tables automatically).

### Models & pricing (USD / 1 million tokens)

| Model key          | Provider     | Input | Output | API key required   |
| ------------------ | ------------ | ----- | ------ | ------------------ |
| `qwen-local`       | local        | 0.1   | 0.2    | — (simulated price)|
| `claude-opus-4-8`  | Anthropic    | 5     | 25     | `ANTHROPIC_API_KEY`|
| `claude-haiku-4-5` | Anthropic    | 1     | 5      | `ANTHROPIC_API_KEY`|
| `gpt-4o`           | OpenAI       | 2.5   | 10     | `OPENAI_API_KEY`   |
| `gpt-4o-mini`      | OpenAI       | 0.15  | 0.6    | `OPENAI_API_KEY`   |
| `gemini-2.0-flash` | Google       | 0.1   | 0.4    | `GEMINI_API_KEY`   |
| `gemini-1.5-pro`   | Google       | 1.25  | 5      | `GEMINI_API_KEY`   |

Claude pricing follows the official documentation; GPT/Gemini pricing is for
reference — adjust it in
[`api/src/providers/models.catalog.ts`](api/src/providers/models.catalog.ts).
A model missing its API key will show "key not configured" and cannot be selected.

### Budget & automation

Set on the **Dashboard** tab (stored in the `budget_settings` table):
- **Budget / day (USD)** — the maximum total cost per day.
- When the budget is reached: **Lock** (block all chats) or **Switch**
  (automatically use a fallback model, e.g. the free `qwen-local`) for
  subsequent turns.

### api endpoints

| Method | Path                 | Description                                            |
| ------ | -------------------- | ------------------------------------------------------ |
| POST   | `/chat`              | Chat (select `model`); computes cost + applies budget  |
| GET    | `/models`            | Model catalog + `available` flag                       |
| GET    | `/usage/summary`     | Today's cost, budget, breakdown by model               |
| GET    | `/usage/series?days` | Cost per day (chart)                                   |
| GET/PUT| `/budget`            | Read / update budget configuration                     |
| GET    | `/conversations`     | List of conversations                                  |
| GET    | `/conversations/:id` | A single conversation with its messages               |

### API key (cloud)

Set it in the shell or in `.env` at the project root (see `.env.example`); leave
it blank to use only the local model:

```bash
ANTHROPIC_API_KEY=sk-ant-...
OPENAI_API_KEY=sk-...
GEMINI_API_KEY=...
```

## Model

By default it uses **Qwen3-4B** GGUF (`Qwen/Qwen3-4B-GGUF`, file `Qwen3-4B-Q4_K_M.gguf`).

> ⚠️ Qwen**2.5** has no 4B variant — the real 4B variant belongs to the Qwen3
> family, so `Qwen3-4B` is used here.

Switch models with the `MODEL_REPO` + `MODEL_FILE` environment variables (see
`model/.env.example` or pass them into docker-compose). For example, a different
quant:

```bash
MODEL_FILE=Qwen3-4B-Q8_0.gguf docker compose up --build
```

---

## Option 1 — Run with Docker Compose (recommended)

> Cross-platform: the same commands work on **macOS** and **Windows** (Docker
> Desktop). On Windows, run them in PowerShell or WSL2.

```bash
docker compose up 
```

Open http://localhost:3000

> On the first run, the model service will download the weights (~several GB) —
> wait for the `[model] Ready.` log before chatting. The weights are cached in
> the `hf-cache` volume, so subsequent startups are fast.

Switch models:

```bash
MODEL_REPO=Qwen/Qwen2.5-7B-Instruct-GGUF MODEL_FILE=qwen2.5-7b-instruct-q4_k_m.gguf \
  docker compose up --build
```

---

## Option 2 — Run each service manually (dev)

Open 3 terminals. The commands below differ slightly per OS — pick the
**macOS / Linux** (bash/zsh) or the **Windows** (PowerShell) variant.

**1. Model (Python 3.10–3.12):**

macOS / Linux:
```bash
cd model
python3.12 -m venv .venv && source .venv/bin/activate
pip install --upgrade pip

# macOS Apple Silicon only (Metal/GPU) — build from source with Metal support:
CMAKE_ARGS="-DGGML_METAL=on" pip install -r requirements.txt
# Linux / CPU: pip install \
#   --extra-index-url https://abetlen.github.io/llama-cpp-python/whl/cpu \
#   -r requirements.txt

uvicorn app:app --port 8000        # wait for "[model] Ready." (first run downloads GGUF ~2.5GB)
```

Windows (PowerShell):
```powershell
cd model
py -3.12 -m venv .venv; .\.venv\Scripts\Activate.ps1
pip install --upgrade pip

# Windows has no Metal — use the prebuilt CPU wheel (or a cu* index for NVIDIA):
pip install --extra-index-url https://abetlen.github.io/llama-cpp-python/whl/cpu -r requirements.txt

uvicorn app:app --port 8000        # wait for "[model] Ready." (first run downloads GGUF ~2.5GB)
```

**2. API (Node ≥ 20):**

macOS / Linux:
```bash
cd api
npm install
cp .env.example .env
npm run start:dev                  # http://localhost:4000
```

Windows (PowerShell):
```powershell
cd api
npm install
copy .env.example .env
npm run start:dev                  # http://localhost:4000
```

**3. Web:**

macOS / Linux:
```bash
cd web
npm install
cp .env.example .env
npm run dev                        # http://localhost:3000
```

Windows (PowerShell):
```powershell
cd web
npm install
copy .env.example .env
npm run dev                        # http://localhost:3000
```

---

## Quick test with curl

```bash
# model service
curl localhost:8000/health

# via NestJS
curl -X POST localhost:4000/chat \
  -H 'content-type: application/json' \
  -d '{"messages":[{"role":"user","content":"Hello"}]}'
```

## Hardware notes

- **Apple Silicon (Mac):** the service uses `mps` automatically. Running manually
  (Option 2) will leverage the GPU; Docker on Mac runs CPU-only (slower).
- **NVIDIA GPU:** uncomment the `deploy.resources` section in
  `docker-compose.yml` and install `nvidia-container-toolkit`.
- **CPU only:** it still works but responses are slow; consider a smaller model
  such as `Qwen/Qwen2.5-1.5B-Instruct`.
