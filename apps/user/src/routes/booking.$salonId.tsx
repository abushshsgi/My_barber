import { createFileRoute, useParams, useRouter } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ShoppingBag, Star } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { BookingForPicker } from "@/components/booking/BookingForPicker";
import {
  BookingPaymentPicker,
  type BookingPaymentMethod,
} from "@/components/booking/BookingPaymentPicker";
import { BookingPhoneField, useBookingPhoneGate } from "@/components/booking/BookingPhoneField";
import { BookingServiceSelectGrid } from "@/components/booking/BookingServiceSelectGrid";
import { DesktopPageSplit } from "@/components/desktop/DesktopPageSplit";
import { MysaloonPausedScreen } from "@/components/mobile/MysaloonPausedScreen";
import { DesktopPageHeader } from "@/components/desktop/ui/DesktopPageHeader";
import { BookingSummaryAside } from "@/components/booking/BookingSummaryAside";
import { formatPrice } from "@/lib/mock-data";
import { PageHeader } from "@/components/PageHeader";
import { MobileStickyActionBar } from "@/components/mobile/MobileStickyActionBar";
import { Stepper } from "@/components/Stepper";
import {
  useCreateBooking,
  useBookingAvailability,
  useAvailabilityMonth,
} from "@/hooks/use-bookings-api";
import { useWalletBalance } from "@/hooks/use-wallet";
import { useFamilyMembers } from "@/hooks/use-family";
import { useDisplayUser } from "@/hooks/use-me";
import { useSalonBarberServices } from "@/hooks/use-salon-barber-services";
import { useSalonPage } from "@/hooks/use-salon-page";
import { resolveDefaultSalonBarberId } from "@/lib/salon-services";
import { shortPrice } from "@/lib/price-display";
import { MOBILE_STICKY_CONTENT_PADDING_CLASS } from "@/lib/layout-constants";
import { withMasterCardBookingFields } from "@/lib/master-card-booking";
import { hapticSuccess } from "@/lib/native-haptics";
import { cn } from "@/lib/utils";
import { trackEvent } from "@/lib/analytics";

