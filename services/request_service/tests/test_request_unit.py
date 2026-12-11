import asyncio
import importlib
import os
import sys
import unittest
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, patch

import httpx
from fastapi import HTTPException
from pydantic import ValidationError


def _load_request_service_modules():
    """Изолированно загружает модули request_service без загрязнения sys.modules других сервисов."""
    service_dir = str(Path(__file__).resolve().parent.parent)
    module_names = ["database", "models", "schemas", "clients", "patterns", "routers"]
    saved_modules = {name: sys.modules.pop(name, None) for name in module_names}
    prev_sys_path = list(sys.path)
    prev_db_url = os.environ.get("DATABASE_URL")
    os.environ["DATABASE_URL"] = "sqlite:///:memory:"
    sys.path.insert(0, service_dir)
    try:
        loaded = {}
        for name in module_names:
            loaded[name] = importlib.import_module(name)
        return loaded
    finally:
        sys.path[:] = prev_sys_path
        if prev_db_url is None:
            os.environ.pop("DATABASE_URL", None)
        else:
            os.environ["DATABASE_URL"] = prev_db_url
        for name in module_names:
            sys.modules.pop(name, None)
            if saved_modules[name] is not None:
                sys.modules[name] = saved_modules[name]


_MODS = _load_request_service_modules()
req_models = _MODS["models"]
req_schemas = _MODS["schemas"]
req_clients = _MODS["clients"]
req_patterns = _MODS["patterns"]
req_routers = _MODS["routers"]


class TestHelpersAndSchemas(unittest.TestCase):
    """Тесты вспомогательных функций, моделей и Pydantic-схем request_service."""

    def test_generate_short_id_returns_8_uppercase_hex_chars(self):
        """Вызываем generate_short_id(), проверяем, что результат — 8 заглавных hex-символов."""
        # Act
        generated = req_models.generate_short_id()

        # Assert
        self.assertEqual(len(generated), 8)
        self.assertEqual(generated, generated.upper())
        int(generated, 16)

    def test_ensure_utc_with_none_returns_none(self):
        """Вызываем ensure_utc(None), проверяем, что возвращается None без ошибок."""
        # Act
        result = req_patterns.ensure_utc(None)

        # Assert
        self.assertIsNone(result)

    def test_ensure_utc_with_naive_datetime_attaches_utc(self):
        """Подаём наивный datetime 2026-05-10 12:30 в ensure_utc, проверяем tzinfo=UTC и час 12."""
        # Arrange
        naive_dt = datetime(2026, 5, 10, 12, 30, 0)

        # Act
        result = req_patterns.ensure_utc(naive_dt)

        # Assert
        self.assertEqual(result.tzinfo, timezone.utc)
        self.assertEqual(result.hour, 12)

    def test_ensure_utc_with_non_utc_offset_converts_to_utc(self):
        """Подаём datetime 15:00 в поясе UTC+5 в ensure_utc, проверяем перевод в UTC и час 10."""
        # Arrange
        tz_plus_5 = timezone(timedelta(hours=5))
        aware_dt = datetime(2026, 5, 10, 15, 0, 0, tzinfo=tz_plus_5)

        # Act
        result = req_patterns.ensure_utc(aware_dt)

        # Assert
        self.assertEqual(result.tzinfo, timezone.utc)
        self.assertEqual(result.hour, 10)

    def test_create_request_schema_boundary_max_lengths_pass(self):
        """Создаём схему с purchase_id длины 8 и описанием длины 500, проверяем, что проходит."""
        # Arrange
        purchase_id = "P" * 8
        problem_description = "А" * 500

        # Act
        schema = req_schemas.CreateRequestSchema(
            purchase_id=purchase_id,
            problem_description=problem_description,
        )

        # Assert
        self.assertEqual(len(schema.purchase_id), 8)
        self.assertEqual(len(schema.problem_description), 500)

    def test_create_request_schema_purchase_id_over_max_length_raises_validation_error(self):
        """Создаём схему с purchase_id длины 9, проверяем, что Pydantic бросает ValidationError."""
        # Act & Assert
        with self.assertRaises(ValidationError):
            req_schemas.CreateRequestSchema(
                purchase_id="P" * 9,
                problem_description="Не работает экран",
            )

    def test_create_request_schema_problem_over_max_length_raises_validation_error(self):
        """Создаём схему с описанием длины 501, проверяем, что Pydantic бросает ValidationError."""
        # Act & Assert
        with self.assertRaises(ValidationError):
            req_schemas.CreateRequestSchema(
                purchase_id="PUR00001",
                problem_description="А" * 501,
            )

    def test_create_request_schema_missing_fields_raises_validation_error(self):
        """Создаём схему с purchase_id=None и описанием None, проверяем ValidationError."""
        # Act & Assert
        with self.assertRaises(ValidationError):
            req_schemas.CreateRequestSchema(purchase_id=None, problem_description=None)


