import importlib
import os
import sys
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import MagicMock

import httpx


def _load_stats_service_modules():
    """Изолированно загружает модули stats_service без загрязнения sys.modules других сервисов."""
    service_dir = str(Path(__file__).resolve().parent.parent)
    module_names = ["database", "models", "schemas", "clients", "patterns", "routers"]
    saved_modules = {name: sys.modules.pop(name, None) for name in module_names}
    prev_sys_path = list(sys.path)
    prev_db_url = os.environ.get("REQUESTS_DB_URL")
    os.environ["REQUESTS_DB_URL"] = "sqlite:///:memory:"
    sys.path.insert(0, service_dir)
    try:
        loaded = {}
        for name in module_names:
            loaded[name] = importlib.import_module(name)
        return loaded
    finally:
        sys.path[:] = prev_sys_path
        if prev_db_url is None:
            os.environ.pop("REQUESTS_DB_URL", None)
        else:
            os.environ["REQUESTS_DB_URL"] = prev_db_url
        for name in module_names:
            sys.modules.pop(name, None)
            if saved_modules[name] is not None:
                sys.modules[name] = saved_modules[name]


_MODS = _load_stats_service_modules()
st_models = _MODS["models"]
st_schemas = _MODS["schemas"]
st_clients = _MODS["clients"]
st_patterns = _MODS["patterns"]
st_routers = _MODS["routers"]


class TestParseDate(unittest.TestCase):
    """Тесты функции разбора дат parse_date (положительные, пустота, исключения)."""

    def test_parse_date_valid_yyyy_mm_dd_attaches_utc(self):
        """Парсим '2026-05-10', проверяем дату 2026-05-10 00:00 с tzinfo UTC."""
        # Act
        dt = st_patterns.parse_date("2026-05-10")

        # Assert
        self.assertEqual(dt, datetime(2026, 5, 10, 0, 0, tzinfo=timezone.utc))

    def test_parse_date_valid_iso_with_offset_preserves_tzinfo(self):
        """Парсим ISO со сдвигом +03:00, проверяем час 14 и utcoffset 3 часа."""
        # Act
        dt = st_patterns.parse_date("2026-05-10T14:30:00+03:00")

        # Assert
        self.assertEqual(dt.hour, 14)
        self.assertEqual(dt.utcoffset(), timedelta(hours=3))

    def test_parse_date_none_and_empty_string_return_default(self):
        """Парсим None — ждём None; пустую строку с default — тот же fallback."""
        # Arrange
        fallback = datetime(2026, 1, 1, tzinfo=timezone.utc)

        # Act & Assert
        self.assertIsNone(st_patterns.parse_date(None))
        self.assertEqual(st_patterns.parse_date("", default=fallback), fallback)

    def test_parse_date_invalid_string_handles_exception_and_returns_default(self):
        """Парсим битую строку с default, проверяем fallback вместо исключения."""
        # Arrange
        fallback = datetime(2026, 1, 1, tzinfo=timezone.utc)

        # Act
        dt = st_patterns.parse_date("not-a-valid-date", default=fallback)

        # Assert
        self.assertEqual(dt, fallback)


