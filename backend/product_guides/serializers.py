from rest_framework import serializers

from product_guides.models import Guide, UserGuideProgress


class GuideProgressWriteSerializer(serializers.Serializer):
    current_step_index = serializers.IntegerField(min_value=0)
    status = serializers.ChoiceField(
        choices=UserGuideProgress.ProgressStatus.choices,
        default=UserGuideProgress.ProgressStatus.IN_PROGRESS,
    )
    step_state = serializers.DictField(child=serializers.JSONField(), required=False)


class GuideFeedbackWriteSerializer(serializers.Serializer):
    rating = serializers.IntegerField(min_value=1, max_value=5, required=False, allow_null=True)
    comment = serializers.CharField(max_length=500, required=False, allow_blank=True, default="")
    step_stable_id = serializers.CharField(max_length=96, required=False, allow_blank=True)


class GuideListQuerySerializer(serializers.Serializer):
    audience = serializers.ChoiceField(choices=Guide.Audience.choices, default=Guide.Audience.USER)
    locale = serializers.ChoiceField(choices=("uz", "ru", "en"), default="uz")
    route = serializers.CharField(max_length=300, required=False, allow_blank=True, default="/")