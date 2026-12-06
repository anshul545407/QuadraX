import os
import asyncio
import logging

from fastapi import FastAPI, APIRouter, Request
from starlette.middleware.cors import CORSMiddleware

from core import db, client, load_settings
from seed import run_seed
import batch
import routes_relay
import routes_icc
import routes_inspector

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
logger = logging.getLogger("shadowreport")

app = FastAPI(title="ShadowReport Blind Relay", docs_url=None, redoc_url=None, openapi_url=None)
api = APIRouter(prefix="/api")


@api.get("/")
async def root():
    return {"service": "ShadowReport Blind Relay", "team": "QuadraX"}


api.include_router(routes_relay.router)
api.include_router(routes_icc.router)
api.include_router(routes_inspector.router)
app.include_router(api)

SECURITY_HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Strict-Transport-Security": "max-age=63072000; includeSubDomains",
    "Permissions-Policy": "geolocation=(), camera=(), microphone=(), interest-cohort=()",
    "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
    "Cross-Origin-Resource-Policy": "cross-origin",
}


@app.middleware("http")
async def secure_headers(request: Request, call_next):
    response = await call_next(request)
    for k, v in SECURITY_HEADERS.items():
        response.headers[k] = v
    if "server" in response.headers:
        del response.headers["server"]
    return response


app.add_middleware(
    CORSMiddleware,
    allow_credentials=False,
    allow_origins=os.environ["CORS_ORIGINS"].split(","),
    allow_methods=["GET", "POST", "PUT"],
    allow_headers=["Authorization", "Content-Type"],
    expose_headers=["Content-Length", "X-Pad-Size"],
)


@app.on_event("startup")
async def startup():
    await db.cases.create_index("case_id", unique=True)
    await db.messages.create_index([("case_id", 1), ("seq", 1)])
    await db.messages.create_index("id", unique=True)
    await db.batch_queue.create_index("id", unique=True)
    await db.attachments.create_index("id", unique=True)
    await db.users.create_index("username", unique=True)
    await load_settings()
    await run_seed()
    app.state.scheduler = asyncio.create_task(batch.scheduler_loop())
    logger.info("ShadowReport relay ready")


@app.on_event("shutdown")
async def shutdown():
    client.close()
