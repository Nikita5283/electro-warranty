import importlib
import os
import sys
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

import httpx
from fastapi import HTTPException
from starlette.datastructures import Headers


def _load_gateway_service_modules():
    """Изолированно загружает модули gateway_service без загрязнения sys.modules других сервисов."""
    service_dir = str(Path(__file__).resolve().parent.parent)
    module_names = ["routes", "clients", "patterns"]
    saved_modules = {name: sys.modules.pop(name, None) for name in module_names}
    prev_sys_path = list(sys.path)
    sys.path.insert(0, service_dir)
    try:
        loaded = {}
        for name in module_names:
            loaded[name] = importlib.import_module(name)
        return loaded
    finally:
        sys.path[:] = prev_sys_path
        for name in module_names:
            sys.modules.pop(name, None)
            if saved_modules[name] is not None:
                sys.modules[name] = saved_modules[name]


_MODS = _load_gateway_service_modules()
gw_routes = _MODS["routes"]
gw_clients = _MODS["clients"]
gw_patterns = _MODS["patterns"]


def _make_request(method="GET", path="/api/v1/products", headers=None, query_params=None, body=b""):
    return SimpleNamespace(
        method=method,
        url=SimpleNamespace(path=path),
        headers=Headers(headers or {}),
        query_params=query_params or {},
        body=AsyncMock(return_value=body),
    )


class TestRoutesMatching(unittest.TestCase):
    """Тесты таблицы маршрутизации и сопоставления шаблонов URL в gateway_service."""

    def test_route_rule_matches_exact_path(self):
        """Создаём RouteRule GET /api/v1/products и сверяем matches_path с тем же путём — ждём True."""
        # Arrange
        rule = gw_routes.RouteRule("GET", "/api/v1/products", "catalog-service", gw_routes.ALL_ROLES)

        # Act & Assert
        self.assertTrue(rule.matches_path("/api/v1/products"))

    def test_route_rule_matches_parameterized_path(self):
        """Создаём шаблон /api/v1/products/{id} и проверяем matches_path для /api/v1/products/PROD0001 — ждём True."""
        # Arrange
        rule = gw_routes.RouteRule("GET", "/api/v1/products/{id}", "catalog-service", gw_routes.ALL_ROLES)

        # Act & Assert
        self.assertTrue(rule.matches_path("/api/v1/products/PROD0001"))

    def test_route_rule_trailing_slash_boundary_matches(self):
        """Для правила /api/v1/products проверяем путь с хвостовым слэшем /api/v1/products/ — ждём True."""
        # Arrange
        rule = gw_routes.RouteRule("GET", "/api/v1/products", "catalog-service", gw_routes.ALL_ROLES)

        # Act & Assert
        self.assertTrue(rule.matches_path("/api/v1/products/"))

    def test_route_rule_different_segment_count_returns_false(self):
        """Для шаблона с {id} проверяем лишний сегмент /reviews в пути — matches_path должен дать False."""
        # Arrange
        rule = gw_routes.RouteRule("GET", "/api/v1/products/{id}", "catalog-service", gw_routes.ALL_ROLES)

        # Act & Assert
        self.assertFalse(rule.matches_path("/api/v1/products/PROD0001/reviews"))

    def test_route_rule_empty_and_root_paths_return_false(self):
        """Проверяем matches_path для пустой строки и корня / у правила /api/v1/products — оба раза False."""
        # Arrange
        rule = gw_routes.RouteRule("GET", "/api/v1/products", "catalog-service", gw_routes.ALL_ROLES)

        # Act & Assert
        self.assertFalse(rule.matches_path(""))
        self.assertFalse(rule.matches_path("/"))

    def test_find_route_known_method_and_path_returns_rule(self):
        """Вызываем find_route для POST /api/v1/requests, ждём правило request-service, роль CLIENT и found=True."""
        # Act
        rule, path_found = gw_routes.find_route("POST", "/api/v1/requests")

        # Assert
        self.assertTrue(path_found)
        self.assertIsNotNone(rule)
        self.assertEqual(rule.service, "request-service")
        self.assertEqual(rule.roles, [gw_routes.CLIENT])

    def test_find_route_wrong_method_on_existing_path_returns_none_and_true(self):
        """Вызываем find_route с PATCH на существующий путь товара, ждём rule=None, но path_found=True."""
        # Act
        rule, path_found = gw_routes.find_route("PATCH", "/api/v1/products/PROD0001")

        # Assert
        self.assertIsNone(rule)
        self.assertTrue(path_found)

    def test_find_route_empty_method_on_existing_path_returns_none_and_true(self):
        """Вызываем find_route с пустым методом для /api/v1/products, ждём None и path_found=True."""
        # Act
        rule, path_found = gw_routes.find_route("", "/api/v1/products")

        # Assert
        self.assertIsNone(rule)
        self.assertTrue(path_found)

    def test_find_route_unknown_or_empty_path_returns_none_and_false(self):
        """Вызываем find_route с GET и пустым путём, ждём rule=None и path_found=False."""
        # Act
        rule, path_found = gw_routes.find_route("GET", "")

        # Assert
        self.assertIsNone(rule)
        self.assertFalse(path_found)


