"""Mijoz ro'yxatdan o'tish usuli — klassifikatsiya va admin analitikasi.

Manba ustuvorligi:
1. ``User.signup_provider`` — akkaunt yaratilgan paytda yoziladi ("recorded").
2. Legacy yozuvlar (maydon bo'sh): faqat bir ma'noli identifikatorlar to'plamidan
   xulosa qilinadi ("inferred"). Bir nechta identifikator bo'lsa — "unknown".

Telegram = telefon raqami + OTP oqimi (``/auth/telegram/*``); Telegram user ID saqlanmaydi.
Hech qachon parol, hash, OTP yoki token qaytarilmaydi.
"""

from __future__ import annotations

from datetime import date, datetime, time, timedelta

from django.db.models import Case, CharField, Count, IntegerField, Q, QuerySet, Value, When
from django.db.models.functions import TruncDate, TruncMonth
from django.utils import timezone

from accounts.email_utils import INTERNAL_EMAIL_SUFFIX, is_internal_email
from accounts.models import User

METHODS = ("google", "telegram", "email", "unknown")
RECORDED_METHODS = frozenset(User.SignupProvider.values)

RANGE_KEYS = ("today", "7d", "30d", "year", "custom")
MAX_CUSTOM_RANGE_DAYS = 366 * 5


# --- SQL ifodalari -----------------------------------------------------------

def _q_google() -> Q:
    return Q(google_sub__isnull=False) & ~Q(google_sub="")


def _q_phone() -> Q:
    return Q(phone__isnull=False) & ~Q(phone="")


def _q_real_email() -> Q:
    return ~Q(email="") & ~Q(email__iendswith=INTERNAL_EMAIL_SUFFIX)


def _q_password() -> Q:
    # Django unusable password prefiksi "!" — hash qiymatining o'zi o'qilmaydi.
    return ~Q(password__startswith="!") & ~Q(password="")


def _q_email_otp() -> Q:
    return _q_real_email() & Q(email_verified_at__isnull=False) & ~_q_google()


def registration_method_expr() -> Case:
    return Case(
        When(signup_provider__in=list(RECORDED_METHODS), then="signup_provider"),
        When(_q_google() & ~_q_phone(), then=Value("google")),
        When(_q_phone() & ~_q_google() & ~_q_real_email(), then=Value("telegram")),
        When(_q_real_email() & ~_q_google() & ~_q_phone(), then=Value("email")),
        default=Value("unknown"),
        output_field=CharField(),
    )


def registration_source_expr() -> Case:
    return Case(
        When(signup_provider__in=list(RECORDED_METHODS), then=Value("recorded")),
        When(_q_google() & ~_q_phone(), then=Value("inferred")),
        When(_q_phone() & ~_q_google() & ~_q_real_email(), then=Value("inferred")),
        When(_q_real_email() & ~_q_google() & ~_q_phone(), then=Value("inferred")),
        default=Value("unknown"),
        output_field=CharField(),
    )


def _flag(q: Q) -> Case:
    return Case(When(q, then=Value(1)), default=Value(0), output_field=IntegerField())


def auth_methods_count_expr():
    """Mustaqil identifikatorlar soni: Google, telefon, email (parol yoki OTP — bitta identifikator)."""
    return _flag(_q_google()) + _flag(_q_phone()) + _flag(_q_password() | _q_email_otp())


def annotate_registration(qs: QuerySet) -> QuerySet:
    return qs.annotate(
        reg_method=registration_method_expr(),
        reg_source=registration_source_expr(),
        auth_methods_count=auth_methods_count_expr(),
    )


# --- Python (bitta obyekt uchun, SQL bilan bir xil qoida) --------------------

def _has_google(user: User) -> bool:
    return bool((user.google_sub or "").strip())


def _has_phone(user: User) -> bool:
    return bool((user.phone or "").strip())


def _has_real_email(user: User) -> bool:
    return bool(user.email) and not is_internal_email(user.email)


def _has_password(user: User) -> bool:
    try:
        return bool(user.has_usable_password())
    except Exception:
        return False


def registration_info(user: User) -> tuple[str, str]:
    """(method, source) — source: recorded | inferred | unknown."""
    recorded = (getattr(user, "signup_provider", "") or "").strip()
    if recorded in RECORDED_METHODS:
        return recorded, "recorded"
    g, p, e = _has_google(user), _has_phone(user), _has_real_email(user)
    if g and not p:
        return "google", "inferred"
    if p and not g and not e:
        return "telegram", "inferred"
    if e and not g and not p:
        return "email", "inferred"
    return "unknown", "unknown"


def auth_methods(user: User) -> list[str]:
    """Hozir shu akkauntga kirish imkonini beradigan usullar."""
    out: list[str] = []
    if _has_google(user):
        out.append("google")
    if _has_phone(user):
        out.append("telegram")
    if _has_password(user):
        out.append("password")
    if _has_real_email(user) and user.email_verified_at is not None and not _has_google(user):
        out.append("email_otp")
    return out


def identity_count(methods: list[str]) -> int:
    has_email_identity = "password" in methods or "email_otp" in methods
    return int("google" in methods) + int("telegram" in methods) + int(has_email_identity)


def build_registration_fields(user: User) -> dict:
    method, source = registration_info(user)
    methods = auth_methods(user)
    return {
        "registration_method": method,
        "registration_method_source": source,
        "auth_methods": methods,
        "multiple_providers": identity_count(methods) >= 2,
    }


