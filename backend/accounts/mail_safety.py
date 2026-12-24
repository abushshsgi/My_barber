import logging

from django.conf import settings
from django.core.mail import send_mail

logger = logging.getLogger(__name__)


def email_delivery_configured() -> bool:
    backend = str(getattr(settings, "EMAIL_BACKEND", "") or "")
    if "console" in backend or "locmem" in backend:
        return True
    if getattr(settings, "RESEND_API_KEY", ""):
        return True
    host = str(getattr(settings, "EMAIL_HOST", "") or "").strip()
    password = str(getattr(settings, "EMAIL_HOST_PASSWORD", "") or "").strip()
    return bool(host and password)


def send_sensitive_mail(subject: str, body: str, to_email: str) -> bool:
    if not email_delivery_configured():
        logger.warning("email delivery is not configured")
        return False
    try:
        sent = send_mail(
            subject,
            body,
            settings.DEFAULT_FROM_EMAIL,
            [to_email],
            fail_silently=False,
        )
        return bool(sent)
    except Exception:
        logger.exception("sensitive mail failed")
        return False