export const Route = createFileRoute("/booking/$salonId")({
  head: () => ({ meta: [{ title: "Band qilish — mysaloon.uz" }] }),
  validateSearch: (search: Record<string, unknown>): { date?: string; barber?: string } => {
    const rawBarber = typeof search.barber === "string" ? search.barber.trim() : "";
    const barber = rawBarber.replace(/^["']+|["']+$/g, "") || undefined;
    return {
      date: typeof search.date === "string" ? search.date : undefined,
      barber,
    };
  },
  component: BookingFlow,
});

const DAYS = ["Dush", "Sesh", "Chor", "Pay", "Juma", "Shan", "Yak"];

function buildDayList(initialDate?: string, length = 14) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  let start = new Date(today);
  if (initialDate && /^\d{4}-\d{2}-\d{2}$/.test(initialDate)) {
    const parsed = new Date(`${initialDate}T12:00:00`);
    if (!Number.isNaN(parsed.getTime()) && parsed >= today) {
      start = parsed;
    }
  }
  return Array.from({ length }).map((_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return { date: d.getDate(), day: DAYS[d.getDay() === 0 ? 6 : d.getDay() - 1], full: d };
  });
}

function useBookingSalonState(
  salonId: string,
  opts?: { initialDate?: string; initialBarber?: string },
) {
  const router = useRouter();
  const { t } = useTranslation();
  const user = useDisplayUser();
  const { data: familyMembers = [] } = useFamilyMembers();
  const { salon, isLoading } = useSalonPage(salonId);
  const createBooking = useCreateBooking();
  const [familyMemberId, setFamilyMemberId] = useState<number | null>(null);
  const [step, setStep] = useState(1);
  const [barberId, setBarberId] = useState<string | null>(null);
  const [serviceIds, setServiceIds] = useState<string[]>([]);
  const [dayIdx, setDayIdx] = useState(0);
  const [slot, setSlot] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<BookingPaymentMethod>("cash");
  const [notes, setNotes] = useState("");
  const { balance: walletBalance, isLoading: walletLoading } = useWalletBalance();
  const phoneGate = useBookingPhoneGate(user.phone);

  useEffect(() => {
    trackEvent("booking_flow_started", { salon_id: salonId }, { dedupeKey: `booking-${salonId}` });
  }, [salonId]);

  useEffect(() => {
    if (!salon?.staff.length) return;
    setBarberId((prev) => {
      if (prev) return prev;
      const fromUrl = opts?.initialBarber?.replace(/^["']+|["']+$/g, "");
      if (fromUrl && salon.staff.some((b) => b.id === fromUrl)) return fromUrl;
      return resolveDefaultSalonBarberId(salon.staff);
    });
  }, [salon, opts?.initialBarber]);

  useEffect(() => {
    setServiceIds([]);
    setSlot(null);
  }, [barberId]);

  useEffect(() => {
    setSlot(null);
  }, [dayIdx]);

  const barberServicesQuery = useSalonBarberServices(salonId, barberId);

  const pickBarber = (id: string) => {
    setBarberId(id);
  };

  const dayList = buildDayList(opts?.initialDate);

  const dateIso = dayList[dayIdx]?.full ? dayList[dayIdx].full.toISOString().slice(0, 10) : "";

  const availability = useBookingAvailability({
    salon: parseInt(salonId, 10),
    barber: barberId ? parseInt(barberId, 10) : 0,
    date: dateIso,
    serviceIds: serviceIds.map((id) => parseInt(id, 10)).filter(Number.isFinite),
    enabled: step === 3 && Boolean(barberId) && serviceIds.length > 0 && Boolean(dateIso),
  });

  // Faqat API qaytargan haqiqiy bo'sh vaqtlar — hardcoded fallback yo'q,
  // shunda mijozga noto'g'ri/mavjud bo'lmagan soat ko'rsatilmaydi.
  const slotOptions =
    availability.data?.slots?.map((s) => {
      if (typeof s === "string") return s;
      return new Date(s.start).toLocaleTimeString("uz-UZ", { hour: "2-digit", minute: "2-digit" });
    }) ?? [];
  const slotsLoading = step === 3 && availability.isLoading;
  const slotsClosedReason = availability.data?.closed_reason ?? availability.data?.detail ?? null;

  const serviceIdNums = serviceIds.map((id) => parseInt(id, 10)).filter(Number.isFinite);
  const today = useMemo(() => new Date(), []);
  const lastDayFull = dayList[dayList.length - 1]?.full ?? today;
  const needsSecondMonth = lastDayFull.getMonth() !== today.getMonth();
  const monthEnabled = step === 3 && Boolean(barberId) && serviceIdNums.length > 0;
  const monthA = useAvailabilityMonth({
    salon: parseInt(salonId, 10),
    year: today.getFullYear(),
    month: today.getMonth() + 1,
    barber: barberId ? parseInt(barberId, 10) : undefined,
    serviceIds: serviceIdNums,
    enabled: monthEnabled,
  });
  const monthB = useAvailabilityMonth({
    salon: parseInt(salonId, 10),
    year: lastDayFull.getFullYear(),
    month: lastDayFull.getMonth() + 1,
    barber: barberId ? parseInt(barberId, 10) : undefined,
    serviceIds: serviceIdNums,
    enabled: monthEnabled && needsSecondMonth,
  });
  const availableDates = useMemo(() => {
    const set = new Set<string>();
    for (const data of [monthA.data, monthB.data]) {
      data?.days.forEach((d) => {
        if (d.available) set.add(d.date);
      });
    }
    return set;
  }, [monthA.data, monthB.data]);
  const monthLoaded = !monthA.isLoading && (!needsSecondMonth || !monthB.isLoading);

  const selectedBarber = salon?.staff.find((b) => b.id === barberId);
  // Faqat tanlangan barberning xizmatlari (API'dan). Salon katalogi yoki
  // boshqa barber xizmatlari aralashmasligi uchun fallback ishlatilmaydi.
  const barberServiceOptions = barberServicesQuery.data ?? [];
  const selectedServices = barberServiceOptions.filter((s) => serviceIds.includes(s.id));
  const total = selectedServices.reduce((sum, s) => sum + s.price, 0);
  const bookedForLabel =
    familyMemberId != null
      ? (familyMembers.find((m) => m.id === familyMemberId)?.name ?? "")
      : user.name || t("booking.forSelf", { defaultValue: "O'zim uchun" });
  const canAdvance =
    (step === 1 && barberId) ||
    (step === 2 && serviceIds.length > 0) ||
    (step === 3 && slot) ||
    (step === 4 && (!phoneGate.needsPhone || phoneGate.phoneValid));

  const handleSubmit = async () => {
    if (!salon || !barberId || !slot || serviceIds.length === 0) return;
    if (phoneGate.needsPhone && !phoneGate.phoneValid) {
      toast.error(t("booking.phoneRequired", { defaultValue: "Telefon raqamini kiriting." }));
      return;
    }
    if (paymentMethod === "online" && walletBalance < total) {
      toast.error(t("booking.insufficientWallet"));
      return;
    }
    const d = new Date(dayList[dayIdx].full);
    const [h, m] = slot.split(":");
    d.setHours(parseInt(h, 10), parseInt(m, 10), 0, 0);
    try {
      const created = await createBooking.mutateAsync(
        withMasterCardBookingFields({
          salon: parseInt(salonId, 10),
          barber: parseInt(barberId, 10),
          start_at: d.toISOString(),
          service_ids: serviceIds.map((id) => parseInt(id, 10)),
          family_member_id: familyMemberId,
          payment_method: paymentMethod,
          notes: notes.trim() || undefined,
          customer_phone: phoneGate.customerPhonePayload,
        }),
      );
      toast.success(t("booking.submitted"), {
        description: t("booking.submittedDesc", { name: salon.name, slot }),
      });
      void hapticSuccess();
      setTimeout(
        () =>
          router.navigate({
            to: "/bookings/$bookingId",
            params: { bookingId: String(created.id) },
          }),
        700,
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("booking.errorGeneric"));
    }
  };

  return {
    familyMemberId,
    setFamilyMemberId,
    salon,
    isLoading,
    step,
    setStep,
    barberId,
    setBarberId: pickBarber,
    serviceIds,
    setServiceIds,
    dayIdx,
    setDayIdx,
    slot,
    setSlot,
    dayList,
    slotOptions,
    slotsLoading,
    slotsClosedReason,
    availableDates,
    monthLoaded,
    selectedServices,
    barberServiceOptions,
    barberServicesLoading: barberServicesQuery.isLoading,
    barberServicesError: barberServicesQuery.isError,
    retryBarberServices: () => void barberServicesQuery.refetch(),
    total,
    selectedBarber,
    bookedForLabel,
    canAdvance,
    handleSubmit,
    isSubmitting: createBooking.isPending,
    paymentMethod,
    setPaymentMethod,
    notes,
    setNotes,
    walletBalance,
    walletLoading,
    phoneGate,
  };
}

function BookingStepContent({
  state,
  t,
}: {
  state: ReturnType<typeof useBookingSalonState>;
  t: ReturnType<typeof useTranslation>["t"];
}) {
  const {
    salon,
    step,
    familyMemberId,
    setFamilyMemberId,
    barberId,
    setBarberId,
    serviceIds,
    setServiceIds,
    dayIdx,
    setDayIdx,
    slot,
    setSlot,
    dayList,
    slotOptions,
    slotsLoading,
    slotsClosedReason,
    availableDates,
    monthLoaded,
    selectedServices,
    barberServiceOptions,
    barberServicesLoading,
    barberServicesError,
    retryBarberServices,
    selectedBarber,
    bookedForLabel,
    total,
    paymentMethod,
    setPaymentMethod,
    notes,
    setNotes,
    walletBalance,
    walletLoading,
    phoneGate,
  } = state;
  if (!salon) return null;

  if (step === 1) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-bold">{t("booking.selectBarber")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{salon.name}</p>
          <div className="mt-5 grid grid-cols-2 gap-3">
            {salon.staff.map((b) => {
              const bookable = b.isBookable !== false;
              const isOwner = b.role === "Salon egasi";
              const selected = barberId === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  disabled={!bookable}
                  onClick={() => bookable && setBarberId(b.id)}
                  className={cn(
                    "rounded-2xl border-2 p-4 text-left transition-all",
                    selected
                      ? "border-foreground bg-foreground/5 shadow-sm"
                      : "border-border bg-white",
                    !bookable && "cursor-not-allowed opacity-50",
                  )}
                >
                  <div
                    className={cn(
                      "grid h-14 w-14 place-items-center rounded-full text-base font-bold",
                      selected ? "bg-foreground text-background" : "bg-muted text-foreground",
                    )}
                  >
                    {b.name
                      .split(" ")
                      .map((n) => n[0])
                      .join("")}
                  </div>
                  <p className="mt-3 text-sm font-bold">{b.name}</p>
                  <p className="text-[11px] text-muted-foreground">{b.role}</p>
                  {!bookable ? (
                    <p className="mt-1 text-[10px] font-medium text-muted-foreground">
                      {isOwner
                        ? t("salon.staff.notBookableYet", {
                            defaultValue: "Hozircha band qilib bo'lmaydi",
                          })
                        : t("salon.staff.comingSoon", { defaultValue: "Tez orada" })}
                    </p>
                  ) : (
                    <p className="mt-1 flex items-center gap-1 text-[11px] font-bold">
                      <Star className="h-3 w-3 fill-foreground" /> {b.rating}
                    </p>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  if (step === 2) {
    const toggleService = (id: string) => {
      setServiceIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    };
    return (
      <div>
        <h2 className="text-xl font-bold">{t("booking.selectService")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{selectedBarber?.name}</p>
        {barberServicesLoading ? (
          <div className="mt-6 grid grid-cols-2 gap-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="aspect-[4/5] animate-pulse rounded-[1.25rem] bg-muted" />
            ))}
          </div>
        ) : barberServicesError ? (
          <div className="mt-6 rounded-2xl border-2 border-border p-4">
            <p className="text-sm text-muted-foreground">
              {t("booking.servicesError", { defaultValue: "Xizmatlarni yuklab bo'lmadi." })}
            </p>
            <button
              type="button"
              onClick={retryBarberServices}
              className="mt-3 rounded-xl bg-foreground px-4 py-2 text-xs font-bold text-background"
            >
              {t("common.retry", { defaultValue: "Qayta urinish" })}
            </button>
          </div>
        ) : barberServiceOptions.length === 0 ? (
          <p className="mt-6 text-sm text-muted-foreground">
            {t("booking.noServices", { defaultValue: "Bu usta uchun xizmatlar topilmadi" })}
          </p>
        ) : (
          <div className="mt-5">
            <BookingServiceSelectGrid
              services={barberServiceOptions}
              selectedIds={serviceIds}
              onToggle={toggleService}
            />
          </div>
        )}
      </div>
    );
  }

  if (step === 3) {
    return (
      <div>
        <h2 className="text-xl font-bold">{t("booking.selectTime")}</h2>
        <div className="mt-5 min-w-0 overflow-x-clip">
          <div className="no-scrollbar flex touch-pan-x gap-2 overflow-x-auto overscroll-x-contain [-webkit-overflow-scrolling:touch]">
            {dayList.map((d, i) => {
              const iso = d.full.toISOString().slice(0, 10);
              const unavailable = monthLoaded && !availableDates.has(iso);
              return (
                <button
                  key={i}
                  type="button"
                  disabled={unavailable}
                  onClick={() => {
                    setDayIdx(i);
                    setSlot(null);
                  }}
                  className={cn(
                    "flex h-14 w-12 shrink-0 flex-col items-center justify-center rounded-xl",
                    dayIdx === i ? "bg-foreground text-background" : "bg-surface",
                    unavailable && "cursor-not-allowed opacity-40",
                  )}
                >
                  <span className="text-[10px] font-bold uppercase opacity-70">{d.day}</span>
                  <span className="text-base font-bold">{d.date}</span>
                </button>
              );
            })}
          </div>
        </div>
        {slotsLoading ? (
          <div className="mt-6 grid grid-cols-3 gap-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-[44px] animate-pulse rounded-xl bg-surface" />
            ))}
          </div>
        ) : slotOptions.length === 0 ? (
          <p className="mt-6 rounded-2xl border-2 border-border p-4 text-sm text-muted-foreground">
            {slotsClosedReason ??
              t("booking.noSlots", {
                defaultValue: "Bu kuni bo'sh vaqt yo'q. Boshqa kunni tanlang.",
              })}
          </p>
        ) : (
          <div className="mt-6 grid grid-cols-3 gap-2">
            {slotOptions.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSlot(s)}
                className={cn(
                  "rounded-xl border-2 py-3 text-sm font-bold",
                  slot === s ? "border-foreground bg-foreground text-background" : "border-border",
                )}
              >
                {s}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold">{t("booking.summary")}</h2>
      {phoneGate.needsPhone ? (
        <BookingPhoneField value={phoneGate.phoneDigits} onChange={phoneGate.setPhoneDigits} />
      ) : null}
      <BookingForPicker value={familyMemberId} onChange={setFamilyMemberId} />
      <BookingPaymentPicker
        value={paymentMethod}
        onChange={setPaymentMethod}
        total={total}
        walletBalance={walletBalance}
        walletLoading={walletLoading}
      />
      <div className="rounded-2xl bg-surface p-5">
        <p className="text-base font-bold">{salon.name}</p>
        <div className="my-4 h-px bg-border" />
        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">
              {t("booking.forWhom", { defaultValue: "Kim uchun" })}
            </span>
            <span className="font-bold">{bookedForLabel}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Usta</span>
            <span className="font-bold">{selectedBarber?.name}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Vaqt</span>
            <span className="font-bold">
              {dayList[dayIdx].day} {dayList[dayIdx].date} · {slot}
            </span>
          </div>
        </div>
        <div className="my-4 h-px bg-border" />
        {selectedServices.map((s) => (
          <div key={s.id} className="flex justify-between text-sm">
            <span>{s.name}</span>
            <span className="font-bold">{formatPrice(s.price)}</span>
          </div>
        ))}
        <div className="mt-4 flex justify-between font-bold">
          <span>{t("booking.total")}</span>
          <span className="text-xl">{formatPrice(total)}</span>
        </div>
      </div>
      <BookingNotesField value={notes} onChange={setNotes} t={t} />
    </div>
  );
}

function BookingNotesField({
  value,
  onChange,
  t,
}: {
  value: string;
  onChange: (v: string) => void;
  t: ReturnType<typeof useTranslation>["t"];
}) {
  return (
    <div>
      <label className="text-sm font-bold">
        {t("booking.notesLabel", { defaultValue: "Izoh yoki maxsus so'rov" })}
        <span className="ml-1 text-xs font-medium text-muted-foreground">
          {t("booking.optional", { defaultValue: "(ixtiyoriy)" })}
        </span>
      </label>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value.slice(0, 500))}
        rows={3}
        placeholder={t("booking.notesPlaceholder", {
          defaultValue: "Masalan: yon tomonlarni kalta qiling, farzandim uchun bron va h.k.",
        })}
        className="mt-2 w-full resize-none rounded-2xl border-2 border-border bg-surface p-4 text-sm outline-none transition-colors focus:border-foreground"
      />
      <p className="mt-1 text-right text-[11px] text-muted-foreground tabular-nums">
        {value.length}/500
      </p>
    </div>
  );
}

function BookingMobileNavButtons({
  state,
  t,
}: {
  state: ReturnType<typeof useBookingSalonState>;
  t: ReturnType<typeof useTranslation>["t"];
}) {
  const { step, setStep, canAdvance, handleSubmit, isSubmitting, serviceIds, total } = state;

  if (step === 2) {
    const count = serviceIds.length;
    return (
      <div className="flex w-full items-center gap-3">
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => setStep((s) => s - 1)}
          className="shrink-0 rounded-2xl border-2 border-foreground px-4 py-3.5 text-sm font-bold disabled:opacity-50"
        >
          {t("common.back")}
        </button>
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <div className="relative shrink-0">
            <ShoppingBag className="size-5 text-foreground" />
            {count > 0 ? (
              <span className="absolute -right-1.5 -top-1.5 grid size-4 place-items-center rounded-full bg-foreground text-[9px] font-bold text-background">
                {count}
              </span>
            ) : null}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
              {t("booking.total")}
            </p>
            <p className="text-sm font-bold tabular-nums">{shortPrice(total)}</p>
          </div>
        </div>
        <button
          type="button"
          disabled={!canAdvance}
          onClick={() => canAdvance && setStep((s) => s + 1)}
          className={cn(
            "shrink-0 rounded-2xl px-5 py-3.5 text-sm font-bold",
            canAdvance ? "bg-foreground text-background" : "bg-muted text-muted-foreground",
          )}
        >
          {t("booking.continue", { defaultValue: "Davom etish" })}
        </button>
      </div>
    );
  }

  return <BookingNavButtons state={state} t={t} />;
}

function BookingNavButtons({
  state,
  t,
}: {
  state: ReturnType<typeof useBookingSalonState>;
  t: ReturnType<typeof useTranslation>["t"];
}) {
  const { step, setStep, canAdvance, handleSubmit, isSubmitting } = state;
  return (
    <div className="mt-8 flex gap-2">
      {step > 1 ? (
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => setStep((s) => s - 1)}
          className="flex-1 rounded-2xl border-2 border-foreground py-4 text-sm font-bold disabled:opacity-50"
        >
          {t("common.back")}
        </button>
      ) : null}
      {step < 4 ? (
        <button
          type="button"
          disabled={!canAdvance}
          onClick={() => canAdvance && setStep((s) => s + 1)}
          className={cn(
            "flex-[2] rounded-2xl py-4 text-sm font-bold",
            canAdvance ? "bg-foreground text-background" : "bg-surface-2 text-muted-foreground",
          )}
        >
          {t("common.next")}
        </button>
      ) : (
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => void handleSubmit()}
          className="flex-[2] rounded-2xl bg-foreground py-4 text-sm font-bold text-background disabled:opacity-60"
        >
          {isSubmitting
            ? t("common.loading", { defaultValue: "Yuklanmoqda..." })
            : t("booking.confirm")}
        </button>
      )}
    </div>
  );
}

function BookingMobile() {
  const { t } = useTranslation();
  const { salonId } = useParams({ from: "/booking/$salonId" });
  const { date: initialDate, barber: initialBarber } = Route.useSearch();
  const state = useBookingSalonState(salonId, { initialDate, initialBarber });
  const stepLabels = [
    t("booking.step1"),
    t("booking.step2"),
    t("booking.step3"),
    t("booking.step4"),
  ];

  if (state.isLoading || !state.salon) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <p className="text-sm text-muted-foreground">{t("common.loading")}</p>
      </div>
    );
  }

  return (
    <div>
      <PageHeader showBack sticky title={t("booking.title")} />
      <div className="px-4 pt-2">
        <Stepper steps={stepLabels} current={state.step} showLabels />
      </div>
      <div className={cn("px-4 pt-5", MOBILE_STICKY_CONTENT_PADDING_CLASS)}>
        <BookingStepContent state={state} t={t} />
      </div>
      <MobileStickyActionBar>
        <BookingMobileNavButtons state={state} t={t} />
      </MobileStickyActionBar>
    </div>
  );
}

