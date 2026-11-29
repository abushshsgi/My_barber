from rest_framework import serializers


class MorphAiGenerationFavoriteSerializer(serializers.Serializer):
    is_favorite = serializers.BooleanField()
