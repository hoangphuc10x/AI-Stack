FROM python:3.11-slim

WORKDIR /app

# The prebuilt llama-cpp-python wheel links against the OpenMP runtime
# (libgomp.so.1), which the slim image does not ship. Install it at runtime.
RUN apt-get update \
    && apt-get install -y --no-install-recommends libgomp1 \
    && rm -rf /var/lib/apt/lists/*

# llama-cpp-python: install the prebuilt CPU wheel for a fast, stable build.
# (--prefer-binary keeps pip from falling back to a source build, which would
# fail here because the slim image has no C/C++ compiler. The pinned version
# must be one the wheel index actually serves.)
# (For an NVIDIA GPU, switch extra-index-url to a cu* build; see the
# llama-cpp-python docs.)
COPY requirements.txt .
RUN pip install --no-cache-dir --prefer-binary \
    --extra-index-url https://abetlen.github.io/llama-cpp-python/whl/cpu \
    -r requirements.txt

COPY app.py .

# The container is CPU-only -> do not offload layers to the GPU.
ENV N_GPU_LAYERS=0
# Cache the GGUF file in the HF_HOME volume (see docker-compose) to avoid re-downloading.
ENV HF_HOME=/root/.cache/huggingface
EXPOSE 8000

CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8000"]
