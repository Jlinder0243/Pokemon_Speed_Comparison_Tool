"""
Single-command launcher for Pokemon Champions Spread Dex.
Usage: python app.py
"""
import os
import sys
import time
import signal
import subprocess
import webbrowser

ROOT     = os.path.dirname(os.path.abspath(__file__))
BACKEND  = os.path.join(ROOT, "backend")
FRONTEND = os.path.join(ROOT, "frontend")
NPM      = "npm.cmd" if sys.platform == "win32" else "npm"

BACKEND_URL  = "http://127.0.0.1:8000"
FRONTEND_URL = "http://localhost:5173"


def _popen(*args, cwd):
    return subprocess.Popen(
        args,
        cwd=cwd,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        bufsize=1,
    )


def _wait_for_ready(proc, marker: str, timeout: float = 30.0) -> bool:
    """Stream proc output until marker is found or timeout."""
    deadline = time.time() + timeout
    while time.time() < deadline:
        line = proc.stdout.readline()
        if not line:
            if proc.poll() is not None:
                return False
            continue
        print(f"  {line.rstrip()}")
        if marker.lower() in line.lower():
            return True
    return False


def main():
    print("Starting Pokemon Champions Spread Dex...")

    # ── Backend ──────────────────────────────────────────────────────────
    print("\n[1/2] Starting backend (FastAPI)...")
    backend = _popen(
        sys.executable, "-m", "uvicorn", "main:app",
        "--host", "127.0.0.1", "--port", "8000", "--reload",
        cwd=BACKEND,
    )
    if not _wait_for_ready(backend, "application startup complete", timeout=20):
        print("  WARNING: backend may not be ready yet, continuing...")

    # ── Frontend ─────────────────────────────────────────────────────────
    print("\n[2/2] Starting frontend (Vite)...")
    frontend = _popen(NPM, "run", "dev", cwd=FRONTEND)
    if not _wait_for_ready(frontend, "localhost", timeout=20):
        print("  WARNING: frontend may not be ready yet, continuing...")

    # ── Open browser ─────────────────────────────────────────────────────
    time.sleep(0.5)
    print(f"\nOpening {FRONTEND_URL} ...")
    webbrowser.open(FRONTEND_URL)
    print("\nPress Ctrl+C to stop both servers.\n")

    # ── Relay remaining output & wait ────────────────────────────────────
    try:
        # Keep draining stdout so buffers don't fill up
        import threading

        def relay(proc, tag):
            for line in proc.stdout:
                print(f"[{tag}] {line.rstrip()}")

        threading.Thread(target=relay, args=(backend, "api"), daemon=True).start()
        threading.Thread(target=relay, args=(frontend, "ui"), daemon=True).start()

        backend.wait()
    except KeyboardInterrupt:
        print("\nShutting down...")
    finally:
        for proc in (backend, frontend):
            if proc.poll() is None:
                proc.terminate()
                try:
                    proc.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    proc.kill()
        print("Stopped.")


if __name__ == "__main__":
    main()
