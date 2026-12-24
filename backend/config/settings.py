"""
Django settings — MyBarber API.
"""

import hashlib
import os
from datetime import timedelta
from pathlib import Path

import dj_database_url
from corsheaders.defaults import default_headers
from django.core.management.utils import get_random_secret_key

BASE_DIR = Path(__file__).resolve().parent.parent

try:
    from dotenv import load_dotenv

    load_dotenv(BASE_DIR / ".env")
except ImportError:
    pass

# Isolated SQLite QA / Content Studio CI: never touch production Redis from backend/.env.
# Private-media Redis acceptance sets PRIVATE_MEDIA_REDIS_ACCEPTANCE_URL + REDIS_URL on an isolated DB.
_private_media_acceptance = (os.environ.get("PRIVATE_MEDIA_REDIS_ACCEPTANCE_URL") or "").strip()
if _private_media_acceptance:
    os.environ["REDIS_URL"] = _private_media_acceptance
elif os.environ.get("MYSALOON_QA_ISOLATED") == "1" or os.environ.get(
    "MYSALOON_FORCE_SQLITE_TESTS"
) == "1":
    os.environ["REDIS_URL"] = ""

_secret_from_env = os.environ.get("DJANGO_SECRET_KEY", "").strip()
DEBUG = os.environ.get("DJANGO_DEBUG", "false").lower() in ("1", "true", "yes")
if _secret_from_env:
    SECRET_KEY = _secret_from_env
elif DEBUG:
    SECRET_KEY = get_random_secret_key()
else:
    from django.core.exceptions import ImproperlyConfigured

    raise ImproperlyConfigured(
        "DJANGO_SECRET_KEY is required when DJANGO_DEBUG is false."
    )
OTP_EXPOSE_CODE = os.environ.get("OTP_EXPOSE_CODE", "").lower() in ("1", "true", "yes")
OTP_EXPOSE_ALLOWLIST_ONLY = os.environ.get("OTP_EXPOSE_ALLOWLIST_ONLY", "").lower() in (
    "1",
    "true",
    "yes",
)
if not DEBUG:
    OTP_EXPOSE_CODE = False
ADMIN_MFA_REQUIRED = os.environ.get("ADMIN_MFA_REQUIRED", "").lower() in ("1", "true", "yes")
WS_AUTH_TIMEOUT_SECONDS = int(os.environ.get("WS_AUTH_TIMEOUT_SECONDS", "10"))
CUSTOMER_MOBILE_SCHEME = (
    os.environ.get("CUSTOMER_MOBILE_SCHEME", "mysaloon").strip().rstrip("://") or "mysaloon"
)

# HS256 uchun barqaror uzun kalit (qisqa DJANGO_SECRET_KEY ham RFC 7518 / PyJWT talabiga mos).
JWT_HS256_SIGNING_KEY = hashlib.sha256(SECRET_KEY.encode("utf-8")).hexdigest()

WALLET_HMAC_SECRET = os.environ.get("WALLET_HMAC_SECRET", SECRET_KEY)
WALLET_DEBUG_TOPUP_MAX = int(os.environ.get("WALLET_DEBUG_TOPUP_MAX", "1000000"))

# Bron ishga tushgach True: profil GPS sahifasi (web + native) chiqadi.
REQUIRE_PROFILE_LOCATION = os.environ.get("REQUIRE_PROFILE_LOCATION", "").lower() in (
    "1",
    "true",
    "yes",
)

# Request body size limit — salon/gallery rasmlari (telefon 8–12MB) uchun yetarli bo‘lsin.
# Env bilan override: DATA_UPLOAD_MAX_MEMORY_SIZE=20971520
DATA_UPLOAD_MAX_MEMORY_SIZE = int(
    os.environ.get("DATA_UPLOAD_MAX_MEMORY_SIZE", str(20 * 1024 * 1024))
)
FILE_UPLOAD_MAX_MEMORY_SIZE = int(
    os.environ.get("FILE_UPLOAD_MAX_MEMORY_SIZE", str(10 * 1024 * 1024))
)
DATA_UPLOAD_MAX_NUMBER_FIELDS = 1000
# Bir so‘rovdagi fayllar soni (galereya multi-upload)
FILE_UPLOAD_MAX_NUMBER_FILES = int(os.environ.get("FILE_UPLOAD_MAX_NUMBER_FILES", "40"))


def _build_allowed_hosts() -> list[str]:
    """
    DJANGO_ALLOWED_HOSTS — vergul bilan ro‘yxat.
    API_PUBLIC_HOST — maxsus API domeni (masalan api.mysaloon.uz), DisallowedHost oldini olish uchun.
    RAILWAY_PUBLIC_DOMAIN — Railway default *.railway.app host (platforma beradi).
    """
    chunks: list[str] = []
    raw = os.environ.get("DJANGO_ALLOWED_HOSTS", "localhost,127.0.0.1").strip()
    for part in raw.split(","):
        part = part.strip().strip('"').strip("'")
        if part:
            chunks.append(part)
    api_host = os.environ.get("API_PUBLIC_HOST", "").strip().strip('"').strip("'")
    if api_host:
        chunks.append(api_host.lstrip("."))
    railway_domain = os.environ.get("RAILWAY_PUBLIC_DOMAIN", "").strip()
    if railway_domain:
        chunks.append(railway_domain.strip().strip('"').strip("'"))
    seen: set[str] = set()
    out: list[str] = []
    for h in chunks:
        if h and h not in seen:
            seen.add(h)
            out.append(h)
    return out


ALLOWED_HOSTS = _build_allowed_hosts()

# Reverse proxy (Railway / Nginx / Vercel upstream) ortida request.build_absolute_uri()
# https sxemani to'g'ri aniqlashi uchun.
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
USE_X_FORWARDED_HOST = True

INSTALLED_APPS = [
    "daphne",
    "channels",
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "corsheaders",
    "rest_framework",
    "rest_framework_simplejwt",
    "django_filters",
    "control_panel.apps.ControlPanelConfig",
    "analytics.apps.AnalyticsConfig",
    "accounts",
    "barbers.apps.BarbersConfig",
    "salons.apps.SalonsConfig",
    "bookings",
    "notifications",
    "chat",
    "wallet.apps.WalletConfig",
    "subscriptions.apps.SubscriptionsConfig",
    "ai.apps.AiConfig",
    "geo.apps.GeoConfig",
    "media_store.apps.MediaStoreConfig",
    "agents.apps.AgentsConfig",
    "hair_advisor.apps.HairAdvisorConfig",
    "content_seo.apps.ContentSeoConfig",
    "product_guides.apps.ProductGuidesConfig",
    "ops_monitoring.apps.OpsMonitoringConfig",
    "platform_releases.apps.PlatformReleasesConfig",
]

GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "").strip()
# Vaqtinchalik Explore rasm generatsiya (production: DEBUG=false + secret)
EXPLORE_GEN_SECRET = os.environ.get("EXPLORE_GEN_SECRET", "").strip()

_api_public_base = os.environ.get("API_PUBLIC_BASE_URL", "").strip().strip('"').strip("'").rstrip("/")
if not _api_public_base:
    _api_host = os.environ.get("API_PUBLIC_HOST", "").strip().strip('"').strip("'")
    if _api_host:
        _api_public_base = f"https://{_api_host.lstrip('.')}"
API_PUBLIC_BASE_URL = _api_public_base
def _looks_like_google_maps_key(key: str) -> bool:
    return key.startswith("AIza") and len(key) >= 30


_google_maps_key = os.environ.get("GOOGLE_MAPS_API_KEY", "").strip()
_legacy_dgis_key = os.environ.get("DGIS_API_KEY", "").strip()
if _looks_like_google_maps_key(_google_maps_key):
    GOOGLE_MAPS_API_KEY = _google_maps_key
elif _looks_like_google_maps_key(_legacy_dgis_key):
    GOOGLE_MAPS_API_KEY = _legacy_dgis_key
else:
    # Prefer empty over leftover 2GIS UUIDs (they break Maps JS with InvalidKeyMapError).
    GOOGLE_MAPS_API_KEY = _google_maps_key if _google_maps_key.startswith("AIza") else ""
# Legacy aliases — prefer GOOGLE_MAPS_API_KEY.
DGIS_API_KEY = GOOGLE_MAPS_API_KEY
_dgis_mapgl = os.environ.get("DGIS_MAPGL_KEY", "").strip()
DGIS_MAPGL_KEY = (
    _dgis_mapgl
    if _looks_like_google_maps_key(_dgis_mapgl)
    else GOOGLE_MAPS_API_KEY
)
# Scan + tahlil: faqat gemini-2.5-flash (AI Studio kalit)
GEMINI_MODEL = os.environ.get("GEMINI_MODEL", "gemini-2.5-flash").strip() or "gemini-2.5-flash"
# Morf AI chat — arzon Flash-Lite
GEMINI_CHAT_MODEL = (
    os.environ.get("GEMINI_CHAT_MODEL", "gemini-2.5-flash-lite").strip()
    or "gemini-2.5-flash-lite"
)
# Morf AI chat bron taklifi. false = chatbot yozilish/bron action'ini rad etadi.
BOOKING_ENABLED = os.environ.get("BOOKING_ENABLED", "false").strip().lower() in {
    "1",
    "true",
    "yes",
    "on",
}
AI_USD_TO_UZS = os.environ.get("AI_USD_TO_UZS", "11857").strip() or "11857"
GEMINI_TTS_MODEL = (
    os.environ.get("GEMINI_TTS_MODEL", "gemini-2.5-flash-preview-tts").strip()
    or "gemini-2.5-flash-preview-tts"
)

# Try-on rasmi Runware orqali. Chat, tahlil, Explore va Studio Gemini/Vertex da qoladi.
VERTEX_PROJECT_ID = os.environ.get("VERTEX_PROJECT_ID", "").strip()
VERTEX_LOCATION = os.environ.get("VERTEX_LOCATION", "us-central1").strip() or "us-central1"
VERTEX_IMAGE_MODEL = (
    os.environ.get("VERTEX_IMAGE_MODEL", "gemini-3.1-flash-lite-image").strip()
    or "gemini-3.1-flash-lite-image"
)
# Morf AI Studio tahrir — eng arzon flash-lite (~$0.03). Qimmatroq kerak bo'lsa env.
# Default: gemini-3.1-flash-lite-image | Flash: gemini-3.1-flash-image | Pro: gemini-3-pro-image
STUDIO_EDIT_IMAGE_MODEL = (
    os.environ.get("STUDIO_EDIT_IMAGE_MODEL", "gemini-3.1-flash-lite-image").strip()
    or "gemini-3.1-flash-lite-image"
)
# gemini-3.1-flash-lite-image faqat global endpoint da (us-central1 da 404)
VERTEX_IMAGE_LOCATION = os.environ.get("VERTEX_IMAGE_LOCATION", "global").strip() or "global"
VERTEX_SERVICE_ACCOUNT_JSON = os.environ.get("VERTEX_SERVICE_ACCOUNT_JSON", "").strip()
GOOGLE_APPLICATION_CREDENTIALS = os.environ.get("GOOGLE_APPLICATION_CREDENTIALS", "").strip()

# User Capacitor FCM (legacy key yoki HTTP v1 service account).
FCM_SERVER_KEY = os.environ.get("FCM_SERVER_KEY", "").strip()
FCM_PROJECT_ID = os.environ.get("FCM_PROJECT_ID", "").strip()
FIREBASE_SERVICE_ACCOUNT_JSON = os.environ.get("FIREBASE_SERVICE_ACCOUNT_JSON", "").strip()

# Try-on Redis navbat (REDIS_URL bo'lsa yoqiladi)
TRYON_QUEUE_ENABLED = os.environ.get("TRYON_QUEUE_ENABLED", "true").lower() in (
    "1",
    "true",
    "yes",
)
# 10k+ odam navbatga sig'adi. To'lib qolsa 503, 429 emas.
TRYON_QUEUE_MAX_DEPTH = int(os.environ.get("TRYON_QUEUE_MAX_DEPTH", "20000"))
TRYON_JOB_TTL_SECONDS = int(os.environ.get("TRYON_JOB_TTL_SECONDS", "21600"))
# Process soni (RAM). Thread soni — slot kutish; Runware slotlari global limiterda.
try:
    _tryon_workers = int(os.environ.get("TRYON_WORKER_COUNT", "2") or "2")
except ValueError:
    _tryon_workers = 2
TRYON_WORKER_COUNT = max(1, min(_tryon_workers, 8))
try:
    _tryon_concurrency = int(os.environ.get("TRYON_WORKER_CONCURRENCY", "3") or "3")
except ValueError:
    _tryon_concurrency = 3
TRYON_WORKER_CONCURRENCY = max(1, min(_tryon_concurrency, 32))
try:
    _tryon_provider_conc = int(os.environ.get("TRYON_PROVIDER_CONCURRENCY", "4") or "4")