function BookingDesktop() {
  const { t } = useTranslation();
  const { salonId } = useParams({ from: "/booking/$salonId" });
  const { date: initialDate, barber: initialBarber } = Route.useSearch();
  const state = useBookingSalonState(salonId, { initialDate, initialBarber });
  const stepLabels = [
    t("booking.step1"),
    t("booking.step2"),
    t("booking.step3"),
    t("booking.step4"),
  ];

  if (state.isLoading || !state.salon) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <p className="text-sm text-muted-foreground">{t("common.loading")}</p>
      </div>
    );
  }

  return (
    <div>
      <DesktopPageHeader title={t("booking.title")} description={state.salon.name} />
      <div className="mt-6 max-w-xl">
        <Stepper steps={stepLabels} current={state.step} />
      </div>
      <div className="mt-8 grid grid-cols-[1fr_320px] gap-8 items-start">
        <div>
          <BookingStepContent state={state} t={t} />
          <BookingNavButtons state={state} t={t} />
        </div>
        <BookingSummaryAside
          salon={state.salon}
          selectedBarber={state.selectedBarber}
          selectedServices={state.selectedServices}
          total={state.total}
          dayList={state.dayList}
          dayIdx={state.dayIdx}
          slot={state.slot}
          step={state.step}
        />
      </div>
    </div>
  );
}

function BookingFlow() {
  return <DesktopPageSplit mobile={<MysaloonPausedScreen />} desktop={<BookingDesktop />} />;
}
