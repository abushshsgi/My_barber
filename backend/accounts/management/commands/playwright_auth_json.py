"""Emit JWT JSON for Playwright (isolated QA DB only)."""
from __future__ import annotations

import json
import os
from datetime import datetime, timedelta, timezone

from django.contrib.auth.hashers import make_password
from django.core.management.base import BaseCommand, CommandError

from accounts.models import User
from accounts.views_phone_auth import _auth_success_body
from ai.models import HairCareProfile
from subscriptions.models import UserSubscription
from subscriptions.plans import PLAN_PLUS


class Command(BaseCommand):
    help = "Stdout: {access, refresh, session_id?, user} for Playwright seeding."

    def handle(self, *args, **options):
        db_url = os.environ.get("DATABASE_URL", "")
        if "qa_verify_8001" not in db_url and os.environ.get("MYSALOON_QA_ISOLATED") != "1":
            raise CommandError("Refusing: set DATABASE_URL=qa_verify_8001 or MYSALOON_QA_ISOLATED=1")

        phone = "+998900000199"
        password = "PlaywrightIsolated1!"
        user, _ = User.objects.update_or_create(
            phone=phone,
            defaults={
                "username": "playwright_isolated",
                "email": "playwright_isolated@mysaloon.uz",
                "full_name": "Playwright Isolated",
                "role": User.Role.USER,
                "is_active": True,
                "password": make_password(password),
            },
        )
        HairCareProfile.objects.update_or_create(
            user=user,
            defaults={"condition": "normal", "texture": "straight", "color_status": "natural"},
        )
        now = datetime.now(timezone.utc)
        sub_active = UserSubscription.objects.filter(
            user=user,
            status=UserSubscription.Status.ACTIVE,
            plan_code=PLAN_PLUS,
        ).first()
        if not sub_active or (sub_active.ends_at and sub_active.ends_at < now):
            UserSubscription.objects.filter(user=user).update(status=UserSubscription.Status.EXPIRED)
            UserSubscription.objects.create(
                user=user,
                plan_code=PLAN_PLUS,
                status=UserSubscription.Status.ACTIVE,
                source=UserSubscription.Source.ADMIN,
                starts_at=now,
                ends_at=now + timedelta(days=30),
                price_uzs=0,
            )
        body = _auth_success_body(user, is_new=False, request=None)
        self.stdout.write(json.dumps(body))