except ValueError:
    _tryon_provider_conc = 4
TRYON_PROVIDER_CONCURRENCY = max(1, min(_tryon_provider_conc, 32))
try:
    _tryon_provider_cap = int(os.environ.get("TRYON_PROVIDER_CONCURRENCY_CAP", "4") or "4")
except ValueError:
    _tryon_provider_cap = 4
TRYON_PROVIDER_CONCURRENCY_CAP = max(1, min(_tryon_provider_cap, 16))
try:
    _tryon_max_retries = int(os.environ.get("TRYON_MAX_RETRIES", "6") or "6")
except ValueError:
    _tryon_max_retries = 6
TRYON_MAX_RETRIES = max(0, min(_tryon_max_retries, 12))
try:
    _tryon_rate_cap = int(os.environ.get("TRYON_RATE_LIMIT_MAX_RETRIES", "12") or "12")
except ValueError:
    _tryon_rate_cap = 12
TRYON_RATE_LIMIT_MAX_RETRIES = max(1, min(_tryon_rate_cap, 24))
try:
    _tryon_timeout = int(os.environ.get("TRYON_REQUEST_TIMEOUT", "180") or "180")
except ValueError:
    _tryon_timeout = 180
TRYON_REQUEST_TIMEOUT = max(30, min(_tryon_timeout, 240))
try:
    _tryon_cooldown = int(os.environ.get("TRYON_RATE_LIMIT_COOLDOWN", "15") or "15")
except ValueError:
    _tryon_cooldown = 15
TRYON_RATE_LIMIT_COOLDOWN = max(1, min(_tryon_cooldown, 120))
try:
    _tryon_lease = int(os.environ.get("TRYON_LEASE_SECONDS", "480") or "480")
except ValueError:
    _tryon_lease = 240
TRYON_LEASE_SECONDS = max(60, min(_tryon_lease, 600))
TRYON_TIMEOUT_MAX_ATTEMPTS = max(
    1,
    min(int(os.environ.get("TRYON_TIMEOUT_MAX_ATTEMPTS", "2") or "2"), 6),
)
try:
    _tryon_dedupe = int(os.environ.get("TRYON_DEDUPE_SECONDS", "30") or "30")
except ValueError:
    _tryon_dedupe = 30
TRYON_DEDUPE_SECONDS = max(5, min(_tryon_dedupe, 120))
# auto = Vertex birinchi, so'ng Studio. vertex/studio — majburiy tanlov.
IMAGE_GENERATION_PROVIDER = (
    os.environ.get("IMAGE_GENERATION_PROVIDER", "auto").strip().lower() or "auto"
)
# Navbat 429/5xx dan keyin boshqa provider (faqat vaqtinchalik xatolar).
IMAGE_PROVIDER_FALLBACK = os.environ.get("IMAGE_PROVIDER_FALLBACK", "false").lower() in (
    "1",
    "true",
    "yes",
)
# Morf Try-On. Boshqa image provider ga fallback yo'q.
TRYON_PROVIDER = (os.environ.get("TRYON_PROVIDER", "runware").strip().lower() or "runware")
RUNWARE_API_KEY = os.environ.get("RUNWARE_API_KEY", "").strip()
RUNWARE_API_URL = (
    os.environ.get("RUNWARE_API_URL", "https://api.runware.ai/v1").strip()
    or "https://api.runware.ai/v1"
)
# Default: Pruna P-Image-Edit (prunaai:2@1). No FLUX fallback for Try-On.
RUNWARE_TRYON_MODEL = (
    os.environ.get("RUNWARE_TRYON_MODEL", "prunaai:2@1").strip() or "prunaai:2@1"
)
RUNWARE_TRYON_FALLBACK_MODELS = os.environ.get("RUNWARE_TRYON_FALLBACK_MODELS", "").strip()
try:
    _runware_width = int(os.environ.get("RUNWARE_TRYON_WIDTH", "896") or "896")
except ValueError:
    _runware_width = 896
try:
    _runware_height = int(os.environ.get("RUNWARE_TRYON_HEIGHT", "1184") or "1184")
except ValueError:
    _runware_height = 1184
try:
    _runware_timeout = int(os.environ.get("RUNWARE_TRYON_TIMEOUT", "120") or "120")
except ValueError:
    _runware_timeout = 120
RUNWARE_TRYON_WIDTH = max(128, min(_runware_width, 4096))
RUNWARE_TRYON_HEIGHT = max(128, min(_runware_height, 4096))
try:
    _runware_steps = int(os.environ.get("RUNWARE_TRYON_STEPS", "16") or "16")
except ValueError:
    _runware_steps = 16
RUNWARE_TRYON_STEPS = max(1, min(_runware_steps, 50))
RUNWARE_TRYON_TIMEOUT = max(30, min(_runware_timeout, 240))
# Validated at request time. 3.5 is the documented FLUX.2 klein default.
RUNWARE_TRYON_CFG_SCALE = os.environ.get("RUNWARE_TRYON_CFG_SCALE", "3.5").strip() or "3.5"
RUNWARE_TRYON_NEGATIVE_PROMPT_ENABLED = os.environ.get(
    "RUNWARE_TRYON_NEGATIVE_PROMPT_ENABLED", "true"
).strip().lower() in ("1", "true", "yes", "on")
RUNWARE_TRYON_NEGATIVE_PROMPT = os.environ.get("RUNWARE_TRYON_NEGATIVE_PROMPT", "").strip()
RUNWARE_TRYON_SEED_MODE = (
    os.environ.get("RUNWARE_TRYON_SEED_MODE", "auto").strip().lower() or "auto"
)
RUNWARE_TRYON_TEST_SEED = os.environ.get("RUNWARE_TRYON_TEST_SEED", "12345").strip() or "12345"
# "default" is internal: the scheduler field is omitted and the model default is used.
RUNWARE_TRYON_SCHEDULER = os.environ.get("RUNWARE_TRYON_SCHEDULER", "default").strip() or "default"
RUNWARE_TRYON_OUTPUT_FORMAT = os.environ.get("RUNWARE_TRYON_OUTPUT_FORMAT", "JPG").strip() or "JPG"
RUNWARE_TRYON_MAX_COST_USD = os.environ.get("RUNWARE_TRYON_MAX_COST_USD", "0.012").strip() or "0.012"
# strength is unsupported on Try-On edit models; values are logged and never sent.
RUNWARE_TRYON_STRENGTH = os.environ.get("RUNWARE_TRYON_STRENGTH", "").strip()
# Off by default: show Runware output without face compositing (matches Playground).
TRYON_FACE_RESTORE = os.environ.get("TRYON_FACE_RESTORE", "false").strip().lower() in (
    "1",
    "true",
    "yes",
    "on",
)
# Off by default: no lower-frame paste (avoids jaw-line seams).
TRYON_SCENE_LOCK = os.environ.get("TRYON_SCENE_LOCK", "false").strip().lower() in (
    "1",
    "true",
    "yes",
    "on",
)
# Off by default: single inference like Playground (no hair-echo second pass).
RUNWARE_TRYON_INCLUDE_COST = os.environ.get("RUNWARE_TRYON_INCLUDE_COST", "false").strip().lower() in (
    "1",
    "true",
    "yes",
    "on",
)
# When true, skip preserve/retry post-processing; only JPEG-normalize Runware bytes.
TRYON_RAW_OUTPUT = os.environ.get("TRYON_RAW_OUTPUT", "true").strip().lower() in (
    "1",
    "true",
    "yes",
    "on",
)
# One extra generation after a failed alignment check. Off so cost does not rise silently.
try:
    _tryon_paid_qc = int(os.environ.get("TRYON_MAX_PAID_QC_RETRIES", "1") or "1")
