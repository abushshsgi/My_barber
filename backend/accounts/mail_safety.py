"""Send mail that contains secrets without logging the body."""

import logging

from django.conf import settings
from django.core.mail import send_mail

logger = logging.getLogger(__name__)


def _backend_name() -> str:
    return str(getattr(settings, "EMAIL_BACKEND", ""))


def email_delivery_configured() -> bool:
    backend = _backend_name()
    if "fail_closed" in backend:
        return False
    if "console" in backend:
        return bool(settings.DEBUG or getattr(settings, "MYSALOON_TESTING", False))
    if "smtp" in backend and not str(getattr(settings, "EMAIL_HOST", "") or "").strip():
        return False
    return True


def send_sensitive_mail(subject: str, body: str, recipient: str) -> bool:
    if not email_delivery_configured():
        logger.error("Email delivery is not configured")
        return False
    try:
        send_mail(
            subject,
            body,
            settings.DEFAULT_FROM_EMAIL,
            [recipient],
            fail_silently=False,
        )
        return True
    except Exception as exc:
        logger.error("Email delivery failed (%s)", type(exc).__name__)
        return False