class TestAuthClientsAndProxy(unittest.IsolatedAsyncioTestCase):
    """Тесты Singleton, Factory Method, Mock/Real auth-клиентов и Proxy в gateway_service."""

    def setUp(self):
        """Сбрасываем GatewayConfigSingleton._instance в None перед тестом, чтобы конфиг создавался заново."""
        gw_clients.GatewayConfigSingleton._instance = None

    def tearDown(self):
        """Сбрасываем GatewayConfigSingleton._instance в None после теста, чтобы не остался старый конфиг."""
        gw_clients.GatewayConfigSingleton._instance = None

    def test_gateway_config_singleton_returns_same_instance(self):
        """Дважды создаём GatewayConfigSingleton и сверяем, что оба вызова дают один и тот же объект (assertIs)."""
        # Act
        cfg1 = gw_clients.GatewayConfigSingleton()
        cfg2 = gw_clients.GatewayConfigSingleton()

        # Assert
        self.assertIs(cfg1, cfg2)

    def test_auth_factory_returns_mock_client_when_use_mocks_true(self):
        """С USE_MOCKS=true в окружении фабрика создаёт клиент; проверяем тип MockAuthClient."""
        # Arrange
        with patch.dict(os.environ, {"USE_MOCKS": "true"}):
            gw_clients.GatewayConfigSingleton._instance = None

            # Act
            client = gw_clients.AuthClientFactory.create_client(AsyncMock())

        # Assert
        self.assertIsInstance(client, gw_clients.MockAuthClient)

    def test_auth_factory_returns_real_client_when_use_mocks_false(self):
        """С USE_MOCKS=false в окружении фабрика создаёт клиент; проверяем тип RealUsersAuthClient."""
        # Arrange
        with patch.dict(os.environ, {"USE_MOCKS": "false"}):
            gw_clients.GatewayConfigSingleton._instance = None

            # Act
            client = gw_clients.AuthClientFactory.create_client(AsyncMock())

        # Assert
        self.assertIsInstance(client, gw_clients.RealUsersAuthClient)

    async def test_mock_auth_client_valid_token_case_insensitive_returns_user(self):
        """Вызываем MockAuthClient.verify с ADMIN в верхнем регистре, ждём пользователя ADM00001 с ролью ADMIN."""
        # Arrange
        client = gw_clients.MockAuthClient()

        # Act
        user = await client.verify("ADMIN")

        # Assert
        self.assertEqual(user.user_id, "ADM00001")
        self.assertEqual(user.role, "ADMIN")

    async def test_mock_auth_client_empty_token_raises_401(self):
        """Вызываем MockAuthClient.verify с пустым токеном и ожидаем HTTPException со статусом 401."""
        # Arrange
        client = gw_clients.MockAuthClient()

        # Act & Assert
        with self.assertRaises(HTTPException) as ctx:
            await client.verify("")
        self.assertEqual(ctx.exception.status_code, 401)

    async def test_real_auth_client_200_normalizes_role_to_uppercase(self):
        """Мокаем httpx на ответ 200 с ролью client и проверяем verify: user_id USER0042, роль CLIENT."""
        # Arrange
        config = gw_clients.GatewayConfigSingleton()
        mock_http = AsyncMock(spec=httpx.AsyncClient)
        mock_http.post.return_value = httpx.Response(
            200,
            json={"user_id": "USER0042", "role": "client"},
            request=httpx.Request("POST", "http://127.0.0.1:8001/internal/auth/verify"),
        )
        client = gw_clients.RealUsersAuthClient(config, mock_http)

        # Act
        user = await client.verify("valid.jwt.token")

        # Assert
        self.assertEqual(user.user_id, "USER0042")
        self.assertEqual(user.role, "CLIENT")

    async def test_real_auth_client_401_raises_http_401(self):
        """Мокаем httpx.post на ответ 401 от auth-сервиса и проверяем, что verify бросает HTTPException 401."""
        # Arrange
        config = gw_clients.GatewayConfigSingleton()
        mock_http = AsyncMock(spec=httpx.AsyncClient)
        mock_http.post.return_value = httpx.Response(
            401, request=httpx.Request("POST", "http://127.0.0.1:8001/internal/auth/verify")
        )
        client = gw_clients.RealUsersAuthClient(config, mock_http)

        # Act & Assert
        with self.assertRaises(HTTPException) as ctx:
            await client.verify("expired.token")
        self.assertEqual(ctx.exception.status_code, 401)

    async def test_real_auth_client_500_raises_http_502(self):
        """Мокаем httpx.post на ответ 500 от auth-сервиса и проверяем, что verify превращается в HTTPException 502."""
        # Arrange
        config = gw_clients.GatewayConfigSingleton()
        mock_http = AsyncMock(spec=httpx.AsyncClient)
        mock_http.post.return_value = httpx.Response(
            500, request=httpx.Request("POST", "http://127.0.0.1:8001/internal/auth/verify")
        )
        client = gw_clients.RealUsersAuthClient(config, mock_http)

        # Act & Assert
        with self.assertRaises(HTTPException) as ctx:
            await client.verify("token")
        self.assertEqual(ctx.exception.status_code, 502)

    async def test_real_auth_client_incomplete_json_raises_http_502(self):
        """Мокаем httpx на 200 с пустым JSON {} без user_id/role и ожидаем от verify HTTPException 502."""
        # Arrange
        config = gw_clients.GatewayConfigSingleton()
        mock_http = AsyncMock(spec=httpx.AsyncClient)
        mock_http.post.return_value = httpx.Response(
            200,
            json={},
            request=httpx.Request("POST", "http://127.0.0.1:8001/internal/auth/verify"),
        )
        client = gw_clients.RealUsersAuthClient(config, mock_http)

        # Act & Assert
        with self.assertRaises(HTTPException) as ctx:
            await client.verify("token")
        self.assertEqual(ctx.exception.status_code, 502)

    async def test_logging_auth_proxy_network_error_raises_503(self):
        """Мокаем обёрнутый клиент на ConnectError и проверяем, что LoggingAuthProxy.verify бросает HTTPException 503."""
        # Arrange
        wrapped = AsyncMock(spec=gw_clients.BaseAuthClient)
        wrapped.verify.side_effect = httpx.ConnectError("users-service down")
        proxy = gw_clients.LoggingAuthProxy(wrapped)

        # Act & Assert
        with self.assertRaises(HTTPException) as ctx:
            await proxy.verify("token")
        self.assertEqual(ctx.exception.status_code, 503)

    async def test_logging_auth_proxy_reraises_401(self):
        """Мокаем обёрнутый клиент на HTTPException 401 и проверяем, что LoggingAuthProxy пробрасывает его как есть."""
        # Arrange
        wrapped = AsyncMock(spec=gw_clients.BaseAuthClient)
        wrapped.verify.side_effect = HTTPException(status_code=401, detail="Bad token")
        proxy = gw_clients.LoggingAuthProxy(wrapped)

        # Act & Assert
        with self.assertRaises(HTTPException) as ctx:
            await proxy.verify("bad")
        self.assertEqual(ctx.exception.status_code, 401)


