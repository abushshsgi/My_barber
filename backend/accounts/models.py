import uuid

from django.contrib.auth.models import AbstractUser
from django.db import models

from .account_deletion import AccountDeletionRequest
from .uz_regions import UzRegion


def avatar_upload_to(instance, filename: str) -> str:
    """Har yuklash yangi URL — kesh va boshqa qurilma eski rasmni ushlab qolmasin."""
    ext = "jpg"
    if isinstance(filename, str) and "." in filename:
        raw = filename.rsplit(".", 1)[-1].lower()
        if raw in {"jpg", "jpeg", "png", "webp"}:
            ext = "jpg" if raw == "jpeg" else raw
    owner = getattr(instance, "pk", None) or "new"
    return f"avatars/{owner}-{uuid.uuid4().hex[:12]}.{ext}"


class User(AbstractUser):
    """Mijoz: telefon + OTP orqali kirish; ichki email sintetik bo'lishi mumkin."""

    class Role(models.TextChoices):
        """Faqat mijoz (mijoz app). Sartarosh — barbers.Barber; admin — AdminAccount."""

        USER = "USER", "User"

    email = models.EmailField(unique=True)
    phone = models.CharField(max_length=32, blank=True, null=True, unique=True)
    full_name = models.CharField(max_length=255, blank=True)
    role = models.CharField(
        max_length=20, choices=Role.choices, default=Role.USER, db_index=True
    )
    avatar = models.ImageField(upload_to=avatar_upload_to, blank=True, null=True)
    region = models.CharField(
        max_length=32,
        choices=UzRegion.choices,
        blank=True,
        default="",
        db_index=True,
    )
    birth_year = models.PositiveSmallIntegerField(null=True, blank=True)

    class Gender(models.TextChoices):
        MALE = "male", "Male"
        FEMALE = "female", "Female"

    gender = models.CharField(
        max_length=16,
        blank=True,
        default="",
        choices=Gender.choices,
        db_index=True,
    )
    latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    onboarding_completed = models.BooleanField(default=False, db_index=True)
    email_verified_at = models.DateTimeField(null=True, blank=True)
    google_sub = models.CharField(
        max_length=64, blank=True, null=True, unique=True, db_index=True
    )

    class SignupProvider(models.TextChoices):
        GOOGLE = "google", "Google"
        TELEGRAM = "telegram", "Telegram (telefon OTP)"
        EMAIL = "email", "Email"

    # Akkaunt yaratilgan paytdagi provayder. Bo'sh = yozuv bu maydondan oldin yaratilgan (legacy).
    signup_provider = models.CharField(
        max_length=16, blank=True, default="", choices=SignupProvider.choices
    )
    referral_code = models.CharField(
        max_length=12, blank=True, null=True, unique=True, db_index=True
    )
    referred_by = models.ForeignKey(
        "self",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="referred_users",
    )
    # Do'st taklifi → 1 generatsiya krediti (obunasiz try-on uchun).
    morph_referral_credits = models.PositiveIntegerField(default=0)
    # Morf AI chat — obunasiz bir martalik 10k token (oylik/kunlik emas).
    morph_chat_free_tokens_used = models.PositiveIntegerField(default=0)
    # Tarixiy: bir martalik bepul try-on. Yangi userlar eligible emas.
    morph_free_tryon_eligible = models.BooleanField(default=True)
    morph_free_tryon_used_at = models.DateTimeField(null=True, blank=True, db_index=True)

    @property
    def morph_free_tryon_used(self) -> int:
        """0/1 — bepul try-on ishlatilganmi (eski integer maydon o‘rniga)."""
        return 1 if self.morph_free_tryon_used_at else 0

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["username"]

    class Meta(AbstractUser.Meta):
        indexes = [
            models.Index(fields=["date_joined"], name="accounts_user_joined_idx"),
        ]

    def __str__(self):
        return self.email


class UserAddress(models.Model):
    """Mijoz saqlangan manzillari — asosiy manzil profil region/GPS bilan sinxron."""

    class Label(models.TextChoices):
        HOME = "home", "Uy"
        WORK = "work", "Ofis"
        OTHER = "other", "Boshqa"

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="addresses")
    label = models.CharField(max_length=16, choices=Label.choices, default=Label.HOME)
    custom_label = models.CharField(max_length=64, blank=True, default="")
    address_line = models.CharField(max_length=512)
    region = models.CharField(max_length=32, choices=UzRegion.choices, db_index=True)
    latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    is_default = models.BooleanField(default=False, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-is_default", "-updated_at"]

    def __str__(self) -> str:
        return f"{self.user_id}: {self.address_line[:40]}"


class LaunchInterest(models.Model):
    """Viloyatda salon yo'q — foydalanuvchi talabi (tez orada Mysaloon)."""

    class Source(models.TextChoices):
        ONBOARDING = "onboarding", "Onboarding"
        ADDRESS = "address", "Manzil"
        HOME = "home", "Bosh sahifa"

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="launch_interests")
    region = models.CharField(max_length=32, choices=UzRegion.choices, db_index=True)
    latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    city_label = models.CharField(max_length=128, blank=True, default="")
    message = models.TextField(blank=True, default="")
    source = models.CharField(max_length=16, choices=Source.choices, default=Source.ONBOARDING)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(fields=["user", "region"], name="uniq_launch_interest_user_region"),
        ]

    def __str__(self) -> str:
        return f"{self.user_id} @ {self.region}"