class TestExternalServiceAdapter(unittest.TestCase):
    """Тесты паттерна Adapter + Caching в stats_service с моком httpx.Client."""

    def setUp(self):
        """Сбрасываем синглтон StatsConfigSingleton._instance перед каждым тестом."""
        st_clients.StatsConfigSingleton._instance = None

    def tearDown(self):
        """Сбрасываем синглтон StatsConfigSingleton._instance после каждого теста."""
        st_clients.StatsConfigSingleton._instance = None

    def test_get_employee_name_empty_id_returns_unassigned_without_http(self):
        """Мокаем httpx.Client, зовём с None и '' — ждём 'Не назначен', HTTP не вызывается."""
        # Arrange
        mock_http = MagicMock(spec=httpx.Client)
        adapter = st_clients.ExternalServiceAdapter(http_client=mock_http)

        # Act
        name_none = adapter.get_employee_name(None)
        name_empty = adapter.get_employee_name("")

        # Assert
        self.assertEqual(name_none, "Не назначен")
        self.assertEqual(name_empty, "Не назначен")
        mock_http.get.assert_not_called()

    def test_get_employee_name_200_uses_cache_on_second_call(self):
        """Мокаем HTTP 200 с ФИО, зовём дважды EMP00001 — имя из кеша, get вызван 1 раз."""
        # Arrange
        mock_http = MagicMock(spec=httpx.Client)
        mock_http.get.return_value = httpx.Response(
            200,
            json={"full_name": "Петров Пётр Сергеевич"},
            request=httpx.Request("GET", "http://127.0.0.1:8001/internal/users/EMP00001"),
        )
        adapter = st_clients.ExternalServiceAdapter(http_client=mock_http)

        # Act
        first = adapter.get_employee_name("EMP00001")
        second = adapter.get_employee_name("EMP00001")

        # Assert
        self.assertEqual(first, "Петров Пётр Сергеевич")
        self.assertEqual(second, "Петров Пётр Сергеевич")
        mock_http.get.assert_called_once()

    def test_get_employee_name_network_error_returns_fallback(self):
        """Мокаем ConnectError httpx, зовём EMP00001 — ждём fallback 'Петров Пётр Петрович'."""
        # Arrange
        mock_http = MagicMock(spec=httpx.Client)
        mock_http.get.side_effect = httpx.ConnectError("users-service down")
        adapter = st_clients.ExternalServiceAdapter(http_client=mock_http)

        # Act
        name = adapter.get_employee_name("EMP00001")

        # Assert
        self.assertEqual(name, "Петров Пётр Петрович")

    def test_get_employee_name_unknown_id_on_404_returns_id(self):
        """Мокаем HTTP 404 для EMP99999, проверяем, что возвращается сам id."""
        # Arrange
        mock_http = MagicMock(spec=httpx.Client)
        mock_http.get.return_value = httpx.Response(
            404,
            request=httpx.Request("GET", "http://127.0.0.1:8001/internal/users/EMP99999"),
        )
        adapter = st_clients.ExternalServiceAdapter(http_client=mock_http)

        # Act
        name = adapter.get_employee_name("EMP99999")

        # Assert
        self.assertEqual(name, "EMP99999")

    def test_get_product_info_empty_id_returns_unknown_without_http(self):
        """Мокаем httpx.Client, зовём с None — ждём 'Неизвестный товар', HTTP не вызывается."""
        # Arrange
        mock_http = MagicMock(spec=httpx.Client)
        adapter = st_clients.ExternalServiceAdapter(http_client=mock_http)

        # Act
        info = adapter.get_product_info(None)

        # Assert
        self.assertEqual(info, {"name": "Неизвестный товар", "category": "Без категории"})
        mock_http.get.assert_not_called()

    def test_get_product_info_200_caches_result(self):
        """Мокаем HTTP 200 товара PROD0002, зовём дважды — результат из кеша, get 1 раз."""
        # Arrange
        mock_http = MagicMock(spec=httpx.Client)
        mock_http.get.return_value = httpx.Response(
            200,
            json={"name": "Ноутбук Pro", "category": "Ноутбуки"},
            request=httpx.Request("GET", "http://127.0.0.1:8002/internal/products/PROD0002"),
        )
        adapter = st_clients.ExternalServiceAdapter(http_client=mock_http)

        # Act
        first = adapter.get_product_info("PROD0002")
        second = adapter.get_product_info("PROD0002")

        # Assert
        self.assertEqual(first, {"name": "Ноутбук Pro", "category": "Ноутбуки"})
        self.assertEqual(second, first)
        mock_http.get.assert_called_once()

    def test_get_product_info_timeout_returns_unknown_fallback(self):
        """Мокаем ReadTimeout httpx для PROD7777 — ждём fallback с категорией 'Электротовары'."""
        # Arrange
        mock_http = MagicMock(spec=httpx.Client)
        mock_http.get.side_effect = httpx.ReadTimeout("timeout")
        adapter = st_clients.ExternalServiceAdapter(http_client=mock_http)

        # Act
        info = adapter.get_product_info("PROD7777")

        # Assert
        self.assertEqual(info, {"name": "PROD7777", "category": "Электротовары"})


