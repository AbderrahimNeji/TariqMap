"""Run the TariqMap documentary assistant (RAG) locally, without Colab.

Same pipeline as the team notebook (RDDRAG.ipynb):
  - .txt corpus, chunks of 800 characters with 100 overlap
  - BGE-M3 embeddings, normalised, cosine search (inner product), top-k = 5
  - Qwen2.5-7B-Instruct, deterministic decoding, max 300 new tokens, same prompt
Models run in Ollama (bge-m3, qwen2.5:7b) instead of transformers/bitsandbytes,
which need an NVIDIA GPU. Only the standard library and numpy are used.

API (same as the notebook's FastAPI server):
  GET  /     -> {"status": "ok", ...}
  POST /ask  {"question": "...", "k": 5} -> {"answer": "...", "sources": [{source, score, text}]}

Usage:
  ollama serve            # in another terminal, once
  python3 rag/local_server.py --data ~/Downloads/data
Then set VITE_RAG_API_URL=http://127.0.0.1:8000 in dashboard/.env.local and restart the dashboard.
"""
import argparse
import hashlib
import json
import os
import pickle
import sys
import time
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import numpy as np

OLLAMA = os.environ.get("OLLAMA_HOST", "http://127.0.0.1:11434").rstrip("/")
EMBED_MODEL = "bge-m3"
LLM_MODEL = "qwen2.5:7b"
CHUNK_SIZE = 800
OVERLAP = 100
K_DEFAULT = 5
K_MAX = 8


