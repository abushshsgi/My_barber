from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("accounts", "0026_reenable_free_tryon_new_users"),
    ]

    operations = [
        migrations.AddField(
            model_name="adminaccount",
            name="content_role",
            field=models.CharField(
                choices=[
                    ("super_admin", "Super Admin"),
                    ("content_editor", "Content Editor"),
                    ("translator", "Translator"),
                    ("editorial_reviewer", "Editorial Reviewer"),
                    ("publisher", "Publisher"),
                    ("seo_manager", "Seo Manager"),
                ],
                db_index=True,
                default="super_admin",
                max_length=32,
            ),
        ),
    ]