class TestReportFormatters(unittest.TestCase):
    """Тесты паттерна Strategy (JsonReportFormatter, CsvReportFormatter) и BOM-экспорта."""

    def test_json_formatter_returns_data_unchanged(self):
        """Форматируем пустой DTO через JsonReportFormatter, проверяем тот же объект (is)."""
        # Arrange
        dto = st_schemas.StatsProductsOut(total_claims=0, products=[])
        formatter = st_patterns.JsonReportFormatter()

        # Act
        result = formatter.format_products(dto)

        # Assert
        self.assertIs(result, dto)

    def test_csv_format_requests_empty_list_contains_only_header(self):
        """Форматируем пустой список заявок в CSV, проверяем только строку заголовка."""
        # Arrange
        dto = st_schemas.StatsRequestsOut(
            total_requests=0, by_status={}, avg_duration_days=0.0, avg_duration_hours=0.0, requests=[]
        )

        # Act
        csv_text = st_patterns.CsvReportFormatter().format_requests(dto)

        # Assert
        lines = csv_text.strip().splitlines()
        self.assertEqual(len(lines), 1)
        self.assertEqual(lines[0], "№ заявки;Дата создания;Товар;Сотрудник;Статус;Дата закрытия")

    def test_csv_format_requests_marks_open_request_as_in_progress(self):
        """Форматируем открытую заявку REQ00001 в CSV, проверяем строку с 'В работе'."""
        # Arrange
        now = datetime(2026, 6, 1, 10, 0, 0, tzinfo=timezone.utc)
        dto = st_schemas.StatsRequestsOut(
            total_requests=1,
            by_status={"принят": 1},
            avg_duration_days=0.0,
            avg_duration_hours=0.0,
            requests=[
                st_schemas.RequestStatItem(
                    id="REQ00001",
                    created_at=now,
                    closed_at=None,
                    status="принят",
                    product_name="Смартфон",
                    employee_name="Петров П.П.",
                )
            ],
        )

        # Act
        csv_text = st_patterns.CsvReportFormatter().format_requests(dto)

        # Assert
        lines = csv_text.strip().splitlines()
        self.assertEqual(lines[1], "REQ00001;2026-06-01 10:00:00;Смартфон;Петров П.П.;принят;В работе")

    def test_csv_format_employees_formats_avg_days_to_two_decimals(self):
        """Форматируем сотрудника с avg 1.5 в CSV, проверяем '1.50' во второй строке."""
        # Arrange
        dto = st_schemas.StatsEmployeesOut(
            total_employees=1,
            employees=[
                st_schemas.EmployeeStatItem(
                    employee_id="EMP00001",
                    full_name="Петров Пётр",
                    completed_count=2,
                    in_progress_count=1,
                    avg_time_days=1.5,
                    avg_time_hours=36.0,
                )
            ],
        )

        # Act
        csv_text = st_patterns.CsvReportFormatter().format_employees(dto)

        # Assert
        lines = csv_text.strip().splitlines()
        self.assertEqual(lines[1], "Петров Пётр;2;1.50")

    def test_csv_format_products_empty_contains_only_header(self):
        """Форматируем пустой список товаров в CSV, проверяем только заголовок."""
        # Arrange
        dto = st_schemas.StatsProductsOut(total_claims=0, products=[])

        # Act
        csv_text = st_patterns.CsvReportFormatter().format_products(dto)

        # Assert
        self.assertEqual(csv_text.strip(), "Товар;Категория;Количество заявок")

    def test_create_csv_response_adds_utf8_bom_and_attachment_header(self):
        """Вызываем create_csv_response, проверяем BOM, text/csv и Content-Disposition."""
        # Act
        response = st_routers.create_csv_response("a;b\r\n", "report.csv")

        # Assert
        self.assertTrue(response.body.startswith(b"\xef\xbb\xbf"))
        self.assertIn("text/csv", response.media_type)
        self.assertEqual(response.headers["Content-Disposition"], 'attachment; filename="report.csv"')


