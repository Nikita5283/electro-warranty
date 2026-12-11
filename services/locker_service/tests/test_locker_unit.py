import importlib
import os
import sys
import unittest
from datetime import datetime
from pathlib import Path
from unittest.mock import MagicMock, patch

from fastapi import HTTPException
from pydantic import ValidationError
from sqlalchemy.exc import IntegrityError


def _load_locker_service_modules():
    """Изолированно загружает модули locker_service без загрязнения sys.modules других сервисов."""
    service_dir = str(Path(__file__).resolve().parent.parent)
    module_names = ["database", "models", "schemas", "patterns"]
    saved_modules = {name: sys.modules.pop(name, None) for name in module_names}
    prev_sys_path = list(sys.path)
    prev_db_url = os.environ.get("LOCKERS_DB_URL")
    os.environ["LOCKERS_DB_URL"] = "sqlite:///:memory:"
    sys.path.insert(0, service_dir)
    try:
        loaded = {}
        for name in module_names:
            loaded[name] = importlib.import_module(name)
        return loaded
    finally:
        sys.path[:] = prev_sys_path
        if prev_db_url is None:
            os.environ.pop("LOCKERS_DB_URL", None)
        else:
            os.environ["LOCKERS_DB_URL"] = prev_db_url
        for name in module_names:
            sys.modules.pop(name, None)
            if saved_modules[name] is not None:
                sys.modules[name] = saved_modules[name]


_MODS = _load_locker_service_modules()
lk_models = _MODS["models"]
lk_schemas = _MODS["schemas"]
lk_patterns = _MODS["patterns"]


class TestConfigModelsAndSchemas(unittest.TestCase):
    """Тесты Singleton, свойств CellModel и граничной валидации схем locker_service."""

    def setUp(self):
        """Сбрасываем LockerConfigSingleton._instance=None перед каждым тестом, чтобы конфиг создавался заново."""
        lk_patterns.LockerConfigSingleton._instance = None

    def tearDown(self):
        """Сбрасываем LockerConfigSingleton._instance=None после теста, чтобы синглтон не тёк между тестами."""
        lk_patterns.LockerConfigSingleton._instance = None

    def test_config_singleton_parses_and_strips_seed_cells(self):
        """Ставим SEED_CELLS=' A-101 , , B-201 ', создаём синглтон дважды: один объект, список без пробелов/пустых."""
        # Arrange
        with patch.dict(os.environ, {"SEED_CELLS": " A-101 , , B-201 "}):
            lk_patterns.LockerConfigSingleton._instance = None

            # Act
            cfg1 = lk_patterns.LockerConfigSingleton()
            cfg2 = lk_patterns.LockerConfigSingleton()

        # Assert
        self.assertIs(cfg1, cfg2)
        self.assertEqual(cfg1.seed_cells, ["A-101", "B-201"])

    def test_config_singleton_empty_env_returns_empty_list(self):
        """Ставим SEED_CELLS='', создаём LockerConfigSingleton: ждём seed_cells == пустой список []."""
        # Arrange
        with patch.dict(os.environ, {"SEED_CELLS": ""}):
            lk_patterns.LockerConfigSingleton._instance = None

            # Act
            cfg = lk_patterns.LockerConfigSingleton()

        # Assert
        self.assertEqual(cfg.seed_cells, [])

    def test_cell_model_request_id_without_active_assignment_returns_none(self):
        """Ячейка C1 FREE с назначением released_at задан: active_assignment и request_id должны быть None."""
        # Arrange
        cell = lk_models.CellModel(id="C1", code="A-101", status=lk_models.FREE)
        cell.assignments = [
            lk_models.CellAssignmentModel(
                cell_id="C1", request_id="REQ00001", released_at=datetime(2026, 1, 1)
            )
        ]

        # Act & Assert
        self.assertIsNone(cell.active_assignment)
        self.assertIsNone(cell.request_id)

    def test_cell_model_request_id_returns_active_assignment_request(self):
        """Ячейка OCCUPIED с двумя назначениями, одно released_at=None: request_id равен активному REQ00002."""
        # Arrange
        cell = lk_models.CellModel(id="C1", code="A-101", status=lk_models.OCCUPIED)
        cell.assignments = [
            lk_models.CellAssignmentModel(cell_id="C1", request_id="REQ00001", released_at=datetime(2026, 1, 1)),
            lk_models.CellAssignmentModel(cell_id="C1", request_id="REQ00002", released_at=None),
        ]

        # Act & Assert
        self.assertEqual(cell.request_id, "REQ00002")

    def test_create_cell_schema_exact_boundaries_pass(self):
        """Создаём CreateCellSchema с code='A' и кодом из 20 X: обе границы проходят, длина равна 20."""
        # Act
        min_cell = lk_schemas.CreateCellSchema(code="A")
        max_cell = lk_schemas.CreateCellSchema(code="X" * 20)

        # Assert
        self.assertEqual(min_cell.code, "A")
        self.assertEqual(len(max_cell.code), 20)

    def test_create_cell_schema_empty_or_too_long_raises_validation_error(self):
        """Создаём CreateCellSchema с code='' и с 21 символом: в обоих случаях ждём ValidationError."""
        # Act & Assert
        with self.assertRaises(ValidationError):
            lk_schemas.CreateCellSchema(code="")
        with self.assertRaises(ValidationError):
            lk_schemas.CreateCellSchema(code="X" * 21)

    def test_cell_action_schema_empty_or_too_long_raises_validation_error(self):
        """Создаём CellActionSchema с request_id='' и из 9 R: в обоих случаях ждём ValidationError."""
        # Act & Assert
        with self.assertRaises(ValidationError):
            lk_schemas.CellActionSchema(request_id="")
        with self.assertRaises(ValidationError):
            lk_schemas.CellActionSchema(request_id="R" * 9)