class FamilyMember(models.Model):
    """Oilaviy profil — tez bron qilish uchun yaqinlar."""

    class Relation(models.TextChoices):
        SPOUSE = "spouse", "Turmush o'rtog'i"
        CHILD = "child", "Farzand"
        PARENT = "parent", "Ota-ona"
        SIBLING = "sibling", "Aka/uka"
        OTHER = "other", "Boshqa"

    class Audience(models.TextChoices):
        MEN = "men", "Erkaklar"
        WOMEN = "women", "Ayollar"
        UNISEX = "unisex", "Hammasi"

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="family_members")
    name = models.CharField(max_length=128)
    relation = models.CharField(max_length=16, choices=Relation.choices, default=Relation.OTHER)
    audience = models.CharField(max_length=16, choices=Audience.choices, default=Audience.UNISEX)
    phone = models.CharField(max_length=32, blank=True, default="")
    sort_order = models.PositiveSmallIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["sort_order", "name", "id"]

    def __str__(self) -> str:
        return f"{self.user_id}: {self.name}"


class SkinProfile(models.Model):
    """Mijoz teri profili — Morf AI kosmetika INCI skani uchun."""

    class SkinType(models.TextChoices):
        DRY = "dry", "Dry"
        OILY = "oily", "Oily"
        COMBINATION = "combination", "Combination"
        NORMAL = "normal", "Normal"

    class Sensitivity(models.TextChoices):
        LOW = "low", "Low"
        MEDIUM = "medium", "Medium"
        HIGH = "high", "High"

    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="skin_profile")
    skin_type = models.CharField(max_length=16, choices=SkinType.choices, blank=True, default="")
    acne_prone = models.BooleanField(default=False)
    sensitivity = models.CharField(
        max_length=16, choices=Sensitivity.choices, blank=True, default=""
    )
    completed_at = models.DateTimeField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]

    def __str__(self) -> str:
        return f"SkinProfile(user={self.user_id}, {self.skin_type})"

    @property
    def is_complete(self) -> bool:
        return bool(self.skin_type and self.sensitivity and self.completed_at)

    def profile_label(self) -> str:
        """Gemini USER PROFILE uchun qisqa matn."""
        skin = self.get_skin_type_display() if self.skin_type else "Unknown"
        if self.acne_prone:
            skin = f"{skin} / Acne-Prone"
        sens = self.get_sensitivity_display() if self.sensitivity else "Unknown"
        return f"Skin Type: {skin}\nSensitivity: {sens}"


class ReferralAttribution(models.Model):
    """Kim kimni taklif qilgani. credit_granted — shu do'st uchun 1 ta try-on berilganmi."""

    class Status(models.TextChoices):
        ATTRIBUTED = "attributed", "Attributed"
        REWARDED = "rewarded", "Rewarded"

    referrer = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name="referrals_made"
    )
    referee = models.OneToOneField(
        User, on_delete=models.CASCADE, related_name="referral_source"
    )
    code_used = models.CharField(max_length=12)
    status = models.CharField(
        max_length=16, choices=Status.choices, default=Status.ATTRIBUTED, db_index=True
    )
    credit_granted = models.BooleanField(
        default=False,
        db_index=True,
        help_text="Shu taklif uchun referrerga 1 ta Morf AI try-on krediti yozilgan.",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]

    def __str__(self) -> str:
        return f"{self.referrer_id} -> {self.referee_id}"


class UserSession(models.Model):
    """Mijoz kirish sessiyasi — qurilma va refresh token jti."""

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="sessions")
    refresh_jti = models.CharField(max_length=64, blank=True, default="", db_index=True)
    device_name = models.CharField(max_length=128, blank=True, default="")
    platform = models.CharField(max_length=32, blank=True, default="")
    # web = brauzer / PWA; capacitor = native mobil ilova (Expo)
    client_kind = models.CharField(max_length=16, blank=True, default="web", db_index=True)
    app_version = models.CharField(max_length=64, blank=True, default="")
    user_agent = models.CharField(max_length=512, blank=True, default="")
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    last_seen_at = models.DateTimeField()
    created_at = models.DateTimeField(auto_now_add=True)
    revoked_at = models.DateTimeField(null=True, blank=True, db_index=True)

    class Meta:
        ordering = ["-last_seen_at", "-id"]

    def __str__(self) -> str:
        return f"{self.user_id}: {self.device_name or self.platform}"


class AdminAccount(models.Model):
    """Platform admin login — alohida jadval; User jadvalidagi mijoz/sartarosh bilan aralashmaydi."""

    class ContentRole(models.TextChoices):
        SUPER_ADMIN = "super_admin", "Super admin"
        CONTENT_EDITOR = "content_editor", "Content editor"
        TRANSLATOR = "translator", "Translator"
        EDITORIAL_REVIEWER = "editorial_reviewer", "Editorial reviewer"
        PUBLISHER = "publisher", "Publisher"
        SEO_MANAGER = "seo_manager", "SEO manager"

    email = models.EmailField(unique=True, db_index=True)
    password = models.CharField(max_length=128)
    content_role = models.CharField(
        max_length=32,
        choices=ContentRole.choices,
        default=ContentRole.SUPER_ADMIN,
        db_index=True,
    )
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    last_login = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return self.email

    def set_password(self, raw_password: str) -> None:
        from django.contrib.auth.hashers import make_password

        self.password = make_password(raw_password)

    def check_password(self, raw_password: str) -> bool:
        from django.contrib.auth.hashers import check_password

        return check_password(raw_password, self.password)