class TestStatsServiceFacade(unittest.TestCase):
    """Тесты паттерна Facade в stats_service с изоляцией от БД и HTTP."""

    def _make_facade(self, requests_list):
        """Мокаем БД и adapter (имя/товар по id), собираем Facade, возвращаем тройку."""
        mock_db = MagicMock()
        mock_db.scalars.return_value.all.return_value = requests_list
        mock_adapter = MagicMock()
        mock_adapter.get_employee_name.side_effect = lambda eid: f"Сотрудник {eid}"
        mock_adapter.get_product_info.side_effect = lambda pid: {
            "name": f"Товар {pid}",
            "category": "Категория",
        }
        return st_patterns.StatsServiceFacade(mock_db, adapter=mock_adapter), mock_db, mock_adapter

    def test_calculate_requests_stats_empty_db_returns_zeros(self):
        """Мокаем пустую БД, вызываем calculate_requests_stats — ждём нули и пустой список."""
        # Arrange
        facade, _, _ = self._make_facade([])

        # Act
        stats = facade.calculate_requests_stats()

        # Assert
        self.assertEqual(stats.total_requests, 0)
        self.assertEqual(stats.by_status, {})
        self.assertEqual(stats.avg_duration_days, 0.0)
        self.assertEqual(stats.avg_duration_hours, 0.0)
        self.assertEqual(stats.requests, [])

    def test_calculate_requests_stats_clamps_negative_duration_and_averages_closed_only(self):
        """Фейк БД: закрытая 24ч, инвертированная -5ч, открытая — проверяем среднее 12ч, 0.5 дн."""
        # Arrange
        t0 = datetime(2026, 5, 10, 12, 0, tzinfo=timezone.utc)
        req_closed = st_models.ServiceRequestModel(
            id="REQ00001",
            purchase_id="PUR1",
            client_id="U1",
            product_id="PROD0001",
            employee_id="EMP00001",
            problem_description="desc",
            status="товар выдан покупателю",
            created_at=t0,
            closed_at=t0 + timedelta(hours=24),
        )
        req_inverted_dates = st_models.ServiceRequestModel(
            id="REQ00002",
            purchase_id="PUR2",
            client_id="U1",
            product_id="PROD0001",
            employee_id="EMP00001",
            problem_description="desc",
            status="товар выдан покупателю",
            created_at=t0,
            closed_at=t0 - timedelta(hours=5),
        )
        req_open = st_models.ServiceRequestModel(
            id="REQ00003",
            purchase_id="PUR3",
            client_id="U1",
            product_id="PROD0002",
            employee_id=None,
            problem_description="desc",
            status="принят",
            created_at=t0,
            closed_at=None,
        )
        facade, _, _ = self._make_facade([req_closed, req_inverted_dates, req_open])

        # Act
        stats = facade.calculate_requests_stats()

        # Assert: среднее по двум закрытым (24ч и 0ч) = 12ч = 0.5 дн.
        self.assertEqual(stats.total_requests, 3)
        self.assertEqual(stats.by_status, {"товар выдан покупателю": 2, "принят": 1})
        self.assertEqual(stats.avg_duration_hours, 12.0)
        self.assertEqual(stats.avg_duration_days, 0.5)
        self.assertEqual(stats.requests[1].duration_hours, 0.0)
        self.assertIsNone(stats.requests[2].duration_hours)

    def test_calculate_employees_stats_empty_db_returns_empty(self):
        """Мокаем пустую БД, вызываем calculate_employees_stats — ждём 0 сотрудников и []."""
        # Arrange
        facade, _, _ = self._make_facade([])

        # Act
        stats = facade.calculate_employees_stats()

        # Assert
        self.assertEqual(stats.total_employees, 0)
        self.assertEqual(stats.employees, [])

    def test_calculate_employees_stats_groups_unassigned_and_counts_statuses(self):
        """Мокаем 3 заявки EMP00001 и None, проверяем группы, счётчики и UNASSIGNED."""
        # Arrange
        t0 = datetime(2026, 5, 1, 0, 0, tzinfo=timezone.utc)
        req_done = st_models.ServiceRequestModel(
            id="R1",
            purchase_id="P1",
            client_id="U1",
            product_id="PR1",
            employee_id="EMP00001",
            problem_description="d",
            status="товар выдан покупателю",
            created_at=t0,
            closed_at=t0 + timedelta(days=2),
        )
        req_active = st_models.ServiceRequestModel(
            id="R2",
            purchase_id="P2",
            client_id="U1",
            product_id="PR1",
            employee_id="EMP00001",
            problem_description="d",
            status="товар на обслуживании",
            created_at=t0,
            closed_at=None,
        )
        req_queue = st_models.ServiceRequestModel(
            id="R3",
            purchase_id="P3",
            client_id="U1",
            product_id="PR1",
            employee_id=None,
            problem_description="d",
            status="принят",
            created_at=t0,
            closed_at=None,
        )
        facade, _, mock_adapter = self._make_facade([req_done, req_active, req_queue])

        # Act
        stats = facade.calculate_employees_stats()

        # Assert
        self.assertEqual(stats.total_employees, 2)
        emp_map = {item.employee_id: item for item in stats.employees}
        self.assertEqual(emp_map["EMP00001"].completed_count, 1)
        self.assertEqual(emp_map["EMP00001"].in_progress_count, 1)
        self.assertEqual(emp_map["EMP00001"].avg_time_days, 2.0)
        self.assertEqual(emp_map["UNASSIGNED"].full_name, "Не назначен (в очереди)")
        self.assertEqual(emp_map["UNASSIGNED"].in_progress_count, 1)
        mock_adapter.get_employee_name.assert_called_once_with("EMP00001")

    def test_calculate_products_stats_sorts_descending_and_handles_null_product_id(self):
        """Мокаем 4 заявки с null product_id, проверяем сортировку по убыванию и UNKNOWN."""
        # Arrange
        t0 = datetime(2026, 5, 1, 0, 0, tzinfo=timezone.utc)
        requests = [
            st_models.ServiceRequestModel(
                id="R1", purchase_id="P1", client_id="U1", product_id="PROD0002",
                problem_description="d", status="принят", created_at=t0,
            ),
            st_models.ServiceRequestModel(
                id="R2", purchase_id="P2", client_id="U1", product_id="PROD0001",
                problem_description="d", status="принят", created_at=t0,
            ),
            st_models.ServiceRequestModel(
                id="R3", purchase_id="P3", client_id="U1", product_id="PROD0001",
                problem_description="d", status="принят", created_at=t0,
            ),
            st_models.ServiceRequestModel(
                id="R4", purchase_id="P4", client_id="U1", product_id=None,
                problem_description="d", status="принят", created_at=t0,
            ),
        ]
        facade, _, _ = self._make_facade(requests)

        # Act
        stats = facade.calculate_products_stats()

        # Assert
        self.assertEqual(stats.total_claims, 4)
        self.assertEqual(stats.products[0].product_id, "PROD0001")
        self.assertEqual(stats.products[0].requests_count, 2)
        self.assertEqual({p.product_id for p in stats.products}, {"PROD0001", "PROD0002", "UNKNOWN"})

    def test_get_filtered_requests_short_to_date_extends_to_end_of_day(self):
        """Мокаем БД, зовём _get_filtered_requests, проверяем границы дня 00:00 и 23:59:59."""
        # Arrange
        facade, mock_db, _ = self._make_facade([])

        # Act
        facade._get_filtered_requests("2026-05-01", "2026-05-10")

        # Assert
        stmt = mock_db.scalars.call_args.args[0]
        params = list(stmt.compile().params.values())
        self.assertIn(datetime(2026, 5, 1, 0, 0, tzinfo=timezone.utc), params)
        self.assertIn(datetime(2026, 5, 10, 23, 59, 59, tzinfo=timezone.utc), params)

    def test_calculate_requests_stats_handles_mixed_naive_and_aware_dates(self):
        """Мокаем заявку naive→aware на 4 часа, проверяем avg_duration_hours == 4.0."""
        # Arrange
        naive_created = datetime(2026, 5, 10, 10, 0, 0)
        aware_closed = datetime(2026, 5, 10, 14, 0, 0, tzinfo=timezone.utc)
        req = st_models.ServiceRequestModel(
            id="REQ00099",
            purchase_id="PUR1",
            client_id="U1",
            product_id="PROD0001",
            employee_id="EMP00001",
            problem_description="desc",
            status="товар выдан покупателю",
            created_at=naive_created,
            closed_at=aware_closed,
        )
        facade, _, _ = self._make_facade([req])

        # Act
        stats = facade.calculate_requests_stats()

        # Assert
        self.assertEqual(stats.avg_duration_hours, 4.0)

    def test_internal_notify_endpoints_return_accepted(self):
        """Вызываем notify_request_closed и notify_event, проверяем status 'accepted' у обоих."""
        # Act & Assert
        self.assertEqual(st_routers.notify_request_closed("REQ1")["status"], "accepted")
        self.assertEqual(st_routers.notify_event({"request_id": "REQ1"})["status"], "accepted")

    def test_sync_serviced_cells_skips_when_locker_url_not_configured(self):
        """Мокаем adapter без locker_url, зовём sync — ждём 0, БД и ячейки не трогаем."""
        # Arrange
        facade, mock_db, mock_adapter = self._make_facade([])
        mock_adapter.config = MagicMock(locker_service_url="")

        # Act
        synced = facade.sync_serviced_cells_with_locker()

        # Assert
        self.assertEqual(synced, 0)
        mock_db.scalars.assert_not_called()
        mock_adapter.occupy_locker_cell.assert_not_called()

    def test_sync_serviced_cells_occupies_cells_for_serviced_requests(self):
        """Мокаем adapter с locker_url и заявку 'товар обслужен', проверяем sync=1, ячейку A-102."""
        # Arrange
        req = st_models.ServiceRequestModel(
            id="REQ00003",
            purchase_id="PUR00001",
            client_id="USER0001",
            product_id="PROD0001",
            employee_id="EMP00001",
            problem_description="desc",
            status="товар обслужен",
            cell_code="A-102",
        )
        facade, _, mock_adapter = self._make_facade([req])
        mock_adapter.config = MagicMock(locker_service_url="http://127.0.0.1:8004")
        mock_adapter.occupy_locker_cell.return_value = True

        # Act
        synced = facade.sync_serviced_cells_with_locker()

        # Assert
        self.assertEqual(synced, 1)
        mock_adapter.occupy_locker_cell.assert_called_once_with("A-102", "REQ00003")


if __name__ == "__main__":
    unittest.main()
