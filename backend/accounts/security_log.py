import logging

logger = logging.getLogger("accounts.security")


def security_event(event: str, **fields) -> None:
    logger.info("security_event %s %s", event, fields)
