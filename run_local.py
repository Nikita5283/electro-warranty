"""Локальный запуск всех сервисов electro-warranty без Docker."""

import os
import signal
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent
REQUESTS_DB = f"sqlite:///{(ROOT / 'services' / 'request_service' / 'requests.db').as_posix()}"

COMMON_URLS = {
    "USERS_SERVICE_URL": "http://127.0.0.1:8001",
    "CATALOG_SERVICE_URL": "http://127.0.0.1:8002",
    "REQUEST_SERVICE_URL": "http://127.0.0.1:8003",
    "LOCKER_SERVICE_URL": "http://127.0.0.1:8004",
    "STATS_SERVICE_URL": "http://127.0.0.1:8005",
    "GATEWAY_URL": "http://127.0.0.1:8000",
}

SERVICES = [
    ("users-service", ROOT / "services" / "users_service", 8001, "/docs", {}),
    ("catalog-service", ROOT / "services" / "catalog_service", 8002, "/docs", {}),
    ("locker-service", ROOT / "services" / "locker_service", 8004, "/docs", {}),
    (
        "request-service",
        ROOT / "services" / "request_service",
        8003,
        "/docs",
        {"DATABASE_URL": REQUESTS_DB, "USE_MOCKS": "false"},
    ),
    (
        "stats-service",
        ROOT / "services" / "stats_service",
        8005,
        "/docs",
        {"REQUESTS_DB_URL": REQUESTS_DB},
    ),
    ("gateway-service", ROOT / "services" / "gateway_service", 8000, "/health", {"USE_MOCKS": "false"}),
    ("frontend-service", ROOT / "services" / "frontend_service", 8080, "", {}),
    ("panel-service", ROOT / "services" / "panel_service", 9000, "", {"REQUESTS_DB_URL": REQUESTS_DB}),
]


def main():
    procs = []
    try:
        for name, cwd, port, ui_path, extra_env in SERVICES:
            env = {**os.environ, **COMMON_URLS, **extra_env}
            cmd = [sys.executable, "-m", "uvicorn", "main:app", "--host", "127.0.0.1", "--port", str(port)]
            proc = subprocess.Popen(cmd, cwd=str(cwd), env=env)
            procs.append((name, proc))
            print(f"[start] {name} -> http://127.0.0.1:{port}{ui_path} (pid={proc.pid})")

        print("\nВсе сервисы запущены. Нажмите Ctrl+C для остановки.\n")

        while True:
            for name, proc in procs:
                ret = proc.poll()
                if ret is not None:
                    print(f"[warn] Сервис {name} завершился с кодом {ret}")
            time.sleep(2)
    except KeyboardInterrupt:
        print("\nОстановка сервисов...")
    finally:
        for _, proc in procs:
            if proc.poll() is None:
                proc.terminate()
        for _, proc in procs:
            try:
                proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                proc.kill()


if __name__ == "__main__":
    if hasattr(signal, "SIGINT"):
        signal.signal(signal.SIGINT, signal.default_int_handler)
    main()