class TestPurchaseDataAdapter(unittest.TestCase):
    """Тесты паттерна Adapter для преобразования данных покупки из catalog-service."""

    def test_to_domain_valid_json_with_iso_datetime_succeeds(self):
        """Даём Adapter валидный JSON с ISO-датой гарантии, проверяем поля и дату 2028-12-31."""
        # Arrange
        raw = {
            "client_id": "USER0001",
            "product_id": "PROD0002",
            "warranty_until": "2028-12-31T23:59:59+00:00",
        }

        # Act
        domain_info = req_clients.PurchaseDataAdapter(raw).to_domain()

        # Assert
        self.assertEqual(domain_info.client_id, "USER0001")
        self.assertEqual(domain_info.product_id, "PROD0002")
        self.assertEqual(domain_info.warranty_until, date(2028, 12, 31))

    def test_to_domain_missing_optional_product_id_uses_default(self):
        """Даём Adapter JSON без product_id, проверяем, что подставляется значение по умолчанию."""
        # Arrange
        raw = {
            "client_id": "USER0001",
            "warranty_until": "2028-01-15",
        }

        # Act
        domain_info = req_clients.PurchaseDataAdapter(raw).to_domain()

        # Assert
        self.assertEqual(domain_info.product_id, "PROD0001")

    def test_to_domain_empty_dict_raises_http_500(self):
        """Даём Adapter пустой dict {}, вызываем to_domain(), проверяем HTTPException с кодом 500."""
        # Arrange
        adapter = req_clients.PurchaseDataAdapter({})

        # Act & Assert
        with self.assertRaises(HTTPException) as ctx:
            adapter.to_domain()
        self.assertEqual(ctx.exception.status_code, 500)

    def test_to_domain_invalid_date_format_raises_http_500(self):
        """Даём Adapter дату 'not-a-date', вызываем to_domain(), проверяем HTTPException 500."""
        # Arrange
        adapter = req_clients.PurchaseDataAdapter({
            "client_id": "USER0001",
            "warranty_until": "not-a-date",
        })

        # Act & Assert
        with self.assertRaises(HTTPException) as ctx:
            adapter.to_domain()
        self.assertEqual(ctx.exception.status_code, 500)


class TestWarrantyValidationChain(unittest.TestCase):
    """Тесты паттерна Chain of Responsibility для проверки гарантийных условий."""

    def setUp(self):
        """Собираем цепочку OwnerValidationHandler -> WarrantyDateValidationHandler для тестов."""
        self.chain = req_patterns.OwnerValidationHandler(
            next_handler=req_patterns.WarrantyDateValidationHandler()
        )

    def test_chain_valid_owner_and_future_date_passes(self):
        """Пропускаем через цепочку покупку владельца с гарантией через 30 дней, проверяем успех."""
        # Arrange
        purchase = req_clients.PurchaseDomainInfo(
            client_id="USER0001",
            product_id="PROD0001",
            warranty_until=date.today() + timedelta(days=30),
        )

        # Act & Assert
        self.chain.handle(purchase, "USER0001")

    def test_chain_boundary_warranty_expires_today_passes(self):
        """Пропускаем через цепочку покупку с гарантией до сегодняшнего дня, проверяем успех."""
        # Arrange: последний день гарантии (сегодня) ещё действителен
        purchase = req_clients.PurchaseDomainInfo(
            client_id="USER0001",
            product_id="PROD0001",
            warranty_until=date.today(),
        )

        # Act & Assert
        self.chain.handle(purchase, "USER0001")

    def test_chain_boundary_warranty_expired_yesterday_raises_422(self):
        """Пропускаем через цепочку покупку с гарантией, истёкшей вчера, проверяем ошибку 422."""
        # Arrange: гарантия истекла вчера
        purchase = req_clients.PurchaseDomainInfo(
            client_id="USER0001",
            product_id="PROD0001",
            warranty_until=date.today() - timedelta(days=1),
        )

        # Act & Assert
        with self.assertRaises(HTTPException) as ctx:
            self.chain.handle(purchase, "USER0001")
        self.assertEqual(ctx.exception.status_code, 422)
        self.assertIn("истёк", ctx.exception.detail)

    def test_chain_wrong_owner_stops_before_date_check_with_422(self):
        """Пропускаем через цепочку чужого пользователя с просроченной гарантией, проверяем 422 владельца."""
        # Arrange
        purchase = req_clients.PurchaseDomainInfo(
            client_id="USER0001",
            product_id="PROD0001",
            warranty_until=date.today() - timedelta(days=10),
        )

        # Act & Assert: первое звено срабатывает раньше проверки просроченной даты
        with self.assertRaises(HTTPException) as ctx:
            self.chain.handle(purchase, "USER9999")
        self.assertEqual(ctx.exception.status_code, 422)
        self.assertIn("владельцем", ctx.exception.detail)

    def test_chain_empty_user_id_raises_422(self):
        """Пропускаем через цепочку пустой user_id '', проверяем, что цепочка бросает ошибку 422."""
        # Arrange
        purchase = req_clients.PurchaseDomainInfo(
            client_id="USER0001",
            product_id="PROD0001",
            warranty_until=date.today() + timedelta(days=10),
        )

        # Act & Assert
        with self.assertRaises(HTTPException) as ctx:
            self.chain.handle(purchase, "")
        self.assertEqual(ctx.exception.status_code, 422)