class TestCellStates(unittest.TestCase):
    """Тесты паттерна State (FreeState, OccupiedState) в locker_service."""

    def test_free_state_occupy_returns_true(self):
        """Свободная ячейка A-101 FREE: FreeState().occupy(cell, REQ00001) возвращает True."""
        # Arrange
        cell = lk_models.CellModel(code="A-101", status=lk_models.FREE)

        # Act
        changed = lk_patterns.FreeState().occupy(cell, "REQ00001")

        # Assert
        self.assertTrue(changed)

    def test_free_state_release_is_idempotent_and_returns_false(self):
        """Свободная ячейка A-101 FREE: FreeState().release(cell, REQ00001) идемпотентно возвращает False."""
        # Arrange
        cell = lk_models.CellModel(code="A-101", status=lk_models.FREE)

        # Act
        changed = lk_patterns.FreeState().release(cell, "REQ00001")

        # Assert
        self.assertFalse(changed)

    def test_occupied_state_occupy_same_request_returns_false(self):
        """Занятая ячейка с активным REQ00001: OccupiedState().occupy тем же REQ00001 возвращает False."""
        # Arrange
        cell = lk_models.CellModel(id="C1", code="A-101", status=lk_models.OCCUPIED)
        cell.assignments = [lk_models.CellAssignmentModel(cell_id="C1", request_id="REQ00001", released_at=None)]

        # Act
        changed = lk_patterns.OccupiedState().occupy(cell, "REQ00001")

        # Assert
        self.assertFalse(changed)

    def test_occupied_state_occupy_other_request_raises_409(self):
        """Занятая REQ00001: OccupiedState().occupy чужим REQ00002 ждёт HTTPException со статусом 409."""
        # Arrange
        cell = lk_models.CellModel(id="C1", code="A-101", status=lk_models.OCCUPIED)
        cell.assignments = [lk_models.CellAssignmentModel(cell_id="C1", request_id="REQ00001", released_at=None)]

        # Act & Assert
        with self.assertRaises(HTTPException) as ctx:
            lk_patterns.OccupiedState().occupy(cell, "REQ00002")
        self.assertEqual(ctx.exception.status_code, 409)

    def test_occupied_state_release_same_request_returns_true(self):
        """Занятая REQ00001: OccupiedState().release тем же REQ00001 возвращает True."""
        # Arrange
        cell = lk_models.CellModel(id="C1", code="A-101", status=lk_models.OCCUPIED)
        cell.assignments = [lk_models.CellAssignmentModel(cell_id="C1", request_id="REQ00001", released_at=None)]

        # Act
        changed = lk_patterns.OccupiedState().release(cell, "REQ00001")

        # Assert
        self.assertTrue(changed)

    def test_occupied_state_release_other_request_raises_409(self):
        """Занятая REQ00001: OccupiedState().release чужим REQ00002 ждёт HTTPException со статусом 409."""
        # Arrange
        cell = lk_models.CellModel(id="C1", code="A-101", status=lk_models.OCCUPIED)
        cell.assignments = [lk_models.CellAssignmentModel(cell_id="C1", request_id="REQ00001", released_at=None)]

        # Act & Assert
        with self.assertRaises(HTTPException) as ctx:
            lk_patterns.OccupiedState().release(cell, "REQ00002")
        self.assertEqual(ctx.exception.status_code, 409)