except ValueError:
    _tryon_paid_qc = 1
TRYON_MAX_PAID_QC_RETRIES = max(0, min(_tryon_paid_qc, 3))

RUNWARE_TRYON_QUALITY_RETRY = os.environ.get("RUNWARE_TRYON_QUALITY_RETRY", "false").strip().lower() in (
    "1",
    "true",
    "yes",
    "on",
)
# One extra generation when QC says the hair barely changed (echoed selfie).
TRYON_HAIR_CHANGE_RETRY = os.environ.get("TRYON_HAIR_CHANGE_RETRY", "false").strip().lower() in (
    "1",
    "true",
    "yes",
    "on",
)
# Empty follows DEBUG. Logs dimensions and pipeline flags, never image bytes.
_tryon_diagnostics = os.environ.get("TRYON_DIAGNOSTICS", "").strip().lower()
TRYON_DIAGNOSTICS = (
    None
    if _tryon_diagnostics == ""
    else _tryon_diagnostics in ("1", "true", "yes", "on")
)
# Empty or 0 uses TRYON_PROVIDER_CONCURRENCY. Above that, new jobs start on a reserve model.
RUNWARE_TRYON_OVERFLOW_DEPTH = os.environ.get("RUNWARE_TRYON_OVERFLOW_DEPTH", "").strip()
# Try-On prompt pipeline: pruna = P-Image-Edit (max 2000); v2 = style lock; legacy = long stack.
TRYON_PROMPT_VERSION = os.environ.get("TRYON_PROMPT_VERSION", "pruna").strip().lower() or "pruna"
# Legacy: selfie + catalog image for non-Pruna edit models only. Pruna always uses selfie + text prompt.
RUNWARE_TRYON_DUAL_REFERENCE = os.environ.get("RUNWARE_TRYON_DUAL_REFERENCE", "false").strip().lower() in (
    "1",
    "true",
    "yes",
    "on",
)
# Grayscale-blend catalog reference so the model does not copy catalog hair/background color.
RUNWARE_TRYON_CATALOG_DESATURATE = os.environ.get("RUNWARE_TRYON_CATALOG_DESATURATE", "true").strip().lower() in (
    "1",
    "true",
    "yes",
    "on",
)
# Pruna P-Image-Edit only: providerSettings.prunaai.turbo (faster, may reduce detail).
RUNWARE_TRYON_PRUNA_TURBO = os.environ.get("RUNWARE_TRYON_PRUNA_TURBO", "false").strip().lower() in (
    "1",
    "true",
    "yes",
    "on",
)

# Morf AI kvota. Default o‘chiq — faqat lokal test uchun "true" qiling.
MORPH_ENTITLEMENT_BYPASS = os.environ.get("MORPH_ENTITLEMENT_BYPASS", "false").lower() in (
    "1",
    "true",
    "yes",
)
# Draft maqolani ochiq API ga chiqarmaydi. Faqat lokal ko'rik uchun "true".
_content_ai_mock_raw = os.environ.get("CONTENT_AI_MOCK_ONLY")
if _content_ai_mock_raw is None:
    # Production: allow live Gemini when key is configured; local DEBUG keeps mock unless overridden.
    CONTENT_AI_MOCK_ONLY = DEBUG
else:
    CONTENT_AI_MOCK_ONLY = _content_ai_mock_raw.lower() in (
        "1",
        "true",
        "yes",
    )
CONTENT_AI_PROVIDER = (os.environ.get("CONTENT_AI_PROVIDER", "gemini") or "gemini").strip().lower()
CONTENT_AI_MODEL = (os.environ.get("CONTENT_AI_MODEL", "gemini-2.5-flash-lite") or "gemini-2.5-flash-lite").strip()
CONTENT_AI_DAILY_BUDGET_USD = os.environ.get("CONTENT_AI_DAILY_BUDGET_USD", "5").strip() or "5"
CONTENT_AI_FIXTURE_MODE = os.environ.get("CONTENT_AI_FIXTURE_MODE", "false").lower() in (
    "1",
    "true",
    "yes",
)
CONTENT_AI_JOB_TIMEOUT_SEC = int(os.environ.get("CONTENT_AI_JOB_TIMEOUT_SEC", "90") or "90")
CONTENT_AI_QUEUE_ENABLED = os.environ.get("CONTENT_AI_QUEUE_ENABLED", "true").lower() in (
    "1",
    "true",
    "yes",
)
CONTENT_AI_FORCE_SYNC = os.environ.get("CONTENT_AI_FORCE_SYNC", "false").lower() in (
    "1",
    "true",
    "yes",
)

GOOGLE_GSC_PROPERTY_URL = (os.environ.get("GOOGLE_GSC_PROPERTY_URL", "") or "").strip()
GOOGLE_GSC_SERVICE_ACCOUNT_JSON = (os.environ.get("GOOGLE_GSC_SERVICE_ACCOUNT_JSON", "") or "").strip()
GOOGLE_GSC_SERVICE_ACCOUNT_FILE = (os.environ.get("GOOGLE_GSC_SERVICE_ACCOUNT_FILE", "") or "").strip()

GOOGLE_GA4_PROPERTY_ID = (os.environ.get("GOOGLE_GA4_PROPERTY_ID", "") or "").strip()
GOOGLE_GA4_SERVICE_ACCOUNT_JSON = (os.environ.get("GOOGLE_GA4_SERVICE_ACCOUNT_JSON", "") or "").strip()
GOOGLE_GA4_SERVICE_ACCOUNT_FILE = (os.environ.get("GOOGLE_GA4_SERVICE_ACCOUNT_FILE", "") or "").strip()