def apply_registration_filter(qs: QuerySet, value: str) -> QuerySet:
    value = (value or "").strip().lower()
    if value in METHODS:
        return annotate_registration(qs).filter(reg_method=value)
    if value == "multiple":
        return annotate_registration(qs).filter(auth_methods_count__gte=2)
    return qs


# --- Analitika ---------------------------------------------------------------

class RangeError(ValueError):
    pass


def _parse_date(raw: str | None) -> date | None:
    if not raw:
        return None
    try:
        return date.fromisoformat(raw.strip())
    except ValueError as exc:
        raise RangeError("Sana formati YYYY-MM-DD bo'lishi kerak.") from exc


def resolve_range(key: str | None, date_from: str | None, date_to: str | None) -> tuple[str, date, date]:
    today = timezone.localdate()
    key = (key or "30d").strip().lower()
    if key not in RANGE_KEYS:
        raise RangeError("Noma'lum davr.")
    if key == "today":
        return key, today, today
    if key == "7d":
        return key, today - timedelta(days=6), today
    if key == "30d":
        return key, today - timedelta(days=29), today
    if key == "year":
        return key, today.replace(month=1, day=1), today
    start = _parse_date(date_from)
    end = _parse_date(date_to) or today
    if start is None:
        raise RangeError("Maxsus davr uchun boshlanish sanasi kerak.")
    if start > end:
        raise RangeError("Boshlanish sanasi tugash sanasidan keyin bo'lmasin.")
    if (end - start).days > MAX_CUSTOM_RANGE_DAYS:
        raise RangeError("Davr 5 yildan oshmasin.")
    return key, start, end


def _day_start(d: date) -> datetime:
    return timezone.make_aware(datetime.combine(d, time.min))


def _client_users() -> QuerySet:
    return User.objects.filter(role=User.Role.USER)


def _method_counts(qs: QuerySet) -> dict:
    row = annotate_registration(qs).aggregate(
        total=Count("id"),
        google=Count("id", filter=Q(reg_method="google")),
        telegram=Count("id", filter=Q(reg_method="telegram")),
        email=Count("id", filter=Q(reg_method="email")),
        unknown=Count("id", filter=Q(reg_method="unknown")),
        multiple=Count("id", filter=Q(auth_methods_count__gte=2)),
        recorded=Count("id", filter=Q(reg_source="recorded")),
        inferred=Count("id", filter=Q(reg_source="inferred")),
    )
    return {k: int(v or 0) for k, v in row.items()}


def build_registration_analytics(range_key: str | None, date_from: str | None, date_to: str | None) -> dict:
    key, start, end = resolve_range(range_key, date_from, date_to)
    start_dt, end_dt = _day_start(start), _day_start(end + timedelta(days=1))

    base = _client_users()
    in_range = base.filter(date_joined__gte=start_dt, date_joined__lt=end_dt)
    summary = _method_counts(in_range)

    today = timezone.localdate()
    week_start = today - timedelta(days=today.weekday())
    month_start = today.replace(day=1)
    periods = base.aggregate(
        all_time=Count("id"),
        today=Count("id", filter=Q(date_joined__gte=_day_start(today))),
        this_week=Count("id", filter=Q(date_joined__gte=_day_start(week_start))),
        this_month=Count("id", filter=Q(date_joined__gte=_day_start(month_start))),
    )

    total = summary["total"]
    methods = [
        {
            "method": m,
            "count": summary[m],
            "percent": round(summary[m] * 100.0 / total, 1) if total else 0.0,
        }
        for m in METHODS
    ]

    granularity = "day" if (end - start).days <= 92 else "month"
    trunc = TruncDate("date_joined") if granularity == "day" else TruncMonth("date_joined")
    rows = (
        annotate_registration(in_range)
        .annotate(bucket=trunc)
        .values("bucket")
        .annotate(
            total=Count("id"),
            google=Count("id", filter=Q(reg_method="google")),
            telegram=Count("id", filter=Q(reg_method="telegram")),
            email=Count("id", filter=Q(reg_method="email")),
            unknown=Count("id", filter=Q(reg_method="unknown")),
        )
        .order_by("bucket")
    )
    by_bucket: dict[date, dict] = {}
    for row in rows:
        bucket = row["bucket"]
        if isinstance(bucket, datetime):
            bucket = timezone.localtime(bucket).date() if timezone.is_aware(bucket) else bucket.date()
        by_bucket[bucket] = row

    trend: list[dict] = []
    cursor = start if granularity == "day" else start.replace(day=1)
    while cursor <= end:
        row = by_bucket.get(cursor, {})
        trend.append(
            {
                "date": cursor.isoformat(),
                "total": int(row.get("total") or 0),
                "google": int(row.get("google") or 0),
                "telegram": int(row.get("telegram") or 0),
                "email": int(row.get("email") or 0),
                "unknown": int(row.get("unknown") or 0),
            }
        )
        if granularity == "day":
            cursor += timedelta(days=1)
        else:
            cursor = (cursor.replace(day=28) + timedelta(days=4)).replace(day=1)

    return {
        "generated_at": timezone.now().isoformat(),
        "range": {
            "key": key,
            "date_from": start.isoformat(),
            "date_to": end.isoformat(),
            "granularity": granularity,
        },
        "periods": {k: int(v or 0) for k, v in periods.items()},
        "summary": summary,
        "methods": methods,
        "trend": trend,
        "data_quality": {
            "recorded": summary["recorded"],
            "inferred": summary["inferred"],
            "unknown": summary["unknown"],
        },
    }
