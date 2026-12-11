import hashlib
import hmac
import importlib
import json
import os
import sys
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import MagicMock, patch

from fastapi import HTTPException
from pydantic import ValidationError


def _load_users_service_modules():
    """Изолированно загружает модули users_service без загрязнения sys.modules других сервисов."""
    service_dir = str(Path(__file__).resolve().parent.parent)
    module_names = ["database", "models", "schemas", "patterns", "routers"]
    saved_modules = {name: sys.modules.pop(name, None) for name in module_names}
    prev_sys_path = list(sys.path)
    prev_db_url = os.environ.get("USERS_DB_URL")
    os.environ["USERS_DB_URL"] = "sqlite:///:memory:"
    sys.path.insert(0, service_dir)
    try:
        loaded = {}
        for name in module_names:
            loaded[name] = importlib.import_module(name)
        return loaded
    finally:
        sys.path[:] = prev_sys_path
        if prev_db_url is None:
            os.environ.pop("USERS_DB_URL", None)
        else:
            os.environ["USERS_DB_URL"] = prev_db_url
        for name in module_names:
            sys.modules.pop(name, None)
            if saved_modules[name] is not None:
                sys.modules[name] = saved_modules[name]


_MODS = _load_users_service_modules()
usr_models = _MODS["models"]
usr_schemas = _MODS["schemas"]
usr_patterns = _MODS["patterns"]


class TestPasswordHasher(unittest.TestCase):
    """Тесты хеширования и проверки паролей (PasswordHasher)."""

    def test_hash_and_verify_valid_password_returns_true(self):
        """Хешируем 'secret123', проверяем verify тем же паролем — True и префикс pbkdf2."""
        # Arrange
        hashed = usr_patterns.PasswordHasher.hash_password("secret123")

        # Act
        is_valid = usr_patterns.PasswordHasher.verify_password("secret123", hashed)

        # Assert
        self.assertTrue(hashed.startswith("pbkdf2_sha256$100000$"))
        self.assertTrue(is_valid)

    def test_hash_password_uses_random_salt_each_time(self):
        """Хешируем 'same_pass' дважды, проверяем, что хеши разные из-за случайной соли."""
        # Act
        hash1 = usr_patterns.PasswordHasher.hash_password("same_pass")
        hash2 = usr_patterns.PasswordHasher.hash_password("same_pass")

        # Assert
        self.assertNotEqual(hash1, hash2)

    def test_verify_wrong_password_returns_false(self):
        """Хешируем 'secret123', verify паролем 'wrong' — проверяем False."""
        # Arrange
        hashed = usr_patterns.PasswordHasher.hash_password("secret123")

        # Act
        is_valid = usr_patterns.PasswordHasher.verify_password("wrong", hashed)

        # Assert
        self.assertFalse(is_valid)

    def test_verify_empty_password_against_nonempty_hash_returns_false(self):
        """Хешируем 'secret123', verify пустым паролем — проверяем False."""
        # Arrange
        hashed = usr_patterns.PasswordHasher.hash_password("secret123")

        # Act
        is_valid = usr_patterns.PasswordHasher.verify_password("", hashed)

        # Assert
        self.assertFalse(is_valid)

    def test_verify_empty_stored_hash_returns_false(self):
        """Verify 'secret123' против пустого сохранённого хеша — проверяем False."""
        # Act
        is_valid = usr_patterns.PasswordHasher.verify_password("secret123", "")

        # Assert
        self.assertFalse(is_valid)

    def test_verify_wrong_algorithm_prefix_returns_false(self):
        """Verify против хеша 'bcrypt$...' — проверяем False из-за неверного префикса."""
        # Act
        is_valid = usr_patterns.PasswordHasher.verify_password("secret", "bcrypt$100$salt$hash")

        # Assert
        self.assertFalse(is_valid)

    def test_verify_non_numeric_iterations_handles_exception_and_returns_false(self):
        """Verify против хеша с iterations 'abc' — проверяем False без исключения."""
        # Act
        is_valid = usr_patterns.PasswordHasher.verify_password("secret", "pbkdf2_sha256$abc$salt$hash")

        # Assert
        self.assertFalse(is_valid)


