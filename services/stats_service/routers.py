import logging
from pathlib import Path
from typing import Optional, Union
from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.orm import Session

from database import get_db
from patterns import (
    StatsServiceFacade,
    JsonReportFormatter,
    CsvReportFormatter,
)
from schemas import (
    StatsRequestsOut,
    StatsEmployeesOut,
    StatsProductsOut,
)

logger = logging.getLogger("stats-service")
stats_router = APIRouter(prefix="/api/v1/stats", tags=["Statistics"])
internal_router = APIRouter(prefix="/internal", tags=["Internal"])


def create_csv_response(csv_text: str, filename: str) -> Response:
    """Формирует HTTP-ответ со скачиваемым CSV-файлом в кодировке UTF-8 с BOM (для корректного открытия в Excel / Р-7 Офис)"""
    utf8_bom = "\ufeff" + csv_text
    return Response(
        content=utf8_bom.encode("utf-8"),
        media_type="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Access-Control-Expose-Headers": "Content-Disposition",
        },
    )


@stats_router.get("/requests", summary="Статистика по сервисным заявкам за период")
def get_requests_stats(
    from_date: Optional[str] = Query(None, alias="from", description="Начальная дата периода (YYYY-MM-DD)"),
    to_date: Optional[str] = Query(None, alias="to", description="Конечная дата периода (YYYY-MM-DD)"),
    format: str = Query("json", description="Формат ответа: json или csv"),
    db: Session = Depends(get_db),
):
    """
    Отчёт о заявках за выбранный период:
    - Общее количество и распределение по статусам
    - Средняя длительность обслуживания
    - Экспорт в CSV по форме Таблицы 3 Проектного решения (ПР)
    """
    facade = StatsServiceFacade(db)
    data = facade.calculate_requests_stats(from_date=from_date, to_date=to_date)

    if format.lower() == "csv":
        csv_content = CsvReportFormatter().format_requests(data)
        return create_csv_response(csv_content, "stats_requests.csv")

    return JsonReportFormatter().format_requests(data)


@stats_router.get("/employees", summary="Показатели работы сотрудников сервиса")
def get_employees_stats(
    from_date: Optional[str] = Query(None, alias="from", description="Начальная дата периода (YYYY-MM-DD)"),
    to_date: Optional[str] = Query(None, alias="to", description="Конечная дата периода (YYYY-MM-DD)"),
    format: str = Query("json", description="Формат ответа: json или csv"),
    db: Session = Depends(get_db),
):
    """
    Отчёт о работе сотрудников сервиса:
    - Количество обработанных и активных заявок
    - Среднее время обработки по каждому сотруднику (в днях и часах)
    - Экспорт в CSV по форме Таблицы 4 Проектного решения (ПР)
    """
    facade = StatsServiceFacade(db)
    data = facade.calculate_employees_stats(from_date=from_date, to_date=to_date)

    if format.lower() == "csv":
        csv_content = CsvReportFormatter().format_employees(data)
        return create_csv_response(csv_content, "stats_employees.csv")

    return JsonReportFormatter().format_employees(data)


@stats_router.get("/products", summary="Рейтинг обращений по товарам")
def get_products_stats(
    from_date: Optional[str] = Query(None, alias="from", description="Начальная дата периода (YYYY-MM-DD)"),
    to_date: Optional[str] = Query(None, alias="to", description="Конечная дата периода (YYYY-MM-DD)"),
    format: str = Query("json", description="Формат ответа: json или csv"),
    db: Session = Depends(get_db),
):
    """
    Отчёт об обращениях по товарам:
    - Рейтинг электротоваров по количеству гарантийных заявок (по убыванию)
    - Экспорт в CSV по форме Таблицы 5 Проектного решения (ПР)
    """
    facade = StatsServiceFacade(db)
    data = facade.calculate_products_stats(from_date=from_date, to_date=to_date)

    if format.lower() == "csv":
        csv_content = CsvReportFormatter().format_products(data)
        return create_csv_response(csv_content, "stats_products.csv")

    return JsonReportFormatter().format_products(data)


@internal_router.post("/requests/{request_id}/close")
def notify_request_closed(request_id: str):
    """Уведомление от request-service о закрытии заявки (статистика читается из общей БД)"""
    logger.info(f"Получено уведомление о закрытии заявки request_id={request_id}")
    return {"status": "accepted", "request_id": request_id}


@internal_router.post("/events")
def notify_event(payload: dict):
    """Универсальный приёмник событий от request-service"""
    logger.info(f"Получено событие от request-service: {payload}")
    return {"status": "accepted"}


@internal_router.get("/logs")
def get_internal_logs(
    level: Optional[str] = Query(None, description="Фильтр по уровню: INFO, WARNING, ERROR"),
    limit: int = Query(100, ge=1, le=500),
):
    """Чтение последних записей лога stats-service для администратора"""
    logs_dir = Path("logs")
    if not logs_dir.exists():
        return {"service": "stats-service", "entries": []}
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
            entries.append({"service": "stats-service", "timestamp": ts, "level": lvl, "message": msg})
            if len(entries) >= safe_limit:
                return {"service": "stats-service", "entries": entries}
    return {"service": "stats-service", "entries": entries}
