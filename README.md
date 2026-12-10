![](logo/пикча3.svg)
# Система гарантийного обслуживания электротоваров

Проект представляет собой систему обработки гарантийных обращений для электротоваров. Работа идёт через три веб-кабинета: клиента, сотрудника сервиса и руководителя. Покупатель может просматривать свои покупки и создавать гарантийные заявки. Сотрудник сервиса работает с поступившими заявками и меняет их статусы. После завершения обслуживания товар можно получить через постамат. Для руководителя предусмотрен отдельный раздел со статистикой.

## Сервисы

| Сервис | Порт | Назначение | 
|---|---|---|
| [gateway](services/gateway_service/README.md) | 8000 | Принимает запросы от frontend, проверяет JWT и направляет их в нужный сервис |
| [users-service](services/users_service/README.md) | 8001 | Хранит данные пользователей, выполняет регистрацию и авторизацию |
| [catalog-service](services/catalog_service/README.md) | 8002 | Содержит каталог товаров и информацию о покупках и гарантийных сроках |
| [request-service](services/request_service/README.md) | 8003 | Создаёт гарантийные обращения и хранит информацию об изменениях их статусов |
| [locker-service](services/locker_service/README.md) | 8004 | Отвечает за ячейки постамата и операции с ними |
| [stats-service](services/stats_service/README.md) | 8005 | Собирает данные для отчётов руководителя |
| [frontend](services/frontend_service/README.md) | 8080 | Показывает веб-кабинеты клиента, сотрудника, руководителя и администратора |
| [panel](services/panel_service/README.md) | 9000 | Панель разработчика: схема проекта, статусы, ручки, таблицы |

Все внешние запросы идут через gateway (`http://127.0.0.1:8000`). Методы `/internal/*` используются только для общения сервисов между собой.

## Структура

```
services/
  catalog_service/   каталог товаров и покупки
  frontend_service/  веб-кабинеты пользователей
  gateway_service/   API Gateway
  locker_service/    ячейки постамата
  panel_service/     панель разработчика
  request_service/   сервис заявок
  stats_service/     статистика и отчёты
  users_service/     пользователи и аутентификация
requirements.txt     общие зависимости
```

## Запуск без Docker

### 1. Клонирование репозитория

```bash
git clone https://github.com/Nikita5283/electro-warranty.git
cd electro-warranty
```

### 2. Создание и активация виртуального окружения

**Linux / macOS:**
  ```bash
  python3 -m venv .venv
  source .venv/bin/activate
  ```
**Windows (PowerShell):**
```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
```
**Windows (cmd):**
```cmd
python -m venv .venv
.venv\Scripts\activate.bat
```

### 3. Установка зависимостей

```bash
pip install -r requirements.txt
```

### 4. Запуск всех сервисов
```bash
python run_local.py
```
Или каждый сервис в своём терминале на своём порту


## Запуск через Docker

### Запуск:

```bash
docker compose up --build
```

### Запуск в фоновом режиме:

```bash
docker compose up --build -d
```

### Остановка системы:

```bash
docker compose down
```

## Доступ к сервисам после запуска:

- **Веб-кабинеты (Frontend):** [http://localhost:8080](http://localhost:8080)
- **Панель разработчика:** [http://localhost:9000](http://localhost:9000)
- **API Gateway:** [http://127.0.0.1:8000/health](http://127.0.0.1:8000/health)
- **Users Service (Swagger UI):** [http://localhost:8001/docs](http://localhost:8001/docs)
- **Catalog Service (Swagger UI):** [http://localhost:8002/docs](http://localhost:8002/docs)
- **Request Service (Swagger UI):** [http://localhost:8003/docs](http://localhost:8003/docs)
- **Locker Service (Swagger UI):** [http://localhost:8004/docs](http://localhost:8004/docs)
- **Stats Service (Swagger UI):** [http://localhost:8005/docs](http://localhost:8005/docs)



## Команда

- Жуков Михаил (ИТ-1-2024)
- Орлов Никита (ИТ-2-2024)
- Стариков Марат (ИТ-2-2024)