class TestJwtTokenProvider(unittest.TestCase):
    """Тесты генерации и верификации JWT-токенов (JwtTokenProvider)."""

    def setUp(self):
        """Сбрасываем синглтон UsersConfigSingleton._instance перед каждым тестом."""
        usr_patterns.UsersConfigSingleton._instance = None

    def tearDown(self):
        """Сбрасываем синглтон UsersConfigSingleton._instance после каждого теста."""
        usr_patterns.UsersConfigSingleton._instance = None

    def test_create_and_verify_token_roundtrip_returns_claims(self):
        """Создаём токен USER0010/CLIENT, verify_token — проверяем sub, role и email."""
        # Arrange
        token = usr_patterns.JwtTokenProvider.create_token("USER0010", "CLIENT", "u@example.com")

        # Act
        payload = usr_patterns.JwtTokenProvider.verify_token(token)

        # Assert
        self.assertEqual(payload["sub"], "USER0010")
        self.assertEqual(payload["role"], "CLIENT")
        self.assertEqual(payload["email"], "u@example.com")

    def test_verify_mock_token_with_whitespace_and_uppercase_succeeds(self):
        """Verify токен '  ADMIN  ', проверяем моковый payload ADM00001/ADMIN."""
        # Act
        payload = usr_patterns.JwtTokenProvider.verify_token("  ADMIN  ")

        # Assert
        self.assertEqual(payload["sub"], "ADM00001")
        self.assertEqual(payload["role"], "ADMIN")

    def test_verify_empty_token_raises_401(self):
        """Verify пустой токен '', проверяем HTTPException со статусом 401."""
        # Act & Assert
        with self.assertRaises(HTTPException) as ctx:
            usr_patterns.JwtTokenProvider.verify_token("")
        self.assertEqual(ctx.exception.status_code, 401)

    def test_verify_malformed_segment_count_raises_401(self):
        """Verify токен 'only.two' из 2 частей, проверяем HTTPException 401."""
        # Act & Assert
        with self.assertRaises(HTTPException) as ctx:
            usr_patterns.JwtTokenProvider.verify_token("only.two")
        self.assertEqual(ctx.exception.status_code, 401)

    def test_verify_tampered_signature_raises_401(self):
        """Создаём токен, портим первый символ подписи, verify — проверяем 401."""
        # Arrange
        token = usr_patterns.JwtTokenProvider.create_token("USER0010", "CLIENT", "u@example.com")
        header, payload, sig = token.split(".")
        tampered_sig = ("A" if sig[0] != "A" else "B") + sig[1:]

        # Act & Assert
        with self.assertRaises(HTTPException) as ctx:
            usr_patterns.JwtTokenProvider.verify_token(f"{header}.{payload}.{tampered_sig}")
        self.assertEqual(ctx.exception.status_code, 401)

    def test_verify_corrupted_json_payload_with_valid_signature_raises_401(self):
        """Собираем токен с битым JSON и валидной подписью HMAC, verify — ждём 401."""
        # Arrange
        config = usr_patterns.UsersConfigSingleton()
        h_b64 = usr_patterns.JwtTokenProvider._b64url_encode(b'{"alg":"HS256","typ":"JWT"}')
        p_b64 = usr_patterns.JwtTokenProvider._b64url_encode(b"{not-valid-json")
        signing_input = f"{h_b64}.{p_b64}".encode("utf-8")
        sig = hmac.new(config.jwt_secret.encode("utf-8"), signing_input, hashlib.sha256).digest()
        sig_b64 = usr_patterns.JwtTokenProvider._b64url_encode(sig)

        # Act & Assert
        with self.assertRaises(HTTPException) as ctx:
            usr_patterns.JwtTokenProvider.verify_token(f"{h_b64}.{p_b64}.{sig_b64}")
        self.assertEqual(ctx.exception.status_code, 401)

    def test_verify_expired_token_raises_401(self):
        """Собираем токен с exp 10 сек назад и подписью, verify — ждём 401 и 'истёк'."""
        # Arrange: срок действия истёк 10 секунд назад
        config = usr_patterns.UsersConfigSingleton()
        expired_ts = int((datetime.now(timezone.utc) - timedelta(seconds=10)).timestamp())
        h_b64 = usr_patterns.JwtTokenProvider._b64url_encode(b'{"alg":"HS256","typ":"JWT"}')
        p_b64 = usr_patterns.JwtTokenProvider._b64url_encode(
            json.dumps({"sub": "USER0001", "role": "CLIENT", "exp": expired_ts}).encode("utf-8")
        )
        signing_input = f"{h_b64}.{p_b64}".encode("utf-8")
        sig = hmac.new(config.jwt_secret.encode("utf-8"), signing_input, hashlib.sha256).digest()
        sig_b64 = usr_patterns.JwtTokenProvider._b64url_encode(sig)

        # Act & Assert
        with self.assertRaises(HTTPException) as ctx:
            usr_patterns.JwtTokenProvider.verify_token(f"{h_b64}.{p_b64}.{sig_b64}")
        self.assertEqual(ctx.exception.status_code, 401)
        self.assertIn("истёк", ctx.exception.detail)