CONTENT_DRAFT_PREVIEW = os.environ.get("CONTENT_DRAFT_PREVIEW", "false").lower() in (
    "1",
    "true",
    "yes",
)
# Parvarish / Tarkib — default yopiq. Faqat lokal test uchun true.
MORPH_CARE_ACCESS_DEBUG = os.environ.get("MORPH_CARE_ACCESS_DEBUG", "false").lower() in (
    "1",
    "true",
    "yes",
)
# Ovozli suhbat — vaqtincha yopiq. Flag o‘chirilsa yana faqat pullik obuna.
MORPH_VOICE_TEMPORARILY_DISABLED = os.environ.get(
    "MORPH_VOICE_TEMPORARILY_DISABLED", "true"
).lower() in (
    "1",
    "true",
    "yes",
)
# Morf AI Studio — vaqtincha yopiq (obuna katalogidan ham olinadi).
MORPH_STUDIO_TEMPORARILY_DISABLED = os.environ.get(
    "MORPH_STUDIO_TEMPORARILY_DISABLED", "true"
).lower() in (
    "1",
    "true",
    "yes",
)

MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
    "config.middleware.CrossOriginResourcePolicyMiddleware",
    "config.middleware.AuthCookieMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"

# WebSocket guruhlari: productionda Railway Redis plugin → REDIS_URL
from config.redis_url import get_redis_url, redis_channel_layer_hosts, redis_client_kwargs

_REDIS_URL = get_redis_url()
if _REDIS_URL:
    CHANNEL_LAYERS = {
        "default": {
            "BACKEND": "channels_redis.core.RedisChannelLayer",
            "CONFIG": {
                "hosts": redis_channel_layer_hosts(_REDIS_URL),
            },
        },
    }
else:
    CHANNEL_LAYERS = {
        "default": {
            "BACKEND": "channels.layers.InMemoryChannelLayer",
        },
    }

# OTP throttles and phone_auth cache — productionda REDIS_URL bilan bir xil Redis ishlatiladi.
if _REDIS_URL:
    CACHES = {
        "default": {
            "BACKEND": "django.core.cache.backends.redis.RedisCache",
            "LOCATION": _REDIS_URL,
            "KEY_PREFIX": "mysaloon",
            "TIMEOUT": 8,
            "OPTIONS": redis_client_kwargs(),
        }
    }
else:
    CACHES = {
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
            "LOCATION": "mysaloon-default",
            "TIMEOUT": 8,
        }
    }

if os.environ.get("MYSALOON_QA_ISOLATED") == "1":
    CHANNEL_LAYERS = {
        "default": {
            "BACKEND": "channels.layers.InMemoryChannelLayer",
        },
    }
    CACHES = {
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
            "LOCATION": "mysaloon-isolated-qa",
            "TIMEOUT": 8,
        }
    }

if os.environ.get("DATABASE_URL"):
    DATABASES = {"default": dj_database_url.config(conn_max_age=600)}
    # Railway / PgBouncer: server-side cursor xatoliklarini oldini oladi.
    DATABASES["default"]["DISABLE_SERVER_SIDE_CURSORS"] = True
else:
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": BASE_DIR / "db.sqlite3",
        }
    }

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {
        "NAME": "django.contrib.auth.password_validation.MinimumLengthValidator",
        "OPTIONS": {"min_length": 8},
    },
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

# Argon2id when the package is installed. Existing PBKDF2 hashes keep working
# and are upgraded on the next successful password check.
try:
    import argon2  # noqa: F401

    PASSWORD_HASHERS = [
        "django.contrib.auth.hashers.Argon2PasswordHasher",
        "django.contrib.auth.hashers.PBKDF2PasswordHasher",
        "django.contrib.auth.hashers.PBKDF2SHA1PasswordHasher",
        "django.contrib.auth.hashers.BCryptSHA256PasswordHasher",
    ]
except ImportError:
    pass

LANGUAGE_CODE = "en-us"
TIME_ZONE = "Asia/Tashkent"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
# Lokal / test / production: papka bo‘lmasa WhiteNoise va pytest ogohlantirish beradi.
try:
    STATIC_ROOT.mkdir(parents=True, exist_ok=True)
except OSError:
    pass
# DEBUG=false bo'lsa ham admin CSS ishlashi: collectstatic bo'lmasa, app staticlari topiladi
WHITENOISE_USE_FINDERS = True
if DEBUG:
    STATICFILES_STORAGE = "django.contrib.staticfiles.storage.StaticFilesStorage"
else:
    STATICFILES_STORAGE = "whitenoise.storage.CompressedStaticFilesStorage"

MEDIA_URL = "/media/"
# Railway Volume bo‘lsa RAILWAY_VOLUME_MOUNT_PATH avtomatik beriladi (masalan /app/media).
# Volume faqat legacy/serve uchun; yangi yuklamalar default Postgresda.
_volume_mount = os.environ.get("RAILWAY_VOLUME_MOUNT_PATH", "").strip()
MEDIA_ROOT = Path(_volume_mount) if _volume_mount else (BASE_DIR / "media")
if _volume_mount:
    try:
        MEDIA_ROOT.mkdir(parents=True, exist_ok=True)
    except OSError:
        pass

# Media persistence:
# 1) USE_S3_MEDIA=true → S3/R2
# 2) USE_LOCAL_MEDIA=true → lokal disk (faqat aniq so‘ralganda)
# 3) default → Postgres DatabaseMediaStorage (Neon) — deployda yo‘qolmaydi
# Eslatma: DEBUG=true bo‘lsa ham Neon/prod da DB — disk ephemeral.
USE_S3_MEDIA = os.environ.get("USE_S3_MEDIA", "").lower() in ("1", "true", "yes")
_force_db_media = os.environ.get("USE_DB_MEDIA", "").lower() in ("1", "true", "yes")
_force_local_media = os.environ.get("USE_LOCAL_MEDIA", "").lower() in ("1", "true", "yes")
_database_url = os.environ.get("DATABASE_URL", "") or os.environ.get("DATABASE_PRIVATE_URL", "")
_is_managed_db = any(
    host in _database_url
    for host in ("neon.tech", "railway", "amazonaws.com", "supabase.co", "postgres.railway")
)
USE_DB_MEDIA = False

