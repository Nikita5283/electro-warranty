import base64
import uuid
from pathlib import Path
from typing import List, Optional
from fastapi import APIRouter, Depends, Header, Query, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from database import get_db
from patterns import CatalogServiceFacade
from schemas import (
    ProductOut,
    ProductCreateSchema,
    ProductUpdateSchema,
    ProductImageUploadSchema,
    PurchaseOut,
    PurchaseCreateSchema,
    InternalPurchaseOut,
    InternalProductOut,
    AuditLogOut,
)

UPLOADS_DIR = Path(__file__).resolve().parent / "uploads"
UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
ALLOWED_IMAGE_MIMES = {
    "image/jpeg": ".jpg",
    "image/jpg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/gif": ".gif",
}
MAX_IMAGE_BYTES = 5 * 1024 * 1024

products_router = APIRouter(prefix="/api/v1/products", tags=["Products"])
purchases_router = APIRouter(prefix="/api/v1/purchases", tags=["Purchases"])
audit_router = APIRouter(prefix="/api/v1/audit", tags=["Audit"])
internal_router = APIRouter(prefix="/internal", tags=["Internal"])


def _read_service_logs(service_name: str, logs_dir: Path, level: Optional[str], limit: int) -> List[dict]:
    if not logs_dir.exists():
        return []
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
            entries.append({"service": service_name, "timestamp": ts, "level": lvl, "message": msg})
            if len(entries) >= safe_limit:
                return entries
    return entries


# Каталог товаров (/api/v1/products)

@products_router.get("", response_model=List[ProductOut])
def get_products(
    category: Optional[str] = Query(None, description="Фильтр по категории"),
    search: Optional[str] = Query(None, description="Поиск по наименованию"),
    include_inactive: bool = Query(False, description="Показывать архивные/удалённые товары"),
    db: Session = Depends(get_db),
):
    """Каталог товаров магазина электротоваров с возможностью поиска и фильтрации"""
    facade = CatalogServiceFacade(db)
    return facade.list_products(category=category, search=search, include_inactive=include_inactive)


@products_router.post("/upload-image", status_code=201)
def upload_product_image(payload: ProductImageUploadSchema):
    """Загрузка изображения товара администратором (data URL в JSON)"""
    raw = payload.data_url.strip()
    if "," not in raw or not raw.startswith("data:"):
        raise HTTPException(status_code=422, detail="Некорректный формат изображения (ожидается data URL)")
    header, b64_data = raw.split(",", 1)
    mime = header[5:].split(";", 1)[0].strip().lower()
    ext = ALLOWED_IMAGE_MIMES.get(mime)
    if not ext:
        raise HTTPException(status_code=422, detail="Поддерживаются только изображения JPG, PNG, WebP или GIF")
    try:
        content = base64.b64decode(b64_data, validate=True)
    except Exception:
        raise HTTPException(status_code=422, detail="Не удалось декодировать файл изображения")
    if not content or len(content) > MAX_IMAGE_BYTES:
        raise HTTPException(status_code=422, detail="Размер изображения не должен превышать 5 МБ")

    filename = f"{uuid.uuid4().hex[:12]}{ext}"
    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    (UPLOADS_DIR / filename).write_bytes(content)
    return {"image_url": f"/api/v1/products/images/{filename}"}


@products_router.get("/images/{filename}")
def get_product_image(filename: str):
    """Выдача загруженного изображения товара"""
    safe_name = Path(filename).name
    if safe_name != filename or ".." in filename:
        raise HTTPException(status_code=400, detail="Некорректное имя файла")
    file_path = UPLOADS_DIR / safe_name
    if not file_path.is_file():
        raise HTTPException(status_code=404, detail="Изображение не найдено")
    return FileResponse(file_path)


@products_router.get("/{id}", response_model=ProductOut)
def get_product_by_id(id: str, db: Session = Depends(get_db)):
    """Получение детальной информации о товаре по идентификатору"""
    facade = CatalogServiceFacade(db)
    return facade.get_product(id)


@products_router.post("", response_model=ProductOut, status_code=201)
def create_product(
    payload: ProductCreateSchema,
    x_user_id: Optional[str] = Header(None, alias="X-User-Id"),
    db: Session = Depends(get_db),
):
    """Добавление нового товара в каталог (Администратор)"""
    facade = CatalogServiceFacade(db)
    return facade.create_product(payload, user_id=x_user_id)