class TestUserValidationChainAndSchemas(unittest.TestCase):
    """Тесты паттерна Chain of Responsibility и граничной валидации схем users_service."""

    def setUp(self):
        """Собираем цепочку Email→Password→Role хендлеров для каждого теста."""
        self.chain = usr_patterns.EmailUniquenessHandler(
            next_handler=usr_patterns.PasswordComplexityHandler(
                next_handler=usr_patterns.RoleValidationHandler()
            )
        )

    def test_chain_valid_registration_data_passes(self):
        """Мокаем БД scalar=None, валидные данные с паролем 4 символа — цепочка проходит."""
        # Arrange
        mock_db = MagicMock()
        mock_db.scalar.return_value = None
        data = {"email": "new@example.com", "password": "1234", "role": "EMPLOYEE"}

        # Act & Assert (граничная длина пароля 4 символа проходит)
        self.chain.handle(mock_db, data)
        mock_db.scalar.assert_called_once()

    def test_email_handler_whitespace_only_raises_422_without_db_query(self):
        """Мокаем БД, email из пробелов — проверяем 422 и что БД не запрашивали."""
        # Arrange
        mock_db = MagicMock()
        data = {"email": "   ", "password": "validpassword", "role": "CLIENT"}

        # Act & Assert
        with self.assertRaises(HTTPException) as ctx:
            self.chain.handle(mock_db, data)
        self.assertEqual(ctx.exception.status_code, 422)
        mock_db.scalar.assert_not_called()

    def test_email_handler_duplicate_email_raises_409(self):
        """Мокаем БД с существующим email, дубликат — проверяем HTTPException 409."""
        # Arrange
        mock_db = MagicMock()
        mock_db.scalar.return_value = usr_models.UserModel(id="USER0001", email="dup@example.com")
        data = {"email": "dup@example.com", "password": "validpassword", "role": "CLIENT"}

        # Act & Assert
        with self.assertRaises(HTTPException) as ctx:
            self.chain.handle(mock_db, data)
        self.assertEqual(ctx.exception.status_code, 409)

    def test_password_handler_boundary_3_chars_raises_422(self):
        """Мокаем БД scalar=None, пароль '123' (3 символа) — проверяем 422."""
        # Arrange
        mock_db = MagicMock()
        mock_db.scalar.return_value = None
        data = {"email": "ok@example.com", "password": "123", "role": "CLIENT"}

        # Act & Assert
        with self.assertRaises(HTTPException) as ctx:
            self.chain.handle(mock_db, data)
        self.assertEqual(ctx.exception.status_code, 422)

    def test_password_handler_empty_password_raises_422(self):
        """Мокаем БД scalar=None, пустой пароль — проверяем HTTPException 422."""
        # Arrange
        mock_db = MagicMock()
        mock_db.scalar.return_value = None
        data = {"email": "ok@example.com", "password": "", "role": "CLIENT"}

        # Act & Assert
        with self.assertRaises(HTTPException) as ctx:
            self.chain.handle(mock_db, data)
        self.assertEqual(ctx.exception.status_code, 422)

    def test_role_handler_invalid_role_raises_422(self):
        """Мокаем БД scalar=None, роль 'SUPERUSER' — проверяем HTTPException 422."""
        # Arrange
        mock_db = MagicMock()
        mock_db.scalar.return_value = None
        data = {"email": "ok@example.com", "password": "valid", "role": "SUPERUSER"}

        # Act & Assert
        with self.assertRaises(HTTPException) as ctx:
            self.chain.handle(mock_db, data)
        self.assertEqual(ctx.exception.status_code, 422)

    def test_role_handler_none_defaults_to_client_and_passes(self):
        """Мокаем БД scalar=None, роль None — цепочка проходит, роль по умолчанию CLIENT."""
        # Arrange
        mock_db = MagicMock()
        mock_db.scalar.return_value = None
        data = {"email": "ok@example.com", "password": "valid", "role": None}

        # Act & Assert
        self.chain.handle(mock_db, data)

    def test_register_schema_exact_min_boundaries_pass(self):
        """Создаём RegisterSchema на минимальных границах полей, проверяем роль CLIENT."""
        # Act
        schema = usr_schemas.RegisterSchema(
            email="a@b.c",
            password="1234",
            full_name="Ян",
            phone="12345",
        )

        # Assert
        self.assertEqual(schema.role, "CLIENT")

    def test_register_schema_below_min_length_raises_validation_error(self):
        """Создаём RegisterSchema с полями короче минимума, ждём ValidationError."""
        # Act & Assert
        with self.assertRaises(ValidationError):
            usr_schemas.RegisterSchema(
                email="a@b.c",
                password="123",
                full_name="Я",
                phone="1234",
            )