class TestRequestStates(unittest.TestCase):
    """Тесты паттерна State для переходов по жизненному циклу заявки."""

    def test_accepted_to_received_in_service_succeeds(self):
        """Берём состояние 'принят', валидируем переход в 'товар принят в сервис', проверяем успех."""
        # Arrange
        state = req_patterns.STATE_MAP["принят"]

        # Act & Assert
        state.validate_transition("товар принят в сервис", None)

    def test_received_in_service_to_in_maintenance_succeeds(self):
        """Берём состояние 'товар принят в сервис', валидируем переход в 'товар на обслуживании'."""
        # Arrange
        state = req_patterns.STATE_MAP["товар принят в сервис"]

        # Act & Assert
        state.validate_transition("товар на обслуживании", None)

    def test_in_maintenance_to_serviced_with_cell_code_succeeds(self):
        """Берём состояние 'товар на обслуживании', валидируем переход в 'товар обслужен' с кодом A-101."""
        # Arrange
        state = req_patterns.STATE_MAP["товар на обслуживании"]

        # Act & Assert
        state.validate_transition("товар обслужен", "A-101")

    def test_serviced_to_issued_succeeds(self):
        """Берём состояние 'товар обслужен', валидируем переход в 'товар выдан покупателю', проверяем успех."""
        # Arrange
        state = req_patterns.STATE_MAP["товар обслужен"]

        # Act & Assert
        state.validate_transition("товар выдан покупателю", None)

    def test_in_maintenance_to_serviced_none_cell_code_raises_400(self):
        """Валидируем переход в 'товар обслужен' с cell_code=None, проверяем ошибку 400."""
        # Arrange
        state = req_patterns.STATE_MAP["товар на обслуживании"]

        # Act & Assert
        with self.assertRaises(HTTPException) as ctx:
            state.validate_transition("товар обслужен", None)
        self.assertEqual(ctx.exception.status_code, 400)

    def test_in_maintenance_to_serviced_empty_cell_code_raises_400(self):
        """Валидируем переход в 'товар обслужен' с пустым cell_code '', проверяем ошибку 400."""
        # Arrange
        state = req_patterns.STATE_MAP["товар на обслуживании"]

        # Act & Assert
        with self.assertRaises(HTTPException) as ctx:
            state.validate_transition("товар обслужен", "")
        self.assertEqual(ctx.exception.status_code, 400)

    def test_skipping_status_raises_422(self):
        """Из состояния 'принят' пытаемся перейти сразу в 'товар обслужен', проверяем ошибку 422."""
        # Arrange
        state = req_patterns.STATE_MAP["принят"]

        # Act & Assert
        with self.assertRaises(HTTPException) as ctx:
            state.validate_transition("товар обслужен", "A-101")
        self.assertEqual(ctx.exception.status_code, 422)

    def test_empty_target_status_raises_422(self):
        """Из состояния 'принят' валидируем пустой целевой статус '', проверяем ошибку 422."""
        # Arrange
        state = req_patterns.STATE_MAP["принят"]

        # Act & Assert
        with self.assertRaises(HTTPException) as ctx:
            state.validate_transition("", None)
        self.assertEqual(ctx.exception.status_code, 422)

    def test_issued_terminal_state_rejects_any_transition(self):
        """Берём терминальное 'товар выдан покупателю', проверяем, что любой переход даёт 422."""
        # Arrange
        terminal_state = req_patterns.STATE_MAP["товар выдан покупателю"]

        # Act & Assert
        self.assertIsNone(terminal_state.next_allowed_status)
        with self.assertRaises(HTTPException) as ctx:
            terminal_state.validate_transition("принят", None)
        self.assertEqual(ctx.exception.status_code, 422)


