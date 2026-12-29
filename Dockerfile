# ============================================================
# GAMESCOPE BACKEND - PYTHON 3.12 / CPU ONLY
# Render builds this image in the cloud.
# ============================================================

FROM python:3.12-slim

# Python and memory-conscious runtime configuration.
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    TOKENIZERS_PARALLELISM=false \
    OMP_NUM_THREADS=1 \
    MKL_NUM_THREADS=1 \
    OPENBLAS_NUM_THREADS=1 \
    NUMEXPR_NUM_THREADS=1

WORKDIR /app

# System library required by numerical/ML packages.
RUN apt-get update \
    && apt-get install -y --no-install-recommends libgomp1 \
    && rm -rf /var/lib/apt/lists/*

# Copy dependency manifests first for better build caching.
COPY GameScope/requirements-rag.txt GameScope/requirements-api.txt /app/GameScope/

# Install CPU-only PyTorch, then the complete backend requirements.
RUN python -m pip install --upgrade pip \
    && python -m pip install --index-url https://download.pytorch.org/whl/cpu torch \
    && python -m pip install --index-url https://pypi.org/simple -r /app/GameScope/requirements-api.txt

# Copy application code, dataset, trained model, reports and scripts.
COPY GameScope/ /app/GameScope/

# Rebuild the FAISS knowledge base inside the image.
# This replaces the need to commit the ignored local vectorstore.
RUN python -m GameScope.scripts.build_knowledge_base

# Render routes traffic to the PORT environment variable.
EXPOSE 10000

# Start FastAPI on Render's assigned port.
CMD ["sh", "-c", "python -m uvicorn GameScope.api.main:app --host 0.0.0.0 --port ${PORT:-10000}"]