class TestUsersServiceFacade(unittest.TestCase):
    """Тесты паттерна Facade и Observer в users_service с моком БД."""

    def setUp(self):
        """Сбрасываем синглтон UsersConfigSingleton._instance перед каждым тестом."""
        usr_patterns.UsersConfigSingleton._instance = None

    def tearDown(self):
        """Сбрасываем синглтон UsersConfigSingleton._instance после каждого теста."""
        usr_patterns.UsersConfigSingleton._instance = None

    def test_register_valid_user_commits_notifies_and_returns_jwt(self):
        """Мокаем БД, регистрируем с пробелами в полях, проверяем trim, commit и JWT."""
        # Arrange
        mock_db = MagicMock()
        mock_db.scalar.return_value = None

        def assign_id(user):
            user.id = "USR12345"

        mock_db.refresh.side_effect = assign_id
        facade = usr_patterns.UsersServiceFacade(mock_db)

        # Act
        user, token = facade.register(
            email="  Alice@Example.com ",
            password="secret",
            full_name=" Алиса Иванова ",
            phone=" +79990001122 ",
            role=None,
        )

        # Assert
        self.assertEqual(user.email, "alice@example.com")
        self.assertEqual(user.full_name, "Алиса Иванова")
        self.assertEqual(user.role, "CLIENT")
        self.assertTrue(usr_patterns.PasswordHasher.verify_password("secret", user.password_hash))
        mock_db.add.assert_called_once()
        mock_db.commit.assert_called_once()
        self.assertEqual(len(token.split(".")), 3)

    def test_register_isolates_observer_exception(self):
        """Мокаем БД и observer с RuntimeError, register всё равно возвращает user и токен."""
        # Arrange
        mock_db = MagicMock()
        mock_db.scalar.return_value = None
        mock_db.refresh.side_effect = lambda u: setattr(u, "id", "USR00009")
        facade = usr_patterns.UsersServiceFacade(mock_db)
        failing_observer = MagicMock(spec=usr_patterns.UserObserver)
        failing_observer.on_event.side_effect = RuntimeError("log disk full")
        facade.observers = [failing_observer]

        # Act
        user, token = facade.register("a@b.com", "secret", "Иван", "+79001112233")

        # Assert
        failing_observer.on_event.assert_called_once()
        self.assertEqual(user.id, "USR00009")
        self.assertTrue(token)

    def test_login_valid_credentials_returns_user_and_token(self):
        """Мокаем БД с хешем 'pass123', login верхним регистром email — проверяем user и sub."""
        # Arrange
        pwd_hash = usr_patterns.PasswordHasher.hash_password("pass123")
        stored_user = usr_models.UserModel(
            id="USER0001",
            email="client@example.com",
            password_hash=pwd_hash,
            full_name="Иванов Иван",
            phone="+79001112233",
            role="CLIENT",
        )
        mock_db = MagicMock()
        mock_db.scalar.return_value = stored_user
        facade = usr_patterns.UsersServiceFacade(mock_db)

        # Act
        user, token = facade.login("CLIENT@EXAMPLE.COM", "pass123")

        # Assert
        self.assertIs(user, stored_user)
        self.assertEqual(usr_patterns.JwtTokenProvider.verify_token(token)["sub"], "USER0001")

    def test_login_unknown_user_raises_401(self):
        """Мокаем БД scalar=None, login несуществующего email — проверяем HTTPException 401."""
        # Arrange
        mock_db = MagicMock()
        mock_db.scalar.return_value = None
        facade = usr_patterns.UsersServiceFacade(mock_db)

        # Act & Assert
        with self.assertRaises(HTTPException) as ctx:
            facade.login("ghost@example.com", "pass123")
        self.assertEqual(ctx.exception.status_code, 401)

    def test_verify_token_enriches_from_db_when_user_exists(self):
        """Мокаем БД с user MANAGER, verify_token — проверяем свежие email/role/full_name."""
        # Arrange
        token = usr_patterns.JwtTokenProvider.create_token("USER0001", "CLIENT", "old@example.com")
        db_user = usr_models.UserModel(
            id="USER0001",
            email="fresh@example.com",
            password_hash="x",
            full_name="Иванов Иван",
            phone="+7900",
            role="MANAGER",
        )
        mock_db = MagicMock()
        mock_db.get.return_value = db_user
        facade = usr_patterns.UsersServiceFacade(mock_db)

        # Act
        result = facade.verify_token(token)

        # Assert
        self.assertEqual(result["email"], "fresh@example.com")
        self.assertEqual(result["role"], "MANAGER")
        self.assertEqual(result["full_name"], "Иванов Иван")

    def test_verify_token_falls_back_to_claims_when_user_absent_in_db(self):
        """Мокаем БД get=None, verify_token — проверяем fallback на claims USER0099/EMPLOYEE."""
        # Arrange
        token = usr_patterns.JwtTokenProvider.create_token("USER0099", "EMPLOYEE", "e@example.com")
        mock_db = MagicMock()
        mock_db.get.return_value = None
        facade = usr_patterns.UsersServiceFacade(mock_db)

        # Act
        result = facade.verify_token(token)

        # Assert
        self.assertEqual(result["user_id"], "USER0099")
        self.assertEqual(result["role"], "EMPLOYEE")

    def test_get_user_by_id_not_found_raises_404(self):
        """Мокаем БД get=None, get_user_by_id('NOPE') — проверяем HTTPException 404."""
        # Arrange
        mock_db = MagicMock()
        mock_db.get.return_value = None
        facade = usr_patterns.UsersServiceFacade(mock_db)

        # Act & Assert
        with self.assertRaises(HTTPException) as ctx:
            facade.get_user_by_id("NOPE")
        self.assertEqual(ctx.exception.status_code, 404)

    def test_list_users_empty_returns_empty_list(self):
        """Мокаем БД пустой список, list_users(role='employee') — проверяем []."""
        # Arrange
        mock_db = MagicMock()
        mock_db.scalars.return_value.all.return_value = []
        facade = usr_patterns.UsersServiceFacade(mock_db)

        # Act
        users = facade.list_users(role="employee")

        # Assert
        self.assertEqual(users, [])


if __name__ == "__main__":
    unittest.main()
