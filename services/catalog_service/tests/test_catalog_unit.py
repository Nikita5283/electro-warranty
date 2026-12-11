import importlib
import os
import sys
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import MagicMock

from fastapi import HTTPException
from pydantic import ValidationError


def _load_catalog_service_modules():
    """Изолированно загружает модули catalog_service без загрязнения sys.modules других сервисов."""
    service_dir = str(Path(__file__).resolve().parent.parent)
    module_names = ["database", "models", "schemas", "patterns", "routers"]
    saved_modules = {name: sys.modules.pop(name, None) for name in module_names}
    prev_sys_path = list(sys.path)
    prev_db_url = os.environ.get("CATALOG_DB_URL")
    os.environ["CATALOG_DB_URL"] = "sqlite:///:memory:"
    sys.path.insert(0, service_dir)
    try:
        loaded = {}
        for name in module_names:
            loaded[name] = importlib.import_module(name)
        return loaded
    finally:
        sys.path[:] = prev_sys_path
        if prev_db_url is None:
            os.environ.pop("CATALOG_DB_URL", None)
        else:
            os.environ["CATALOG_DB_URL"] = prev_db_url
        for name in module_names:
            sys.modules.pop(name, None)
            if saved_modules[name] is not None:
                sys.modules[name] = saved_modules[name]


_MODS = _load_catalog_service_modules()
cat_models = _MODS["models"]
cat_schemas = _MODS["schemas"]
cat_patterns = _MODS["patterns"]
cat_routers = _MODS["routers"]


class TestWarrantyAndSerialFactory(unittest.TestCase):
    """Тесты Strategy, Factory и ensure_utc в catalog_service."""

    def test_ensure_utc_attaches_utc_to_naive_datetime(self):
        """Даём naive datetime 2026-06-01 12:00, вызываем ensure_utc, ждём tzinfo=timezone.utc."""
        # Arrange
        naive = datetime(2026, 6, 1, 12, 0, 0)

        # Act
        aware = cat_patterns.ensure_utc(naive)

        # Assert
        self.assertEqual(aware.tzinfo, timezone.utc)

    def test_warranty_calculator_zero_and_positive_months(self):
        """Старт 2026-01-01 UTC: срок 0 мес даёт ту же дату, 12 мес — конец ровно через 365 дней."""
        # Arrange
        calc = cat_patterns.StandardCalendarWarrantyCalculator()
        start = datetime(2026, 1, 1, 0, 0, tzinfo=timezone.utc)

        # Act
        end_zero = calc.calculate_warranty_end(start, 0)
        end_year = calc.calculate_warranty_end(start, 12)

        # Assert
        self.assertEqual(end_zero, start)
        self.assertEqual((end_year - start).days, 365)

    def test_serial_factory_known_and_unknown_category(self):
        """Генерируем серийники для «Смартфоны», «Прочее» и пустой: ждём префиксы SN-PHN- и SN-DEV-."""
        # Act
        phone_sn = cat_patterns.SerialNumberFactory.generate("Смартфоны")
        unknown_sn = cat_patterns.SerialNumberFactory.generate("Прочее")
        empty_sn = cat_patterns.SerialNumberFactory.generate("")

        # Assert
        self.assertTrue(phone_sn.startswith("SN-PHN-"))
        self.assertTrue(unknown_sn.startswith("SN-DEV-"))
        self.assertTrue(empty_sn.startswith("SN-DEV-"))

    def test_product_create_schema_boundary_values(self):
        """Собираем ProductCreateSchema с price=0 и warranty_months=121, ждём ValidationError в обоих."""
        # Act & Assert: граничные значения 0 и 121 отклоняются
        with self.assertRaises(ValidationError):
            cat_schemas.ProductCreateSchema(name="A", category="B", price=0, warranty_months=12)
        with self.assertRaises(ValidationError):
            cat_schemas.ProductCreateSchema(name="A", category="B", price=100, warranty_months=121)