if USE_S3_MEDIA:
    INSTALLED_APPS.append("storages")
    AWS_ACCESS_KEY_ID = os.environ.get("AWS_ACCESS_KEY_ID", "")
    AWS_SECRET_ACCESS_KEY = os.environ.get("AWS_SECRET_ACCESS_KEY", "")
    AWS_STORAGE_BUCKET_NAME = os.environ.get("AWS_STORAGE_BUCKET_NAME", "")
    AWS_S3_REGION_NAME = os.environ.get("AWS_S3_REGION_NAME", "eu-central-1")
    AWS_S3_ENDPOINT_URL = os.environ.get("AWS_S3_ENDPOINT_URL", "").strip() or None
    AWS_S3_CUSTOM_DOMAIN = os.environ.get("AWS_S3_CUSTOM_DOMAIN", "").strip() or None
    AWS_DEFAULT_ACL = None
    AWS_QUERYSTRING_AUTH = False
    AWS_S3_FILE_OVERWRITE = False
    STORAGES = {
        "default": {
            "BACKEND": "storages.backends.s3boto3.S3Boto3Storage",
        },
        "staticfiles": {
            "BACKEND": STATICFILES_STORAGE if not DEBUG else "django.contrib.staticfiles.storage.StaticFilesStorage",
        },
    }
    if AWS_S3_CUSTOM_DOMAIN:
        MEDIA_URL = f"https://{AWS_S3_CUSTOM_DOMAIN}/"
    elif AWS_STORAGE_BUCKET_NAME and not AWS_S3_ENDPOINT_URL:
        MEDIA_URL = f"https://{AWS_STORAGE_BUCKET_NAME}.s3.{AWS_S3_REGION_NAME}.amazonaws.com/"
elif _force_local_media:
    # Faqat aniq so‘ralganda lokal disk
    USE_DB_MEDIA = False
elif _force_db_media or not DEBUG or _is_managed_db:
    # Production / Neon / managed Postgres — baytlar StoredMedia jadvalida
    USE_DB_MEDIA = True
    STORAGES = {
        "default": {
            "BACKEND": "media_store.storage.DatabaseMediaStorage",
        },
        "staticfiles": {
            "BACKEND": STATICFILES_STORAGE if not DEBUG else "django.contrib.staticfiles.storage.StaticFilesStorage",
        },
    }

# External payments (Click / Payme) — see wallet/payments.py
# Payme vaqtincha to'xtatilgan: yangi chek/checkout yaratilmaydi, mavjud cheklar faqat tekshiriladi.
# Qayta yoqish: PAYME_ENABLED=true (integratsiya kodi, modellar va migratsiyalar saqlangan).
PAYME_ENABLED = os.environ.get("PAYME_ENABLED", "").lower() in ("1", "true", "yes")
CLICK_MERCHANT_ID = os.environ.get("CLICK_MERCHANT_ID", "").strip()
CLICK_SERVICE_ID = os.environ.get("CLICK_SERVICE_ID", "").strip()
CLICK_SECRET_KEY = os.environ.get("CLICK_SECRET_KEY", "").strip()
PAYME_MERCHANT_ID = os.environ.get("PAYME_MERCHANT_ID", "").strip()
# Subscribe API kassa paroli. Payme kabinetda "merchant key" / "kassa key" deb yoziladi.
PAYME_SECRET_KEY = (
    os.environ.get("PAYME_SECRET_KEY", "").strip()
    or os.environ.get("PAYME_MERCHANT_KEY", "").strip()
)
# Haqiqiy kassa: PAYME_ALLOW_LIVE=true + live URL + merchant id/key (VPS .env).
PAYME_ALLOW_LIVE = os.environ.get("PAYME_ALLOW_LIVE", "").lower() in ("1", "true", "yes")
_payme_sandbox_raw = os.environ.get("PAYME_SANDBOX", "").strip().lower()
if _payme_sandbox_raw:
    PAYME_SANDBOX = _payme_sandbox_raw in ("1", "true", "yes")
else:
    PAYME_SANDBOX = not PAYME_ALLOW_LIVE
PAYME_API_URL = os.environ.get("PAYME_API_URL", "").strip()
PAYME_CHECKOUT_BASE = os.environ.get("PAYME_CHECKOUT_BASE", "").strip()
PAYME_IKPU_CODE = os.environ.get("PAYME_IKPU_CODE", "").strip()
PAYME_PACKAGE_CODE = os.environ.get("PAYME_PACKAGE_CODE", "").strip()
PAYME_VAT_PERCENT = os.environ.get("PAYME_VAT_PERCENT", "").strip()
PAYME_RECEIPT_TTL_MINUTES = int(os.environ.get("PAYME_RECEIPT_TTL_MINUTES", "60"))
ANALYTICS_SESSION_IDLE_MINUTES = int(os.environ.get("ANALYTICS_SESSION_IDLE_MINUTES", "30"))
ANALYTICS_FUNNEL_WINDOW_DAYS = int(os.environ.get("ANALYTICS_FUNNEL_WINDOW_DAYS", "7"))
ANALYTICS_ABANDON_AFTER_MINUTES = int(os.environ.get("ANALYTICS_ABANDON_AFTER_MINUTES", str(24 * 60)))
ANALYTICS_EVENT_RETENTION_DAYS = int(os.environ.get("ANALYTICS_EVENT_RETENTION_DAYS", "180"))
ANALYTICS_MIN_SAMPLE = int(os.environ.get("ANALYTICS_MIN_SAMPLE", "30"))
ANALYTICS_CACHE_SECONDS = int(os.environ.get("ANALYTICS_CACHE_SECONDS", "30"))
ANALYTICS_REALTIME_CACHE_SECONDS = int(os.environ.get("ANALYTICS_REALTIME_CACHE_SECONDS", "10"))
ANALYTICS_INGEST_PER_MINUTE = int(os.environ.get("ANALYTICS_INGEST_PER_MINUTE", "120"))
# Google Play Billing huquqiy tasdiq bo'lmaguncha Android tashqi AI obuna checkout yopiq.
GOOGLE_PLAY_AI_IAP_ELIGIBLE = os.environ.get("GOOGLE_PLAY_AI_IAP_ELIGIBLE", "").lower() in (
    "1",
    "true",
    "yes",
)