class TestClientsFactoryAndProxy(unittest.IsolatedAsyncioTestCase):
    """Тесты Singleton, Factory Method, Mock/Real клиентов и Proxy с изоляцией сети."""

    def setUp(self):
        """Сбрасываем Singleton конфига и занятые ячейки Mock-клиента перед каждым тестом."""
        req_clients.ServiceConfigSingleton._instance = None
        req_clients.MockExternalClient.occupied_cells = {"CELL-BUSY"}

    def tearDown(self):
        """Сбрасываем Singleton конфига и занятые ячейки Mock-клиента после каждого теста."""
        req_clients.ServiceConfigSingleton._instance = None
        req_clients.MockExternalClient.occupied_cells = {"CELL-BUSY"}

    def test_service_config_singleton_returns_same_instance(self):
        """Создаём ServiceConfigSingleton дважды, проверяем, что это один и тот же объект."""
        # Act
        cfg1 = req_clients.ServiceConfigSingleton()
        cfg2 = req_clients.ServiceConfigSingleton()

        # Assert
        self.assertIs(cfg1, cfg2)

    def test_factory_creates_mock_client_when_use_mocks_true(self):
        """Мокаем USE_MOCKS=true, вызываем фабрику, проверяем тип MockExternalClient."""
        # Arrange
        with patch.dict(os.environ, {"USE_MOCKS": "true"}):
            req_clients.ServiceConfigSingleton._instance = None

            # Act
            client = req_clients.ExternalClientFactory.create_client()

        # Assert
        self.assertIsInstance(client, req_clients.MockExternalClient)

    def test_factory_creates_real_client_when_use_mocks_false(self):
        """Мокаем USE_MOCKS=false, вызываем фабрику, проверяем тип RealHttpExternalClient."""
        # Arrange
        with patch.dict(os.environ, {"USE_MOCKS": "false"}):
            req_clients.ServiceConfigSingleton._instance = None

            # Act
            client = req_clients.ExternalClientFactory.create_client()

        # Assert
        self.assertIsInstance(client, req_clients.RealHttpExternalClient)

    async def test_mock_client_get_purchase_valid_returns_active_warranty(self):
        """Вызываем Mock-клиент get_purchase('PUR00001'), проверяем warranty_until=2028-12-31."""
        # Arrange
        client = req_clients.MockExternalClient()

        # Act
        purchase = await client.get_purchase("PUR00001")

        # Assert
        self.assertEqual(purchase["warranty_until"], "2028-12-31")

    async def test_mock_client_get_purchase_notfound_raises_422(self):
        """Вызываем Mock-клиент get_purchase('NOTFOUND'), проверяем HTTPException 422."""
        # Arrange
        client = req_clients.MockExternalClient()

        # Act & Assert
        with self.assertRaises(HTTPException) as ctx:
            await client.get_purchase("NOTFOUND")
        self.assertEqual(ctx.exception.status_code, 422)

    async def test_mock_client_occupy_busy_cell_returns_409(self):
        """Вызываем Mock-клиент occupy_cell('CELL-BUSY'), проверяем возврат кода 409."""
        # Arrange
        client = req_clients.MockExternalClient()

        # Act
        status_code = await client.occupy_cell("CELL-BUSY", "REQ1")

        # Assert
        self.assertEqual(status_code, 409)

    async def test_mock_client_release_free_cell_returns_200(self):
        """Вызываем Mock-клиент release_cell('NONEXISTENT'), проверяем возврат кода 200."""
        # Arrange
        client = req_clients.MockExternalClient()

        # Act
        status_code = await client.release_cell("NONEXISTENT", "REQ1")

        # Assert
        self.assertEqual(status_code, 200)

    async def test_logging_proxy_delegates_get_purchase(self):
        """Мокаем клиент AsyncMock, вызываем proxy.get_purchase, проверяем делегацию и результат."""
        # Arrange
        wrapped = AsyncMock(spec=req_clients.BaseExternalClient)
        wrapped.get_purchase.return_value = {"id": "PUR1"}
        proxy = req_clients.LoggingClientProxy(wrapped)

        # Act
        result = await proxy.get_purchase("PUR1")

        # Assert
        self.assertEqual(result, {"id": "PUR1"})
        wrapped.get_purchase.assert_awaited_once_with("PUR1")

    async def test_logging_proxy_get_purchase_network_error_raises_503(self):
        """Мокаем ConnectError в клиенте, вызываем proxy.get_purchase, проверяем HTTPException 503."""
        # Arrange
        wrapped = AsyncMock(spec=req_clients.BaseExternalClient)
        wrapped.get_purchase.side_effect = httpx.ConnectError("Down")
        proxy = req_clients.LoggingClientProxy(wrapped)

        # Act & Assert
        with self.assertRaises(HTTPException) as ctx:
            await proxy.get_purchase("PUR1")
        self.assertEqual(ctx.exception.status_code, 503)

    async def test_logging_proxy_occupy_cell_network_error_raises_503(self):
        """Мокаем ConnectError в клиенте, вызываем proxy.occupy_cell, проверяем HTTPException 503."""
        # Arrange
        wrapped = AsyncMock(spec=req_clients.BaseExternalClient)
        wrapped.occupy_cell.side_effect = httpx.ConnectError("Connection refused")
        proxy = req_clients.LoggingClientProxy(wrapped)

        # Act & Assert
        with self.assertRaises(HTTPException) as ctx:
            await proxy.occupy_cell("A-101", "REQ1")
        self.assertEqual(ctx.exception.status_code, 503)

    async def test_logging_proxy_release_cell_timeout_raises_503(self):
        """Мокаем TimeoutException в клиенте, вызываем proxy.release_cell, проверяем 503."""
        # Arrange
        wrapped = AsyncMock(spec=req_clients.BaseExternalClient)
        wrapped.release_cell.side_effect = httpx.TimeoutException("Timeout")
        proxy = req_clients.LoggingClientProxy(wrapped)

        # Act & Assert
        with self.assertRaises(HTTPException) as ctx:
            await proxy.release_cell("A-101", "REQ1")
        self.assertEqual(ctx.exception.status_code, 503)

    async def test_logging_proxy_send_stats_event_suppresses_exception(self):
        """Мокаем RuntimeError в send_stats_event, вызываем proxy, проверяем, что ошибка подавлена."""
        # Arrange
        wrapped = AsyncMock(spec=req_clients.BaseExternalClient)
        wrapped.send_stats_event.side_effect = RuntimeError("stats offline")
        proxy = req_clients.LoggingClientProxy(wrapped)

        # Act
        await proxy.send_stats_event({"request_id": "REQ1"})

        # Assert
        wrapped.send_stats_event.assert_awaited_once_with({"request_id": "REQ1"})

    async def test_real_http_client_get_purchase_404_raises_422(self):
        """Мокаем httpx.AsyncClient с ответом 404, вызываем get_purchase, проверяем 422."""
        # Arrange
        config = req_clients.ServiceConfigSingleton()
        real_client = req_clients.RealHttpExternalClient(config)
        mock_http = AsyncMock()
        mock_http.get.return_value = httpx.Response(
            404, request=httpx.Request("GET", "http://catalog/internal/purchases/MISS")
        )
        cm = MagicMock()
        cm.__aenter__ = AsyncMock(return_value=mock_http)
        cm.__aexit__ = AsyncMock(return_value=False)

        # Act & Assert
        with patch.object(req_clients.httpx, "AsyncClient", return_value=cm):
            with self.assertRaises(HTTPException) as ctx:
                await real_client.get_purchase("MISS")
        self.assertEqual(ctx.exception.status_code, 422)

    async def test_real_http_client_stats_event_404_uses_fallback_endpoint(self):
        """Мокаем httpx с 404 затем 200, вызываем send_stats_event, проверяем два POST-запроса."""
        # Arrange
        config = req_clients.ServiceConfigSingleton()
        real_client = req_clients.RealHttpExternalClient(config)
        mock_http = AsyncMock()
        mock_http.post.side_effect = [
            httpx.Response(404, request=httpx.Request("POST", "http://stats/internal/requests/R1/close")),
            httpx.Response(200, request=httpx.Request("POST", "http://stats/internal/events")),
        ]
        cm = MagicMock()
        cm.__aenter__ = AsyncMock(return_value=mock_http)
        cm.__aexit__ = AsyncMock(return_value=False)

        # Act
        with patch.object(req_clients.httpx, "AsyncClient", return_value=cm):
            await real_client.send_stats_event({"request_id": "R1"})

        # Assert
        self.assertEqual(mock_http.post.await_count, 2)


