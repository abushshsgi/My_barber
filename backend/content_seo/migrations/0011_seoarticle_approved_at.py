from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("content_seo", "0010_content_ai_p1_analytics"),
    ]

    operations = [
        migrations.AddField(
            model_name="seoarticle",
            name="approved_at",
            field=models.DateTimeField(
                blank=True,
                db_index=True,
                help_text="Editorial approve — required before schedule/publish.",
                null=True,
            ),
        ),
    ]