# Manual card top-up (company receiving card) — o'chirilgan: karta/chek UI yo'q.
MANUAL_CARD_TOPUP_ENABLED = os.environ.get("MANUAL_CARD_TOPUP_ENABLED", "").lower() in (
    "1",
    "true",
    "yes",
)
WALLET_RECEIVING_CARD_NUMBER = os.environ.get("WALLET_RECEIVING_CARD_NUMBER", "").strip()
WALLET_RECEIVING_CARDHOLDER = os.environ.get("WALLET_RECEIVING_CARDHOLDER", "").strip()
WALLET_RECEIVING_BANK = os.environ.get("WALLET_RECEIVING_BANK", "").strip()
WALLET_MERCHANT_REF = os.environ.get("WALLET_MERCHANT_REF", "MYSALOON").strip() or "MYSALOON"
WALLET_DEPOSIT_ALERT_EMAIL = os.environ.get("WALLET_DEPOSIT_ALERT_EMAIL", "").strip()

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

AUTH_USER_MODEL = "accounts.User"

# Sovg'a karta dizayn to'lovi tushadigan platforma hisobi (email).
PLATFORM_WALLET_EMAIL = os.environ.get(
    "PLATFORM_WALLET_EMAIL", "platform-wallet@mysaloon.internal"
).strip()

REST_FRAMEWORK = {
    "EXCEPTION_HANDLER": "config.exception_handlers.api_exception_handler",
    "DEFAULT_AUTHENTICATION_CLASSES": (
        "accounts.admin_auth.AdminJWTAuthentication",
        "agents.auth.AgentJWTAuthentication",
        "barbers.barber_auth.BarberJWTAuthentication",
        "accounts.soft_jwt.SoftUserJWTAuthentication",
    ),
    "DEFAULT_PERMISSION_CLASSES": ("rest_framework.permissions.IsAuthenticated",),
    "DEFAULT_FILTER_BACKENDS": ("django_filters.rest_framework.DjangoFilterBackend",),
    "DEFAULT_PAGINATION_CLASS": "rest_framework.pagination.PageNumberPagination",
    "PAGE_SIZE": 50,
    "DEFAULT_THROTTLE_CLASSES": (
        "accounts.throttles.ApiAnonRateThrottle",
        "accounts.throttles.ApiUserRateThrottle",
    ),
    "DEFAULT_THROTTLE_RATES": {
        "anon": "60/minute",
        "user": "300/minute",
        "auth": "12/minute",
        "phone_send": "20/hour",
        "phone_send_per_number": "5/hour",
        "phone_verify": "15/minute",
        "phone_verify_per_number": "12/hour",
        "phone_check": "20/minute",
        "account_deletion_request": "5/hour",
        "account_deletion_verify": "10/minute",
        "ai_generate": "20/minute",
        "barber_check": "15/minute",
        "salon_search": "60/minute",
        "salon_join": "20/minute",
        "wallet_gift": "30/minute",
        "wallet_topup": "20/minute",
        "wallet_card_init": "5/hour",
        "wallet_card_claim": "10/hour",
        "subscription_checkout": "10/hour",
        "subscription_confirm": "20/hour",
        "subscription_cancel": "10/hour",
        "subscription_ip": "30/hour",
        "barber_shop_checkout": "8/hour",
        "barber_shop_confirm": "15/hour",
        "barber_shop_claim_trial": "5/hour",
        "barber_shop_ip": "40/hour",
        "barber_write": "60/minute",
        "barber_payout": "3/hour",
        "barber_broadcast": "5/day",
        "barber_promo": "20/day",
        "referral": "60/minute",
        "wallet_qr_pay": "12/minute",
        "wallet_qr_resolve": "30/minute",
    },
}

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=30),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=30),
    "ROTATE_REFRESH_TOKENS": True,
    "SIGNING_KEY": JWT_HS256_SIGNING_KEY,
}

def _normalize_cors_origin(part: str) -> str:
    """Vercel/Railway .env da qo'shtirnoq yoki oxiridagi / tufayli CORS mos kelmasligi oldini olish."""
    part = part.strip().strip('"').strip("'")
    return part.rstrip("/")


def _cors_allowed_origins():
    """
    Har bir frontend uchun alohida o'zgaruvchi (tavsiya):
      FRONTEND_USER_ORIGIN, FRONTEND_ADMIN_ORIGIN, FRONTEND_BARBER_ORIGIN
    Har biri bitta URL yoki vergul bilan bir nechta URL bo'lishi mumkin.
    Qo'shimcha yoki eski deploylar uchun: CORS_ALLOWED_ORIGINS (vergul bilan ro'yxat).
    Hech biri bo'lmasa — lokal dev portlari uchun defaultlar (3000–3003, Vite 5173).
    """
    chunks: list[str] = []
    for key in (
        "FRONTEND_USER_ORIGIN",
        "FRONTEND_ADMIN_ORIGIN",
        "FRONTEND_BARBER_ORIGIN",
    ):
        raw = os.environ.get(key, "").strip()
        if raw:
            for part in raw.split(","):
                part = _normalize_cors_origin(part)
                if part:
                    chunks.append(part)
    legacy = os.environ.get("CORS_ALLOWED_ORIGINS", "").strip()
    if legacy:
        for part in legacy.split(","):
            part = _normalize_cors_origin(part)
            if part:
                chunks.append(part)
    if not chunks:
        chunks = [
            "http://localhost:3000",
            "http://127.0.0.1:3000",
            "http://localhost:3001",
            "http://127.0.0.1:3001",
            "http://localhost:3002",
            "http://127.0.0.1:3002",
            "http://localhost:3003",
            "http://127.0.0.1:3003",
            "http://localhost:5173",
            "http://127.0.0.1:5173",
        ]
    for prod_origin in (
        "https://www.mysaloon.uz",
        "https://mysaloon.uz",
        "https://partner.mysaloon.uz",
        "https://admin.mysaloon.uz",
    ):
        chunks.append(prod_origin)
    # Lokal / Expo web preview originlari.
    chunks.extend(
        [
            "https://localhost",
            "http://localhost",
        ]
    )
    seen: set[str] = set()
    out: list[str] = []
    for o in chunks:
        if o not in seen:
            seen.add(o)
            out.append(o)
    return out


CORS_ALLOWED_ORIGINS = _cors_allowed_origins()
CSRF_TRUSTED_ORIGINS = list(CORS_ALLOWED_ORIGINS)
CORS_ALLOW_CREDENTIALS = True
# Frontend JWT so'rovlarida X-Session-Id yuboradi — preflight uchun ruxsat kerak.
CORS_ALLOW_HEADERS = (*default_headers, "x-session-id", "x-explore-gen-secret")
CORS_PREFLIGHT_MAX_AGE = 86400
# Devda (lokal) Vite/Next preview portlari tez-tez o'zgaradi — CORS bilan blok bo'lmasin.
# Productionda esa yuqoridagi allowlist (FRONTEND_* / CORS_ALLOWED_ORIGINS) ishlaydi.
CORS_ALLOW_ALL_ORIGINS = DEBUG