class TestObserversAndFacade(unittest.TestCase):
    """Тесты паттернов Observer и Facade в locker_service с моком БД."""

    def setUp(self):
        """Сбрасываем LockerConfigSingleton._instance=None перед каждым тестом, чтобы конфиг создавался заново."""
        lk_patterns.LockerConfigSingleton._instance = None

    def tearDown(self):
        """Сбрасываем LockerConfigSingleton._instance=None после теста, чтобы синглтон не тёк между тестами."""
        lk_patterns.LockerConfigSingleton._instance = None

    def test_cell_assignment_observer_occupy_adds_assignment(self):
        """Мок БД MagicMock: Observer.update по событию occupy REQ00001 делает один add с request_id и released_at=None."""
        # Arrange
        mock_db = MagicMock()
        cell = lk_models.CellModel(id="C1", code="A-101", status=lk_models.OCCUPIED)
        observer = lk_patterns.CellAssignmentObserver()

        # Act
        observer.update(mock_db, lk_patterns.CellEvent("occupy", cell, lk_models.FREE, request_id="REQ00001"))

        # Assert
        mock_db.add.assert_called_once()
        assignment = mock_db.add.call_args.args[0]
        self.assertEqual(assignment.request_id, "REQ00001")
        self.assertIsNone(assignment.released_at)

    def test_cell_assignment_observer_release_sets_released_at(self):
        """Мок БД, активная assignment REQ00001: Observer.update по release выставляет assignment.released_at."""
        # Arrange
        mock_db = MagicMock()
        assignment = lk_models.CellAssignmentModel(cell_id="C1", request_id="REQ00001", released_at=None)
        cell = lk_models.CellModel(id="C1", code="A-101", status=lk_models.FREE)
        cell.assignments = [assignment]
        observer = lk_patterns.CellAssignmentObserver()

        # Act
        observer.update(mock_db, lk_patterns.CellEvent("release", cell, lk_models.OCCUPIED, request_id="REQ00001"))

        # Assert
        self.assertIsNotNone(assignment.released_at)

    def test_cell_assignment_observer_release_without_active_assignment_is_safe(self):
        """Мок БД, assignments=[]: Observer.update по release не падает и не вызывает mock_db.add."""
        # Arrange
        mock_db = MagicMock()
        cell = lk_models.CellModel(id="C1", code="A-101", status=lk_models.FREE)
        cell.assignments = []
        observer = lk_patterns.CellAssignmentObserver()

        # Act & Assert (не должно быть AttributeError)
        observer.update(mock_db, lk_patterns.CellEvent("release", cell, lk_models.OCCUPIED, request_id="REQ00001"))
        mock_db.add.assert_not_called()

    def test_audit_log_observer_records_request_id_when_present(self):
        """Мок БД: AuditLogDbObserver.update по occupy REQ00001 пишет запись action=occupy, new_value с REQ00001."""
        # Arrange
        mock_db = MagicMock()
        cell = lk_models.CellModel(id="C1", code="A-101", status=lk_models.OCCUPIED)
        observer = lk_patterns.AuditLogDbObserver()

        # Act
        observer.update(mock_db, lk_patterns.CellEvent("occupy", cell, lk_models.FREE, request_id="REQ00001"))

        # Assert
        entry = mock_db.add.call_args.args[0]
        self.assertEqual(entry.action, "occupy")
        self.assertEqual(entry.old_value, lk_models.FREE)
        self.assertEqual(entry.new_value, "OCCUPIED (REQ00001)")

    def test_facade_seed_cells_skips_when_already_populated(self):
        """Мок БД scalars.first уже даёт CellModel C1: facade.seed_cells() не вызывает add и commit."""
        # Arrange
        mock_db = MagicMock()
        mock_db.scalars.return_value.first.return_value = lk_models.CellModel(id="C1", code="A-101", status=lk_models.FREE)
        facade = lk_patterns.LockerServiceFacade(mock_db)

        # Act
        facade.seed_cells()

        # Assert
        mock_db.add.assert_not_called()
        mock_db.commit.assert_not_called()

    def test_facade_seed_cells_populates_when_empty(self):
        """Мок БД пуста, SEED_CELLS='A-101,A-102': seed_cells() делает 4 add (2 ячейки+2 аудита) и один commit."""
        # Arrange
        mock_db = MagicMock()
        mock_db.scalars.return_value.first.return_value = None
        with patch.dict(os.environ, {"SEED_CELLS": "A-101,A-102"}):
            lk_patterns.LockerConfigSingleton._instance = None
            facade = lk_patterns.LockerServiceFacade(mock_db)

            # Act
            facade.seed_cells()

        # Assert: 2 ячейки + 2 записи audit_log = 4 add()
        self.assertEqual(mock_db.add.call_count, 4)
        mock_db.commit.assert_called_once()

    def test_facade_list_cells_empty_returns_empty_list(self):
        """Мок БД scalars.all() возвращает []: facade.list_cells(status_filter='FREE') возвращает пустой список."""
        # Arrange
        mock_db = MagicMock()
        mock_db.scalars.return_value.all.return_value = []
        facade = lk_patterns.LockerServiceFacade(mock_db)

        # Act
        cells = facade.list_cells(status_filter="FREE")

        # Assert
        self.assertEqual(cells, [])

    def test_facade_create_cell_integrity_error_rolls_back_and_raises_409(self):
        """Мок БД flush бросает IntegrityError: facade.create_cell('A-101') ждёт 409, rollback есть, commit нет."""
        # Arrange
        mock_db = MagicMock()
        mock_db.flush.side_effect = IntegrityError("dup", {}, Exception("UNIQUE constraint failed"))
        facade = lk_patterns.LockerServiceFacade(mock_db)

        # Act & Assert
        with self.assertRaises(HTTPException) as ctx:
            facade.create_cell("A-101", "ADM00001")
        self.assertEqual(ctx.exception.status_code, 409)
        mock_db.rollback.assert_called_once()
        mock_db.commit.assert_not_called()

    def test_facade_occupy_unknown_cell_raises_404(self):
        """Мок БД scalars.first=None: facade.occupy_cell('Z-999', REQ00001) ждёт HTTPException 404."""
        # Arrange
        mock_db = MagicMock()
        mock_db.scalars.return_value.first.return_value = None
        facade = lk_patterns.LockerServiceFacade(mock_db)

        # Act & Assert
        with self.assertRaises(HTTPException) as ctx:
            facade.occupy_cell("Z-999", "REQ00001")
        self.assertEqual(ctx.exception.status_code, 404)

    def test_facade_occupy_free_cell_transitions_status_and_commits(self):
        """Мок БД даёт свободную A-101: facade.occupy_cell(...,REQ00001) ставит OCCUPIED, commit и refresh один раз."""
        # Arrange
        cell = lk_models.CellModel(id="C1", code="A-101", status=lk_models.FREE)
        cell.assignments = []
        mock_db = MagicMock()
        mock_db.scalars.return_value.first.return_value = cell
        facade = lk_patterns.LockerServiceFacade(mock_db)

        # Act
        result = facade.occupy_cell("A-101", "REQ00001")

        # Assert
        self.assertEqual(result.status, lk_models.OCCUPIED)
        mock_db.commit.assert_called_once()
        mock_db.refresh.assert_called_once_with(cell)

    def test_facade_occupy_same_request_idempotent_skips_commit(self):
        """Мок БД: A-101 уже OCCUPIED с REQ00001: повторный occupy_cell тем же id не вызывает commit."""
        # Arrange
        cell = lk_models.CellModel(id="C1", code="A-101", status=lk_models.OCCUPIED)
        cell.assignments = [lk_models.CellAssignmentModel(cell_id="C1", request_id="REQ00001", released_at=None)]
        mock_db = MagicMock()
        mock_db.scalars.return_value.first.return_value = cell
        facade = lk_patterns.LockerServiceFacade(mock_db)

        # Act
        result = facade.occupy_cell("A-101", "REQ00001")

        # Assert
        self.assertEqual(result.status, lk_models.OCCUPIED)
        mock_db.commit.assert_not_called()

    def test_facade_release_occupied_cell_by_owner_transitions_to_free(self):
        """Мок БД: A-101 OCCUPIED владельцем REQ00001: release_cell ставит FREE, released_at задан, commit один раз."""
        # Arrange
        assignment = lk_models.CellAssignmentModel(cell_id="C1", request_id="REQ00001", released_at=None)
        cell = lk_models.CellModel(id="C1", code="A-101", status=lk_models.OCCUPIED)
        cell.assignments = [assignment]
        mock_db = MagicMock()
        mock_db.scalars.return_value.first.return_value = cell
        facade = lk_patterns.LockerServiceFacade(mock_db)

        # Act
        result = facade.release_cell("A-101", "REQ00001")

        # Assert
        self.assertEqual(result.status, lk_models.FREE)
        self.assertIsNotNone(assignment.released_at)
        mock_db.commit.assert_called_once()

    def test_facade_delete_cell_occupied_raises_409(self):
        """Мок БД даёт OCCUPIED A-101: facade.delete_cell ждёт HTTPException 409, mock_db.delete не вызван."""
        # Arrange
        cell = lk_models.CellModel(id="C1", code="A-101", status=lk_models.OCCUPIED)
        cell.assignments = []
        mock_db = MagicMock()
        mock_db.scalars.return_value.first.return_value = cell
        facade = lk_patterns.LockerServiceFacade(mock_db)

        # Act & Assert
        with self.assertRaises(HTTPException) as ctx:
            facade.delete_cell("A-101", "ADM00001")
        self.assertEqual(ctx.exception.status_code, 409)
        mock_db.delete.assert_not_called()

    def test_facade_delete_free_unused_cell_succeeds_and_audits(self):
        """Мок БД даёт свободную C-301 без назначений: delete_cell возвращает deleted=True, delete и commit по разу."""
        # Arrange
        cell = lk_models.CellModel(id="C1", code="C-301", status=lk_models.FREE)
        cell.assignments = []
        mock_db = MagicMock()
        mock_db.scalars.return_value.first.return_value = cell
        facade = lk_patterns.LockerServiceFacade(mock_db)

        # Act
        res = facade.delete_cell("C-301", "ADM00001")

        # Assert
        self.assertTrue(res["deleted"])
        mock_db.delete.assert_called_once_with(cell)
        mock_db.commit.assert_called_once()


if __name__ == "__main__":
    unittest.main()
