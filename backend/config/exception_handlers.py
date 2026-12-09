"""DRF exception handler — throttle javoblarida `retry_after` qo‘shiladi."""

import math

from rest_framework.exceptions import Throttled
from rest_framework.views import exception_handler as drf_exception_handler


def api_exception_handler(exc, context):
    response = drf_exception_handler(exc, context)
    if not isinstance(exc, Throttled) or response is None:
        return response

    wait = getattr(exc, "wait", None)
    if wait is None:
        return response

    retry_after = max(1, math.ceil(float(wait)))
    if isinstance(response.data, dict):
        payload = dict(response.data)
    else:
        payload = {"detail": str(response.data)}
    payload.setdefault("retry_after", retry_after)
    response.data = payload
    return response