@products_router.put("/{id}", response_model=ProductOut)
def update_product(
    id: str,
    payload: ProductUpdateSchema,
    x_user_id: Optional[str] = Header(None, alias="X-User-Id"),
    db: Session = Depends(get_db),
):
    """Обновление атрибутов товара в каталоге (Администратор)"""
    facade = CatalogServiceFacade(db)
    return facade.update_product(id, payload, user_id=x_user_id)


@products_router.delete("/{id}", response_model=ProductOut)
def delete_product(
    id: str,
    x_user_id: Optional[str] = Header(None, alias="X-User-Id"),
    db: Session = Depends(get_db),
):
    """Деактивация (удаление из активного каталога) товара (Администратор)"""
    facade = CatalogServiceFacade(db)
    return facade.delete_product(id, user_id=x_user_id)


# Протокол аудита (/api/v1/audit/catalog)

@audit_router.get("/catalog", response_model=List[AuditLogOut])
def get_catalog_audit(
    limit: int = Query(100, ge=1, le=500, description="Максимум записей"),
    db: Session = Depends(get_db),
):
    """Протокол изменений справочника товаров для администратора"""
    return CatalogServiceFacade(db).list_audit_logs(limit=limit)


# Покупки клиентов (/api/v1/purchases)

@purchases_router.post("", response_model=PurchaseOut, status_code=201)
def buy_product(
    payload: PurchaseCreateSchema,
    x_user_id: Optional[str] = Header(None, alias="X-User-Id"),
    client_id: Optional[str] = Query(None, description="ID клиента (если не передан в заголовке)"),
    db: Session = Depends(get_db),
):
    """Оформление покупки товара клиентом с фиксацией гарантийного срока"""
    resolved_client_id = x_user_id or client_id
    if not resolved_client_id:
        raise HTTPException(status_code=400, detail="Не указан идентификатор клиента (требуется X-User-Id)")

    facade = CatalogServiceFacade(db)
    purchase = facade.create_purchase(
        client_id=resolved_client_id,
        product_id=payload.product_id,
        serial_number=payload.serial_number,
    )
    return facade.get_purchase(purchase.id)


@purchases_router.get("", response_model=List[PurchaseOut])
def get_purchases(
    x_user_id: Optional[str] = Header(None, alias="X-User-Id"),
    client_id: Optional[str] = Query(None, description="ID клиента для фильтрации"),
    db: Session = Depends(get_db),
):
    """Список покупок клиента с отображением статуса гарантии"""
    resolved_client_id = client_id or x_user_id
    if not resolved_client_id:
        raise HTTPException(status_code=400, detail="Не указан идентификатор клиента (требуется X-User-Id или client_id)")

    facade = CatalogServiceFacade(db)
    return facade.list_client_purchases(resolved_client_id)


@purchases_router.get("/{id}", response_model=PurchaseOut)
def get_purchase_by_id(
    id: str,
    x_user_id: Optional[str] = Header(None, alias="X-User-Id"),
    x_user_role: Optional[str] = Header(None, alias="X-User-Role"),
    db: Session = Depends(get_db),
):
    """Карточка покупки с полной информацией о товаре и гарантии"""
    facade = CatalogServiceFacade(db)
    purchase = facade.get_purchase(id)
    if x_user_role == "CLIENT" and x_user_id and purchase.client_id != x_user_id:
        raise HTTPException(status_code=403, detail="Нет доступа к чужой покупке")
    return purchase


# Межсервисные интерфейсы (/internal)

@internal_router.get("/purchases/{id}", response_model=InternalPurchaseOut)
def get_internal_purchase(id: str, db: Session = Depends(get_db)):
    """Межсервисный запрос данных покупки для request-service (проверка гарантии при создании заявки)"""
    facade = CatalogServiceFacade(db)
    return facade.get_internal_purchase(id)


@internal_router.get("/products/{id}", response_model=InternalProductOut)
def get_internal_product(id: str, db: Session = Depends(get_db)):
    """Межсервисный запрос наименования товара для stats-service (отчёты по обращениям)"""
    facade = CatalogServiceFacade(db)
    return facade.get_internal_product(id)


@internal_router.get("/logs")
def get_internal_logs(
    level: Optional[str] = Query(None, description="Фильтр по уровню: INFO, WARNING, ERROR"),
    limit: int = Query(100, ge=1, le=500),
):
    """Чтение последних записей лога catalog-service для администратора"""
    return {"service": "catalog-service", "entries": _read_service_logs("catalog-service", Path("logs"), level, limit)}