class TestGatewayHandlersChain(unittest.IsolatedAsyncioTestCase):
    """Тесты паттерна Chain of Responsibility в gateway_service."""

    async def test_internal_path_handler_blocks_internal_prefix_with_404(self):
        """Вызываем InternalPathHandler.handle для POST /internal/auth/verify и ожидаем HTTPException 404."""
        # Arrange
        handler = gw_patterns.InternalPathHandler()
        ctx = gw_patterns.GatewayContext(_make_request("POST", "/internal/auth/verify"))

        # Act & Assert
        with self.assertRaises(HTTPException) as exc:
            await handler.handle(ctx)
        self.assertEqual(exc.exception.status_code, 404)

    async def test_internal_path_handler_blocks_exact_internal_boundary_with_404(self):
        """Вызываем InternalPathHandler.handle для точного пути /internal и ожидаем HTTPException 404."""
        # Arrange
        handler = gw_patterns.InternalPathHandler()
        ctx = gw_patterns.GatewayContext(_make_request("GET", "/internal"))

        # Act & Assert
        with self.assertRaises(HTTPException) as exc:
            await handler.handle(ctx)
        self.assertEqual(exc.exception.status_code, 404)

    async def test_route_resolve_handler_unknown_path_raises_404(self):
        """Даём RouteResolveHandler запрос GET /api/v1/nonexistent и ожидаем HTTPException 404 за неизвестный путь."""
        # Arrange
        handler = gw_patterns.RouteResolveHandler()
        ctx = gw_patterns.GatewayContext(_make_request("GET", "/api/v1/nonexistent"))

        # Act & Assert
        with self.assertRaises(HTTPException) as exc:
            await handler.handle(ctx)
        self.assertEqual(exc.exception.status_code, 404)

    async def test_route_resolve_handler_wrong_method_raises_405(self):
        """Даём RouteResolveHandler DELETE /api/v1/requests при существующем пути и ожидаем HTTPException 405."""
        # Arrange
        handler = gw_patterns.RouteResolveHandler()
        ctx = gw_patterns.GatewayContext(_make_request("DELETE", "/api/v1/requests"))

        # Act & Assert
        with self.assertRaises(HTTPException) as exc:
            await handler.handle(ctx)
        self.assertEqual(exc.exception.status_code, 405)

    async def test_auth_handler_skips_public_route(self):
        """Для публичного login с ролями None вызываем handler с моком auth и проверяем: verify не вызван, user=None."""
        # Arrange
        mock_auth = AsyncMock(spec=gw_clients.BaseAuthClient)
        handler = gw_patterns.AuthenticationHandler(mock_auth)
        ctx = gw_patterns.GatewayContext(_make_request("POST", "/api/v1/auth/login"))
        ctx.rule = gw_routes.RouteRule("POST", "/api/v1/auth/login", "users-service", None)

        # Act
        await handler.handle(ctx)

        # Assert
        mock_auth.verify.assert_not_awaited()
        self.assertIsNone(ctx.user)

    async def test_auth_handler_missing_header_raises_401(self):
        """Для защищённого GET /api/v1/products без Authorization вызываем handler с моком и ожидаем HTTPException 401."""
        # Arrange
        mock_auth = AsyncMock(spec=gw_clients.BaseAuthClient)
        handler = gw_patterns.AuthenticationHandler(mock_auth)
        ctx = gw_patterns.GatewayContext(_make_request("GET", "/api/v1/products"))
        ctx.rule = gw_routes.RouteRule("GET", "/api/v1/products", "catalog-service", gw_routes.ALL_ROLES)

        # Act & Assert
        with self.assertRaises(HTTPException) as exc:
            await handler.handle(ctx)
        self.assertEqual(exc.exception.status_code, 401)

    async def test_auth_handler_empty_bearer_token_raises_401(self):
        """Задаём пустой Bearer-токен в заголовке для handler с моком auth, ожидаем 401 и что verify не вызывали."""
        # Arrange
        mock_auth = AsyncMock(spec=gw_clients.BaseAuthClient)
        handler = gw_patterns.AuthenticationHandler(mock_auth)
        ctx = gw_patterns.GatewayContext(
            _make_request("GET", "/api/v1/products", headers={"Authorization": "Bearer   "})
        )
        ctx.rule = gw_routes.RouteRule("GET", "/api/v1/products", "catalog-service", gw_routes.ALL_ROLES)

        # Act & Assert
        with self.assertRaises(HTTPException) as exc:
            await handler.handle(ctx)
        self.assertEqual(exc.exception.status_code, 401)
        mock_auth.verify.assert_not_awaited()

    async def test_auth_handler_non_bearer_scheme_raises_401(self):
        """Задаём Authorization Basic вместо Bearer для handler с моком auth и ожидаем HTTPException 401."""
        # Arrange
        mock_auth = AsyncMock(spec=gw_clients.BaseAuthClient)
        handler = gw_patterns.AuthenticationHandler(mock_auth)
        ctx = gw_patterns.GatewayContext(
            _make_request("GET", "/api/v1/products", headers={"Authorization": "Basic dXNlcjpwYXNz"})
        )
        ctx.rule = gw_routes.RouteRule("GET", "/api/v1/products", "catalog-service", gw_routes.ALL_ROLES)

        # Act & Assert
        with self.assertRaises(HTTPException) as exc:
            await handler.handle(ctx)
        self.assertEqual(exc.exception.status_code, 401)

    async def test_auth_handler_lowercase_bearer_verifies_token(self):
        """С моком auth, возвращающим USER0001, шлём bearer client строчными буквами и проверяем verify с токеном client."""
        # Arrange
        mock_auth = AsyncMock(spec=gw_clients.BaseAuthClient)
        mock_auth.verify.return_value = gw_clients.AuthUser("USER0001", "CLIENT")
        handler = gw_patterns.AuthenticationHandler(mock_auth)
        ctx = gw_patterns.GatewayContext(
            _make_request("GET", "/api/v1/products", headers={"Authorization": "bearer client"})
        )
        ctx.rule = gw_routes.RouteRule("GET", "/api/v1/products", "catalog-service", gw_routes.ALL_ROLES)

        # Act
        await handler.handle(ctx)

        # Assert
        mock_auth.verify.assert_awaited_once_with("client")
        self.assertEqual(ctx.user.user_id, "USER0001")

    async def test_role_handler_denies_insufficient_role_with_403(self):
        """Для маршрута только MANAGER задаём пользователя CLIENT и вызываем RoleHandler — ожидаем HTTPException 403."""
        # Arrange
        handler = gw_patterns.RoleHandler()
        ctx = gw_patterns.GatewayContext(_make_request("GET", "/api/v1/stats/requests"))
        ctx.rule = gw_routes.RouteRule("GET", "/api/v1/stats/requests", "stats-service", [gw_routes.MANAGER])
        ctx.user = gw_clients.AuthUser("USER0001", gw_routes.CLIENT)

        # Act & Assert
        with self.assertRaises(HTTPException) as exc:
            await handler.handle(ctx)
        self.assertEqual(exc.exception.status_code, 403)

    async def test_role_handler_allows_admin_on_any_protected_route(self):
        """Для маршрута только MANAGER задаём пользователя ADMIN и вызываем RoleHandler — ожидаем, что ошибок нет."""
        # Arrange
        handler = gw_patterns.RoleHandler()
        ctx = gw_patterns.GatewayContext(_make_request("GET", "/api/v1/stats/requests"))
        ctx.rule = gw_routes.RouteRule("GET", "/api/v1/stats/requests", "stats-service", [gw_routes.MANAGER])
        ctx.user = gw_clients.AuthUser("ADM00001", gw_routes.ADMIN)

        # Act & Assert
        await handler.handle(ctx)