RESEND_API_KEY = os.environ.get("RESEND_API_KEY", "").strip()

# Railway / boshqa bulutda SMTP (465/587) tashqi ulanish bilan timeout ko'pincha blok — Resend HTTPS (443).
if RESEND_API_KEY:
    EMAIL_BACKEND = "config.resend_email_backend.ResendEmailBackend"
else:
    EMAIL_BACKEND = os.environ.get(
        "EMAIL_BACKEND", "django.core.mail.backends.console.EmailBackend"
    )
EMAIL_HOST = os.environ.get("EMAIL_HOST", "")
EMAIL_PORT = int(os.environ.get("EMAIL_PORT", "587"))
EMAIL_USE_TLS = os.environ.get("EMAIL_USE_TLS", "true").lower() == "true"
EMAIL_USE_SSL = os.environ.get("EMAIL_USE_SSL", "false").lower() == "true"
EMAIL_HOST_USER = os.environ.get("EMAIL_HOST_USER", "")
EMAIL_HOST_PASSWORD = os.environ.get("EMAIL_HOST_PASSWORD", "")
DEFAULT_FROM_EMAIL = os.environ.get("DEFAULT_FROM_EMAIL", "noreply@mybarber.local")
# Sartarosh email tasdiq xatlari (From — Resend yoki SMTP ikkalasida ham kerak).
BARBER_FROM_EMAIL = os.environ.get("BARBER_FROM_EMAIL", "").strip() or DEFAULT_FROM_EMAIL

# Email tasdiq havolasi (barber frontend). Localhost CORS originlari havolaga tushmasin.
PROD_BARBER_APP_BASE = "https://partner.mysaloon.uz"


def _is_local_origin(origin: str) -> bool:
    lower = (origin or "").lower()
    return (
        "localhost" in lower
        or "127.0.0.1" in lower
        or "0.0.0.0" in lower
        or "[::1]" in lower
    )


def _barber_public_app_base() -> str:
    """
    FRONTEND_BARBER_ORIGIN dan birinchi ochiq (non-localhost) URL.
    Railway .env da ba'zan `http://localhost:3003,https://partner.mysaloon.uz` bo'ladi —
    email havolasi hech qachon localhost bo'lmasin (prod).
    """
    raw = os.environ.get("FRONTEND_BARBER_ORIGIN", "").strip()
    candidates: list[str] = []
    if raw:
        for part in raw.split(","):
            part = _normalize_cors_origin(part)
            if part:
                candidates.append(part)
    for origin in candidates:
        if not _is_local_origin(origin):
            return origin
    if DEBUG:
        if candidates:
            return candidates[0]
        return "http://localhost:3003"
    return PROD_BARBER_APP_BASE


BARBER_APP_PUBLIC_BASE = _barber_public_app_base()

# Partner mobil ilova (Expo) — email deep link: mysaloonpartner://verify-email?token=...
BARBER_MOBILE_VERIFY_SCHEME = (
    os.environ.get("BARBER_MOBILE_VERIFY_SCHEME", "mysaloonpartner").strip().rstrip("://")
    or "mysaloonpartner"
)

# --- Test database (pytest / manage.py test) ---
# Never run automated tests against production Neon/Railway unless explicitly allowed.
import sys as _sys

_RUNNING_TESTS = "test" in _sys.argv or os.environ.get("MYSALOON_PYTEST", "").lower() in ("1", "true", "yes")
_RUNNING_EVAL = "evaluate_scanner" in _sys.argv
MYSALOON_TESTING = bool(_RUNNING_TESTS or _RUNNING_EVAL)
if not DEBUG and not MYSALOON_TESTING:
    _email_backend_name = str(EMAIL_BACKEND)
    if "console" in _email_backend_name or (
        "smtp" in _email_backend_name and not str(EMAIL_HOST or "").strip() and not RESEND_API_KEY
    ):
        EMAIL_BACKEND = "config.fail_closed_email.FailClosedEmailBackend"
if _RUNNING_TESTS or _RUNNING_EVAL:
    _test_db_url = (os.environ.get("TEST_DATABASE_URL") or "").strip()
    _allow_remote_tests = os.environ.get("MYSALOON_ALLOW_REMOTE_TEST_DB", "").lower() in ("1", "true", "yes")
    _force_sqlite_tests = os.environ.get("MYSALOON_FORCE_SQLITE_TESTS", "").lower() in ("1", "true", "yes")

    if _test_db_url:
        DATABASES = {"default": dj_database_url.config(default=_test_db_url, conn_max_age=0)}
        DATABASES["default"]["DISABLE_SERVER_SIDE_CURSORS"] = True
    elif _force_sqlite_tests or (_is_managed_db and not _allow_remote_tests):
        DATABASES = {
            "default": {
                "ENGINE": "django.db.backends.sqlite3",
                "NAME": BASE_DIR / "test_db.sqlite3",
            }
        }
    # else: keep DATABASE_URL / SQLite dev default — Django creates `test_*` on that server
    HAIR_ADVISOR_SYNC_AGGREGATION = True
else:
    HAIR_ADVISOR_SYNC_AGGREGATION = os.environ.get("HAIR_ADVISOR_SYNC_AGGREGATION", "").lower() in (
        "1",
        "true",
        "yes",
    )

# Hair Advisor LLM: default no paid/live calls unless explicitly enabled.
HAIR_ADVISOR_EXPLAIN_PROVIDER = os.environ.get("HAIR_ADVISOR_EXPLAIN_PROVIDER", "auto").strip().lower()
HAIR_ADVISOR_ALLOW_LIVE_LLM = os.environ.get("HAIR_ADVISOR_ALLOW_LIVE_LLM", "").lower() in (
    "1",
    "true",
    "yes",
)

if not DEBUG:
    SECURE_SSL_REDIRECT = os.environ.get("DJANGO_SECURE_SSL_REDIRECT", "true").lower() in (
        "1",
        "true",
        "yes",
    )
    SECURE_HSTS_SECONDS = int(os.environ.get("DJANGO_HSTS_SECONDS", "31536000"))
    SECURE_HSTS_INCLUDE_SUBDOMAINS = True
    SECURE_CONTENT_TYPE_NOSNIFF = True
    SECURE_BROWSER_XSS_FILTER = True
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    X_FRAME_OPTIONS = "DENY"

