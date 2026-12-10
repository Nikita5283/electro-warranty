import os
from pathlib import Path

from fastapi import FastAPI, Response
from fastapi.staticfiles import StaticFiles

app = FastAPI(
    title="Electro-Warranty Web Cabinets",
    description="Веб-кабинеты клиента, сотрудника сервиса, руководителя и администратора",
    version="1.0.0",
)

PUBLIC_GATEWAY_URL = os.getenv("PUBLIC_GATEWAY_URL", "").strip()


@app.get("/health", tags=["System"])
def health_check():
    return {"status": "ok", "service": "frontend-service"}


@app.get("/config.js", include_in_schema=False)
def frontend_config():
    if PUBLIC_GATEWAY_URL:
        js = f'window.APP_CONFIG = {{ gatewayUrl: "{PUBLIC_GATEWAY_URL}" }};\n'
    else:
        js = 'window.APP_CONFIG = { gatewayUrl: `${window.location.protocol}//${window.location.hostname}:8000` };\n'
    return Response(content=js, media_type="application/javascript")


app.mount("/", StaticFiles(directory=Path(__file__).parent / "static", html=True), name="static")
