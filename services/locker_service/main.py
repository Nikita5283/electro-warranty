import os
import logging
from logging.handlers import TimedRotatingFileHandler
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Optional, List, Literal

from fastapi import FastAPI, Depends, Header, Query, Request, HTTPException
from sqlalchemy import text
from sqlalchemy.orm import Session

from database import Base, engine, get_db
from schemas import CreateCellSchema, CellActionSchema, CellOut, AuditLogOut
from patterns import LockerServiceFacade


# Настройка логирования
os.makedirs("logs", exist_ok=True)

logger = logging.getLogger("locker-service")
logger.setLevel(logging.INFO)

if not logger.handlers:
    file_handler = TimedRotatingFileHandler(
        filename="logs/locker-service.log",
        when="midnight",
        interval=1,
        backupCount=30,
        encoding="utf-8",
    )
    file_handler.suffix = "%Y-%m-%d"
    formatter = logging.Formatter("%(asctime)s | %(levelname)s | %(message)s")
    file_handler.setFormatter(formatter)
    logger.addHandler(file_handler)

    console_handler = logging.StreamHandler()
    console_handler.setFormatter(formatter)
    logger.addHandler(console_handler)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Создаем таблицы и заполняем справочник ячеек при первом запуске
    Base.metadata.create_all(bind=engine)
    with Session(engine) as db:
        LockerServiceFacade(db).seed_cells()
    logger.info("Микросервис locker-service запущен.")
    yield
    logger.info("Микросервис locker-service остановлен.")


app = FastAPI(
    title="Locker Service",
    description="Микросервис ячеек постамата",
    version="1.0.0",
    lifespan=lifespan,
)


@app.middleware("http")
async def log_requests_middleware(request: Request, call_next):
    logger.info(f"Входящий запрос: {request.method} {request.url.path}")
    response = await call_next(request)
    logger.info(f"Ответ: {request.method} {request.url.path} -> {response.status_code}")
    return response


@app.get("/health", tags=["System"])
def health_check(db: Session = Depends(get_db)):
    """Проверка состояния сервиса и его БД"""
    try:
        db.execute(text("SELECT 1"))
        return {"status": "ok", "service": "locker-service"}
    except Exception as exc:
        logger.error(f"Ошибка подключения к БД: {exc}")
        raise HTTPException(status_code=503, detail="Database unavailable")


@app.get("/api/v1/cells", response_model=List[CellOut], tags=["Cells"])
def list_cells(
    status: Optional[Literal["FREE", "OCCUPIED"]] = Query(None, description="Фильтр по статусу ячейки"),
    db: Session = Depends(get_db),
):
    """Список ячеек постамата (свободные ячейки для сотрудника сервиса: ?status=FREE)"""
    return LockerServiceFacade(db).list_cells(status)


@app.post("/api/v1/cells", response_model=CellOut, status_code=201, tags=["Cells"])
def create_cell(
    payload: CreateCellSchema,
    x_user_id: Optional[str] = Header(None, alias="X-User-Id", description="ID администратора от API Gateway"),
    db: Session = Depends(get_db),
):
    """Добавление ячейки в справочник (администратор)"""
    return LockerServiceFacade(db).create_cell(payload.code, x_user_id)


@app.delete("/api/v1/cells/{code}", tags=["Cells"])
def delete_cell(
    code: str,
    x_user_id: Optional[str] = Header(None, alias="X-User-Id", description="ID администратора от API Gateway"),
    db: Session = Depends(get_db),
):
    """Удаление свободной ячейки из справочника (администратор)"""
    return LockerServiceFacade(db).delete_cell(code, x_user_id)


@app.get("/api/v1/audit/lockers", response_model=List[AuditLogOut], tags=["Audit"])
def get_lockers_audit(
    limit: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db),
):
    """Протокол изменений справочника ячеек постамата для администратора"""
    return LockerServiceFacade(db).list_audit_logs(limit=limit)


@app.post("/internal/cells/{code}/occupy", response_model=CellOut, tags=["Internal"])
def occupy_cell(code: str, payload: CellActionSchema, db: Session = Depends(get_db)):
    """Занять ячейку под заявку (вызывает request-service). 409, если ячейка занята другой заявкой"""
    return LockerServiceFacade(db).occupy_cell(code, payload.request_id)


@app.post("/internal/cells/{code}/release", response_model=CellOut, tags=["Internal"])
def release_cell(code: str, payload: CellActionSchema, db: Session = Depends(get_db)):
    """Освободить ячейку после выдачи товара (вызывает request-service)"""
    return LockerServiceFacade(db).release_cell(code, payload.request_id)


@app.get("/internal/logs", tags=["Internal"])
def get_internal_logs(
    level: Optional[str] = Query(None, description="Фильтр по уровню: INFO, WARNING, ERROR"),
    limit: int = Query(100, ge=1, le=500),
):
    """Чтение последних записей лога locker-service для администратора"""
    logs_dir = Path("logs")
    if not logs_dir.exists():
        return {"service": "locker-service", "entries": []}
    files = sorted(logs_dir.glob("*.log*"), key=lambda p: p.stat().st_mtime, reverse=True)
    entries = []
    target_level = level.upper() if level else None
    safe_limit = max(1, min(limit, 500))
    for path in files:
        try:
            lines = path.read_text(encoding="utf-8", errors="replace").splitlines()
        except OSError:
            continue
        for line in reversed(lines):
            parts = line.split(" | ", 2)
            if len(parts) == 3:
                ts, lvl, msg = parts[0].strip(), parts[1].strip().upper(), parts[2].strip()
            else:
                ts, lvl, msg = "", "INFO", line.strip()
            if target_level and lvl != target_level:
                continue
            entries.append({"service": "locker-service", "timestamp": ts, "level": lvl, "message": msg})
            if len(entries) >= safe_limit:
                return {"service": "locker-service", "entries": entries}
    return {"service": "locker-service", "entries": entries}