class TestCatalogFacadeUnit(unittest.TestCase):
    """Тесты CatalogServiceFacade и роутера с моком БД."""

    def test_get_product_inactive_raises_404(self):
        """Мок БД MagicMock возвращает неактивный ProductModel P1, facade.get_product ждёт 404."""
        # Arrange
        mock_db = MagicMock()
        mock_db.get.return_value = cat_models.ProductModel(
            id="P1", name="Товар", category="Кат", price=100.0, warranty_months=12, is_active=False
        )
        facade = cat_patterns.CatalogServiceFacade(mock_db)

        # Act & Assert
        with self.assertRaises(HTTPException) as ctx:
            facade.get_product("P1")
        self.assertEqual(ctx.exception.status_code, 404)

    def test_create_product_duplicate_raises_409(self):
        """Мок БД уже имеет PROD0001, facade.create_product с тем же id ждёт 409 и без вызова commit."""
        # Arrange
        mock_db = MagicMock()
        mock_db.get.return_value = cat_models.ProductModel(
            id="PROD0001", name="Existing", category="Cat", price=100.0, warranty_months=12, is_active=True
        )
        facade = cat_patterns.CatalogServiceFacade(mock_db)
        payload = cat_schemas.ProductCreateSchema(
            id="PROD0001", name="New", category="Cat", price=200.0, warranty_months=12
        )

        # Act & Assert
        with self.assertRaises(HTTPException) as ctx:
            facade.create_product(payload, user_id="ADM00001")
        self.assertEqual(ctx.exception.status_code, 409)
        mock_db.commit.assert_not_called()

    def test_delete_product_marks_inactive_and_writes_audit_log(self):
        """Мок БД с активным PROD0010: delete_product ставит is_active=False, пишет аудит DELETE, commit."""
        # Arrange
        prod = cat_models.ProductModel(
            id="PROD0010", name="Лампа", category="Дом", price=990.0, warranty_months=12, is_active=True
        )
        mock_db = MagicMock()
        mock_db.get.return_value = prod
        facade = cat_patterns.CatalogServiceFacade(mock_db)

        # Act
        deleted = facade.delete_product("PROD0010", user_id="ADM00001")

        # Assert
        self.assertFalse(deleted.is_active)
        mock_db.add.assert_called_once()
        audit_entry = mock_db.add.call_args.args[0]
        self.assertEqual(audit_entry.action, "DELETE")
        self.assertEqual(audit_entry.changed_by, "ADM00001")
        mock_db.commit.assert_called_once()

    def test_get_purchase_handles_naive_warranty_until_from_sqlite(self):
        """Мок БД scalar возвращает покупку с naive warranty_until (+30 дней): get_purchase даёт is_warranty_valid=True."""
        # Arrange: naive datetime (как возвращает SQLite) не должен вызывать TypeError
        naive_future = datetime.now(timezone.utc).replace(tzinfo=None) + timedelta(days=30)
        purchase = cat_models.PurchaseModel(
            id="PUR00001",
            product_id="PROD0001",
            client_id="USER0001",
            serial_number="SN-PHN-111111A",
            purchase_date=datetime.now(timezone.utc).replace(tzinfo=None),
            warranty_until=naive_future,
        )
        purchase.product = cat_models.ProductModel(
            id="PROD0001", name="Телефон", category="Смартфоны", price=1000.0, warranty_months=12, is_active=True
        )
        mock_db = MagicMock()
        mock_db.scalar.return_value = purchase
        facade = cat_patterns.CatalogServiceFacade(mock_db)

        # Act
        out = facade.get_purchase("PUR00001")

        # Assert
        self.assertTrue(out.is_warranty_valid)

    def test_router_get_purchase_by_id_forbids_other_client_with_403(self):
        """Мок БД scalar: покупка USER0001, роутер get_purchase_by_id для USER9999 CLIENT ждёт 403."""
        # Arrange
        naive_future = datetime.now(timezone.utc).replace(tzinfo=None) + timedelta(days=30)
        purchase = cat_models.PurchaseModel(
            id="PUR00001",
            product_id="PROD0001",
            client_id="USER0001",
            serial_number="SN-PHN-111111A",
            purchase_date=datetime.now(timezone.utc).replace(tzinfo=None),
            warranty_until=naive_future,
        )
        purchase.product = None
        mock_db = MagicMock()
        mock_db.scalar.return_value = purchase

        # Act & Assert
        with self.assertRaises(HTTPException) as ctx:
            cat_routers.get_purchase_by_id(
                id="PUR00001",
                x_user_id="USER9999",
                x_user_role="CLIENT",
                db=mock_db,
            )
        self.assertEqual(ctx.exception.status_code, 403)


if __name__ == "__main__":
    unittest.main()
