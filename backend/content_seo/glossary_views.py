from rest_framework import status
from rest_framework.response import Response

from accounts.permissions import IsAdmin
from ai.views import UnthrottledAPIView
from content_seo.models import ContentTranslationGlossaryTerm
from content_seo.permissions import RequireContentCapability


class AdminContentGlossaryListView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = "content.translate"

    def get(self, request):
        source = (request.query_params.get("source_locale") or "").strip()
        target = (request.query_params.get("target_locale") or "").strip()
        qs = ContentTranslationGlossaryTerm.objects.filter(is_active=True).order_by("source_term")
        if source:
            qs = qs.filter(source_locale=source)
        if target:
            qs = qs.filter(target_locale=target)
        rows = [
            {
                "id": str(row.id),
                "source_locale": row.source_locale,
                "target_locale": row.target_locale,
                "source_term": row.source_term,
                "preferred_translation": row.preferred_translation,
                "notes": row.notes,
            }
            for row in qs[:200]
        ]
        return Response({"terms": rows})

    def post(self, request):
        data = request.data or {}
        row = ContentTranslationGlossaryTerm.objects.create(
            source_locale=data.get("source_locale", "uz"),
            target_locale=data.get("target_locale", "ru"),
            source_term=(data.get("source_term") or "").strip(),
            preferred_translation=(data.get("preferred_translation") or "").strip(),
            notes=(data.get("notes") or "").strip()[:240],
        )
        return Response({"id": str(row.id)}, status=status.HTTP_201_CREATED)