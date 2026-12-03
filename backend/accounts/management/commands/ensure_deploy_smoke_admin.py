"""Sync least-privilege deploy smoke AdminAccount from environment (production ops only)."""

from django.core.management.base import BaseCommand, CommandError

from accounts.models import AdminAccount

DEFAULT_SMOKE_EMAIL = "deploy-smoke@mysaloon.uz"


class Command(BaseCommand):
    help = (
        "Create/update deploy smoke AdminAccount from MYSALOON_DEPLOY_ADMIN_EMAIL/PASSWORD "
        "(requires MYSALOON_ALLOW_DEPLOY_SMOKE_ADMIN=1)."
    )

    def handle(self, *args, **options):
        import os

        if os.environ.get("MYSALOON_ALLOW_DEPLOY_SMOKE_ADMIN") != "1":
            raise CommandError("Set MYSALOON_ALLOW_DEPLOY_SMOKE_ADMIN=1 to run on this environment.")

        email = (os.environ.get("MYSALOON_DEPLOY_ADMIN_EMAIL") or DEFAULT_SMOKE_EMAIL).strip().lower()
        password = os.environ.get("MYSALOON_DEPLOY_ADMIN_PASSWORD") or ""
        if len(password) < 12:
            raise CommandError("MYSALOON_DEPLOY_ADMIN_PASSWORD must be at least 12 characters.")

        admin, created = AdminAccount.objects.get_or_create(
            email=email,
            defaults={
                "is_active": True,
                "content_role": AdminAccount.ContentRole.CONTENT_EDITOR,
            },
        )
        admin.set_password(password)
        admin.is_active = True
        admin.content_role = AdminAccount.ContentRole.CONTENT_EDITOR
        admin.save()
        self.stdout.write(
            self.style.SUCCESS(f"Deploy smoke admin {'created' if created else 'updated'}: {email}")
        )