class TestObserversAndFacade(unittest.IsolatedAsyncioTestCase):
    """Тесты паттернов Observer, Facade и роутера с мокированием БД и внешних клиентов."""

    def _make_facade(self, mock_db, mock_client):
        """Мокаем фабрику клиентов на mock_client, создаём RequestServiceFacade с mock_db."""
        with patch.object(req_patterns.ExternalClientFactory, "create_client", return_value=mock_client):
            return req_patterns.RequestServiceFacade(mock_db)

    async def test_status_history_observer_adds_entry_to_db(self):
        """Мокаем БД, вызываем observer.update с заявкой REQ00001, проверяем добавление истории."""
        # Arrange
        mock_db = MagicMock()
        req = req_models.ServiceRequestModel(
            id="REQ00001",
            purchase_id="PUR00001",
            client_id="USER0001",
            employee_id="EMP00001",
            problem_description="Не включается",
            status="принят",
        )
        observer = req_patterns.StatusHistoryDbObserver()

        # Act
        await observer.update(mock_db, req, "Заявка создана клиентом")

        # Assert
        mock_db.add.assert_called_once()
        added_entry = mock_db.add.call_args.args[0]
        self.assertIsInstance(added_entry, req_models.StatusHistoryModel)
        self.assertEqual(added_entry.request_id, "REQ00001")
        self.assertEqual(added_entry.status, "принят")
        self.assertEqual(added_entry.comment, "Заявка создана клиентом")

    async def test_stats_observer_active_request_skips_notification(self):
        """Мокаем клиент, вызываем observer.update для активной заявки, проверяем, что stats не вызван."""
        # Arrange
        mock_client = AsyncMock(spec=req_clients.BaseExternalClient)
        observer = req_patterns.StatsServiceObserver(mock_client)
        active_req = req_models.ServiceRequestModel(
            id="REQ00001",
            purchase_id="PUR00001",
            client_id="USER0001",
            problem_description="Шумит",
            status="принят",
            closed_at=None,
        )

        # Act
        await observer.update(MagicMock(), active_req, "В работе")
        await asyncio.sleep(0)

        # Assert
        mock_client.send_stats_event.assert_not_awaited()

    async def test_stats_observer_closed_request_notifies_and_suppresses_error(self):
        """Мокаем RuntimeError в клиенте, вызываем observer для закрытой заявки, проверяем вызов и подавление."""
        # Arrange
        mock_client = AsyncMock(spec=req_clients.BaseExternalClient)
        mock_client.send_stats_event.side_effect = RuntimeError("stats unreachable")
        observer = req_patterns.StatsServiceObserver(mock_client)
        closed_req = req_models.ServiceRequestModel(
            id="REQ00002",
            purchase_id="PUR00002",
            client_id="USER0001",
            problem_description="Не заряжается",
            status="товар выдан покупателю",
            closed_at=req_models.utc_now(),
        )

        # Act
        await observer.update(MagicMock(), closed_req, "Выдано")
        await asyncio.sleep(0)

        # Assert
        mock_client.send_stats_event.assert_awaited_once_with({"request_id": "REQ00002"})

    async def test_facade_create_request_success_commits_and_notifies(self):
        """Мокаем БД и клиент с будущей гарантией, вызываем create_request, проверяем статус и commit."""
        # Arrange
        mock_db = MagicMock()
        mock_client = AsyncMock(spec=req_clients.BaseExternalClient)
        future_date = (date.today() + timedelta(days=180)).isoformat()
        mock_client.get_purchase.return_value = {
            "client_id": "USER0001",
            "product_id": "PROD0001",
            "warranty_until": future_date,
        }
        facade = self._make_facade(mock_db, mock_client)

        # Act
        created = await facade.create_request("PUR00001", "Разбит экран", "USER0001")

        # Assert
        self.assertEqual(created.status, "принят")
        self.assertEqual(created.client_id, "USER0001")
        self.assertEqual(created.product_id, "PROD0001")
        self.assertEqual(mock_db.add.call_count, 2)
        mock_db.flush.assert_called_once()
        mock_db.commit.assert_called_once()
        mock_db.refresh.assert_called_once_with(created)

    async def test_facade_create_request_expired_warranty_does_not_touch_db(self):
        """Мокаем БД и клиент с гарантией 2020-01-01, вызываем create_request, проверяем 422 без записи в БД."""
        # Arrange
        mock_db = MagicMock()
        mock_client = AsyncMock(spec=req_clients.BaseExternalClient)
        mock_client.get_purchase.return_value = {
            "client_id": "USER0001",
            "product_id": "PROD0001",
            "warranty_until": "2020-01-01",
        }
        facade = self._make_facade(mock_db, mock_client)

        # Act & Assert
        with self.assertRaises(HTTPException) as ctx:
            await facade.create_request("EXPIRED1", "Не включается", "USER0001")
        self.assertEqual(ctx.exception.status_code, 422)
        mock_db.add.assert_not_called()
        mock_db.commit.assert_not_called()

    def test_facade_get_request_not_found_raises_404(self):
        """Мокаем БД с get=None, вызываем facade.get_request('UNKNOWN1'), проверяем ошибку 404."""
        # Arrange
        mock_db = MagicMock()
        mock_db.get.return_value = None
        facade = self._make_facade(mock_db, AsyncMock())

        # Act & Assert
        with self.assertRaises(HTTPException) as ctx:
            facade.get_request("UNKNOWN1")
        self.assertEqual(ctx.exception.status_code, 404)

    def test_facade_list_requests_empty_returns_empty_list(self):
        """Мокаем БД с пустым списком, вызываем list_requests с фильтрами, проверяем пустой результат."""
        # Arrange
        mock_db = MagicMock()
        mock_db.scalars.return_value.all.return_value = []
        facade = self._make_facade(mock_db, AsyncMock())

        # Act
        items = facade.list_requests(status_filter="принят", client_id="USER0001")

        # Assert
        self.assertEqual(items, [])
        mock_db.scalars.assert_called_once()

    async def test_facade_assign_employee_updates_employee_and_commits(self):
        """Мокаем БД с заявкой без сотрудника, вызываем assign_employee, проверяем EMP00001 и commit."""
        # Arrange
        existing_req = req_models.ServiceRequestModel(
            id="REQ00010",
            purchase_id="PUR00001",
            client_id="USER0001",
            problem_description="Не работает зарядка",
            status="принят",
            employee_id=None,
        )
        mock_db = MagicMock()
        mock_db.get.return_value = existing_req
        facade = self._make_facade(mock_db, AsyncMock())

        # Act
        updated = await facade.assign_employee("REQ00010", "EMP00001")

        # Assert
        self.assertEqual(updated.employee_id, "EMP00001")
        mock_db.commit.assert_called_once()
        mock_db.refresh.assert_called_once_with(existing_req)

    async def test_facade_change_status_without_assigned_employee_raises_400(self):
        """Мокаем БД с заявкой без сотрудника, вызываем change_status, проверяем ошибку 400 без commit."""
        # Arrange
        unassigned_req = req_models.ServiceRequestModel(
            id="REQ00011",
            purchase_id="PUR00001",
            client_id="USER0001",
            problem_description="Глючит",
            status="принят",
            employee_id=None,
        )
        mock_db = MagicMock()
        mock_db.get.return_value = unassigned_req
        facade = self._make_facade(mock_db, AsyncMock())

        # Act & Assert
        with self.assertRaises(HTTPException) as ctx:
            await facade.change_status("REQ00011", "товар принят в сервис", "EMP00001", None, None)
        self.assertEqual(ctx.exception.status_code, 400)
        mock_db.commit.assert_not_called()

    async def test_facade_change_status_unknown_current_status_raises_400(self):
        """Мокаем БД с неизвестным статусом заявки, вызываем change_status, проверяем ошибку 400."""
        # Arrange
        bad_req = req_models.ServiceRequestModel(
            id="REQ00012",
            purchase_id="PUR00001",
            client_id="USER0001",
            problem_description="Ошибка",
            status="несуществующий статус",
            employee_id="EMP00001",
        )
        mock_db = MagicMock()
        mock_db.get.return_value = bad_req
        facade = self._make_facade(mock_db, AsyncMock())

        # Act & Assert
        with self.assertRaises(HTTPException) as ctx:
            await facade.change_status("REQ00012", "товар принят в сервис", "EMP00001", None, None)
        self.assertEqual(ctx.exception.status_code, 400)

    async def test_facade_change_status_occupy_conflict_409_aborts_before_commit(self):
        """Мокаем клиент с occupy=409, вызываем change_status в 'товар обслужен', проверяем 409 без commit."""
        # Arrange
        req = req_models.ServiceRequestModel(
            id="REQ00013",
            purchase_id="PUR00001",
            client_id="USER0001",
            problem_description="Ремонт",
            status="товар на обслуживании",
            employee_id="EMP00001",
        )
        mock_db = MagicMock()
        mock_db.get.return_value = req
        mock_client = AsyncMock(spec=req_clients.BaseExternalClient)
        mock_client.occupy_cell.return_value = 409
        facade = self._make_facade(mock_db, mock_client)

        # Act & Assert
        with self.assertRaises(HTTPException) as ctx:
            await facade.change_status("REQ00013", "товар обслужен", "EMP00001", "CELL-BUSY", None)
        self.assertEqual(ctx.exception.status_code, 409)
        mock_db.commit.assert_not_called()

    async def test_facade_change_status_to_serviced_db_failure_compensates_cell_release(self):
        """Мокаем падение commit БД, вызываем change_status, проверяем rollback и освобождение ячейки A-101."""
        # Arrange
        req = req_models.ServiceRequestModel(
            id="REQ00014",
            purchase_id="PUR00001",
            client_id="USER0001",
            problem_description="Ремонт",
            status="товар на обслуживании",
            employee_id="EMP00001",
        )
        mock_db = MagicMock()
        mock_db.get.return_value = req
        mock_db.commit.side_effect = RuntimeError("DB commit failed")
        mock_client = AsyncMock(spec=req_clients.BaseExternalClient)
        mock_client.occupy_cell.return_value = 200
        mock_client.release_cell.side_effect = RuntimeError("locker unavailable on rollback")
        facade = self._make_facade(mock_db, mock_client)

        # Act & Assert: даже при падении release_cell исходная ошибка БД пробрасывается, rollback вызван
        with self.assertRaises(RuntimeError):
            await facade.change_status("REQ00014", "товар обслужен", "EMP00001", "A-101", "Готово")
        mock_db.rollback.assert_called_once()
        mock_client.occupy_cell.assert_awaited_once_with("A-101", "REQ00014")
        mock_client.release_cell.assert_awaited_once_with("A-101", "REQ00014")

    async def test_facade_change_status_to_issued_sets_closed_at_and_releases_cell(self):
        """Мокаем БД и клиент, переводим заявку в 'товар выдан покупателю', проверяем closed_at и release."""
        # Arrange
        req = req_models.ServiceRequestModel(
            id="REQ00015",
            purchase_id="PUR00001",
            client_id="USER0001",
            problem_description="Готово",
            status="товар обслужен",
            employee_id="EMP00001",
            cell_code="A-101",
        )
        mock_db = MagicMock()
        mock_db.get.return_value = req
        mock_client = AsyncMock(spec=req_clients.BaseExternalClient)
        facade = self._make_facade(mock_db, mock_client)

        # Act
        updated = await facade.change_status("REQ00015", "товар выдан покупателю", "EMP00001", None, "Выдан")
        await asyncio.sleep(0)

        # Assert
        self.assertEqual(updated.status, "товар выдан покупателю")
        self.assertIsNotNone(updated.closed_at)
        mock_db.commit.assert_called_once()
        mock_client.release_cell.assert_awaited_once_with("A-101", "REQ00015")
        mock_client.send_stats_event.assert_awaited_once_with({"request_id": "REQ00015"})

    async def test_router_assign_request_empty_employee_raises_400(self):
        """Вызываем роутер assign_request с пустым employee_id, проверяем HTTPException 400."""
        # Act & Assert
        with self.assertRaises(HTTPException) as ctx:
            await req_routers.assign_request(
                request_id="REQ00001",
                payload=req_schemas.AssignRequestSchema(employee_id=""),
                x_user_id="",
                db=MagicMock(),
            )
        self.assertEqual(ctx.exception.status_code, 400)

    def test_router_get_statuses_returns_all_five_statuses(self):
        """Вызываем роутер get_statuses(), проверяем список из пяти статусов заявки по порядку."""
        # Act
        statuses = req_routers.get_statuses()

        # Assert
        self.assertEqual(
            statuses,
            [
                "принят",
                "товар принят в сервис",
                "товар на обслуживании",
                "товар обслужен",
                "товар выдан покупателю",
            ],
        )

    async def test_facade_assign_closed_request_raises_422(self):
        """Мокаем БД с уже выданной заявкой, вызываем assign_employee, проверяем ошибку 422."""
        # Arrange
        closed_req = req_models.ServiceRequestModel(
            id="REQ00099",
            purchase_id="PUR00001",
            client_id="USER0001",
            problem_description="Готово",
            status="товар выдан покупателю",
            employee_id="EMP00001",
        )
        mock_db = MagicMock()
        mock_db.get.return_value = closed_req
        facade = self._make_facade(mock_db, AsyncMock())

        # Act & Assert
        with self.assertRaises(HTTPException) as ctx:
            await facade.assign_employee("REQ00099", "EMP00002")
        self.assertEqual(ctx.exception.status_code, 422)

    def test_router_get_request_forbids_other_client_with_403(self):
        """Мокаем БД, вызываем роутер get_request чужим USER9999, проверяем ошибку 403."""
        # Arrange
        req = req_models.ServiceRequestModel(
            id="REQ00001",
            purchase_id="PUR00001",
            client_id="USER0001",
            problem_description="Экран",
            status="принят",
        )
        mock_db = MagicMock()
        mock_db.get.return_value = req

        # Act & Assert
        with self.assertRaises(HTTPException) as ctx:
            req_routers.get_request(
                request_id="REQ00001",
                x_user_id="USER9999",
                x_user_role="CLIENT",
                db=mock_db,
            )
        self.assertEqual(ctx.exception.status_code, 403)


if __name__ == "__main__":
    unittest.main()
