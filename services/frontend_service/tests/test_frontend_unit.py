import importlib
import os
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient


def _load_frontend_app():
    service_dir = str(Path(__file__).resolve().parent.parent)
    saved_main = sys.modules.pop("main", None)
    prev_sys_path = list(sys.path)
    sys.path.insert(0, service_dir)
    try:
        return importlib.import_module("main")
    finally:
        sys.path[:] = prev_sys_path
        sys.modules.pop("main", None)
        if saved_main is not None:
            sys.modules["main"] = saved_main


fe_main = _load_frontend_app()


class TestFrontendService(unittest.TestCase):
    """Тесты frontend-service: health, динамический config.js и выдача SPA."""

    def test_health_returns_ok(self):
        """Через TestClient(app) GET /health: ждём 200 и JSON {status: ok, service: frontend-service}."""
        # Arrange
        client = TestClient(fe_main.app)

        # Act
        resp = client.get("/health")

        # Assert
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.json(), {"status": "ok", "service": "frontend-service"})

    def test_config_js_default_uses_dynamic_hostname_port_8000(self):
        """Патчим PUBLIC_GATEWAY_URL='' , GET /config.js через TestClient: ждём 200 и текст с портом 8000."""
        # Arrange
        client = TestClient(fe_main.app)

        # Act
        with patch.object(fe_main, "PUBLIC_GATEWAY_URL", ""):
            resp = client.get("/config.js")

        # Assert
        self.assertEqual(resp.status_code, 200)
        self.assertIn("8000", resp.text)

    def test_config_js_respects_public_gateway_url_override(self):
        """Патчим PUBLIC_GATEWAY_URL='https://gw.example.com', GET /config.js: ждём 200 и этот URL в тексте."""
        # Arrange
        client = TestClient(fe_main.app)

        # Act
        with patch.object(fe_main, "PUBLIC_GATEWAY_URL", "https://gw.example.com"):
            resp = client.get("/config.js")

        # Assert
        self.assertEqual(resp.status_code, 200)
        self.assertIn("https://gw.example.com", resp.text)

    def test_root_serves_html_cabinets_page(self):
        """Через TestClient GET /: ждём 200 и HTML с подстрокой 'nds' (страница кабинетов)."""
        # Arrange
        client = TestClient(fe_main.app)

        # Act
        resp = client.get("/")

        # Assert
        self.assertEqual(resp.status_code, 200)
        self.assertIn("nds", resp.text)


if __name__ == "__main__":
    unittest.main()
