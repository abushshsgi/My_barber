from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("ai", "0037_tryontask"),
    ]

    operations = [
        migrations.AddField(
            model_name="morphaigenerationentry",
            name="favorited_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="morphaigenerationentry",
            name="is_favorite",
            field=models.BooleanField(db_index=True, default=False),
        ),
        migrations.AddIndex(
            model_name="morphaigenerationentry",
            index=models.Index(
                fields=["user", "is_favorite", "-favorited_at"],
                name="ai_morphgen_user_fav_idx",
            ),
        ),
    ]