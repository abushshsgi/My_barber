"""Seed isolated DB admin + fixture for Content Studio Playwright (non-production)."""
from django.core.management.base import BaseCommand, CommandError

from accounts.models import AdminAccount


class Command(BaseCommand):
    help = "Create/update admin account for Content Studio Playwright (isolated DB only)."

    def handle(self, *args, **options):
        import os

        db_url = os.environ.get("DATABASE_URL", "")
        if "qa_verify" not in db_url and "content_studio" not in db_url and "playwright" not in db_url.lower():
            if not os.environ.get("MYSALOON_FORCE_SQLITE_TESTS"):
                raise CommandError(
                    "Refusing: set DATABASE_URL to isolated DB or MYSALOON_FORCE_SQLITE_TESTS=1"
                )
        email = "content-e2e@mysaloon.test"
        admin, created = AdminAccount.objects.get_or_create(
            email=email,
            defaults={
                "is_active": True,
                "content_role": AdminAccount.ContentRole.SUPER_ADMIN,
            },
        )
        admin.set_password("ContentE2eTest1!")
        admin.is_active = True
        admin.content_role = AdminAccount.ContentRole.SUPER_ADMIN
        admin.save()
        self.stdout.write(self.style.SUCCESS(f"Admin {email} {'created' if created else 'updated'}"))

        editor_email = "content-e2e-editor@mysaloon.test"
        editor, editor_created = AdminAccount.objects.get_or_create(
            email=editor_email,
            defaults={
                "is_active": True,
                "content_role": AdminAccount.ContentRole.CONTENT_EDITOR,
            },
        )
        editor.set_password("ContentE2eEditor1!")
        editor.is_active = True
        editor.content_role = AdminAccount.ContentRole.CONTENT_EDITOR
        editor.save()
        self.stdout.write(
            self.style.SUCCESS(f"Admin {editor_email} {'created' if editor_created else 'updated'}")
        )