class TestGatewayFacade(unittest.IsolatedAsyncioTestCase):
    """Тесты паттерна Facade в gateway_service: заголовки, параметры, проксирование и healthcheck."""

    def setUp(self):
        """Сбрасываем GatewayConfigSingleton._instance в None перед тестом, чтобы конфиг создавался заново."""
        gw_clients.GatewayConfigSingleton._instance = None

    def tearDown(self):
        """Сбрасываем GatewayConfigSingleton._instance в None после теста, чтобы не остался старый конфиг."""
        gw_clients.GatewayConfigSingleton._instance = None

    def _make_facade(self, mock_http, mock_auth_client):
        """Патчим AuthClientFactory.create_client на заданный мок и создаём GatewayFacade с переданным http-моком."""
        with patch.object(gw_patterns.AuthClientFactory, "create_client", return_value=mock_auth_client):
            return gw_patterns.GatewayFacade(mock_http)

    def test_build_headers_strips_spoofed_identity_and_injects_verified_user(self):
        """В _build_headers шлём поддельные X-User-Id/Role, Host, Authorization; ждём USER0001/CLIENT, trace сохранён."""
        # Arrange
        facade = self._make_facade(AsyncMock(), AsyncMock())
        req = _make_request(
            "GET",
            "/api/v1/requests",
            headers={
                "Host": "gateway:8000",
                "Authorization": "Bearer client",
                "X-User-Id": "FAKE9999",
                "X-User-Role": "ADMIN",
                "X-Trace-Id": "trace-123",
            },
        )
        ctx = gw_patterns.GatewayContext(req)
        ctx.user = gw_clients.AuthUser("USER0001", "CLIENT")

        # Act
        headers = facade._build_headers(ctx)

        # Assert
        self.assertEqual(headers["X-User-Id"], "USER0001")
        self.assertEqual(headers["X-User-Role"], "CLIENT")
        self.assertEqual(headers["x-trace-id"], "trace-123")
        self.assertNotIn("authorization", {k.lower() for k in headers})
        self.assertNotIn("host", {k.lower() for k in headers})

    def test_build_params_scopes_client_id_for_client_role(self):
        """Для CLIENT при scope_to_client=True подменяем в _build_params client_id SPOOFED на USER0001, статус не трогаем."""
        # Arrange
        facade = self._make_facade(AsyncMock(), AsyncMock())
        req = _make_request(
            "GET",
            "/api/v1/requests",
            query_params={"status": "принят", "client_id": "SPOOFED"},
        )
        ctx = gw_patterns.GatewayContext(req)
        ctx.rule = gw_routes.RouteRule(
            "GET", "/api/v1/requests", "request-service", [gw_routes.CLIENT, gw_routes.EMPLOYEE], scope_to_client=True
        )
        ctx.user = gw_clients.AuthUser("USER0001", gw_routes.CLIENT)

        # Act
        params = facade._build_params(ctx)

        # Assert
        self.assertEqual(params["client_id"], "USER0001")
        self.assertEqual(params["status"], "принят")

    def test_build_params_does_not_overwrite_client_id_for_employee(self):
        """Для EMPLOYEE при scope_to_client=True проверяем _build_params: client_id USER0002 из запроса не перезаписывается."""
        # Arrange
        facade = self._make_facade(AsyncMock(), AsyncMock())
        req = _make_request("GET", "/api/v1/requests", query_params={"client_id": "USER0002"})
        ctx = gw_patterns.GatewayContext(req)
        ctx.rule = gw_routes.RouteRule(
            "GET", "/api/v1/requests", "request-service", [gw_routes.CLIENT, gw_routes.EMPLOYEE], scope_to_client=True
        )
        ctx.user = gw_clients.AuthUser("EMP00001", gw_routes.EMPLOYEE)

        # Act
        params = facade._build_params(ctx)

        # Assert
        self.assertEqual(params["client_id"], "USER0002")

    async def test_handle_proxies_valid_request_and_filters_response_headers(self):
        """Мокаем http на 200 с Transfer-Encoding и auth на CLIENT, вызываем facade.handle и проверяем тело 200 без hop-заголовка."""
        # Arrange
        mock_http = AsyncMock(spec=httpx.AsyncClient)
        mock_http.request.return_value = httpx.Response(
            200,
            content=b'[{"id":"PROD0001"}]',
            headers={"Content-Type": "application/json", "Transfer-Encoding": "chunked"},
            request=httpx.Request("GET", "http://127.0.0.1:8002/api/v1/products"),
        )
        mock_auth = AsyncMock(spec=gw_clients.BaseAuthClient)
        mock_auth.verify.return_value = gw_clients.AuthUser("USER0001", gw_routes.CLIENT)
        facade = self._make_facade(mock_http, mock_auth)
        req = _make_request("GET", "/api/v1/products", headers={"Authorization": "Bearer client"})

        # Act
        response = await facade.handle(req)

        # Assert
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.body, b'[{"id":"PROD0001"}]')
        self.assertNotIn("transfer-encoding", {k.lower() for k in response.headers})

    async def test_handle_downstream_timeout_raises_504(self):
        """Мокаем http.request на ReadTimeout при валидном auth и проверяем, что facade.handle бросает HTTPException 504."""
        # Arrange
        mock_http = AsyncMock(spec=httpx.AsyncClient)
        mock_http.request.side_effect = httpx.ReadTimeout("Timed out")
        mock_auth = AsyncMock(spec=gw_clients.BaseAuthClient)
        mock_auth.verify.return_value = gw_clients.AuthUser("USER0001", gw_routes.CLIENT)
        facade = self._make_facade(mock_http, mock_auth)
        req = _make_request("GET", "/api/v1/products", headers={"Authorization": "Bearer client"})

        # Act & Assert
        with self.assertRaises(HTTPException) as exc:
            await facade.handle(req)
        self.assertEqual(exc.exception.status_code, 504)

    async def test_handle_downstream_connect_error_raises_503(self):
        """Мокаем http.request на ConnectError при валидном auth и проверяем, что facade.handle бросает HTTPException 503."""
        # Arrange
        mock_http = AsyncMock(spec=httpx.AsyncClient)
        mock_http.request.side_effect = httpx.ConnectError("Connection refused")
        mock_auth = AsyncMock(spec=gw_clients.BaseAuthClient)
        mock_auth.verify.return_value = gw_clients.AuthUser("USER0001", gw_routes.CLIENT)
        facade = self._make_facade(mock_http, mock_auth)
        req = _make_request("GET", "/api/v1/products", headers={"Authorization": "Bearer client"})

        # Act & Assert
        with self.assertRaises(HTTPException) as exc:
            await facade.handle(req)
        self.assertEqual(exc.exception.status_code, 503)

    async def test_services_health_aggregates_ok_and_unavailable_statuses(self):
        """Мокаем пять health-ответов (200, 503, ошибка сети, 200, 200) и сверяем словарь services_health по сервисам."""
        # Arrange
        mock_http = AsyncMock(spec=httpx.AsyncClient)
        mock_http.get.side_effect = [
            httpx.Response(200, request=httpx.Request("GET", "http://127.0.0.1:8001/health")),
            httpx.Response(503, request=httpx.Request("GET", "http://127.0.0.1:8002/health")),
            httpx.ConnectError("refused"),
            httpx.Response(200, request=httpx.Request("GET", "http://127.0.0.1:8004/health")),
            httpx.Response(200, request=httpx.Request("GET", "http://127.0.0.1:8005/health")),
        ]
        facade = self._make_facade(mock_http, AsyncMock())

        # Act
        health = await facade.services_health()

        # Assert
        self.assertEqual(
            health,
            {
                "users-service": "ok",
                "catalog-service": "unavailable",
                "request-service": "unavailable",
                "locker-service": "ok",
                "stats-service": "ok",
            },
        )

    async def test_logs_endpoint_rejects_non_admin_with_403(self):
        """Мокаем auth на MANAGER и шлём GET /api/v1/logs через facade.handle — ожидаем HTTPException 403."""
        # Arrange
        mock_auth = AsyncMock(spec=gw_clients.BaseAuthClient)
        mock_auth.verify.return_value = gw_clients.AuthUser("MGR00001", gw_routes.MANAGER)
        facade = self._make_facade(AsyncMock(), mock_auth)
        req = _make_request("GET", "/api/v1/logs", headers={"Authorization": "Bearer manager"})

        # Act & Assert
        with self.assertRaises(HTTPException) as exc:
            await facade.handle(req)
        self.assertEqual(exc.exception.status_code, 403)

    async def test_logs_endpoint_allows_admin_and_aggregates_downstream_logs(self):
        """Мокаем http и auth на ADMIN, шлём GET /api/v1/logs с limit=50, ждём 200 и users-service в теле ответа."""
        # Arrange
        mock_http = AsyncMock(spec=httpx.AsyncClient)
        mock_http.get.side_effect = [
            httpx.Response(
                200,
                json={"entries": [{"service": "users-service", "timestamp": "2026-12-10", "level": "INFO", "message": "ok"}]},
                request=httpx.Request("GET", "http://127.0.0.1:8001/internal/logs"),
            ),
            httpx.ConnectError("catalog offline"),
            httpx.Response(
                200,
                json={"entries": []},
                request=httpx.Request("GET", "http://127.0.0.1:8003/internal/logs"),
            ),
            httpx.Response(
                200,
                json={"entries": []},
                request=httpx.Request("GET", "http://127.0.0.1:8004/internal/logs"),
            ),
            httpx.Response(
                200,
                json={"entries": []},
                request=httpx.Request("GET", "http://127.0.0.1:8005/internal/logs"),
            ),
        ]
        mock_auth = AsyncMock(spec=gw_clients.BaseAuthClient)
        mock_auth.verify.return_value = gw_clients.AuthUser("ADM00001", gw_routes.ADMIN)
        facade = self._make_facade(mock_http, mock_auth)
        req = _make_request("GET", "/api/v1/logs", headers={"Authorization": "Bearer admin"}, query_params={"limit": "50"})

        # Act
        with patch.object(facade, "_read_gateway_logs", return_value=[]):
            resp = await facade.handle(req)

        # Assert
        self.assertEqual(resp.status_code, 200)
        self.assertIn(b"users-service", resp.body)


if __name__ == "__main__":
    unittest.main()
