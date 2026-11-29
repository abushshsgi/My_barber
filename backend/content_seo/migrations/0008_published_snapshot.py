from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("content_seo", "0007_seo_validation_runs"),
    ]

    operations = [
        migrations.AddField(
            model_name="seoarticle",
            name="published_snapshot",
            field=models.JSONField(blank=True, default=dict),
        ),
        migrations.AddField(
            model_name="seoarticle",
            name="pending_public_changes",
            field=models.BooleanField(db_index=True, default=False),
        ),
    ]