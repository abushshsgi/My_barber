"""Production email backend used when no real delivery service is configured.

The exception text never includes the message body, so verification and
recovery links cannot leak through logs.
"""

from django.core.mail.backends.base import BaseEmailBackend


class EmailDeliveryUnavailable(RuntimeError):
    pass


class FailClosedEmailBackend(BaseEmailBackend):
    def send_messages(self, email_messages):
        count = len(email_messages or [])
        raise EmailDeliveryUnavailable(
            f"Email delivery is not configured ({count} message(s) not sent)."
        )