def ollama(path, payload, timeout=300):
    req = urllib.request.Request(
        f"{OLLAMA}{path}",
        data=json.dumps(payload).encode(),
        headers={"Content-Type": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read())


def embed(texts):
    vectors = []
    for start in range(0, len(texts), 32):
        batch = texts[start:start + 32]
        vectors.extend(ollama("/api/embed", {"model": EMBED_MODEL, "input": batch})["embeddings"])
    arr = np.asarray(vectors, dtype="float32")
    arr /= np.linalg.norm(arr, axis=1, keepdims=True) + 1e-12
    return arr


def chunk_text(text, chunk_size=CHUNK_SIZE, overlap=OVERLAP):
    chunks, start = [], 0
    while start < len(text):
        piece = text[start:start + chunk_size]
        if piece.strip():
            chunks.append(piece)
        start += chunk_size - overlap
    return chunks


def load_index(data_dir, cache_dir):
    files = sorted(p for p in Path(data_dir).expanduser().iterdir() if p.suffix.lower() == ".txt")
    if not files:
        sys.exit(f"No .txt documents in {data_dir}")
    chunks = []
    for path in files:
        text = path.read_text(encoding="utf-8", errors="replace")
        chunks += [{"text": c, "source": path.name} for c in chunk_text(text)]
    key = hashlib.sha256(
        json.dumps([[c["source"], c["text"]] for c in chunks]).encode() + EMBED_MODEL.encode()
    ).hexdigest()[:16]
    cache = Path(cache_dir) / f"index-{key}.pkl"
    if cache.exists():
        with cache.open("rb") as f:
            vectors = pickle.load(f)
        print(f"Index loaded from cache: {len(chunks)} chunks, {len(files)} documents", flush=True)
    else:
        print(f"Embedding {len(chunks)} chunks from {len(files)} documents with {EMBED_MODEL}…", flush=True)
        t = time.time()
        vectors = embed([c["text"] for c in chunks])
        cache.parent.mkdir(parents=True, exist_ok=True)
        with cache.open("wb") as f:
            pickle.dump(vectors, f)
        print(f"Index built in {time.time() - t:.0f} s", flush=True)
    return chunks, vectors


def build_prompt(question, context):
    return f"""
Tu es un assistant spécialisé dans les dommages et pathologies routières.

Réponds à la question uniquement à partir du contexte fourni.

Règles :
- Utilise uniquement les informations présentes dans le contexte.
- N'invente aucune information.
- Si l'information n'est pas présente dans le contexte,
  indique clairement que l'information n'a pas été trouvée.
- Donne une réponse claire, précise et concise.
- Ne mentionne pas les sources dans ta réponse.
- Ne mentionne pas "SOURCE 1", "SOURCE 2", etc.
- Les sources seront affichées séparément par l'application.

Contexte :
{context}

Question :
{question}

Réponse :
"""


class Rag:
    def __init__(self, chunks, vectors):
        self.chunks = chunks
        self.vectors = vectors

    def retrieve(self, question, k):
        q = embed([question])[0]
        scores = self.vectors @ q
        top = np.argsort(-scores)[:k]
        return [
            {"text": self.chunks[i]["text"], "source": self.chunks[i]["source"], "score": float(scores[i])}
            for i in top
        ]

    def ask(self, question, k):
        results = self.retrieve(question, k)
        context = "".join(
            f"\nSOURCE {i + 1}: {r['source']}\n\n{r['text']}\n\n------------------------------\n"
            for i, r in enumerate(results)
        )
        out = ollama("/api/chat", {
            "model": LLM_MODEL,
            "stream": False,
            "keep_alive": "30m",
            "options": {"temperature": 0, "num_predict": 300, "num_ctx": 8192},
            "messages": [
                {"role": "system", "content": "Tu es un assistant spécialisé dans les dommages routiers."},
                {"role": "user", "content": build_prompt(question, context)},
            ],
        })
        return out["message"]["content"].strip(), results


def make_handler(rag):
    class Handler(BaseHTTPRequestHandler):
        def _send(self, code, body):
            data = json.dumps(body, ensure_ascii=False).encode()
            self.send_response(code)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Access-Control-Allow-Headers", "Content-Type, ngrok-skip-browser-warning")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def do_OPTIONS(self):
            self._send(204, {})

        def do_GET(self):
            if self.path in ("/", "/health"):
                self._send(200, {"status": "ok", "chunks": len(rag.chunks), "llm": LLM_MODEL, "embeddings": EMBED_MODEL})
            else:
                self._send(404, {"detail": "Not found"})

        def do_POST(self):
            if self.path != "/ask":
                return self._send(404, {"detail": "Not found"})
            try:
                length = int(self.headers.get("Content-Length") or 0)
                body = json.loads(self.rfile.read(length) or b"{}")
                question = str(body.get("question", "")).strip()
                k = max(1, min(K_MAX, int(body.get("k", K_DEFAULT))))
            except (ValueError, TypeError):
                return self._send(422, {"detail": "Requête invalide"})
            if not question:
                return self._send(422, {"detail": "La question est vide"})
            t = time.time()
            try:
                answer, sources = rag.ask(question, k)
            except Exception as exc:  # Ollama down, model missing…
                print("error:", exc, flush=True)
                return self._send(500, {"detail": f"Erreur du modèle : {exc}"})
            print(f"/ask {time.time() - t:.1f} s  {question[:60]!r}", flush=True)
            self._send(200, {"answer": answer, "sources": sources})

        def log_message(self, *args):
            pass

    return Handler


def main():
    here = Path(__file__).resolve().parent
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--data", default=os.environ.get("RAG_DATA_DIR", str(here / "data")), help="folder of .txt documents")
    parser.add_argument("--cache", default=str(here / ".cache"))
    parser.add_argument("--port", type=int, default=8000)
    args = parser.parse_args()

    chunks, vectors = load_index(args.data, args.cache)
    rag = Rag(chunks, vectors)
    print("Warming up the language model…", flush=True)
    rag.ask("Qu'est-ce qu'un nid-de-poule ?", 1)
    server = ThreadingHTTPServer(("127.0.0.1", args.port), make_handler(rag))
    print(f"RAG API ready on http://127.0.0.1:{args.port}  (POST /ask)", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
