/* eslint-disable @typescript-eslint/no-explicit-any */
import { apiFetch, apiJson } from "./api";
import { resolveMediaUrl } from "./media-url";
import { uzRegionLabel } from "./uz-regions";

export const PAGE_SIZE = 50;

export type Paginated<T> = {
  results: T[];
  count: number;
  page: number;
  page_size: number;
  total_pages: number;
};

function toInt(v: unknown, fallback = 0): number {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function totalPages(count: number, pageSize: number): number {
  return Math.max(1, Math.ceil(count / pageSize));
}

// --- Types used by UI ---
export type RegionCode = string;

export type UserSignupMethod = "google" | "phone" | "email" | "unknown";
export type UserAccountStatus = "active" | "blocked";
export type RegistrationMethod = "google" | "telegram" | "email" | "unknown";
export type RegistrationMethodSource = "recorded" | "inferred" | "unknown";
export type AuthMethod = "google" | "telegram" | "password" | "email_otp";

export type AdminUserAuthSummary = {
  signupMethod: UserSignupMethod;
  accountStatus: UserAccountStatus;
  hasGoogle: boolean;
  hasPhone: boolean;
  hasTelegram: boolean;
  hasRealEmail: boolean;
  emailVerified: boolean;
  hasPassword: boolean;
  passwordConfigured: boolean;
  linkedProviders: string[];
  lastLogin: string | null;
  dateJoined: string | null;
};

export type AdminUser = {
  id: string;
  name: string;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  displayEmail: string | null;
  emailVerified: boolean;
  emailVerifiedAt: string | null;
  region: RegionCode;
  regionLabel: string;
  latitude: string;
  longitude: string;
  locationCity: string;
  birthYear: number | null;
  age: number | null;
  onboardingCompleted: boolean;
  defaultAddress: string;
  familyMembersCount: number;
  is_active: boolean;
  created_at: string;
  lastLogin: string | null;
  avatarUrl: string | null;
  signupMethod: UserSignupMethod;
  accountStatus: UserAccountStatus;
  hasGoogle: boolean;
  hasPhone: boolean;
  hasTelegram: boolean;
  hasPassword: boolean;
  passwordConfigured: boolean;
  linkedProviders: string[];
  auth: AdminUserAuthSummary;
  username: string;
  registrationMethod: RegistrationMethod;
  registrationMethodSource: RegistrationMethodSource;
  authMethods: AuthMethod[];
  multipleProviders: boolean;
  bookings_count: number;
};

export type AdminUserDetail = AdminUser & {
  signupMethod: UserSignupMethod;
  lastClientKind: "web" | "capacitor" | "unknown" | string;
  hasPushToken: boolean;
  recentAudit: Array<{
    id: number;
    action: string;
    adminId: number | null;
    adminEmail: string | null;
    before: Record<string, unknown>;
    after: Record<string, unknown>;
    createdAt: string | null;
  }>;
  sessions: Array<{
    id: number;
    deviceName: string;
    platform: string;
    clientKind: string;
    appVersion: string;
    ipAddress: string | null;
    lastSeenAt: string;
    createdAt: string;
    revoked: boolean;
  }>;
  bookingsSummary: {
    total: number;
    byStatus: Record<string, number>;
    spentCompletedUzs: number;
  };
  recentBookings: Array<{
    id: string;
    barberName: string;
    salonName: string;
    region: string;
    regionLabel: string;
    startAt: string;
    status: string;
    totalPrice: number;
    servicesPreview: string;
    customerPhone: string;
  }>;
  bookingRegions: Array<{ region: string; label: string; bookings: number }>;
  morphAi: {
    generations: number;
    tryon: number;
    analyze: number;
    faceCheck: number;
    studio: number;
    success: number;
    failed: number;
    totalTokens: number;
    promptTokens: number;
    candidatesTokens: number;
    costUsd: number;
    lastAt: string | null;
  };
  recentStyles: Array<{
    kind: string;
    styleId: string;
    styleTitle: string;
    status: string;
    createdAt: string;
    source: string;
    totalTokens: number;
    promptTokens: number;
    candidatesTokens: number;
    costUsd: number;
    model: string;
    provider: string;
    latencyMs: number;
    errorDetail: string;
  }>;
  wallet: {
    walletNumber: string;
    balance: number;
    recentEntries: Array<{
      id: string;
      entryType: string;
      amount: number;
      balanceAfter: number;
      createdAt: string;
    }>;
  } | null;
  familyMembers: Array<{
    id: string;
    fullName: string;
    relation: string;
    relationLabel: string;
    phone: string;
  }>;
};

export type AdminUserSignupAnalytics = {
  generatedAt: string;
  summary: {
    total: number;
    google: number;
    phone: number;
    other: number;
    todayTotal: number;
    todayGoogle: number;
    todayPhone: number;
    weekTotal: number;
    weekGoogle: number;
    weekPhone: number;
  };
  daily: Array<{
    date: string;
    total: number;
    google: number;
    phone: number;
  }>;
  recent: Array<{
    id: number;
    fullName: string;
    phone: string | null;
    displayEmail: string | null;
    signupMethod: UserSignupMethod;
    dateJoined: string | null;
  }>;
  salons: AdminSalonPlatformAnalytics;
  barbers?: AdminBarberPlatformAnalytics;
};

export type AdminSalonPlatformAnalytics = {
  summary: {
    total: number;
    published: number;
    pending: number;
    todayTotal: number;
    todayPublished: number;
    todayPending: number;
    weekTotal: number;
    weekPublished: number;
    weekPending: number;
  };
  daily: Array<{
    date: string;
    total: number;
    published: number;
    pending: number;
  }>;
  recent: Array<{
    id: number;
    name: string;
    address: string;
    phone: string;
    region: string;
    regionLabel: string;
    isPublished: boolean;
    ownerName: string;
    createdAt: string | null;
  }>;
};

export type AdminBarberPlatformAnalytics = {
  summary: {
    total: number;
    independent: number;
    mybarberSalon: number;
    salonOwner: number;
    salonEmployee: number;
    other: number;
    todayTotal: number;
    todayIndependent: number;
    todaySalon: number;
    weekTotal: number;
    weekIndependent: number;
    weekSalon: number;
  };
  daily: Array<{
    date: string;
    total: number;
    independent: number;
    salon: number;
  }>;
  recent: Array<{
    id: number;
    fullName: string;
    phone: string;
    region: string;
    regionLabel: string;
    segment: string;
    ownedSalons: string[];
    worksAtSalons: string[];
    createdAt: string | null;
  }>;
};

export type PlatformLiveAnalytics = {
  generatedAt: string;
  summary: {
    clientsTotal: number;
    barbersTotal: number;
    salonsTotal: number;
    todaySignups: number;
    weekSignups: number;
    todayClients: number;
    todayBarbers: number;
    todaySalons: number;
  };
  combinedDaily: Array<{
    date: string;
    users: number;
    salons: number;
    barbers: number;
    total: number;
  }>;
  users: Omit<AdminUserSignupAnalytics, "salons" | "barbers">;
  barbers: AdminBarberPlatformAnalytics;
  salons: AdminSalonPlatformAnalytics;
};

/** Admin barbers ro‘yxati / segment filtri (backend `segment` query bilan mos). */
export type AdminBarberAccountSegment =
  | "independent"
  | "mybarber_salon"
  | "salon_owner"
  | "salon_employee"
  | "unknown";

export type AdminBarberSegmentStats = {
  total: number;
  independent: number;
  mybarber_salon: number;
  salon_owner: number;
  salon_employee: number;
  unknown: number;
  barbershop: number;
  beauty_salon: number;
  kind_unset: number;
};

export type AdminBusinessKind = "barbershop" | "beauty_salon" | "";

export type AdminBarber = {
  id: string;
  name: string;
  avatar: string;
  phone: string;
  region: RegionCode;
  salon_id: string | null;
  salon_name: string | null;
  rating: number;
  reviews_count: number;
  is_active: boolean;
  lat: number;
  lng: number;
  created_at: string;
  account_segment: AdminBarberAccountSegment;
  account_segment_label: string;
  business_kind: AdminBusinessKind;
  business_kind_label: string;
  email_verified: boolean;
  email_verified_at: string | null;
};

export type AdminBarberSignupSnapshot = {
  has_salon: boolean;
  shop_name: string;
  age: number | null;
  address: string;
  staff_count_at_signup: number | null;
  raw_payload: Record<string, unknown>;
  created_at: string | null;
  updated_at: string | null;
};

export type AdminBarberMembership = {
  id: number;
  salon_id: number;
  salon_name: string;
  role: string;
  invite_state: string;
  owner_approved: boolean;
  experience_years: number | null;
  activated_at: string | null;
  invited_at: string | null;
};

export type AdminBarberOwnedSalon = {
  id: number;
  name: string;
  slug: string;
  address: string;
  phone: string;
  is_published: boolean;
  latitude: string;
  longitude: string;
};

export type AdminBarberBookingsSummary = {
  total: number;
  by_status: Record<string, number>;
  revenue_completed_uzs: string;
};

export type AdminBarberRecentBooking = {
  id: number;
  customer_name: string;
  customer_phone: string;
  salon_name: string;
  start_at: string;
  status: string;
  total_price: string;
  services_preview: string;
  created_at: string;
};

export type AdminBarberRecentReview = {
  id: number;
  rating: number;
  text: string;
  author_email: string;
  barber_reply: string;
  barber_replied_at: string | null;
  created_at: string;
};

export type AdminBarberSalonService = {
  id: number;
  salon_id: number;
  salon_name: string;
  name: string;
  price: string;
  duration_minutes: number;
  is_active: boolean;
  barber_id: number | null;
};

export type AdminBarberIndependentService = {
  id: number;
  name: string;
  price: string;
  duration_minutes: number;
  is_active: boolean;
};

export type AdminBarberDetail = AdminBarber & {
  email: string;
  username: string;
  region_label: string;
  owned_salons_count: number;
  work_mode: string;
  onboarding_flow: string;
  onboarding_completed_at: string | null;
  last_login: string | null;
  signup_snapshot: AdminBarberSignupSnapshot | null;
  location_text: string;
  spoken_languages: string[];
  memberships: AdminBarberMembership[];
  salon_services: AdminBarberSalonService[];
  independent_services: AdminBarberIndependentService[];
  owned_salons: AdminBarberOwnedSalon[];
  bookings_summary: AdminBarberBookingsSummary;
  recent_bookings: AdminBarberRecentBooking[];
  recent_reviews: AdminBarberRecentReview[];
};

export type AdminSalonHour = {
  weekday: number;
  open_time: string;
  close_time: string;
};

export type AdminSalonStaffRow = {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  role: string;
  invite_state: string;
};

export type AdminSalon = {
  id: string;
  name: string;
  slug: string;
  address: string;
  phone: string;
  region: RegionCode;
  published: boolean;
  premium: boolean;
  business_kind: AdminBusinessKind;
  business_kind_label: string;
  barbers_count: number;
  reviews_count: number;
  rating: number;
  bookings_count: number;
  completed_bookings_count: number;
  revenue_uzs: number;
  favorites_count: number;
  lat: number;
  lng: number;
  created_at: string;
  owner_barber_id: string | null;
  owner_email: string;
  owner_name: string;
  owner_phone: string;
};

export type AdminSalonDetail = AdminSalon & {
  closed_weekdays: number[];
  hours: AdminSalonHour[];
  schedule_summary: string;
  staff_barbers: AdminSalonStaffRow[];
};

export type AdminBooking = {
  id: string;
  order_number: string;
  client_name: string;
  client_avatar: string;
  client_phone: string;
  barber_name: string;
  salon_name: string;
  service: string;
  price: number;
  start_at: string;
  status: string;
  payment_method: string;
  payment_status: string;
  paid_at: string | null;
  region: RegionCode;
};

export type AdminReview = {
  id: string;
  client_name: string;
  barber_id: string;
  barber_name: string;
  rating: number;
  comment: string;
  created_at: string;
};

export type AdminStats = {
  total_users: number;
  total_barbers: number;
  total_salons: number;
  total_bookings: number;
  weekly_bookings: number;
  revenue_uzs: number;
  delta: { users: number; barbers: number; bookings: number; revenue: number };
  agents?: {
    agents_total: number;
    agents_active: number;
    barbers_referred: number;
    salons_referred: number;
    salons_trial: number;
    salons_expired: number;
  };
  regions: Array<{
    code: RegionCode;
    name: string;
    barbers: number;
    salons: number;
    users: number;
    bookings: number;
  }>;
};

function avatarFor(seed: string): string {
  const n = Array.from(seed).reduce((acc, c) => acc + c.charCodeAt(0), 0) % 70;
  return `https://i.pravatar.cc/150?img=${n + 1}`;
}

// --- Backend shapes (partial) ---
type BackendUserRow = {
  id: number;
  email: string;
  display_email?: string | null;
  email_verified?: boolean;
  email_verified_at?: string | null;
  first_name?: string;
  last_name?: string;
  full_name: string;
  phone: string | null;
  region: string;
  region_label?: string;
  latitude?: string;
  longitude?: string;
  location_city?: string;
  birth_year?: number | null;
  age?: number | null;
  onboarding_completed?: boolean;
  default_address?: string;
  family_members_count?: number;
  is_active: boolean;
  date_joined: string;
  last_login?: string | null;
  avatar_url?: string | null;
  signup_method?: string;
  account_status?: string;
  has_google?: boolean;
  has_phone?: boolean;
  has_telegram?: boolean;
  has_password?: boolean;
  password_configured?: boolean;
  linked_providers?: string[];
  username?: string;
  registration_method?: string;
  registration_method_source?: string;
  auth_methods?: string[];
  multiple_providers?: boolean;
  auth?: {
    signup_method?: string;
    account_status?: string;
    has_google?: boolean;
    has_phone?: boolean;
    has_telegram?: boolean;
    has_real_email?: boolean;
    email_verified?: boolean;
    has_password?: boolean;
    password_configured?: boolean;
    linked_providers?: string[];
    last_login?: string | null;
    date_joined?: string | null;
  };
  recent_audit?: Array<{
    id?: number;
    action?: string;
    admin_id?: number | null;
    admin_email?: string | null;
    before?: Record<string, unknown>;
    after?: Record<string, unknown>;
    created_at?: string | null;
  }>;
  bookings_count?: number;
  bookings_summary?: {
    total?: number;
    by_status?: Record<string, number>;
    spent_completed_uzs?: string | number;
  };
  recent_bookings?: Array<{
    id: number;
    barber_name?: string;
    salon_name?: string;
    region?: string;
    region_label?: string;
    start_at?: string;
    status?: string;
    total_price?: string | number;
    services_preview?: string;
    customer_phone?: string;
    created_at?: string;
  }>;
  booking_regions?: Array<{ region?: string; label?: string; bookings?: number }>;
  morph_ai?: {
    generations?: number;
    tryon?: number;
    analyze?: number;
    face_check?: number;
    studio?: number;
    success?: number;
    failed?: number;
    total_tokens?: number;
    prompt_tokens?: number;
    candidates_tokens?: number;
    cost_usd?: string | number;
    last_at?: string | null;
  };
  recent_styles?: Array<{
    kind?: string;
    style_id?: string;
    style_title?: string;
    status?: string;
    created_at?: string;
    source?: string;
    total_tokens?: number;
    prompt_tokens?: number;
    candidates_tokens?: number;
    cost_usd?: string | number;
    model?: string;
    provider?: string;
    latency_ms?: number;
    error_detail?: string;
  }>;
  wallet?: {
    wallet_number?: string;
    balance?: string | number;
    recent_entries?: Array<{
      id?: string;
      entry_type?: string;
      amount?: string | number;
      balance_after?: string | number;
      created_at?: string;
    }>;
  } | null;
  family_members?: Array<{
    id?: number;
    full_name?: string;
    relation?: string;
    relation_label?: string;
    phone?: string;
  }>;
  sessions?: Array<{
    id?: number;
    device_name?: string;
    platform?: string;
    client_kind?: string;
    app_version?: string;
    ip_address?: string | null;
    last_seen_at?: string;
    created_at?: string;
    revoked?: boolean;
  }>;
  last_client_kind?: string;
  has_push_token?: boolean;
};

type BackendBarberSignupSnapshot = {
  has_salon?: boolean;
  shop_name?: string;
  age?: number | null;
  address?: string;
  staff_count_at_signup?: number | null;
  raw_payload?: Record<string, unknown>;
  created_at?: string | null;
  updated_at?: string | null;
};

type BackendBarberMembership = {
  id: number;
  salon_id: number;
  salon_name?: string;
  role: string;
  invite_state: string;
  owner_approved?: boolean;
  experience_years?: number | null;
  activated_at?: string | null;
  invited_at?: string | null;
};

type BackendBarberOwnedSalon = {
  id: number;
  name: string;
  slug?: string;
  address?: string;
  phone?: string;
  is_published?: boolean;
  latitude?: string;
  longitude?: string;
};

type BackendBarberBookingsSummary = {
  total?: number;
  by_status?: Record<string, number>;
  revenue_completed_uzs?: string;
};

type BackendBarberRecentBooking = {
  id: number;
  customer_name?: string;
  customer_phone?: string;
  salon_name?: string;
  start_at: string;
  status: string;
  total_price?: string;
  services_preview?: string;
  created_at: string;
};

type BackendBarberRecentReview = {
  id: number;
  rating: number;
  text?: string;
  author_email?: string;
  barber_reply?: string;
  barber_replied_at?: string | null;
  created_at: string;
};

type BackendBarberSalonService = {
  id: number;
  salon_id: number;
  salon_name?: string;
  name: string;
  price: string;
  duration_minutes: number;
  is_active: boolean;
  barber_id?: number | null;
};

type BackendBarberIndependentService = {
  id: number;
  name: string;
  price: string;
  duration_minutes: number;
  is_active: boolean;
};

type BackendBarberRow = {
  id: number;
  email: string;
  username?: string;
  full_name: string;
  phone: string | null;
  region: string;
  region_label?: string;
  latitude?: string;
  longitude?: string;
  is_active: boolean;
  date_joined: string;
  owned_salons_count?: number;
  salon_id?: number | null;
  salon_name?: string | null;
  reviews_count?: number;
  rating?: number;
  avatar?: string | null;
  work_mode?: string;
  onboarding_flow?: string;
  business_kind?: string;
  business_kind_label?: string;
  onboarding_completed_at?: string | null;
  email_verified_at?: string | null;
  account_segment?: string;
  account_segment_label?: string;
  signup_snapshot?: BackendBarberSignupSnapshot | null;
  last_login?: string | null;
  location_text?: string;
  spoken_languages?: string[];
  memberships?: BackendBarberMembership[];
  salon_services?: BackendBarberSalonService[];
  independent_services?: BackendBarberIndependentService[];
  owned_salons?: BackendBarberOwnedSalon[];
  bookings_summary?: BackendBarberBookingsSummary;
  recent_bookings?: BackendBarberRecentBooking[];
  recent_reviews?: BackendBarberRecentReview[];
};

type BackendSalonStaffRow = {
  id: number;
  full_name?: string;
  email?: string;
  phone?: string | null;
  role?: string;
  invite_state?: string;
};

type BackendSalonRow = {
  id: number;
  name: string;
  slug?: string;
  address: string;
  phone?: string;
  region?: string;
  region_label?: string;
  owner_barber?: number | null;
  owner_email?: string;
  owner_name?: string;
  owner_phone?: string | null;
  is_published: boolean;
  premium?: boolean;
  business_kind?: string;
  latitude: string;
  longitude: string;
  created_at: string;
  closed_weekdays?: number[];
  hours?: Array<{ weekday: number; open_time: string; close_time: string }>;
  schedule_summary?: string;
  reviews_count?: number;
  rating?: number;
  barbers_count?: number;
  bookings_count?: number;
  completed_bookings_count?: number;
  revenue_uzs?: number | string;
  favorites_count?: number;
  staff_barbers?: BackendSalonStaffRow[];
};

type BackendBookingRow = {
  id: number;
  order_number?: string | null;
  salon_name?: string;
  customer_name?: string;
  customer_phone?: string;
  barber_name?: string;
  start_at: string;
  status: string;
  total_price: string;
  payment_method?: string;
  payment_status?: string;
  paid_at?: string | null;
  lines?: Array<{ service_name?: string; price?: string | number }>;
};

type BackendReviewRow = {
  id: number;
  booking: number;
  rating: number;
  text: string;
  created_at: string;
  author_email: string;
  barber_email: string;
  barber_id?: number;
};

type BackendStats = {
  users_total: number;
  barbers_total: number;
  salons_published: number;
  bookings_total: number;
  bookings_today: number;
  bookings_week?: number;
  revenue_total?: string | number;
  reviews_total: number;
  regions?: Array<{
    region: string;
    label: string;
    barbers_count: number;
    salons_count: number;
    bookings_count?: number;
  }>;
};

function mapSignupMethod(raw: string | undefined): UserSignupMethod {
  const v = (raw || "").trim();
  if (v === "google" || v === "phone" || v === "email" || v === "unknown") return v;
  return "unknown";
}

function mapAccountStatus(raw: string | undefined, isActive: boolean): UserAccountStatus {
  if ((raw || "").trim() === "blocked" || !isActive) return "blocked";
  return "active";
}

function mapAuthSummary(u: BackendUserRow): AdminUserAuthSummary {
  const auth = u.auth ?? {};
  const signupMethod = mapSignupMethod(auth.signup_method || u.signup_method);
  const isActive = !!u.is_active;
  return {
    signupMethod,
    accountStatus: mapAccountStatus(auth.account_status || u.account_status, isActive),
    hasGoogle: Boolean(auth.has_google ?? u.has_google),
    hasPhone: Boolean(auth.has_phone ?? u.has_phone),
    hasTelegram: Boolean(auth.has_telegram ?? u.has_telegram),
    hasRealEmail: Boolean(auth.has_real_email ?? Boolean(u.display_email)),
    emailVerified: Boolean(auth.email_verified ?? u.email_verified),
    hasPassword: Boolean(auth.has_password ?? u.has_password),
    passwordConfigured: Boolean(auth.password_configured ?? u.password_configured ?? u.has_password),
    linkedProviders: (auth.linked_providers ?? u.linked_providers ?? []).map(String),
    lastLogin: auth.last_login ?? u.last_login ?? null,
    dateJoined: auth.date_joined ?? u.date_joined ?? null,
  };
}

function mapUser(u: BackendUserRow): AdminUser {
  const auth = mapAuthSummary(u);
  return {
    id: String(u.id),
    name: u.full_name || u.display_email || u.email,
    firstName: u.first_name?.trim() || "",
    lastName: u.last_name?.trim() || "",
    phone: u.phone ?? "—",
    email: u.email,
    displayEmail: u.display_email ?? null,
    emailVerified: Boolean(u.email_verified),
    emailVerifiedAt: u.email_verified_at ?? null,
    region: u.region,
    regionLabel: (u.region_label || "").trim() || uzRegionLabel(u.region),
    latitude: (u.latitude || "").trim(),
    longitude: (u.longitude || "").trim(),
    locationCity: (u.location_city || "").trim(),
    birthYear: u.birth_year ?? null,
    age: u.age ?? null,
    onboardingCompleted: Boolean(u.onboarding_completed),
    defaultAddress: u.default_address?.trim() || "",
    familyMembersCount: toInt(u.family_members_count, 0),
    is_active: !!u.is_active,
    created_at: u.date_joined,
    lastLogin: u.last_login ?? auth.lastLogin,
    avatarUrl: u.avatar_url ?? null,
    signupMethod: auth.signupMethod,
    accountStatus: auth.accountStatus,
    hasGoogle: auth.hasGoogle,
    hasPhone: auth.hasPhone,
    hasTelegram: auth.hasTelegram,
    hasPassword: auth.hasPassword,
    passwordConfigured: auth.passwordConfigured,
    linkedProviders: auth.linkedProviders,
    auth,
    username: (u.username || "").trim(),
    registrationMethod: mapRegistrationMethod(u.registration_method),
    registrationMethodSource: mapRegistrationSource(u.registration_method_source),
    authMethods: (u.auth_methods ?? []).filter(isAuthMethod),
    multipleProviders: Boolean(u.multiple_providers),
    bookings_count: toInt(u.bookings_count, 0),
  };
}

function mapRegistrationMethod(raw: string | undefined): RegistrationMethod {
  const v = (raw || "").trim();
  return v === "google" || v === "telegram" || v === "email" ? v : "unknown";
}

function mapRegistrationSource(raw: string | undefined): RegistrationMethodSource {
  const v = (raw || "").trim();
  return v === "recorded" || v === "inferred" ? v : "unknown";
}

function isAuthMethod(v: string): v is AuthMethod {
  return v === "google" || v === "telegram" || v === "password" || v === "email_otp";
}

function mapUserDetail(u: BackendUserRow): AdminUserDetail {
  const base = mapUser(u);
  const morph = u.morph_ai ?? {};
  const summary = u.bookings_summary ?? {};
  return {
    ...base,
    signupMethod: mapSignupMethod(u.signup_method) || base.signupMethod,
    lastClientKind: (u.last_client_kind || "unknown").trim() || "unknown",
    hasPushToken: Boolean(u.has_push_token),
    recentAudit: (u.recent_audit ?? []).map((row) => ({
      id: toInt(row.id, 0),
      action: row.action || "",
      adminId: row.admin_id ?? null,
      adminEmail: row.admin_email ?? null,
      before: row.before ?? {},
      after: row.after ?? {},
      createdAt: row.created_at ?? null,
    })),
    sessions: (u.sessions ?? []).map((s) => ({
      id: toInt(s.id, 0),
      deviceName: s.device_name || "Noma'lum qurilma",
      platform: s.platform || "unknown",
      clientKind: s.client_kind || "web",
      appVersion: s.app_version || "",
      ipAddress: s.ip_address ?? null,
      lastSeenAt: s.last_seen_at || "",
      createdAt: s.created_at || "",
      revoked: Boolean(s.revoked),
    })),
    bookingsSummary: {
      total: toInt(summary.total, base.bookings_count),
      byStatus: summary.by_status ?? {},
      spentCompletedUzs: toInt(summary.spent_completed_uzs, 0),
    },
    recentBookings: (u.recent_bookings ?? []).map((b) => ({
      id: String(b.id),
      barberName: b.barber_name || "—",
      salonName: b.salon_name || "—",
      region: b.region || "",
      regionLabel: b.region_label || "—",
      startAt: b.start_at || "",
      status: b.status || "",
      totalPrice: toInt(b.total_price, 0),
      servicesPreview: b.services_preview || "—",
      customerPhone: b.customer_phone || "",
    })),
    bookingRegions: (u.booking_regions ?? []).map((r) => ({
      region: r.region || "",
      label: r.label || r.region || "—",
      bookings: toInt(r.bookings, 0),
    })),
    morphAi: {
      generations: toInt(morph.generations, 0),
      tryon: toInt(morph.tryon, 0),
      analyze: toInt(morph.analyze, 0),
      faceCheck: toInt(morph.face_check, 0),
      studio: toInt(morph.studio, 0),
      success: toInt(morph.success, 0),
      failed: toInt(morph.failed, 0),
      totalTokens: toInt(morph.total_tokens, 0),
      promptTokens: toInt(morph.prompt_tokens, 0),
      candidatesTokens: toInt(morph.candidates_tokens, 0),
      costUsd: Number(morph.cost_usd ?? 0) || 0,
      lastAt: morph.last_at ?? null,
    },
    recentStyles: (u.recent_styles ?? []).map((s) => ({
      kind: s.kind || "",
      styleId: s.style_id || "",
      styleTitle: s.style_title || s.style_id || "—",
      status: s.status || "",
      createdAt: s.created_at || "",
      source: s.source || "",
      totalTokens: toInt(s.total_tokens, 0),
      promptTokens: toInt(s.prompt_tokens, 0),
      candidatesTokens: toInt(s.candidates_tokens, 0),
      costUsd: Number(s.cost_usd ?? 0) || 0,
      model: s.model || "",
      provider: s.provider || "",
      latencyMs: toInt(s.latency_ms, 0),
      errorDetail: s.error_detail || "",
    })),
    wallet: u.wallet
      ? {
          walletNumber: u.wallet.wallet_number || "—",
          balance: toInt(u.wallet.balance, 0),
          recentEntries: (u.wallet.recent_entries ?? []).map((e) => ({
            id: String(e.id ?? ""),
            entryType: e.entry_type || "",
            amount: toInt(e.amount, 0),
            balanceAfter: toInt(e.balance_after, 0),
            createdAt: e.created_at || "",
          })),
        }
      : null,
    familyMembers: (u.family_members ?? []).map((m) => ({
      id: String(m.id ?? ""),
      fullName: m.full_name || "—",
      relation: m.relation || "",
      relationLabel: m.relation_label || m.relation || "—",
      phone: m.phone || "",
    })),
  };
}

function parseCoord(latStr?: string, lngStr?: string): { lat: number; lng: number } | null {
  const lat = parseFloat(latStr ?? "");
  const lng = parseFloat(lngStr ?? "");
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  // Reject 0,0 which we use as "unknown" in some backends.
  if (lat === 0 && lng === 0) return null;
  return { lat, lng };
}

const ADMIN_BARBER_SEGMENTS: readonly AdminBarberAccountSegment[] = [
  "independent",
  "mybarber_salon",
  "salon_owner",
  "salon_employee",
  "unknown",
] as const;

function mapAccountSegment(raw: string | undefined): AdminBarberAccountSegment {
  const v = (raw || "").trim();
  return ADMIN_BARBER_SEGMENTS.includes(v as AdminBarberAccountSegment)
    ? (v as AdminBarberAccountSegment)
    : "unknown";
}

function mapBusinessKind(raw: string | undefined): AdminBusinessKind {
  const v = (raw || "").trim();
  return v === "barbershop" || v === "beauty_salon" ? v : "";
}

function mapBarber(b: BackendBarberRow): AdminBarber {
  const coord = parseCoord(b.latitude, b.longitude);
  const account_segment = mapAccountSegment(b.account_segment);
  const business_kind = mapBusinessKind(b.business_kind);
  return {
    id: String(b.id),
    name: b.full_name || b.email,
    avatar: resolveMediaUrl(b.avatar) ?? "",
    phone: b.phone ?? "—",
    region: b.region,
    salon_id: b.salon_id != null ? String(b.salon_id) : null,
    salon_name: b.salon_name ?? null,
    rating: Number(b.rating || 0),
    reviews_count: Number(b.reviews_count || 0),
    is_active: !!b.is_active,
    lat: coord?.lat ?? Number.NaN,
    lng: coord?.lng ?? Number.NaN,
    created_at: b.date_joined,
    account_segment,
    account_segment_label:
      (b.account_segment_label && String(b.account_segment_label).trim()) ||
      account_segment,
    business_kind,
    business_kind_label:
      (b.business_kind_label && String(b.business_kind_label).trim()) ||
      (business_kind === "beauty_salon"
        ? "Go'zallik saloni"
        : business_kind === "barbershop"
          ? "Sartaroshxona"
          : "Belgilanmagan"),
    email_verified: Boolean(b.email_verified_at),
    email_verified_at: b.email_verified_at ?? null,
  };
}

function mapSignupSnap(
  s: BackendBarberSignupSnapshot | null | undefined,
): AdminBarberSignupSnapshot | null {
  if (!s) return null;
  return {
    has_salon: !!s.has_salon,
    shop_name: s.shop_name ?? "",
    age: s.age ?? null,
    address: s.address ?? "",
    staff_count_at_signup: s.staff_count_at_signup ?? null,
    raw_payload: s.raw_payload && typeof s.raw_payload === "object" ? s.raw_payload : {},
    created_at: s.created_at ?? null,
    updated_at: s.updated_at ?? null,
  };
}

function mapBarberDetail(b: BackendBarberRow): AdminBarberDetail {
  const base = mapBarber(b);
  return {
    ...base,
    email: b.email,
    username: (b.username ?? b.email).trim(),
    region_label: b.region_label ?? "",
    owned_salons_count: toInt(b.owned_salons_count, 0),
    work_mode: b.work_mode ?? "",
    onboarding_flow: b.onboarding_flow ?? "",
    onboarding_completed_at: b.onboarding_completed_at ?? null,
    last_login: b.last_login ?? null,
    signup_snapshot: mapSignupSnap(b.signup_snapshot),
    location_text: b.location_text ?? "",
    spoken_languages: Array.isArray(b.spoken_languages) ? [...b.spoken_languages] : [],
    memberships: (b.memberships ?? []).map((m) => ({
      id: m.id,
      salon_id: m.salon_id,
      salon_name: m.salon_name ?? "",
      role: m.role,
      invite_state: m.invite_state,
      owner_approved: !!m.owner_approved,
      experience_years: m.experience_years ?? null,
      activated_at: m.activated_at ?? null,
      invited_at: m.invited_at ?? null,
    })),
    salon_services: (b.salon_services ?? []).map((s) => ({
      id: s.id,
      salon_id: s.salon_id,
      salon_name: s.salon_name ?? "",
      name: s.name,
      price: s.price,
      duration_minutes: s.duration_minutes,
      is_active: !!s.is_active,
      barber_id: s.barber_id ?? null,
    })),
    independent_services: (b.independent_services ?? []).map((s) => ({
      id: s.id,
      name: s.name,
      price: s.price,
      duration_minutes: s.duration_minutes,
      is_active: !!s.is_active,
    })),
    owned_salons: (b.owned_salons ?? []).map((s) => ({
      id: s.id,
      name: s.name,
      slug: s.slug ?? "",
      address: s.address ?? "",
      phone: s.phone ?? "",
      is_published: !!s.is_published,
      latitude: s.latitude ?? "",
      longitude: s.longitude ?? "",
    })),
    bookings_summary: {
      total: toInt(b.bookings_summary?.total, 0),
      by_status: { ...(b.bookings_summary?.by_status ?? {}) },
      revenue_completed_uzs: b.bookings_summary?.revenue_completed_uzs ?? "0",
    },
    recent_bookings: (b.recent_bookings ?? []).map((bk) => ({
      id: bk.id,
      customer_name: bk.customer_name ?? "—",
      customer_phone: bk.customer_phone ?? "",
      salon_name: bk.salon_name ?? "—",
      start_at: bk.start_at,
      status: bk.status,
      total_price: bk.total_price ?? "0",
      services_preview: bk.services_preview ?? "—",
      created_at: bk.created_at,
    })),
    recent_reviews: (b.recent_reviews ?? []).map((r) => ({
      id: r.id,
      rating: r.rating,
      text: r.text ?? "",
      author_email: r.author_email ?? "",
      barber_reply: r.barber_reply ?? "",
      barber_replied_at: r.barber_replied_at ?? null,
      created_at: r.created_at,
    })),
  };
}

function mapSalon(s: BackendSalonRow): AdminSalon {
  const coord = parseCoord(s.latitude, s.longitude);
  const business_kind = mapBusinessKind(s.business_kind);
  return {
    id: String(s.id),
    name: s.name,
    slug: s.slug ?? "",
    address: s.address,
    phone: s.phone ?? "",
    region: s.region ?? "",
    published: !!s.is_published,
    premium: !!s.premium,
    business_kind,
    business_kind_label:
      business_kind === "beauty_salon"
        ? "Go'zallik saloni"
        : business_kind === "barbershop"
          ? "Sartaroshxona"
          : "Belgilanmagan",
    barbers_count: toInt(s.barbers_count, 0),
    reviews_count: toInt(s.reviews_count, 0),
    rating: Number(s.rating ?? 0),
    bookings_count: toInt(s.bookings_count, 0),
    completed_bookings_count: toInt(s.completed_bookings_count, 0),
    revenue_uzs: toInt(s.revenue_uzs, 0),
    favorites_count: toInt(s.favorites_count, 0),
    lat: coord?.lat ?? Number.NaN,
    lng: coord?.lng ?? Number.NaN,
    created_at: s.created_at,
    owner_barber_id: s.owner_barber != null ? String(s.owner_barber) : null,
    owner_email: s.owner_email ?? "",
    owner_name: s.owner_name ?? "",
    owner_phone: s.owner_phone ?? "",
  };
}

function mapSalonDetail(s: BackendSalonRow): AdminSalonDetail {
  const base = mapSalon(s);
  const hours = Array.isArray(s.hours)
    ? s.hours.map((h) => ({
        weekday: toInt(h.weekday, 0),
        open_time: String(h.open_time ?? ""),
        close_time: String(h.close_time ?? ""),
      }))
    : [];
  const closed = Array.isArray(s.closed_weekdays)
    ? s.closed_weekdays.map((w) => toInt(w, 0))
    : [];
  const staff = (s.staff_barbers ?? []).map((b) => ({
    id: String(b.id),
    full_name: b.full_name ?? "",
    email: b.email ?? "",
    phone: b.phone ?? "",
    role: b.role ?? "",
    invite_state: b.invite_state ?? "",
  }));
  return {
    ...base,
    closed_weekdays: closed,
    hours,
    schedule_summary: s.schedule_summary ?? "",
    staff_barbers: staff,
  };
}

// --- API functions ---
export type PlatformSettings = {
  maintenance_banner_enabled: boolean;
  updated_at: string | null;
};

export async function fetchPlatformSettings(): Promise<PlatformSettings> {
  return apiJson("/api/v1/admin/platform-settings/");
}

export async function patchPlatformSettings(
  body: Partial<Pick<PlatformSettings, "maintenance_banner_enabled">>,
): Promise<PlatformSettings> {
  return apiJson("/api/v1/admin/platform-settings/", {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export async function fetchAdminStats(): Promise<AdminStats> {
  const stats = await apiJson<BackendStats & { agents?: AdminStats["agents"] }>(
    "/api/v1/admin/stats/",
  );
  return {
    total_users: stats.users_total ?? 0,
    total_barbers: stats.barbers_total ?? 0,
    total_salons: stats.salons_published ?? 0,
    total_bookings: stats.bookings_total ?? 0,
    weekly_bookings: stats.bookings_week ?? stats.bookings_today ?? 0,
    revenue_uzs: toInt(stats.revenue_total, 0),
    delta: { users: 0, barbers: 0, bookings: 0, revenue: 0 },
    agents: stats.agents,
    regions: (stats.regions ?? []).map((r) => ({
      code: r.region,
      name: r.label || r.region,
      barbers: r.barbers_count ?? 0,
      salons: r.salons_count ?? 0,
      users: 0,
      bookings: r.bookings_count ?? 0,
    })),
  };
}

export async function fetchAdminBarberAnalytics(
  barberId: string,
  params: { start: string; end: string },
): Promise<import("./admin-analytics").AdminAnalyticsResponse> {
  const sp = new URLSearchParams({ start: params.start, end: params.end });
  return apiJson(`/api/v1/admin/barbers/${barberId}/analytics/?${sp}`);
}

export async function fetchAdminSalonAnalytics(
  salonId: string,
  params: { start: string; end: string },
): Promise<import("./admin-analytics").AdminAnalyticsResponse> {
  const sp = new URLSearchParams({ start: params.start, end: params.end });
  return apiJson(`/api/v1/admin/salons/${salonId}/analytics/?${sp}`);
}

export async function fetchAdminUserSignupAnalytics(limit = 100): Promise<AdminUserSignupAnalytics> {
  const sp = new URLSearchParams({ limit: String(limit) });
  const data = await apiJson<{
    generated_at: string;
    summary: {
      total: number;
      google: number;
      phone: number;
      other: number;
      today_total: number;
      today_google: number;
      today_phone: number;
      week_total: number;
      week_google: number;
      week_phone: number;
    };
    daily: Array<{ date: string; total: number; google: number; phone: number }>;
    recent: Array<{
      id: number;
      full_name: string;
      phone: string | null;
      display_email: string | null;
      signup_method: UserSignupMethod;
      date_joined: string | null;
    }>;
    salons: {
      summary: {
        total: number;
        published: number;
        pending: number;
        today_total: number;
        today_published: number;
        today_pending: number;
        week_total: number;
        week_published: number;
        week_pending: number;
      };
      daily: Array<{ date: string; total: number; published: number; pending: number }>;
      recent: Array<{
        id: number;
        name: string;
        address: string;
        phone: string;
        region: string;
        region_label: string;
        is_published: boolean;
        owner_name: string;
        created_at: string | null;
      }>;
    };
    barbers?: {
      summary: {
        total: number;
        independent: number;
        mybarber_salon: number;
        salon_owner: number;
        salon_employee: number;
        other: number;
        today_total: number;
        today_independent: number;
        today_salon: number;
        week_total: number;
        week_independent: number;
        week_salon: number;
      };
      daily: Array<{ date: string; total: number; independent: number; salon: number }>;
      recent: Array<{
        id: number;
        full_name: string;
        phone: string;
        region: string;
        region_label: string;
        segment: string;
        created_at: string | null;
      }>;
    };
  }>(`/api/v1/admin/users/signup-analytics/?${sp}`);

  const salons = data.salons ?? {
    summary: {
      total: 0,
      published: 0,
      pending: 0,
      today_total: 0,
      today_published: 0,
      today_pending: 0,
      week_total: 0,
      week_published: 0,
      week_pending: 0,
    },
    daily: [],
    recent: [],
  };

  return {
    generatedAt: data.generated_at,
    summary: {
      total: data.summary.total,
      google: data.summary.google,
      phone: data.summary.phone,
      other: data.summary.other,
      todayTotal: data.summary.today_total,
      todayGoogle: data.summary.today_google,
      todayPhone: data.summary.today_phone,
      weekTotal: data.summary.week_total,
      weekGoogle: data.summary.week_google,
      weekPhone: data.summary.week_phone,
    },
    daily: data.daily,
    recent: data.recent.map((row) => ({
      id: row.id,
      fullName: row.full_name,
      phone: row.phone,
      displayEmail: row.display_email,
      signupMethod: row.signup_method,
      dateJoined: row.date_joined,
    })),
    salons: {
      summary: {
        total: salons.summary.total,
        published: salons.summary.published,
        pending: salons.summary.pending,
        todayTotal: salons.summary.today_total,
        todayPublished: salons.summary.today_published,
        todayPending: salons.summary.today_pending,
        weekTotal: salons.summary.week_total,
        weekPublished: salons.summary.week_published,
        weekPending: salons.summary.week_pending,
      },
      daily: salons.daily,
      recent: salons.recent.map((row) => ({
        id: row.id,
        name: row.name,
        address: row.address,
        phone: row.phone,
        region: row.region,
        regionLabel: row.region_label,
        isPublished: row.is_published,
        ownerName: row.owner_name,
        createdAt: row.created_at,
      })),
    },
    barbers: parseBarberPlatformAnalytics(data.barbers),
  };
}

const EMPTY_BARBERS: AdminBarberPlatformAnalytics = {
  summary: {
    total: 0,
    independent: 0,
    mybarberSalon: 0,
    salonOwner: 0,
    salonEmployee: 0,
    other: 0,
    todayTotal: 0,
    todayIndependent: 0,
    todaySalon: 0,
    weekTotal: 0,
    weekIndependent: 0,
    weekSalon: 0,
  },
  daily: [],
  recent: [],
};

function parseBarberPlatformAnalytics(
  raw?: {
    summary: {
      total: number;
      independent: number;
      mybarber_salon: number;
      salon_owner: number;
      salon_employee: number;
      other: number;
      today_total: number;
      today_independent: number;
      today_salon: number;
      week_total: number;
      week_independent: number;
      week_salon: number;
    };
    daily: Array<{ date: string; total: number; independent: number; salon: number }>;
    recent: Array<{
      id: number;
      full_name: string;
      phone: string;
      region: string;
      region_label: string;
      segment: string;
      owned_salons?: string[];
      works_at_salons?: string[];
      created_at: string | null;
    }>;
  } | null,
): AdminBarberPlatformAnalytics {
  if (!raw) return EMPTY_BARBERS;
  return {
    summary: {
      total: raw.summary.total,
      independent: raw.summary.independent,
      mybarberSalon: raw.summary.mybarber_salon,
      salonOwner: raw.summary.salon_owner,
      salonEmployee: raw.summary.salon_employee,
      other: raw.summary.other,
      todayTotal: raw.summary.today_total,
      todayIndependent: raw.summary.today_independent,
      todaySalon: raw.summary.today_salon,
      weekTotal: raw.summary.week_total,
      weekIndependent: raw.summary.week_independent,
      weekSalon: raw.summary.week_salon,
    },
    daily: raw.daily,
    recent: raw.recent.map((row) => ({
      id: row.id,
      fullName: row.full_name,
      phone: row.phone,
      region: row.region,
      regionLabel: row.region_label,
      segment: row.segment,
      ownedSalons: Array.isArray(row.owned_salons) ? row.owned_salons : [],
      worksAtSalons: Array.isArray(row.works_at_salons) ? row.works_at_salons : [],
      createdAt: row.created_at,
    })),
  };
}

function composeLiveFromSignup(data: AdminUserSignupAnalytics): PlatformLiveAnalytics {
  const barbers = data.barbers ?? EMPTY_BARBERS;
  const todaySignups =
    data.summary.todayTotal + barbers.summary.todayTotal + data.salons.summary.todayTotal;
  const weekSignups =
    data.summary.weekTotal + barbers.summary.weekTotal + data.salons.summary.weekTotal;

  const combinedDaily = Array.from(
    { length: Math.max(data.daily.length, data.salons.daily.length, barbers.daily.length) },
    (_, i) => {
      const u = data.daily[i];
      const s = data.salons.daily[i];
      const b = barbers.daily[i];
      const users = u?.total ?? 0;
      const salons = s?.total ?? 0;
      const barbersN = b?.total ?? 0;
      return {
        date: u?.date ?? s?.date ?? b?.date ?? "",
        users,
        salons,
        barbers: barbersN,
        total: users + salons + barbersN,
      };
    },
  );

  const { salons: _s, barbers: _b, ...users } = data;
  return {
    generatedAt: data.generatedAt,
    summary: {
      clientsTotal: data.summary.total,
      barbersTotal: barbers.summary.total,
      salonsTotal: data.salons.summary.total,
      todaySignups,
      weekSignups,
      todayClients: data.summary.todayTotal,
      todayBarbers: barbers.summary.todayTotal,
      todaySalons: data.salons.summary.todayTotal,
    },
    combinedDaily,
    users,
    barbers,
    salons: data.salons,
  };
}

export async function fetchPlatformLiveStats(limit = 50): Promise<PlatformLiveAnalytics> {
  const sp = new URLSearchParams({ limit: String(limit) });
  try {
    const data = await apiJson<{
    generated_at: string;
    summary: {
      clients_total: number;
      barbers_total: number;
      salons_total: number;
      today_signups: number;
      week_signups: number;
      today_clients: number;
      today_barbers: number;
      today_salons: number;
    };
    combined_daily: Array<{
      date: string;
      users: number;
      salons: number;
      barbers: number;
      total: number;
    }>;
    users: {
      generated_at: string;
      summary: {
        total: number;
        google: number;
        phone: number;
        other: number;
        today_total: number;
        today_google: number;
        today_phone: number;
        week_total: number;
        week_google: number;
        week_phone: number;
      };
      daily: Array<{ date: string; total: number; google: number; phone: number }>;
      recent: Array<{
        id: number;
        full_name: string;
        phone: string | null;
        display_email: string | null;
        signup_method: UserSignupMethod;
        date_joined: string | null;
      }>;
    };
    barbers: {
      summary: {
        total: number;
        independent: number;
        mybarber_salon: number;
        salon_owner: number;
        salon_employee: number;
        other: number;
        today_total: number;
        today_independent: number;
        today_salon: number;
        week_total: number;
        week_independent: number;
        week_salon: number;
      };
      daily: Array<{ date: string; total: number; independent: number; salon: number }>;
      recent: Array<{
        id: number;
        full_name: string;
        phone: string;
        region: string;
        region_label: string;
        segment: string;
        created_at: string | null;
      }>;
    };
    salons: {
      summary: {
        total: number;
        published: number;
        pending: number;
        today_total: number;
        today_published: number;
        today_pending: number;
        week_total: number;
        week_published: number;
        week_pending: number;
      };
      daily: Array<{ date: string; total: number; published: number; pending: number }>;
      recent: Array<{
        id: number;
        name: string;
        address: string;
        phone: string;
        region: string;
        region_label: string;
        is_published: boolean;
        owner_name: string;
        created_at: string | null;
      }>;
    };
  }>(`/api/v1/admin/statistics/live/?${sp}`);

    return {
      generatedAt: data.generated_at,
    summary: {
      clientsTotal: data.summary.clients_total,
      barbersTotal: data.summary.barbers_total,
      salonsTotal: data.summary.salons_total,
      todaySignups: data.summary.today_signups,
      weekSignups: data.summary.week_signups,
      todayClients: data.summary.today_clients,
      todayBarbers: data.summary.today_barbers,
      todaySalons: data.summary.today_salons,
    },
    combinedDaily: data.combined_daily,
    users: {
      generatedAt: data.users.generated_at,
      summary: {
        total: data.users.summary.total,
        google: data.users.summary.google,
        phone: data.users.summary.phone,
        other: data.users.summary.other,
        todayTotal: data.users.summary.today_total,
        todayGoogle: data.users.summary.today_google,
        todayPhone: data.users.summary.today_phone,
        weekTotal: data.users.summary.week_total,
        weekGoogle: data.users.summary.week_google,
        weekPhone: data.users.summary.week_phone,
      },
      daily: data.users.daily,
      recent: data.users.recent.map((row) => ({
        id: row.id,
        fullName: row.full_name,
        phone: row.phone,
        displayEmail: row.display_email,
        signupMethod: row.signup_method,
        dateJoined: row.date_joined,
      })),
    },
    barbers: {
      summary: {
        total: data.barbers.summary.total,
        independent: data.barbers.summary.independent,
        mybarberSalon: data.barbers.summary.mybarber_salon,
        salonOwner: data.barbers.summary.salon_owner,
        salonEmployee: data.barbers.summary.salon_employee,
        other: data.barbers.summary.other,
        todayTotal: data.barbers.summary.today_total,
        todayIndependent: data.barbers.summary.today_independent,
        todaySalon: data.barbers.summary.today_salon,
        weekTotal: data.barbers.summary.week_total,
        weekIndependent: data.barbers.summary.week_independent,
        weekSalon: data.barbers.summary.week_salon,
      },
      daily: data.barbers.daily,
      recent: data.barbers.recent.map((row) => ({
        id: row.id,
        fullName: row.full_name,
        phone: row.phone,
        region: row.region,
        regionLabel: row.region_label,
        segment: row.segment,
        ownedSalons: [],
        worksAtSalons: [],
        createdAt: row.created_at,
      })),
    },
    salons: {
      summary: {
        total: data.salons.summary.total,
        published: data.salons.summary.published,
        pending: data.salons.summary.pending,
        todayTotal: data.salons.summary.today_total,
        todayPublished: data.salons.summary.today_published,
        todayPending: data.salons.summary.today_pending,
        weekTotal: data.salons.summary.week_total,
        weekPublished: data.salons.summary.week_published,
        weekPending: data.salons.summary.week_pending,
      },
      daily: data.salons.daily,
      recent: data.salons.recent.map((row) => ({
        id: row.id,
        name: row.name,
        address: row.address,
        phone: row.phone,
        region: row.region,
        regionLabel: row.region_label,
        isPublished: row.is_published,
        ownerName: row.owner_name,
        createdAt: row.created_at,
      })),
    },
    };
  } catch {
    const signup = await fetchAdminUserSignupAnalytics(limit);
    return composeLiveFromSignup(signup);
  }
}

export type RegistrationRangeKey = "today" | "7d" | "30d" | "year" | "custom";

export type RegistrationTrendPoint = {
  date: string;
  total: number;
  google: number;
  telegram: number;
  email: number;
  unknown: number;
};

export type AdminRegistrationAnalytics = {
  generatedAt: string;
  range: {
    key: RegistrationRangeKey;
    dateFrom: string;
    dateTo: string;
    granularity: "day" | "month";
  };
  periods: { allTime: number; today: number; thisWeek: number; thisMonth: number };
  summary: {
    total: number;
    google: number;
    telegram: number;
    email: number;
    unknown: number;
    multiple: number;
    recorded: number;
    inferred: number;
  };
  methods: Array<{ method: RegistrationMethod; count: number; percent: number }>;
  trend: RegistrationTrendPoint[];
};

export async function fetchAdminRegistrationAnalytics(params: {
  range: RegistrationRangeKey;
  date_from?: string;
  date_to?: string;
}): Promise<AdminRegistrationAnalytics> {
  const sp = new URLSearchParams({ range: params.range });
  if (params.range === "custom") {
    if (params.date_from) sp.set("date_from", params.date_from);
    if (params.date_to) sp.set("date_to", params.date_to);
  }
  const j = await apiJson<any>(`/api/v1/admin/users/registration-analytics/?${sp.toString()}`);
  const s = j.summary ?? {};
  const p = j.periods ?? {};
  return {
    generatedAt: String(j.generated_at ?? ""),
    range: {
      key: (j.range?.key ?? params.range) as RegistrationRangeKey,
      dateFrom: String(j.range?.date_from ?? ""),
      dateTo: String(j.range?.date_to ?? ""),
      granularity: j.range?.granularity === "month" ? "month" : "day",
    },
    periods: {
      allTime: toInt(p.all_time),
      today: toInt(p.today),
      thisWeek: toInt(p.this_week),
      thisMonth: toInt(p.this_month),
    },
    summary: {
      total: toInt(s.total),
      google: toInt(s.google),
      telegram: toInt(s.telegram),
      email: toInt(s.email),
      unknown: toInt(s.unknown),
      multiple: toInt(s.multiple),
      recorded: toInt(s.recorded),
      inferred: toInt(s.inferred),
    },
    methods: (j.methods ?? []).map((m: any) => ({
      method: mapRegistrationMethod(m.method),
      count: toInt(m.count),
      percent: Number(m.percent) || 0,
    })),
    trend: (j.trend ?? []).map((t: any) => ({
      date: String(t.date),
      total: toInt(t.total),
      google: toInt(t.google),
      telegram: toInt(t.telegram),
      email: toInt(t.email),
      unknown: toInt(t.unknown),
    })),
  };
}

export async function fetchAdminUsers(params?: {
  q?: string;
  region?: RegionCode | "";
  page?: number;
  provider?: string;
  registration_method?: string;
  status?: string;
  email_verified?: string;
  has_phone?: string;
  last_login?: string;
  date_from?: string;
  date_to?: string;
  ordering?: string;
}): Promise<Paginated<AdminUser>> {
  const page = params?.page ?? 1;
  const res = await apiFetch(
    (() => {
      const sp = new URLSearchParams();
      if (params?.q) sp.set("q", params.q);
      if (params?.region) sp.set("region", params.region);
      if (params?.provider) sp.set("provider", params.provider);
      if (params?.registration_method) sp.set("registration_method", params.registration_method);
      if (params?.status) sp.set("status", params.status);
      if (params?.email_verified) sp.set("email_verified", params.email_verified);
      if (params?.has_phone) sp.set("has_phone", params.has_phone);
      if (params?.last_login) sp.set("last_login", params.last_login);
      if (params?.date_from) sp.set("date_from", params.date_from);
      if (params?.date_to) sp.set("date_to", params.date_to);
      if (params?.ordering) sp.set("ordering", params.ordering);
      sp.set("page", String(page));
      return `/api/v1/admin/users/?${sp.toString()}`;
    })(),
  );
  const j = (await res.json().catch(() => ({}))) as
    | { results?: BackendUserRow[]; count?: number }
    | BackendUserRow[];
  if (!res.ok) throw new Error((j as { detail?: string }).detail || "Xato");
  const results = Array.isArray(j) ? j : (j.results ?? []);
  const count = Array.isArray(j) ? results.length : toInt(j.count, results.length);
  const pageSize = Array.isArray(j)
    ? PAGE_SIZE
    : toInt((j as { page_size?: unknown }).page_size, PAGE_SIZE);
  return {
    results: results.map(mapUser),
    count,
    page,
    page_size: pageSize,
    total_pages: totalPages(count, pageSize),
  };
}

export async function fetchAdminUserDetail(id: string): Promise<AdminUserDetail> {
  const row = await apiJson<BackendUserRow>(`/api/v1/admin/users/${id}/`);
  return mapUserDetail(row);
}

export async function patchAdminUser(
  id: string,
  body: Partial<{ is_active: boolean; full_name: string; phone: string }>,
): Promise<AdminUser> {
  const row = await apiJson<BackendUserRow>(`/api/v1/admin/users/${id}/`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
  return mapUser(row);
}

export async function revokeAdminUserSessions(id: string): Promise<{ ok: boolean; revoked_count: number }> {
  return apiJson(`/api/v1/admin/users/${id}/revoke-sessions/`, { method: "POST", body: "{}" });
}

export async function requestAdminUserPasswordReset(
  id: string,
): Promise<{ ok?: boolean; sent: boolean; detail?: string }> {
  return apiJson(`/api/v1/admin/users/${id}/password-reset/`, { method: "POST", body: "{}" });
}

export async function fetchAdminBarberSegmentStats(): Promise<AdminBarberSegmentStats> {
  return apiJson<AdminBarberSegmentStats>("/api/v1/admin/barbers/segment-stats/");
}

export async function fetchAdminBarbers(params?: {
  q?: string;
  region?: RegionCode | "";
  page?: number;
  segment?: AdminBarberAccountSegment | "";
  business_kind?: AdminBusinessKind | "unset" | "";
}): Promise<Paginated<AdminBarber>> {
  const page = params?.page ?? 1;
  const res = await apiFetch(
    (() => {
      const sp = new URLSearchParams();
      if (params?.q) sp.set("q", params.q);
      if (params?.region) sp.set("region", params.region);
      if (params?.segment) sp.set("segment", params.segment);
      if (params?.business_kind) sp.set("business_kind", params.business_kind);
      sp.set("page", String(page));
      return `/api/v1/admin/barbers/?${sp.toString()}`;
    })(),
  );
  const j = (await res.json().catch(() => ({}))) as
    | { results?: BackendBarberRow[]; count?: number }
    | BackendBarberRow[];
  if (!res.ok) throw new Error((j as { detail?: string }).detail || "Xato");
  const results = Array.isArray(j) ? j : (j.results ?? []);
  const count = Array.isArray(j) ? results.length : toInt(j.count, results.length);
  const pageSize = Array.isArray(j)
    ? PAGE_SIZE
    : toInt((j as { page_size?: unknown }).page_size, PAGE_SIZE);
  return {
    results: results.map(mapBarber),
    count,
    page,
    page_size: pageSize,
    total_pages: totalPages(count, pageSize),
  };
}

export async function patchAdminBarber(
  id: string,
  body: Partial<{ full_name: string; phone: string; is_active: boolean }>,
): Promise<AdminBarber> {
  const row = await apiJson<BackendBarberRow>(`/api/v1/admin/barbers/${id}/`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
  return mapBarber(row);
}

export async function deleteAdminBarber(id: string): Promise<{ ok: true }> {
  const res = await apiFetch(`/api/v1/admin/barbers/${id}/`, { method: "DELETE" });
  if (!res.ok) {
    const j = await res.json().catch(() => ({}));
    throw new Error((j as { detail?: string }).detail || "Sartarosh o‘chirilmadi");
  }
  return { ok: true as const };
}

export async function fetchAdminBarberDetail(id: string): Promise<AdminBarberDetail> {
  const row = await apiJson<BackendBarberRow>(`/api/v1/admin/barbers/${id}/`);
  return mapBarberDetail(row);
}

export async function fetchAdminSalons(params?: {
  q?: string;
  region?: RegionCode | "";
  published?: boolean | "all";
  page?: number;
}): Promise<Paginated<AdminSalon>> {
  const page = params?.page ?? 1;
  const res = await apiFetch(
    (() => {
      const sp = new URLSearchParams();
      if (params?.q) sp.set("q", params.q);
      if (params?.region) sp.set("region", params.region);
      if (params?.published !== undefined && params.published !== "all") {
        sp.set("published", params.published ? "1" : "0");
      }
      sp.set("page", String(page));
      return `/api/v1/admin/salons/?${sp.toString()}`;
    })(),
  );
  const j = (await res.json().catch(() => ({}))) as
    | { results?: BackendSalonRow[]; count?: number }
    | BackendSalonRow[];
  if (!res.ok) throw new Error((j as { detail?: string }).detail || "Xato");
  const results = Array.isArray(j) ? j : (j.results ?? []);
  const count = Array.isArray(j) ? results.length : toInt(j.count, results.length);
  const pageSize = Array.isArray(j)
    ? PAGE_SIZE
    : toInt((j as { page_size?: unknown }).page_size, PAGE_SIZE);
  return {
    results: results.map(mapSalon),
    count,
    page,
    page_size: pageSize,
    total_pages: totalPages(count, pageSize),
  };
}

export async function fetchAdminSalonDetail(id: string): Promise<AdminSalonDetail> {
  const row = await apiJson<BackendSalonRow>(`/api/v1/admin/salons/${id}/`);
  return mapSalonDetail(row);
}

export async function patchAdminSalon(
  id: string,
  body: Partial<{ published: boolean }>,
): Promise<AdminSalon> {
  const row = await apiJson<BackendSalonRow>(`/api/v1/admin/salons/${id}/`, {
    method: "PATCH",
    body: JSON.stringify({ is_published: body.published }),
  });
  return mapSalon(row);
}

export async function deleteAdminSalon(id: string): Promise<{ ok: true }> {
  const res = await apiFetch(`/api/v1/admin/salons/${id}/`, { method: "DELETE" });
  if (!res.ok) {
    const j = await res.json().catch(() => ({}));
    throw new Error((j as { detail?: string }).detail || "Salon o‘chirilmadi");
  }
  return { ok: true as const };
}

function mapAdminBookingRow(b: BackendBookingRow): AdminBooking {
  return {
    id: String(b.id),
    order_number: b.order_number ?? `MS-${b.id}`,
    client_name: b.customer_name ?? "—",
    client_avatar: avatarFor(`c${b.id}`),
    client_phone: b.customer_phone ?? "",
    barber_name: b.barber_name ?? "—",
    salon_name: b.salon_name ?? "—",
    service: b.lines?.[0]?.service_name ?? "—",
    price: Math.max(0, toInt(b.total_price, 0)),
    start_at: b.start_at,
    status: b.status,
    payment_method: b.payment_method ?? "",
    payment_status: b.payment_status ?? "",
    paid_at: b.paid_at ?? null,
    region: "",
  };
}

export async function fetchAdminBookings(params?: {
  status?: string;
  barber?: string;
  search?: string;
  page?: number;
}): Promise<Paginated<AdminBooking>> {
  const page = params?.page ?? 1;
  const sp = new URLSearchParams();
  if (params?.status && params.status !== "all") sp.set("status", params.status);
  if (params?.barber?.trim()) sp.set("barber", params.barber.trim());
  if (params?.search?.trim()) sp.set("search", params.search.trim());
  sp.set("page", String(page));
  const res = await apiFetch(`/api/v1/admin/bookings/?${sp.toString()}`);
  const j = (await res.json().catch(() => ({}))) as
    | { results?: BackendBookingRow[]; count?: number; page_size?: number }
    | BackendBookingRow[];
  if (!res.ok) throw new Error((j as { detail?: string }).detail || "Xato");
  const rows = Array.isArray(j) ? j : (j.results ?? []);
  const count = Array.isArray(j) ? rows.length : toInt(j.count, rows.length);
  const pageSize = Array.isArray(j)
    ? PAGE_SIZE
    : toInt((j as { page_size?: unknown }).page_size, PAGE_SIZE);
  return {
    results: rows.map(mapAdminBookingRow),
    count,
    page,
    page_size: pageSize,
    total_pages: totalPages(count, pageSize),
  };
}

export async function fetchAdminBookingDetail(id: string): Promise<AdminBooking & { lines?: Array<{ service_name: string; price: number }> }> {
  const b = await apiJson<BackendBookingRow>(`/api/v1/admin/bookings/${id}/`);
  return {
    ...mapAdminBookingRow(b),
    lines: (b.lines ?? []).map((line) => ({
      service_name: line.service_name ?? "—",
      price: Math.max(0, toInt(line.price, 0)),
    })),
  };
}

export async function fetchAdminReviews(params?: {
  barber?: string;
  min_rating?: number;
  date_from?: string;
  date_to?: string;
  page?: number;
}): Promise<Paginated<AdminReview>> {
  const page = params?.page ?? 1;
  const sp = new URLSearchParams();
  if (params?.barber?.trim()) sp.set("barber", params.barber.trim());
  if ((params?.min_rating ?? 0) > 0) sp.set("min_rating", String(params?.min_rating));
  if (params?.date_from) sp.set("date_from", params.date_from);
  if (params?.date_to) sp.set("date_to", params.date_to);
  sp.set("page", String(page));
  const res = await apiFetch(`/api/v1/admin/reviews/?${sp.toString()}`);
  const j = (await res.json().catch(() => ({}))) as
    | { results?: BackendReviewRow[]; count?: number; page_size?: number }
    | BackendReviewRow[];
  if (!res.ok) throw new Error((j as { detail?: string }).detail || "Xato");
  const rows = Array.isArray(j) ? j : (j.results ?? []);
  const count = Array.isArray(j) ? rows.length : toInt(j.count, rows.length);
  const pageSize = Array.isArray(j)
    ? PAGE_SIZE
    : toInt((j as { page_size?: unknown }).page_size, PAGE_SIZE);
  return {
    results: rows.map((r) => ({
      id: String(r.id),
      client_name: r.author_email,
      barber_id: String(r.barber_id ?? ""),
      barber_name: r.barber_email,
      rating: r.rating,
      comment: r.text,
      created_at: r.created_at,
    })),
    count,
    page,
    page_size: pageSize,
    total_pages: totalPages(count, pageSize),
  };
}

export async function fetchAllSalonsForMap(region?: RegionCode | ""): Promise<AdminSalon[]> {
  const all: AdminSalon[] = [];
  let page = 1;
  while (true) {
    const chunk = await fetchAdminSalons({ region, page });
    all.push(...chunk.results);
    if (page >= chunk.total_pages) break;
    page += 1;
  }
  return all;
}

export async function fetchAllBarbersForMap(region?: RegionCode | ""): Promise<AdminBarber[]> {
  const all: AdminBarber[] = [];
  let page = 1;
  while (true) {
    const chunk = await fetchAdminBarbers({ region, page });
    all.push(...chunk.results);
    if (page >= chunk.total_pages) break;
    page += 1;
  }
  return all;
}

// -------------------------
// Extra admin sections
// -------------------------

export type ServiceCategory = {
  id: string;
  name: string;
  icon: string;
  order: number;
  services_count: number;
  for_barbershop: boolean;
  for_beauty_salon: boolean;
};

export type AdminService = {
  id: string;
  name: string;
  slug: string;
  description: string;
  image_url: string;
  duration_minutes: number;
  is_active: boolean;
  sort_order: number;
  for_barbershop: boolean;
  for_beauty_salon: boolean;
  category_ids: string[];
  category_names: string[];
  linked_rows_count: number;
};

export type AdminServiceAssignment = {
  id: string;
  type: "salon" | "independent";
  catalog_service_id: string;
  service_name: string;
  price: number;
  duration_minutes: number;
  is_active: boolean;
  salon_id: string;
  salon_name: string;
  barber_id: string;
  barber_name: string;
  bookings_total: number;
  bookings_completed: number;
  bookings_cancelled: number;
};

export type AdminServiceUsage = {
  id: string;
  name: string;
  description: string;
  image_url: string;
  duration_minutes: number;
  is_active: boolean;
  category_names: string[];
  barbers_count: number;
  bookings_total: number;
  bookings_completed: number;
  bookings_cancelled: number;
  cancellation_rate: number;
  rows: AdminServiceAssignment[];
};

function mapAdminService(s: any): AdminService {
  return {
    id: String(s.id),
    name: String(s.name || ""),
    slug: String(s.slug || ""),
    description: String(s.description || ""),
    image_url: String(s.image_url || ""),
    duration_minutes: Number(s.duration_minutes || 0),
    is_active: !!s.is_active,
    sort_order: Number(s.sort_order || 0),
    for_barbershop: s.for_barbershop !== false,
    for_beauty_salon: !!s.for_beauty_salon,
    category_ids: Array.isArray(s.category_ids) ? s.category_ids.map((x: any) => String(x)) : [],
    category_names: Array.isArray(s.category_names) ? s.category_names.map((x: any) => String(x)) : [],
    linked_rows_count: Number(s.linked_rows_count || 0),
  };
}

function mapServiceCategory(c: any): ServiceCategory {
  return {
    id: String(c.id),
    name: String(c.name || ""),
    icon: String(c.icon || ""),
    order: Number(c.order || 0),
    services_count: Number(c.services_count || 0),
    for_barbershop: c.for_barbershop !== false,
    for_beauty_salon: !!c.for_beauty_salon,
  };
}

export async function fetchCategories(): Promise<ServiceCategory[]> {
  const res = await apiFetch("/api/v1/admin/categories/");
  const j = (await res.json().catch(() => ({}))) as unknown;
  if (!res.ok) throw new Error((j as { detail?: string }).detail || "Xato");
  const rows = Array.isArray(j) ? j : (j as { results?: unknown[] }).results || [];
  return (rows as any[]).map(mapServiceCategory);
}

export async function createCategory(body: {
  name: string;
  icon?: string;
  order?: number;
  for_barbershop?: boolean;
  for_beauty_salon?: boolean;
}): Promise<ServiceCategory> {
  const row = await apiJson<Record<string, unknown>>("/api/v1/admin/categories/", {
    method: "POST",
    body: JSON.stringify(body),
  });
  return mapServiceCategory(row);
}

export async function updateCategory(
  id: string,
  body: Partial<{
    name: string;
    icon: string;
    order: number;
    is_active: boolean;
    for_barbershop: boolean;
    for_beauty_salon: boolean;
  }>,
): Promise<ServiceCategory> {
  const row = await apiJson<Record<string, unknown>>(`/api/v1/admin/categories/${id}/`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
  return mapServiceCategory(row);
}

export async function deleteCategory(id: string): Promise<void> {
  const res = await apiFetch(`/api/v1/admin/categories/${id}/`, { method: "DELETE" });
  if (!res.ok) {
    const j = await res.json().catch(() => ({}));
    throw new Error((j as { detail?: string }).detail || "Kategoriya o'chirilmadi");
  }
}

export async function fetchServices(params?: {
  q?: string;
  category?: string;
  business_kind?: string;
}): Promise<AdminService[]> {
  const sp = new URLSearchParams();
  if (params?.q) sp.set("q", params.q);
  if (params?.category && params.category !== "all") sp.set("category", params.category);
  if (params?.business_kind) sp.set("business_kind", params.business_kind);
  const res = await apiFetch(`/api/v1/admin/services/?${sp.toString()}`);
  const j = (await res.json().catch(() => ({}))) as unknown;
  if (!res.ok) throw new Error((j as { detail?: string }).detail || "Xato");
  const rows = Array.isArray(j) ? j : (j as { results?: unknown[] }).results || [];
  return (rows as any[]).map(mapAdminService);
}

export async function createService(body: {
  name: string;
  description: string;
  image_url: string;
  duration_minutes: number;
  is_active: boolean;
  sort_order: number;
  for_barbershop: boolean;
  for_beauty_salon: boolean;
  category_ids: string[];
}): Promise<AdminService> {
  const res = await apiFetch("/api/v1/admin/services/", {
    method: "POST",
    body: JSON.stringify({
      ...body,
      category_ids: body.category_ids.map((x) => Number(x)),
    }),
  });
  const j = (await res.json().catch(() => ({}))) as any;
  if (!res.ok) throw new Error(j.detail || "Xato");
  return mapAdminService(j);
}

export async function updateService(
  id: string,
  body: Partial<
    Pick<
      AdminService,
      | "name"
      | "description"
      | "image_url"
      | "duration_minutes"
      | "is_active"
      | "sort_order"
      | "for_barbershop"
      | "for_beauty_salon"
      | "category_ids"
    >
  >,
): Promise<AdminService> {
  const res = await apiFetch(`/api/v1/admin/services/${id}/`, {
    method: "PATCH",
    body: JSON.stringify({
      ...body,
      category_ids: body.category_ids ? body.category_ids.map((x) => Number(x)) : undefined,
    }),
  });
  const j = (await res.json().catch(() => ({}))) as any;
  if (!res.ok) throw new Error(j.detail || "Xato");
  return mapAdminService(j);
}

export async function deleteService(id: string): Promise<void> {
  const res = await apiFetch(`/api/v1/admin/services/${id}/`, {
    method: "DELETE",
  });
  if (!res.ok) {
    const j = await res.json().catch(() => ({}));
    throw new Error((j as { detail?: string }).detail || "Xizmat o‘chirilmadi");
  }
}

export async function fetchServiceUsage(params?: {
  q?: string;
  category?: string;
}): Promise<AdminServiceUsage[]> {
  const sp = new URLSearchParams();
  if (params?.q) sp.set("q", params.q);
  if (params?.category && params.category !== "all") sp.set("category", params.category);
  const res = await apiFetch(`/api/v1/admin/services/usage/?${sp.toString()}`);
  const j = (await res.json().catch(() => ({}))) as any;
  if (!res.ok) throw new Error(j.detail || "Xato");
  const rows = Array.isArray(j) ? j : j.results || [];
  return rows.map((s: any) => ({
    id: String(s.id),
    name: String(s.name || ""),
    description: String(s.description || ""),
    image_url: String(s.image_url || ""),
    duration_minutes: Number(s.duration_minutes || 0),
    is_active: !!s.is_active,
    category_names: Array.isArray(s.category_names) ? s.category_names.map((x: any) => String(x)) : [],
    barbers_count: Number(s.barbers_count || 0),
    bookings_total: Number(s.bookings_total || 0),
    bookings_completed: Number(s.bookings_completed || 0),
    bookings_cancelled: Number(s.bookings_cancelled || 0),
    cancellation_rate: Number(s.cancellation_rate || 0),
    rows: Array.isArray(s.rows)
      ? s.rows.map((row: any) => ({
          id: String(row.id),
          type: row.type === "independent" ? "independent" : "salon",
          catalog_service_id: String(row.catalog_service_id || ""),
          service_name: String(row.service_name || ""),
          price: Number(row.price || 0),
          duration_minutes: Number(row.duration_minutes || 0),
          is_active: !!row.is_active,
          salon_id: String(row.salon_id ?? ""),
          salon_name: String(row.salon_name ?? ""),
          barber_id: String(row.barber_id ?? ""),
          barber_name: String(row.barber_name ?? ""),
          bookings_total: Number(row.bookings_total || 0),
          bookings_completed: Number(row.bookings_completed || 0),
          bookings_cancelled: Number(row.bookings_cancelled || 0),
        }))
      : [],
  }));
}

export async function updateServiceAssignment(
  kind: "salon" | "independent",
  id: string,
  body: {
    price?: number;
    is_active?: boolean;
  },
): Promise<{ ok: true }> {
  const res = await apiFetch(`/api/v1/admin/service-assignments/${kind}/${id}/`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
  const j = (await res.json().catch(() => ({}))) as { detail?: string };
  if (!res.ok) throw new Error(j.detail || "Xato");
  return { ok: true as const };
}

export async function deleteServiceAssignment(
  kind: "salon" | "independent",
  id: string,
): Promise<void> {
  const res = await apiFetch(`/api/v1/admin/service-assignments/${kind}/${id}/`, {
    method: "DELETE",
  });
  if (!res.ok) {
    const j = await res.json().catch(() => ({}));
    throw new Error((j as { detail?: string }).detail || "Biriktirilgan xizmat o‘chirilmadi");
  }
}

export type AdminFinanceSummary = {
  revenue_total: number;
  revenue_week: number;
  commission_total: number;
  pending_payouts: number;
  weekly: Array<{ day: string; revenue: number }>;
  top_barbers: Array<{ id: string; name: string; avatar: string; revenue: number }>;
};

export async function fetchFinanceSummary(): Promise<AdminFinanceSummary> {
  return apiJson<AdminFinanceSummary>("/api/v1/admin/finance/overview/");
}

export type PlatformIncome = {
  range: StatDateRange;
  summary: {
    platform_net: number;
    today_net: number | null;
    gift_design_fees: number;
    subscriptions: number;
    b2b_promotions: number;
    other: number;
  };
  sources: Array<{ key: string; label: string; amount: number; count: number }>;
  gifts: {
    design_fee_total: number;
    count: number;
    by_design: Array<{
      design_id: string;
      design_name: string;
      count: number;
      fee_total: number;
    }>;
  };
  subscriptions: {
    revenue_uzs: number;
    count: number;
    by_provider: Array<{ provider: string; count: number; revenue_uzs: number }>;
  };
  promotions: {
    revenue_uzs: number;
    count: number;
  };
  other: {
    revenue_uzs: number;
    count: number;
  };
  recent: Array<{
    id: string;
    kind: string;
    label: string;
    payer_name: string;
    payer_type: string;
    payer_id?: number | null;
    amount: number;
    created_at: string | null;
  }>;
};

export async function fetchPlatformIncome(range?: StatDateRange): Promise<PlatformIncome> {
  return apiJson<PlatformIncome>(`/api/v1/admin/finance/platform-income/${rangeQuery(range)}`);
}

export type PlatformTurnover = {
  range: StatDateRange;
  summary: {
    total_turnover: number;
    today_turnover: number;
    booking_gmv: number;
    cash_gmv: number;
    online_gmv: number;
    topup_total: number;
    gift_amount_total: number;
    wallet_booking_spend: number;
  };
  b2b: {
    label: string;
    cash_total: number;
    cash_count: number;
    online_total: number;
    online_count: number;
    total: number;
    completed_count: number;
  };
  b2c: {
    label: string;
    topup_total: number;
    topup_count: number;
    gift_amount_total: number;
    gift_count: number;
    wallet_booking_spend: number;
    wallet_booking_count: number;
    topup_sources: Array<{ source: string; amount: number; count: number }>;
  };
  streams: Array<{ key: string; label: string; amount: number; count: number }>;
};

export async function fetchPlatformTurnover(range?: StatDateRange): Promise<PlatformTurnover> {
  return apiJson<PlatformTurnover>(
    `/api/v1/admin/finance/platform-turnover/${rangeQuery(range)}`,
  );
}

export type AdminGiftSecurityStep = {
  key: string;
  step: number;
  label: string;
  detail: string;
  status: "passed" | "pending" | "failed" | string;
  merchant_tx_id?: string | null;
  entry_hash?: string | null;
};

export type AdminGiftRisk = {
  score: number;
  level: "none" | "low" | "medium" | "high" | string;
  flagged: boolean;
  reasons: Array<{ code: string; label: string; detail: string }>;
  signals?: {
    amount?: number;
    sender_day_count?: number;
    sender_day_amount?: number;
    pair_day_count?: number;
    reverse_day_count?: number;
  };
};

export type AdminGiftRiskAlert = {
  gift_id: string;
  merchant_tx_id: string;
  amount: number;
  created_at: string | null;
  sender: { id: number | null; name: string; phone: string | null };
  recipient: { id: number | null; name: string; phone: string | null };
  risk: AdminGiftRisk;
};

export type AdminGiftTransfer = {
  id: string;
  merchant_tx_id: string;
  idempotency_key: string;
  sender: { id: number | null; name: string; phone: string | null; wallet_number?: string };
  recipient: { id: number | null; name: string; phone: string | null; wallet_number?: string };
  amount: number;
  design_id: string;
  design_name: string;
  design_fee: number;
  total_charged: number;
  message: string;
  status: string;
  held_amount?: number;
  holdable_amount?: number;
  admin_note?: string;
  remediation_log?: Array<Record<string, unknown>>;
  held_at?: string | null;
  refunded_at?: string | null;
  actions?: {
    can_hold: boolean;
    can_release: boolean;
    can_refund: boolean;
  };
  created_at: string | null;
  security_steps: AdminGiftSecurityStep[];
  risk?: AdminGiftRisk;
  ledger?: {
    design_fee: AdminGiftLedgerBrief | null;
    sender: AdminGiftLedgerBrief | null;
    recipient: AdminGiftLedgerBrief | null;
  };
  spend_trail?: AdminGiftSpendTrail;
  sender_charge?: {
    gift_amount: number;
    design_fee: number;
    total_charged: number;
  };
};

export type AdminGiftLedgerBrief = {
  id: string;
  entry_type: string;
  amount: number;
  balance_after: number;
  idempotency_key: string;
  entry_hash: string;
  prev_hash: string;
  created_at: string | null;
};

export type AdminGiftSpendTrail = {
  gift_amount: number;
  spent_total: number;
  remaining_estimate: number;
  items: Array<{
    ledger_id: string;
    merchant_tx_id: string;
    amount: number;
    booking_id: number | null;
    salon_name: string | null;
    barber_name: string | null;
    services: string[];
    created_at: string | null;
  }>;
};

export type AdminGiftsResponse = Paginated<AdminGiftTransfer> & {
  summary: {
    count: number;
    amount_total: number;
    design_fee_total: number;
    charged_total: number;
    today_count?: number;
    today_amount?: number;
    risk_high_count?: number;
    risk_medium_count?: number;
    risk_flagged_count?: number;
  };
  risk_alerts?: {
    high_count: number;
    medium_count: number;
    flagged_count: number;
    alerts: AdminGiftRiskAlert[];
  };
};

export async function fetchAdminGifts(params?: {
  q?: string;
  design_id?: string;
  status?: string;
  risk?: "all" | "flagged" | "medium" | "high";
  start?: string;
  end?: string;
  page?: number;
}): Promise<AdminGiftsResponse> {
  const page = params?.page ?? 1;
  const sp = new URLSearchParams();
  if (params?.q?.trim()) sp.set("q", params.q.trim());
  if (params?.design_id && params.design_id !== "all") sp.set("design_id", params.design_id);
  if (params?.status && params.status !== "all") sp.set("status", params.status);
  if (params?.risk && params.risk !== "all") sp.set("risk", params.risk);
  if (params?.start) sp.set("start", params.start);
  if (params?.end) sp.set("end", params.end);
  sp.set("page", String(page));
  const j = await apiJson<{
    results?: AdminGiftTransfer[];
    count?: number;
    page_size?: number;
    page?: number;
    summary?: AdminGiftsResponse["summary"];
    risk_alerts?: AdminGiftsResponse["risk_alerts"];
  }>(`/api/v1/admin/finance/gifts/?${sp}`);
  const results = j.results ?? [];
  const count = toInt(j.count, results.length);
  const pageSize = toInt(j.page_size, PAGE_SIZE);
  return {
    results,
    count,
    page: toInt(j.page, page),
    page_size: pageSize,
    total_pages: totalPages(count, pageSize),
    summary: j.summary ?? {
      count: 0,
      amount_total: 0,
      design_fee_total: 0,
      charged_total: 0,
      today_count: 0,
      today_amount: 0,
      risk_high_count: 0,
      risk_medium_count: 0,
      risk_flagged_count: 0,
    },
    risk_alerts: j.risk_alerts ?? {
      high_count: 0,
      medium_count: 0,
      flagged_count: 0,
      alerts: [],
    },
  };
}

export async function fetchAdminGiftDetail(id: string): Promise<AdminGiftTransfer> {
  return apiJson<AdminGiftTransfer>(`/api/v1/admin/finance/gifts/${id}/`);
}

export async function holdAdminGift(
  id: string,
  body: { reason: string; amount?: number },
): Promise<AdminGiftTransfer> {
  return apiJson<AdminGiftTransfer>(`/api/v1/admin/finance/gifts/${id}/hold/`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function releaseAdminGift(
  id: string,
  body: { reason?: string } = {},
): Promise<AdminGiftTransfer> {
  return apiJson<AdminGiftTransfer>(`/api/v1/admin/finance/gifts/${id}/release/`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function refundAdminGift(
  id: string,
  body: { reason: string; refund_design_fee?: boolean; amount?: number },
): Promise<AdminGiftTransfer> {
  return apiJson<AdminGiftTransfer>(`/api/v1/admin/finance/gifts/${id}/refund/`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function openAdminGiftDispute(
  id: string,
  body: { note?: string; priority?: string } = {},
): Promise<{ ok: boolean; ticket_id: number; subject: string; status: string }> {
  return apiJson(`/api/v1/admin/finance/gifts/${id}/dispute/`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function verifyAdminGiftChains(id: string): Promise<{
  gift_id: string;
  all_ok: boolean;
  sender: { wallet_number: string; ok: boolean; error: string | null };
  recipient: { wallet_number: string; ok: boolean; error: string | null };
}> {
  return apiJson(`/api/v1/admin/finance/gifts/${id}/verify-chains/`);
}

export async function bulkHoldAdminGifts(body: {
  gift_ids: string[];
  reason: string;
}): Promise<{
  ok: boolean;
  held_count: number;
  error_count: number;
  held: Array<{ gift_id: string; held_amount: number }>;
  errors: Array<{ gift_id: string; detail: string }>;
}> {
  return apiJson(`/api/v1/admin/finance/gifts/bulk-hold/`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function adjustAdminWallet(body: {
  user_id: number;
  amount: number;
  reason: string;
}): Promise<{ ok: boolean; ledger_id: string; amount: number; balance_after: number; user_id: number }> {
  return apiJson(`/api/v1/admin/wallet/adjust/`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function downloadAdminGiftsCsv(params?: {
  start?: string;
  end?: string;
  design_id?: string;
}): Promise<void> {
  const sp = new URLSearchParams();
  if (params?.start) sp.set("start", params.start);
  if (params?.end) sp.set("end", params.end);
  if (params?.design_id && params.design_id !== "all") sp.set("design_id", params.design_id);
  const res = await apiFetch(`/api/v1/admin/finance/gifts/export/?${sp}`);
  if (!res.ok) {
    const j = (await res.json().catch(() => ({}))) as { detail?: string };
    throw new Error(j.detail || "Yuklab olishda xatolik");
  }
  const blob = await res.blob();
  const disposition = res.headers.get("Content-Disposition") || "";
  const match = disposition.match(/filename="?([^"]+)"?/);
  const filename = match?.[1] || "sovga_kartalar.csv";
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export type AdminGiftDesignsAnalytics = {
  summary: {
    count: number;
    amount_total: number;
    design_fee_total: number;
    charged_total: number;
    today_count?: number;
    today_amount?: number;
    designs_count: number;
    top_design_id: string | null;
    top_design_name: string | null;
  };
  designs: Array<{
    id: string;
    name: string;
    name_uz: string;
    fee: number;
    preview: Record<string, string>;
    collection: string;
    sales_count: number;
    gift_amount_total: number;
    fee_total: number;
    charged_total: number;
    unique_senders: number;
    unique_recipients: number;
  }>;
  spend_by_salon: Array<{ salon_name: string; amount: number; count: number }>;
  spend_by_service: Array<{ service_name: string; amount: number; count: number }>;
};

export async function fetchAdminGiftDesigns(
  range?: StatDateRange,
): Promise<AdminGiftDesignsAnalytics> {
  return apiJson<AdminGiftDesignsAnalytics>(
    `/api/v1/admin/finance/gift-designs/${rangeQuery(range)}`,
  );
}

export type AdminTransaction = {
  id: string;
  type: string;
  related_name: string;
  amount: number;
  status: string;
  created_at: string;
};

export async function fetchTransactions(): Promise<AdminTransaction[]> {
  const res = await apiFetch("/api/v1/admin/finance/transactions/");
  const j = (await res.json().catch(() => ({}))) as any;
  if (!res.ok) throw new Error(j.detail || "Xato");
  const rows = Array.isArray(j) ? j : j.results || [];
  return rows.map((t: any) => ({
    id: String(t.id),
    type: String(t.type || ""),
    related_name: String(t.related_name || ""),
    amount: Number(t.amount || 0),
    status: String(t.status || ""),
    created_at: String(t.created_at || ""),
  }));
}

export type AdminPayout = {
  id: string;
  barber_id: string;
  barber_name: string;
  barber_phone: string;
  barber_avatar: string;
  period: string;
  amount: number;
  status: string;
  reference: string;
  payout_holder_name: string;
  payout_bank_name: string;
  payout_account_last4: string;
  created_at: string | null;
  paid_at: string | null;
};

export type AdminPayoutsResponse = Paginated<AdminPayout> & {
  summary: {
    pending_total: number;
    pending_count: number;
    paid_total: number;
    paid_count: number;
    failed_total: number;
    failed_count: number;
    all_total: number;
    all_count: number;
  };
};

function mapAdminPayout(p: any): AdminPayout {
  return {
    id: String(p.id),
    barber_id: String(p.barber_id ?? ""),
    barber_name: String(p.barber_name || ""),
    barber_phone: String(p.barber_phone || ""),
    barber_avatar: resolveMediaUrl(p.barber_avatar) ?? String(p.barber_avatar || ""),
    period: String(p.period || ""),
    amount: Number(p.amount || 0),
    status: String(p.status || ""),
    reference: String(p.reference || ""),
    payout_holder_name: String(p.payout_holder_name || ""),
    payout_bank_name: String(p.payout_bank_name || ""),
    payout_account_last4: String(p.payout_account_last4 || ""),
    created_at: p.created_at ? String(p.created_at) : null,
    paid_at: p.paid_at ? String(p.paid_at) : null,
  };
}

export async function fetchPayouts(params?: {
  status?: string;
  q?: string;
  page?: number;
}): Promise<AdminPayoutsResponse> {
  const page = params?.page ?? 1;
  const sp = new URLSearchParams();
  if (params?.status && params.status !== "all") sp.set("status", params.status);
  if (params?.q?.trim()) sp.set("q", params.q.trim());
  sp.set("page", String(page));
  const j = await apiJson<{
    results?: any[];
    count?: number;
    page_size?: number;
    page?: number;
    summary?: AdminPayoutsResponse["summary"];
  }>(`/api/v1/admin/payouts/?${sp}`);
  const results = (j.results ?? []).map(mapAdminPayout);
  const count = toInt(j.count, results.length);
  const pageSize = toInt(j.page_size, PAGE_SIZE);
  return {
    results,
    count,
    page: toInt(j.page, page),
    page_size: pageSize,
    total_pages: totalPages(count, pageSize),
    summary: j.summary ?? {
      pending_total: 0,
      pending_count: 0,
      paid_total: 0,
      paid_count: 0,
      failed_total: 0,
      failed_count: 0,
      all_total: 0,
      all_count: 0,
    },
  };
}

export async function markPayoutPaid(id: string): Promise<{ ok: true }> {
  const res = await apiFetch(`/api/v1/admin/payouts/${id}/paid/`, { method: "POST" });
  const j = (await res.json().catch(() => ({}))) as any;
  if (!res.ok) throw new Error(j.detail || "Xato");
  return { ok: true as const };
}

export async function rejectPayout(id: string): Promise<{ ok: true }> {
  const res = await apiFetch(`/api/v1/admin/payouts/${id}/reject/`, { method: "POST" });
  const j = (await res.json().catch(() => ({}))) as any;
  if (!res.ok) throw new Error(j.detail || "Xato");
  return { ok: true as const };
}

export type AdminPromotion = {
  id: string;
  barber_name: string;
  barber_email: string;
  barber_avatar: string;
  promotion_type: string;
  status: string;
  starts_at: string;
  ends_at: string;
  amount_paid: number;
  region: string;
  notes: string;
  package_label: string;
  created_at: string;
};

export async function fetchPromotions(status?: string): Promise<AdminPromotion[]> {
  const url = status
    ? `/api/v1/admin/marketing/promotions/?status=${encodeURIComponent(status)}`
    : "/api/v1/admin/marketing/promotions/";
  const res = await apiFetch(url);
  const j = (await res.json().catch(() => ({}))) as any;
  if (!res.ok) throw new Error(j.detail || "Xato");
  const rows = Array.isArray(j) ? j : j.results || [];
  return rows.map((p: any) => ({
    id: String(p.id),
    barber_name: String(p.barber_name || ""),
    barber_email: String(p.barber_email || ""),
    barber_avatar: String(p.barber_avatar || ""),
    promotion_type: String(p.promotion_type || ""),
    status: String(p.status || ""),
    starts_at: String(p.starts_at || ""),
    ends_at: String(p.ends_at || ""),
    amount_paid: Number(p.amount_paid || 0),
    region: String(p.region || ""),
    notes: String(p.notes || ""),
    package_label: String(p.package_label || ""),
    created_at: String(p.created_at || ""),
  }));
}

export async function approvePromotion(id: string): Promise<AdminPromotion> {
  const res = await apiFetch(`/api/v1/admin/marketing/promotions/${id}/approve/`, { method: "POST" });
  const j = (await res.json().catch(() => ({}))) as any;
  if (!res.ok) throw new Error(j.detail || "Xato");
  return {
    id: String(j.id),
    barber_name: String(j.barber_name || ""),
    barber_email: String(j.barber_email || ""),
    barber_avatar: String(j.barber_avatar || ""),
    promotion_type: String(j.promotion_type || ""),
    status: String(j.status || ""),
    starts_at: String(j.starts_at || ""),
    ends_at: String(j.ends_at || ""),
    amount_paid: Number(j.amount_paid || 0),
    region: String(j.region || ""),
    notes: String(j.notes || ""),
    package_label: String(j.package_label || ""),
    created_at: String(j.created_at || ""),
  };
}

export async function rejectPromotion(id: string): Promise<AdminPromotion> {
  const res = await apiFetch(`/api/v1/admin/marketing/promotions/${id}/reject/`, { method: "POST" });
  const j = (await res.json().catch(() => ({}))) as any;
  if (!res.ok) throw new Error(j.detail || "Xato");
  return {
    id: String(j.id),
    barber_name: String(j.barber_name || ""),
    barber_email: String(j.barber_email || ""),
    barber_avatar: String(j.barber_avatar || ""),
    promotion_type: String(j.promotion_type || ""),
    status: String(j.status || ""),
    starts_at: String(j.starts_at || ""),
    ends_at: String(j.ends_at || ""),
    amount_paid: Number(j.amount_paid || 0),
    region: String(j.region || ""),
    notes: String(j.notes || ""),
    package_label: String(j.package_label || ""),
    created_at: String(j.created_at || ""),
  };
}

export type AdminAuditRow = {
  id: string;
  admin: string;
  admin_name: string;
  admin_avatar: string;
  action: string;
  target_type: string;
  target_id: string;
  target_name: string;
  before_json: Record<string, unknown>;
  after_json: Record<string, unknown>;
  ip: string;
  user_agent: string;
  created_at: string;
};

export type AuditLogFilters = {
  q?: string;
  action?: string;
  target_type?: string;
  from?: string;
  to?: string;
};

export async function fetchAuditLog(filters: AuditLogFilters = {}): Promise<AdminAuditRow[]> {
  const params = new URLSearchParams();
  if (filters.q?.trim()) params.set("q", filters.q.trim());
  if (filters.action && filters.action !== "all") params.set("action", filters.action);
  if (filters.target_type && filters.target_type !== "all") {
    params.set("target_type", filters.target_type);
  }
  if (filters.from) params.set("from", filters.from);
  if (filters.to) params.set("to", filters.to);
  const qs = params.toString();
  const res = await apiFetch(`/api/v1/admin/audit/${qs ? `?${qs}` : ""}`);
  const j = (await res.json().catch(() => ({}))) as any;
  if (!res.ok) throw new Error(j.detail || "Xato");
  const rows = Array.isArray(j) ? j : j.results || [];
  return rows.map((a: any) => ({
    id: String(a.id),
    admin: String(a.admin || ""),
    admin_name: String(a.admin_name || a.admin || ""),
    admin_avatar: avatarFor(String(a.admin_name || a.admin || a.id || "admin")),
    action: String(a.action || ""),
    target_type: String(a.target_type || ""),
    target_id: String(a.target_id || ""),
    target_name: String(a.target_name || ""),
    before_json:
      a.before_json && typeof a.before_json === "object" ? (a.before_json as Record<string, unknown>) : {},
    after_json:
      a.after_json && typeof a.after_json === "object" ? (a.after_json as Record<string, unknown>) : {},
    ip: String(a.ip || ""),
    user_agent: String(a.user_agent || ""),
    created_at: String(a.created_at || ""),
  }));
}

export type AdminTicket = {
  id: string;
  subject: string;
  status: string;
  priority: string;
  category?: string;
  related_type?: string;
  related_id?: string;
  unread: number;
  user_name: string;
  user_avatar: string;
  assignee: string;
  updated_at: string;
};

export async function fetchTickets(params?: {
  status?: string;
  kind?: "morph" | "morph_help" | "morph_problem";
}): Promise<AdminTicket[]> {
  const sp = new URLSearchParams();
  if (params?.status && params.status !== "all") sp.set("status", params.status);
  if (params?.kind) sp.set("kind", params.kind);
  const res = await apiFetch(`/api/v1/admin/support/tickets/?${sp.toString()}`);
  const j = (await res.json().catch(() => ({}))) as any;
  if (!res.ok) throw new Error(j.detail || "Xato");
  const rows = Array.isArray(j) ? j : j.results || [];
  return rows.map((t: any) => ({
    id: String(t.id),
    subject: String(t.subject || ""),
    status: String(t.status || ""),
    priority: String(t.priority || ""),
    category: String(t.category || ""),
    related_type: String(t.related_type || ""),
    related_id: String(t.related_id || ""),
    unread: Number(t.unread || 0),
    user_name: String(t.user_name || ""),
    user_avatar: String(t.user_avatar || ""),
    assignee: String(t.assignee || ""),
    updated_at: String(t.updated_at || ""),
  }));
}

export async function getTicketById(id: string): Promise<any> {
  return apiJson(`/api/v1/admin/support/tickets/${id}/`);
}

export async function getTicketReplies(id: string): Promise<any[]> {
  return apiJson(`/api/v1/admin/support/tickets/${id}/replies/`);
}

export async function updateTicket(id: string, body: any): Promise<any> {
  return apiJson(`/api/v1/admin/support/tickets/${id}/`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export async function postTicketReply(id: string, body: string): Promise<any> {
  return apiJson(`/api/v1/admin/support/tickets/${id}/replies/`, {
    method: "POST",
    body: JSON.stringify({ body }),
  });
}

export type AdminBroadcast = {
  id: string;
  audience: string;
  region?: string;
  channel: string;
  title: string;
  body: string;
  sent_count: number;
  read_count: number;
  created_at: string;
};

export async function fetchBroadcasts(): Promise<AdminBroadcast[]> {
  const res = await apiFetch("/api/v1/admin/broadcast/");
  const j = (await res.json().catch(() => ({}))) as any;
  if (!res.ok) throw new Error(j.detail || "Xato");
  const rows = Array.isArray(j) ? j : j.results || [];
  return rows.map((b: any) => ({
    id: String(b.id),
    audience: String(b.audience || ""),
    region: b.region ? String(b.region) : undefined,
    channel: String(b.channel || ""),
    title: String(b.title || ""),
    body: String(b.body || ""),
    sent_count: Number(b.sent_count || 0),
    read_count: Number(b.read_count || 0),
    created_at: String(b.created_at || ""),
  }));
}

export async function createBroadcast(
  body: Omit<AdminBroadcast, "id" | "sent_count" | "read_count" | "created_at">,
): Promise<AdminBroadcast> {
  return apiJson<AdminBroadcast>("/api/v1/admin/broadcast/", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export type PlatformAdmin = {
  id: string;
  name: string;
  email: string;
  role: string;
  is_active: boolean;
  last_login: string;
  avatar: string;
};

export async function fetchAdmins(): Promise<PlatformAdmin[]> {
  const res = await apiFetch("/api/v1/admin/admins/");
  const j = (await res.json().catch(() => ({}))) as any;
  if (!res.ok) throw new Error(j.detail || "Xato");
  const rows = Array.isArray(j) ? j : j.results || [];
  return rows.map((a: any) => ({
    id: String(a.id),
    name: String(a.name || ""),
    email: String(a.email || ""),
    role: String(a.role || "superadmin"),
    is_active: !!a.is_active,
    last_login: String(a.last_login || ""),
    avatar: String(a.avatar || ""),
  }));
}

export async function updateAdmin(
  id: string,
  body: Partial<PlatformAdmin>,
): Promise<PlatformAdmin> {
  return apiJson<PlatformAdmin>(`/api/v1/admin/admins/${id}/`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export async function createAdmin(body: {
  email: string;
  password: string;
  is_active?: boolean;
}): Promise<PlatformAdmin> {
  return apiJson<PlatformAdmin>("/api/v1/admin/admins/", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export type ProductVerificationAlertRow = {
  id: number;
  type: string;
  title: string;
  body: string;
  candidate_id: string | null;
  created_at: string | null;
};

export async function fetchAdminProductVerificationAlerts(): Promise<{
  alerts: ProductVerificationAlertRow[];
}> {
  return apiJson("/api/v1/admin/product-verification/alerts/");
}

export async function markAdminProductVerificationAlertRead(alertId: number): Promise<void> {
  await apiJson("/api/v1/admin/product-verification/alerts/", {
    method: "POST",
    body: JSON.stringify({ alert_id: alertId }),
  });
}

export async function lockBarberWalletAccount(barberId: number, is_locked: boolean) {
  return apiJson(`/api/v1/admin/accounts/${barberId}/lock/`, {
    method: "POST",
    body: JSON.stringify({ is_locked }),
  });
}

// ============= Field agents =============

export type FieldAgentStats = {
  barbers_referred: number;
  salons_referred: number;
  salons_trial: number;
  salons_expired: number;
  salons_active: number;
  salons_published: number;
  trial_days: number;
  trial_value_uzs: number;
};

export type FieldAgent = {
  id: number;
  email: string;
  full_name: string;
  phone: string;
  code: string;
  is_active: boolean;
  notes: string;
  invite_url: string;
  stats: FieldAgentStats;
  created_at: string;
  last_login: string | null;
};

export type AgentPlatformStats = {
  agents_total: number;
  agents_active: number;
  barbers_referred: number;
  salons_referred: number;
  salons_trial: number;
  salons_expired: number;
  trial_days: number;
  trial_value_uzs: number;
  leaderboard: Array<{
    id: number;
    full_name: string;
    code: string;
    email: string;
    phone: string;
    barbers_referred: number;
    salons_referred: number;
    salons_trial: number;
    salons_expired: number;
    salons_active: number;
    salons_published: number;
  }>;
};

export async function fetchFieldAgents(params?: {
  q?: string;
  is_active?: boolean;
}): Promise<FieldAgent[]> {
  const sp = new URLSearchParams();
  if (params?.q) sp.set("q", params.q);
  if (params?.is_active != null) sp.set("is_active", params.is_active ? "true" : "false");
  const qs = sp.toString();
  const j = await apiJson<FieldAgent[] | { results: FieldAgent[] }>(
    `/api/v1/admin/agents/${qs ? `?${qs}` : ""}`,
  );
  return Array.isArray(j) ? j : j.results ?? [];
}

export async function createFieldAgent(body: {
  email: string;
  full_name: string;
  phone?: string;
  password: string;
  notes?: string;
  is_active?: boolean;
}): Promise<FieldAgent> {
  return apiJson<FieldAgent>("/api/v1/admin/agents/", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function updateFieldAgent(
  id: number,
  body: Partial<{
    email: string;
    full_name: string;
    phone: string;
    password: string;
    notes: string;
    is_active: boolean;
  }>,
): Promise<FieldAgent> {
  return apiJson<FieldAgent>(`/api/v1/admin/agents/${id}/`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export async function fetchAgentPlatformStats(): Promise<AgentPlatformStats> {
  return apiJson<AgentPlatformStats>("/api/v1/admin/agents/stats/");
}

export type AgentHubOverview = {
  summary: {
    agents_total: number;
    agents_active: number;
    salons_referred: number;
    salons_trial: number;
    salons_active: number;
    salons_expired: number;
    barbers_referred: number;
    advance_total_uzs: number;
    commission_total_uzs: number;
    payout_pending_uzs: number;
    payout_paid_uzs: number;
    agent_wallets_balance_uzs: number;
    referred_salons_gmv_uzs: number;
    trial_days: number;
    trial_value_uzs: number;
    salon_advance_uzs: number;
    commission_uzs: number;
  };
  leaderboard: Array<{
    id: number;
    full_name: string;
    code: string;
    email: string;
    phone: string;
    is_active: boolean;
    last_login: string | null;
    salons_referred: number;
    barbers_referred: number;
    salons_trial: number;
    salons_active: number;
    advance_sum: number;
    commission_sum: number;
    wallet_balance: number;
    payouts_pending: number;
  }>;
  recent_events: Array<{
    id: number;
    kind: string;
    amount_uzs: number;
    created_at: string;
    agent_id: number;
    agent_name: string;
    agent_code: string;
    salon_id: number | null;
    salon_name: string;
    barber_id: number | null;
    barber_name: string;
  }>;
};

export async function fetchAgentHubOverview(): Promise<AgentHubOverview> {
  return apiJson<AgentHubOverview>("/api/v1/admin/agents/hub/");
}

export type AgentSalonHubRow = {
  id: number;
  name: string;
  address: string;
  phone: string;
  latitude: number | null;
  longitude: number | null;
  is_published: boolean;
  subscription_status: string;
  trial_ends_at: string | null;
  created_at: string;
  members_count: number;
  bookings_completed: number;
  gmv_uzs: number;
  agent_id: number | null;
  agent_name: string;
  agent_code: string;
  owner_name: string;
  owner_phone: string;
  owner_email: string;
  trial_active: boolean;
};

export async function fetchAgentSalonsHub(params?: {
  limit?: number;
  agent_id?: number;
}): Promise<{ results: AgentSalonHubRow[]; totals: { count: number; gmv_uzs: number; bookings_completed: number } }> {
  const sp = new URLSearchParams();
  if (params?.limit) sp.set("limit", String(params.limit));
  if (params?.agent_id) sp.set("agent_id", String(params.agent_id));
  const qs = sp.toString();
  return apiJson(`/api/v1/admin/agents/salons-hub/${qs ? `?${qs}` : ""}`);
}

export type AgentAylanmaHub = {
  advances: Array<{
    id: number;
    amount_uzs: number;
    created_at: string;
    agent_id: number;
    agent_name: string;
    agent_code: string;
    salon_id: number | null;
    salon_name: string;
  }>;
  commissions: Array<{
    id: number;
    amount_uzs: number;
    created_at: string;
    agent_id: number;
    agent_name: string;
    agent_code: string;
    salon_id: number | null;
    salon_name: string;
  }>;
  ledger: Array<{
    id: string;
    entry_type: string;
    amount: number;
    balance_after: number;
    created_at: string;
    agent_id: number;
    agent_name: string;
    agent_code: string;
  }>;
  totals: { advance_uzs: number; commission_uzs: number };
};

export async function fetchAgentAylanmaHub(): Promise<AgentAylanmaHub> {
  return apiJson<AgentAylanmaHub>("/api/v1/admin/agents/aylanma/");
}

export type AgentDetailPayload = {
  agent: FieldAgent;
  wallet: { account_number: string; balance: number; is_locked: boolean };
  config: { salon_advance_uzs: number; commission_uzs: number };
  salons: Array<{
    id: number;
    name: string;
    address: string;
    phone: string;
    latitude: number | null;
    longitude: number | null;
    is_published: boolean;
    subscription_status: string;
    trial_ends_at: string | null;
    created_at: string;
    owner_name: string;
    owner_phone: string;
    owner_email: string;
    members_count: number;
  }>;
  barbers: Array<{
    id: number;
    full_name: string;
    email: string;
    phone: string;
    onboarding_flow: string;
    business_kind: string;
    date_joined: string | null;
    is_active: boolean;
  }>;
  events: Array<{
    id: number;
    kind: string;
    amount_uzs: number;
    salon_name: string;
    barber_name: string;
    created_at: string;
    metadata: Record<string, unknown>;
  }>;
  ledger: Array<{
    id: string;
    entry_type: string;
    amount: number;
    balance_after: number;
    created_at: string;
    metadata: Record<string, unknown>;
  }>;
  payouts: Array<{
    id: number;
    amount: number;
    status: string;
    holder_name: string;
    bank_name: string;
    card_last4: string;
    reference: string;
    notes: string;
    paid_at: string | null;
    created_at: string;
  }>;
};

export async function fetchAgentDetail(id: number): Promise<AgentDetailPayload> {
  return apiJson<AgentDetailPayload>(`/api/v1/admin/agents/${id}/detail/`);
}

export type AgentPayoutRow = {
  id: number;
  agent_id: number;
  agent_name: string;
  agent_code: string;
  amount: number;
  status: string;
  holder_name: string;
  bank_name: string;
  card_last4: string;
  reference: string;
  notes: string;
  paid_at: string | null;
  created_at: string;
};

export async function fetchAgentPayouts(status?: string): Promise<AgentPayoutRow[]> {
  const qs = status ? `?status=${encodeURIComponent(status)}` : "";
  const j = await apiJson<{ results: AgentPayoutRow[] }>(
    `/api/v1/admin/agents/payouts/${qs}`,
  );
  return j.results ?? [];
}

export async function markAgentPayoutPaid(id: number, reference = ""): Promise<void> {
  await apiJson(`/api/v1/admin/agents/payouts/${id}/paid/`, {
    method: "POST",
    body: JSON.stringify({ reference }),
  });
}

export async function rejectAgentPayout(id: number, reason = ""): Promise<void> {
  await apiJson(`/api/v1/admin/agents/payouts/${id}/reject/`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
}

export type AdminProfile = { id: string; email: string; role: string };

export async function fetchAdminProfile(): Promise<AdminProfile> {
  return apiJson<AdminProfile>("/api/v1/admin/auth/me/");
}

export async function downloadAdminReport(type: "stats" | "finance"): Promise<{ ok: true }> {
  const res = await apiFetch(`/api/v1/admin/reports/${type}/`);
  if (!res.ok) {
    const j = (await res.json().catch(() => ({}))) as { detail?: string };
    throw new Error(j.detail || "Hisobot olinmadi");
  }
  return { ok: true };
}

// ============= Platform statistika (B2B / B2C) =============

export type StatDateRange = { start: string; end: string };

export type PlatformOverview = {
  range: StatDateRange;
  b2c: {
    clients_total: number;
    active_clients: number;
    total_bookings: number;
    completed_bookings: number;
    cancelled_bookings: number;
    success_rate: number;
    cash_count: number;
    online_count: number;
  };
  b2b: {
    barbers_total: number;
    barbers_independent: number;
    barbers_salon_owner: number;
    barbers_salon_employee: number;
    barbers_mybarber_salon: number;
    salons_total: number;
    salons_published: number;
    pending_payouts: number;
  };
  agents?: {
    agents_total: number;
    agents_active: number;
    barbers_referred: number;
    salons_referred: number;
    salons_trial: number;
    salons_in_range: number;
  };
  revenue: {
    gmv: number;
    cash_total: number;
    online_total: number;
    cash_count: number;
    online_count: number;
  };
};

export type RevenueSeriesPoint = {
  key: string;
  label: string;
  cash: number;
  online: number;
  total: number;
  count: number;
};

export type RevenueAnalytics = {
  granularity: "day" | "week" | "month";
  series: RevenueSeriesPoint[];
  summary: {
    gmv: number;
    cash_total: number;
    online_total: number;
    cash_count: number;
    online_count: number;
  };
  top_barbers: Array<{ id: number; name: string; revenue: number; count: number }>;
  top_salons: Array<{ id: number; name: string; revenue: number; count: number }>;
};

export type WalletAnalytics = {
  summary: {
    flow_total: number;
    today_flow: number | null;
    today_topup: number | null;
    topup_total: number;
    topup_users: number;
    spend_total: number;
    spend_users: number;
    gift_total: number;
    gift_count: number;
    refund_total: number;
    subscription_total?: number;
    entry_count?: number;
  };
  topup_sources: Array<{ source: string; amount: number; count: number }>;
  spend_types: Array<{ type: string; label: string; amount: number; count: number }>;
  top_actors: Array<{
    user_id: number;
    user_name: string;
    phone: string | null;
    wallet_number: string;
    volume: number;
    count: number;
    last_type: string;
  }>;
  recent: Array<{
    id: string;
    user_id: number | null;
    user_name: string;
    user_phone: string | null;
    wallet_number: string;
    entry_type: string;
    amount: number;
    balance_after: number;
    source: string;
    reference_type: string;
    reference_id: string;
    merchant_tx_id: string;
    idempotency_key: string;
    entry_hash: string;
    created_at: string | null;
  }>;
};

export type BookingsAnalytics = {
  summary: {
    total: number;
    completed: number;
    cancelled: number;
    success_rate: number;
    cash_count: number;
    online_count: number;
    cash_barbers: number;
    cash_salons: number;
  };
  funnel: Array<{ status: string; label: string; count: number }>;
  results: any[];
  count: number;
  page: number;
  total_pages: number;
};

function rangeQuery(range?: Partial<StatDateRange>): string {
  const sp = new URLSearchParams();
  if (range?.start) sp.set("start", range.start);
  if (range?.end) sp.set("end", range.end);
  const s = sp.toString();
  return s ? `?${s}` : "";
}

export async function fetchPlatformOverview(range?: StatDateRange): Promise<PlatformOverview> {
  return apiJson<PlatformOverview>(`/api/v1/admin/statistics/overview/${rangeQuery(range)}`);
}

export async function fetchPlatformRevenue(
  range?: StatDateRange,
  granularity: "day" | "week" | "month" = "month",
): Promise<RevenueAnalytics> {
  const sp = new URLSearchParams();
  if (range?.start) sp.set("start", range.start);
  if (range?.end) sp.set("end", range.end);
  sp.set("granularity", granularity);
  return apiJson<RevenueAnalytics>(`/api/v1/admin/statistics/revenue/?${sp}`);
}

export async function fetchPlatformWallet(range?: StatDateRange): Promise<WalletAnalytics> {
  return apiJson<WalletAnalytics>(`/api/v1/admin/statistics/wallet/${rangeQuery(range)}`);
}

export async function fetchPlatformBookings(params: {
  range?: StatDateRange;
  status?: string;
  paymentMethod?: string;
  page?: number;
}): Promise<BookingsAnalytics> {
  const sp = new URLSearchParams();
  if (params.range?.start) sp.set("start", params.range.start);
  if (params.range?.end) sp.set("end", params.range.end);
  if (params.status) sp.set("status", params.status);
  if (params.paymentMethod) sp.set("payment_method", params.paymentMethod);
  if (params.page) sp.set("page", String(params.page));
  return apiJson<BookingsAnalytics>(`/api/v1/admin/statistics/bookings/?${sp}`);
}

export async function downloadStatisticsCsv(
  type: "overview" | "revenue" | "users" | "salons" | "barbers" | "wallet" | "bookings",
  params: {
    range?: StatDateRange;
    granularity?: "day" | "week" | "month";
    status?: string;
    paymentMethod?: string;
  } = {},
): Promise<void> {
  const sp = new URLSearchParams();
  if (params.range?.start) sp.set("start", params.range.start);
  if (params.range?.end) sp.set("end", params.range.end);
  if (params.granularity) sp.set("granularity", params.granularity);
  if (params.status) sp.set("status", params.status);
  if (params.paymentMethod) sp.set("payment_method", params.paymentMethod);
  const res = await apiFetch(`/api/v1/admin/statistics/export/${type}/?${sp}`);
  if (!res.ok) {
    const j = (await res.json().catch(() => ({}))) as { detail?: string };
    throw new Error(j.detail || "Yuklab olishda xatolik");
  }
  const blob = await res.blob();
  const disposition = res.headers.get("Content-Disposition") || "";
  const match = disposition.match(/filename="?([^"]+)"?/);
  const filename = match?.[1] || `${type}.csv`;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export type MorphAiAnalytics = {
  generated_at: string;
  range: { start: string; end: string };
  live: {
    active_users_15m: number;
    generations_15m: number;
    tryon_15m: number;
    studio_15m?: number;
    queue: { enabled: boolean; depth: number };
  };
  summary: {
    generations: number;
    success: number;
    failed: number;
    success_rate: number;
    tryon: number;
    analyze: number;
    face_check: number;
    studio: number;
    chat?: number;
    unique_users: number;
    total_tokens: number;
    prompt_tokens: number;
    candidates_tokens: number;
    total_cost_usd: string;
    total_cost_uzs?: number;
    runware_cost_usd?: string;
    runware_cost_uzs?: number;
    gemini_cost_usd?: string;
    gemini_cost_uzs?: number;
    usd_to_uzs_rate?: number;
    avg_cost_usd: string;
    avg_tokens: number;
    avg_latency_ms: number;
    tryon_avg_cost_usd: string;
    tryon_min_cost_usd: string;
    tryon_max_cost_usd: string;
    tryon_total_cost_usd: string;
    tryon_total_tokens: number;
    repriced_tryon?: number;
  };
  pricing?: {
    tryon_provider: string;
    analyze_provider: string;
    chat_provider: string;
    runware_list_usd: string;
    repriced_tryon: number;
  };
  billing?: Array<{
    key: string;
    label: string;
    detail: string;
    calls: number;
    cost_usd: string;
    cost_uzs: number;
  }>;
  daily: Array<{
    date: string;
    generations: number;
    tryon: number;
    analyze: number;
    studio?: number;
    chat?: number;
    tokens: number;
    cost_usd: string;
    cost_uzs?: number;
    runware_usd?: string;
    gemini_usd?: string;
    users: number;
  }>;
  top_users: Array<{
    user_id: number;
    name: string;
    phone: string;
    email: string;
    generations: number;
    tryon: number;
    analyze: number;
    studio: number;
    chat?: number;
    tokens: number;
    prompt_tokens: number;
    candidates_tokens: number;
    cost_usd: string;
    cost_uzs?: number;
    runware_usd?: string;
    gemini_usd?: string;
    last_at: string | null;
  }>;
  recent: Array<{
    id: number;
    user_id: number | null;
    user_name: string;
    kind: string;
    status: string;
    style_id: string;
    style_title: string;
    prompt: string;
    model: string;
    provider: string;
    prompt_tokens: number;
    candidates_tokens: number;
    total_tokens: number;
    cost_usd: string;
    cost_uzs?: number;
    legacy_cost_usd?: string;
    charge_from?: string;
    activity?: string;
    price_basis?: string;
    price_note?: string;
    repriced?: boolean;
    bucket?: string;
    tokens_estimated: boolean;
    latency_ms: number;
    error_detail: string;
    job_id: string;
    created_at: string;
  }>;
};

export async function fetchMorphAiAnalytics(params?: {
  range?: StatDateRange;
  limit?: number;
  top?: number;
}): Promise<MorphAiAnalytics> {
  const sp = new URLSearchParams();
  if (params?.range?.start) sp.set("start", params.range.start);
  if (params?.range?.end) sp.set("end", params.range.end);
  if (params?.limit) sp.set("limit", String(params.limit));
  if (params?.top) sp.set("top", String(params.top));
  const q = sp.toString();
  return apiJson<MorphAiAnalytics>(`/api/v1/admin/morph-ai/${q ? `?${q}` : ""}`);
}

export type MorphHairstyle = {
  style_id: string;
  slug: string;
  audience: string;
  category: string;
  title: string;
  title_uz: string;
  face_shapes: string[];
  hair_length: string;
  image_path: string;
  description_uz: string;
  tags: string[];
  age_groups: string[];
  is_published: boolean;
  sort_order: number;
  created_at: string | null;
  updated_at: string | null;
};

export type MorphAiSettings = {
  daily_tryon_limit_per_user: number;
  daily_analyze_limit_per_user: number;
  daily_budget_usd: string;
  budget_enforce: boolean;
  alert_success_rate_below: number;
  tryon_enabled: boolean;
  analyze_enabled: boolean;
  custom_tryon_prompt: string;
  custom_tryon_prompt_b: string;
  ab_enabled: boolean;
  ab_traffic_percent_b: number;
  preferred_model: string;
  gallery_public: boolean;
  referral_generation_enabled: boolean;
  runtime_model: string;
  tryon_model?: string;
  tryon_provider?: string;
  updated_at: string | null;
};

function morphRangeQs(range?: StatDateRange, extra?: Record<string, string | number | undefined>) {
  const sp = new URLSearchParams();
  if (range?.start) sp.set("start", range.start);
  if (range?.end) sp.set("end", range.end);
  if (extra) {
    for (const [k, v] of Object.entries(extra)) {
      if (v !== undefined && v !== "") sp.set(k, String(v));
    }
  }
  const q = sp.toString();
  return q ? `?${q}` : "";
}

export async function downloadMorphAiCsv(range?: StatDateRange): Promise<void> {
  const res = await apiFetch(`/api/v1/admin/morph-ai/export/${morphRangeQs(range)}`);
  if (!res.ok) {
    const j = await res.json().catch(() => ({}));
    throw new Error((j as { detail?: string }).detail || "CSV yuklab bo'lmadi");
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "morph-ai-usage.csv";
  a.click();
  URL.revokeObjectURL(url);
}

export const MORPH_AI_LIST_KINDS = [
  "generations",
  "spenders",
  "errors",
  "active-users",
  "queue",
  "daily",
  "gallery",
] as const;

export type MorphAiListKind = (typeof MORPH_AI_LIST_KINDS)[number];

export type MorphAiListResponse = Paginated<Record<string, unknown>> & {
  kind: MorphAiListKind;
  range?: { start: string; end: string };
  media_note?: string | null;
};

export async function fetchMorphAiList(
  kind: MorphAiListKind,
  params?: { range?: StatDateRange; page?: number; pageSize?: number },
): Promise<MorphAiListResponse> {
  const sp = new URLSearchParams();
  if (params?.range?.start) sp.set("start", params.range.start);
  if (params?.range?.end) sp.set("end", params.range.end);
  if (params?.page) sp.set("page", String(params.page));
  if (params?.pageSize) sp.set("page_size", String(params.pageSize));
  const q = sp.toString();
  return apiJson<MorphAiListResponse>(
    `/api/v1/admin/morph-ai/list/${encodeURIComponent(kind)}/${q ? `?${q}` : ""}`,
  );
}

export async function downloadMorphAiListCsv(
  kind: MorphAiListKind,
  range?: StatDateRange,
): Promise<void> {
  const res = await apiFetch(
    `/api/v1/admin/morph-ai/list/${encodeURIComponent(kind)}/export/${morphRangeQs(range)}`,
  );
  if (!res.ok) {
    const j = await res.json().catch(() => ({}));
    throw new Error((j as { detail?: string }).detail || "CSV yuklab bo'lmadi");
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `morph-ai-${kind}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function fetchMorphHairstyles(params?: {
  audience?: string;
  q?: string;
  published?: string;
}): Promise<MorphHairstyle[]> {
  const sp = new URLSearchParams();
  if (params?.audience) sp.set("audience", params.audience);
  if (params?.q) sp.set("q", params.q);
  if (params?.published) sp.set("published", params.published);
  const q = sp.toString();
  return apiJson(`/api/v1/admin/morph-ai/catalog/${q ? `?${q}` : ""}`);
}

export async function createMorphHairstyle(
  body: Partial<MorphHairstyle> & { title: string },
): Promise<MorphHairstyle> {
  return apiJson("/api/v1/admin/morph-ai/catalog/", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function patchMorphHairstyle(
  styleId: string,
  body: Partial<MorphHairstyle>,
): Promise<MorphHairstyle> {
  return apiJson(`/api/v1/admin/morph-ai/catalog/${encodeURIComponent(styleId)}/`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export async function fetchMorphAiErrors(params?: { range?: StatDateRange; limit?: number }) {
  return apiJson<{
    summary: {
      total: number;
      failed: number;
      success: number;
      success_rate: number;
      alert: boolean;
      alert_threshold: number;
    };
    top_errors: Array<{ detail: string; count: number; last_at: string | null }>;
    by_kind: Array<{ kind: string; count: number }>;
    recent: Array<{
      id: number;
      user_id: number | null;
      user_name: string;
      kind: string;
      style_title: string;
      error_detail: string;
      created_at: string;
    }>;
  }>(`/api/v1/admin/morph-ai/errors/${morphRangeQs(params?.range, { limit: params?.limit })}`);
}

export async function fetchMorphAiPopularity(params?: { range?: StatDateRange; limit?: number }) {
  return apiJson<{
    styles: Array<{
      style_id: string;
      style_title: string;
      generations: number;
      success: number;
      failed: number;
      users: number;
      tokens: number;
      cost_usd: string;
      is_published: boolean | null;
    }>;
  }>(`/api/v1/admin/morph-ai/popularity/${morphRangeQs(params?.range, { limit: params?.limit })}`);
}

export async function fetchMorphAiConversion(params?: { range?: StatDateRange }) {
  return apiJson<{
    summary: {
      tryon_users: number;
      booked_users: number;
      conversion_rate: number;
      same_day_bookings: number;
    };
  }>(`/api/v1/admin/morph-ai/conversion/${morphRangeQs(params?.range)}`);
}

export type MorphAiStudioOps = {
  generated_at: string;
  range: { start: string; end: string };
  billing_period: {
    start: string;
    end: string;
    morph_studio_used_total: number;
    users_with_studio_usage: number;
  };
  live: { edits_15m: number; active_users_15m: number };
  summary: {
    edits: number;
    success: number;
    failed: number;
    success_rate: number;
    unique_users: number;
    total_tokens: number;
    prompt_tokens: number;
    candidates_tokens: number;
    total_cost_usd: string;
    avg_cost_usd: string;
    avg_latency_ms: number;
  };
  daily: Array<{
    date: string;
    edits: number;
    success: number;
    failed: number;
    users: number;
    tokens: number;
    cost_usd: string;
  }>;
  top_users: Array<{
    user_id: number;
    name: string;
    phone: string;
    email: string;
    edits: number;
    success: number;
    failed: number;
    tokens: number;
    cost_usd: string;
    last_at: string | null;
    plan_code: string;
    subscription_status: string;
    subscription_id: string | null;
    ends_at: string | null;
    morph_studio_used: number;
    morph_studio_limit: number;
    morph_ai_used: number;
    morph_ai_limit: number;
  }>;
  top_presets: Array<{
    style_id: string;
    style_title: string;
    edits: number;
    success: number;
    users: number;
    cost_usd: string;
  }>;
  recent: Array<{
    id: number;
    user_id: number | null;
    user_name: string;
    status: string;
    style_id: string;
    style_title: string;
    prompt: string;
    model: string;
    provider: string;
    prompt_tokens: number;
    candidates_tokens: number;
    total_tokens: number;
    cost_usd: string;
    latency_ms: number;
    error_detail: string;
    created_at: string;
    plan_code: string;
    subscription_status: string;
    subscription_id: string | null;
    ends_at: string | null;
    morph_studio_used: number;
    morph_studio_limit: number;
    morph_ai_used: number;
    morph_ai_limit: number;
  }>;
};

export async function fetchMorphAiStudio(params?: {
  range?: StatDateRange;
  limit?: number;
  top?: number;
}): Promise<MorphAiStudioOps> {
  const sp = new URLSearchParams();
  if (params?.range?.start) sp.set("start", params.range.start);
  if (params?.range?.end) sp.set("end", params.range.end);
  if (params?.limit) sp.set("limit", String(params.limit));
  if (params?.top) sp.set("top", String(params.top));
  const q = sp.toString();
  return apiJson<MorphAiStudioOps>(`/api/v1/admin/morph-ai/studio/${q ? `?${q}` : ""}`);
}

export type MorphAiChatOps = {
  generated_at: string;
  range: { start: string; end: string };
  billing_period: { start: string; end: string };
  live: { turns_15m: number; active_users_15m: number };
  summary: {
    turns: number;
    success: number;
    failed: number;
    success_rate: number;
    unique_users: number;
    threads: number;
    messages: number;
    user_messages: number;
    assistant_messages: number;
    threads_with_context: number;
    total_tokens: number;
    prompt_tokens: number;
    candidates_tokens: number;
    total_cost_usd: string;
    total_cost_uzs?: number;
    usd_to_uzs_rate?: number;
    avg_cost_usd: string;
    avg_latency_ms: number;
    avg_tokens: number;
    avg_prompt_tokens: number;
  };
  daily: Array<{
    date: string;
    turns: number;
    success: number;
    failed: number;
    users: number;
    tokens: number;
    prompt_tokens: number;
    cost_usd: string;
    cost_uzs?: number;
  }>;
  top_users: Array<{
    user_id: number;
    name: string;
    phone: string;
    email: string;
    turns: number;
    success: number;
    failed: number;
    tokens: number;
    prompt_tokens: number;
    cost_usd: string;
    cost_uzs?: number;
    last_at: string | null;
    threads: number;
    plan_code: string;
    subscription_status: string;
    subscription_id: string | null;
    ends_at: string | null;
    morph_ai_used: number;
    morph_ai_limit: number;
    token_used_month?: number;
    token_limit?: number;
    token_remaining?: number;
  }>;
  recent: Array<{
    id: number;
    user_id: number | null;
    user_name: string;
    status: string;
    prompt: string;
    model: string;
    provider: string;
    prompt_tokens: number;
    candidates_tokens: number;
    total_tokens: number;
    cost_usd: string;
    latency_ms: number;
    error_detail: string;
    created_at: string | null;
    plan_code: string;
    subscription_status: string;
  }>;
  recent_threads: Array<{
    id: string;
    db_id: number;
    title: string;
    preview: string;
    message_count: number;
    total_tokens: number;
    total_cost_usd: string;
    updated_at: string | null;
    user_id: number;
    user_name: string;
    has_context: boolean;
    context_keys: string[];
  }>;
};

export type MorphAiChatThreadDetail = {
  id: string;
  db_id: number;
  title: string;
  preview: string;
  message_count: number;
  total_tokens: number;
  total_cost_usd: string;
  user_id: number;
  user_name: string;
  user_phone: string;
  context: Record<string, unknown>;
  messages: Array<{
    id: string;
    db_id: number;
    role: "user" | "assistant" | string;
    content: string;
    context?: Record<string, unknown>;
    prompt_tokens: number;
    candidates_tokens: number;
    total_tokens: number;
    cost_usd: string;
    model: string;
    provider: string;
    created_at: string | null;
  }>;
};

export async function fetchMorphAiChat(params?: {
  range?: StatDateRange;
  limit?: number;
  top?: number;
  threads?: number;
}): Promise<MorphAiChatOps> {
  const sp = new URLSearchParams();
  if (params?.range?.start) sp.set("start", params.range.start);
  if (params?.range?.end) sp.set("end", params.range.end);
  if (params?.limit) sp.set("limit", String(params.limit));
  if (params?.top) sp.set("top", String(params.top));
  if (params?.threads) sp.set("threads", String(params.threads));
  const q = sp.toString();
  return apiJson<MorphAiChatOps>(`/api/v1/admin/morph-ai/chat/${q ? `?${q}` : ""}`);
}

export async function fetchMorphAiChatThread(threadId: number): Promise<MorphAiChatThreadDetail> {
  return apiJson(`/api/v1/admin/morph-ai/chat/threads/${threadId}/`);
}

export async function fetchMorphAiBudget(params?: { range?: StatDateRange }) {
  return apiJson<{
    settings: { daily_budget_usd: string; budget_enforce: boolean };
    period: {
      start: string;
      end: string;
      spent_usd: string;
      remaining_usd: string | null;
      percent_used: number;
      blocked: boolean;
      generations: number;
      tryon: number;
    };
    today: { spent_usd: string };
    daily: Array<{ date: string; cost_usd: string; generations: number }>;
  }>(`/api/v1/admin/morph-ai/budget/${morphRangeQs(params?.range)}`);
}

export async function fetchMorphAiLimits() {
  return apiJson<{
    settings: MorphAiSettings;
    heavy_users_today: Array<{
      user_id: number;
      name: string;
      phone: string;
      tryon_today: number;
      cost_usd: string;
      over_limit: boolean;
    }>;
  }>("/api/v1/admin/morph-ai/limits/");
}

export type MorphFreeTrialUser = {
  user_id: number;
  name: string;
  phone: string;
  email: string;
  gender: string;
  date_joined: string | null;
  free_tryon_used_at: string | null;
  tryon_total: number;
  platform: string;
  client_kind: string;
  device_name: string;
  app_version: string;
  last_seen_at: string | null;
  subscription_plan: string | null;
  subscription_status: string | null;
};

export type MorphFreeTrialUsersResponse = {
  summary: {
    eligible_total: number;
    used_total: number;
    unused_total: number;
    converted_total: number;
    conversion_pct: number;
  };
  count: number;
  page: number;
  page_size: number;
  results: MorphFreeTrialUser[];
};

/** Bir martalik bepul try-on ishlatgan yangi userlar. */
export async function fetchMorphFreeTrialUsers(params?: {
  q?: string;
  page?: number;
  page_size?: number;
}) {
  const sp = new URLSearchParams();
  if (params?.q?.trim()) sp.set("q", params.q.trim());
  if (params?.page) sp.set("page", String(params.page));
  if (params?.page_size) sp.set("page_size", String(params.page_size));
  const qs = sp.toString();
  return apiJson<MorphFreeTrialUsersResponse>(
    `/api/v1/admin/morph-ai/free-trial-users/${qs ? `?${qs}` : ""}`,
  );
}

export async function downloadMorphFreeTrialUsersCsv(q?: string): Promise<Blob> {
  const sp = new URLSearchParams({ export: "csv" });
  if (q?.trim()) sp.set("q", q.trim());
  const res = await apiFetch(`/api/v1/admin/morph-ai/free-trial-users/?${sp.toString()}`);
  if (!res.ok) throw new Error(`CSV yuklab bo'lmadi (${res.status})`);
  return res.blob();
}

export async function fetchMorphAiQueue() {
  return apiJson<{
    enabled: boolean;
    depth: number;
    max_depth: number;
    queued_sample: Array<{
      job_id: string;
      user_id: number | null;
      style_title: string;
      status: string;
      created_at?: string;
    }>;
    processing_sample: Array<{
      job_id: string;
      user_id?: number;
      style_title: string;
      status?: string;
      updated_at?: string;
    }>;
  }>("/api/v1/admin/morph-ai/queue/");
}

export async function clearMorphAiQueue() {
  return apiJson<{ ok: boolean; cleared: number; detail?: string }>("/api/v1/admin/morph-ai/queue/", {
    method: "POST",
    body: JSON.stringify({ action: "clear" }),
  });
}

export type MorphAiQueueJobAction = "cancel_job" | "retry_job";

export async function postMorphAiQueueJobAction(body: {
  action: MorphAiQueueJobAction;
  job_id: string;
}) {
  return apiJson<{ ok: boolean; job?: { status?: string }; detail?: string }>(
    "/api/v1/admin/morph-ai/queue/",
    {
      method: "POST",
      body: JSON.stringify(body),
    },
  );
}

export async function fetchMorphAiGallery(limit = 40) {
  return apiJson<{
    items: Array<{
      id: string | number;
      entry_id?: number;
      kind?: "history" | "generation";
      user_id: number;
      user_name: string;
      source: string;
      face_shape_key: string;
      hair_type_key: string;
      style_id?: string;
      title?: string;
      photo_url: string | null;
      photo_missing?: boolean;
      /** Admin-only: Runware AIR id used for try-on (e.g. prunaai:2@1). */
      ai_model?: string;
      created_at: string;
    }>;
    media_note?: string | null;
  }>(`/api/v1/admin/morph-ai/gallery/?limit=${limit}`);
}

export async function fetchMorphAiSettings(): Promise<MorphAiSettings> {
  return apiJson("/api/v1/admin/morph-ai/settings/");
}

export async function patchMorphAiSettings(
  body: Partial<{
    daily_tryon_limit_per_user: number;
    daily_analyze_limit_per_user: number;
    daily_budget_usd: string | number;
    budget_enforce: boolean;
    alert_success_rate_below: number;
    tryon_enabled: boolean;
    analyze_enabled: boolean;
    custom_tryon_prompt: string;
    custom_tryon_prompt_b: string;
    ab_enabled: boolean;
    ab_traffic_percent_b: number;
    preferred_model: string;
    gallery_public: boolean;
    referral_generation_enabled: boolean;
  }>,
): Promise<MorphAiSettings> {
  return apiJson("/api/v1/admin/morph-ai/settings/", {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

/* —— B2C Subscriptions —— */

export type AdminSubscriptionPaymentRow = {
  id: string;
  user_id: number;
  plan_code: string;
  amount_uzs: number;
  amount_tiyin?: number;
  provider: string;
  method?: string;
  status: string;
  order_id: string;
  transaction_id?: string;
  payme_receipt_id?: string;
  payme_state?: number | null;
  card_mask?: string;
  payme_create_time?: string | null;
  payme_pay_time?: string | null;
  payme_cancel_time?: string | null;
  payme_description?: string;
  payme_currency?: number | string | null;
  sandbox?: boolean;
  paid_at: string | null;
  created_at: string;
  updated_at?: string;
  subscription_id: string | null;
  promo_code: string | null;
  discount_uzs: number;
  base_uzs: number;
  discount_pct: number;
  has_discount: boolean;
  user_name?: string;
  user_phone?: string;
  user?: { id: number; full_name: string; phone: string; email: string };
};

export type AdminSubscriptionStats = {
  active_count: number;
  expired_count: number;
  deactivated_count: number;
  pending_payments: number;
  revenue_uzs: number;
  paid_count: number;
  unique_buyers: number;
  new_subscriptions: number;
  purchases_today: number;
  purchases_this_week: number;
  purchases_this_month: number;
  buyers_today: number;
  buyers_this_week: number;
  buyers_this_month: number;
  discounted_count: number;
  discounted_buyers: number;
  discount_total_uzs: number;
  by_plan: Array<{ plan_code: string; count: number }>;
  by_plan_purchases: Array<{
    plan_code: string;
    count: number;
    buyers: number;
    revenue_uzs: number;
  }>;
  by_source: Array<{ source: string; count: number }>;
  by_provider: Array<{ provider: string; count: number; revenue_uzs: number }>;
  by_promo: Array<{
    promo_code: string;
    count: number;
    buyers: number;
    discount_uzs: number;
    revenue_uzs: number;
  }>;
  purchases_by_day: Array<{
    date: string;
    count: number;
    buyers: number;
    revenue_uzs: number;
  }>;
  recent_purchases: AdminSubscriptionPaymentRow[];
  recent_discounted: AdminSubscriptionPaymentRow[];
  usage_totals: { morph_ai: number; morph_studio: number };
  recent_events: Array<{
    id: string;
    action: string;
    actor: string;
    detail: Record<string, unknown>;
    created_at: string;
    user_id: number | null;
    user_name: string;
    plan_code: string | null;
  }>;
  plans: Array<{ code: string; name_uz: string; price_uzs: number }>;
};

export type AdminSubscriptionRow = {
  id: string;
  plan_code: string;
  status: string;
  source: string;
  starts_at: string | null;
  ends_at: string | null;
  price_uzs: number;
  created_at?: string;
  user: { id: number; full_name: string; phone: string; email: string };
  usage: {
    morph_ai_used: number;
    morph_ai_limit: number;
    morph_ai_remaining: number;
    morph_studio_used: number;
    morph_studio_limit: number;
    morph_studio_remaining: number;
  };
};

export async function fetchAdminSubscriptionStats(params?: {
  start?: string;
  end?: string;
}): Promise<AdminSubscriptionStats> {
  const sp = new URLSearchParams();
  if (params?.start) sp.set("start", params.start);
  if (params?.end) sp.set("end", params.end);
  const qs = sp.toString();
  return apiJson(
    qs ? `/api/v1/admin/subscriptions/stats/?${qs}` : "/api/v1/admin/subscriptions/stats/",
  );
}

export type AdminSubscriptionAnalytics = {
  as_of: string;
  period_start: string;
  active_subscriptions: number;
  active_using_morph: number;
  active_never_used_morph: number;
  limit_exhausted_count: number;
  limit_exhausted_users: Array<{
    user_id: number;
    user_name: string;
    plan_code: string;
    morph_ai_used: number;
    morph_ai_limit: number;
    morph_studio_used: number;
    morph_studio_limit: number;
    subscription_id: string;
    starts_at: string | null;
    ends_at: string | null;
  }>;
  by_plan: Array<{
    plan_code: string;
    active: number;
    limit_exhausted: number;
    never_used: number;
    using: number;
  }>;
  buyers_total: number;
  buyers_used_morph: number;
  buyers_never_used_morph: number;
  renewers_count: number;
  payment_count_distribution: { "1": number; "2": number; "3+": number };
  purchases_by_month: Array<{
    month: string | null;
    count: number;
    buyers: number;
    revenue_uzs: number;
  }>;
  limit_hit_events_30d: number;
  limit_hit_users_30d: number;
  avg_active_subscription_days: number;
  top_renewers: Array<{ user_id: number; payments: number }>;
};

export async function fetchAdminSubscriptionAnalytics(): Promise<AdminSubscriptionAnalytics> {
  return apiJson("/api/v1/admin/subscriptions/analytics/");
}

export async function fetchAdminSubscriptions(params?: {
  status?: string;
  plan?: string;
  q?: string;
  page?: number;
}): Promise<{ count: number; page: number; results: AdminSubscriptionRow[] }> {
  const sp = new URLSearchParams();
  if (params?.status) sp.set("status", params.status);
  if (params?.plan) sp.set("plan", params.plan);
  if (params?.q) sp.set("q", params.q);
  if (params?.page) sp.set("page", String(params.page));
  const qs = sp.toString();
  const base = "/api/v1/admin/subscriptions/";
  return apiJson(qs ? `${base}?${qs}` : base);
}

export async function fetchAdminSubscriptionPayments(params?: {
  status?: string;
  plan?: string;
  provider?: string;
  promo?: string;
  discounted?: boolean;
  q?: string;
  page?: number;
  start?: string;
  end?: string;
}): Promise<{ count: number; page: number; results: AdminSubscriptionPaymentRow[] }> {
  const sp = new URLSearchParams();
  if (params?.status) sp.set("status", params.status);
  if (params?.plan) sp.set("plan", params.plan);
  if (params?.provider) sp.set("provider", params.provider);
  if (params?.promo) sp.set("promo", params.promo);
  if (params?.discounted) sp.set("discounted", "1");
  if (params?.q) sp.set("q", params.q);
  if (params?.page) sp.set("page", String(params.page));
  if (params?.start) sp.set("start", params.start);
  if (params?.end) sp.set("end", params.end);
  const qs = sp.toString();
  const base = "/api/v1/admin/subscriptions/payments/";
  return apiJson(qs ? `${base}?${qs}` : base);
}

export async function fetchAdminSubscriptionDetail(id: string): Promise<{
  subscription: AdminSubscriptionRow & {
    notes: string;
    payment_provider: string;
    payment_order_id: string;
    payment_transaction_id: string;
    deactivated_by: string;
    deactivated_reason: string;
    entitlements: Record<string, unknown>;
  };
  usage: AdminSubscriptionRow["usage"];
  events: AdminSubscriptionStats["recent_events"];
  payments: AdminSubscriptionPaymentRow[];
}> {
  return apiJson(`/api/v1/admin/subscriptions/${id}/`);
}

export async function adminDeactivateSubscription(
  id: string,
  reason?: string,
): Promise<unknown> {
  return apiJson(`/api/v1/admin/subscriptions/${id}/deactivate/`, {
    method: "POST",
    body: JSON.stringify({ reason: reason || "Admin deactivate" }),
  });
}

export async function adminActivateSubscription(
  id: string,
  extend_days?: number,
): Promise<unknown> {
  return apiJson(`/api/v1/admin/subscriptions/${id}/activate/`, {
    method: "POST",
    body: JSON.stringify(extend_days != null ? { extend_days } : {}),
  });
}

export async function adminGrantSubscription(body: {
  user_id: number;
  plan_code: string;
  days?: number;
  notes?: string;
}): Promise<unknown> {
  return apiJson("/api/v1/admin/subscriptions/grant/", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export type AdminDepositBucket = {
  count: number;
  amount: number;
  people: number;
};

export type AdminDepositPerson = {
  id: number;
  full_name: string;
  phone: string;
  count: number;
  amount: number;
};

export type AdminDepositDay = {
  date: string;
  count: number;
  amount: number;
  people: number;
};

export type AdminDepositEvent = {
  full_name: string;
  phone: string;
  amount: number;
  at: string;
  channel: string;
};

export type AdminDepositChannel = AdminDepositBucket & {
  channel: string;
};

export type AdminDepositHour = {
  hour: number;
  count: number;
  amount: number;
};

export type AdminDepositNote = {
  note: string;
  count: number;
  amount: number;
};

export type AdminDepositStats = {
  today: {
    requests: number;
    people: number;
    approved_count: number;
    approved_amount: number;
    approved_people: number;
    rejected_count: number;
    rejected_amount: number;
    pending_count: number;
  };
  week: AdminDepositBucket;
  previous_week: AdminDepositBucket;
  month: AdminDepositBucket;
  previous_month: AdminDepositBucket;
  approved: AdminDepositBucket;
  rejected: AdminDepositBucket;
  pending: AdminDepositBucket;
  claimed: AdminDepositBucket;
  awaiting: AdminDepositBucket;
  expired: AdminDepositBucket;
  cancelled: AdminDepositBucket;
  average_approved: number;
  approval_rate: number;
  repeat_people: number;
  once_people: number;
  average_review_minutes: number | null;
  largest: AdminDepositEvent | null;
  top_user: AdminDepositPerson | null;
  top_users: AdminDepositPerson[];
  frequent_users: AdminDepositPerson[];
  channels: AdminDepositChannel[];
  hours: AdminDepositHour[];
  reject_notes: AdminDepositNote[];
  recent: AdminDepositEvent[];
  days: AdminDepositDay[];
};

export type AdminCardDeposit = {
  id: string;
  amount: number;
  status: string;
  transaction_ref: string;
  comment_code: string;
  merchant_ref: string;
  receiving_card: {
    number: string;
    masked: string;
    cardholder: string;
    bank: string;
  };
  receipt_url: string;
  claimed_at: string | null;
  reviewed_at: string | null;
  review_note: string;
  expires_at: string;
  created_at: string;
  ledger_entry_id: string | null;
  ledger_entry_hash: string;
  idempotency_key: string;
  user: {
    id: number;
    full_name: string;
    phone: string;
    email: string;
  };
  wallet_id: number;
  wallet_number: string;
  wallet_balance: number;
  wallet_frozen: boolean;
  client_ip: string | null;
  user_agent: string;
  client_channel: "web" | "mobile" | "";
  reviewed_by_admin_id: number | null;
  reviewed_by_admin_email: string;
};

export function adminDepositChannelLabel(
  row: Pick<AdminCardDeposit, "client_channel" | "user_agent">,
) {
  if (row.client_channel === "mobile") return "Mobil ilova";
  if (row.client_channel === "web") return "Web";
  const ua = row.user_agent.toLowerCase();
  if (ua.includes("okhttp") || ua.includes("expo") || ua.includes("mysaloon-mobile")) {
    return "Mobil ilova";
  }
  if (ua) return "Web";
  return "—";
}

function visibleAccountEmail(email: unknown) {
  const value = String(email ?? "").trim();
  if (!value || value.endsWith("@phone.mysaloon.local")) return "";
  return value;
}

function mapDepositBucket(raw: any): AdminDepositBucket {
  return {
    count: toInt(raw?.count, 0),
    amount: toInt(raw?.amount, 0),
    people: toInt(raw?.people, 0),
  };
}

function mapDepositPerson(raw: any): AdminDepositPerson | null {
  if (!raw || raw.id == null) return null;
  return {
    id: toInt(raw.id, 0),
    full_name: String(raw.full_name ?? "").trim(),
    phone: String(raw.phone ?? ""),
    count: toInt(raw.count, 0),
    amount: toInt(raw.amount, 0),
  };
}

function mapDepositEvent(raw: any): AdminDepositEvent | null {
  if (!raw || typeof raw !== "object") return null;
  return {
    full_name: String(raw.full_name ?? "").trim(),
    phone: String(raw.phone ?? ""),
    amount: toInt(raw.amount, 0),
    at: String(raw.at ?? ""),
    channel: String(raw.channel ?? ""),
  };
}

export function emptyAdminDepositStats(): AdminDepositStats {
  const bucket = { count: 0, amount: 0, people: 0 };
  return {
    today: {
      requests: 0,
      people: 0,
      approved_count: 0,
      approved_amount: 0,
      approved_people: 0,
      rejected_count: 0,
      rejected_amount: 0,
      pending_count: 0,
    },
    week: { ...bucket },
    previous_week: { ...bucket },
    month: { ...bucket },
    previous_month: { ...bucket },
    approved: { ...bucket },
    rejected: { ...bucket },
    pending: { ...bucket },
    claimed: { ...bucket },
    awaiting: { ...bucket },
    expired: { ...bucket },
    cancelled: { ...bucket },
    average_approved: 0,
    approval_rate: 0,
    repeat_people: 0,
    once_people: 0,
    average_review_minutes: null,
    largest: null,
    top_user: null,
    top_users: [],
    frequent_users: [],
    channels: [],
    hours: [],
    reject_notes: [],
    recent: [],
    days: [],
  };
}

function mapAdminDepositStats(raw: any): AdminDepositStats {
  const base = emptyAdminDepositStats();
  if (!raw || typeof raw !== "object") return base;
  const today = raw.today ?? {};
  return {
    today: {
      requests: toInt(today.requests, 0),
      people: toInt(today.people, 0),
      approved_count: toInt(today.approved_count, 0),
      approved_amount: toInt(today.approved_amount, 0),
      approved_people: toInt(today.approved_people, 0),
      rejected_count: toInt(today.rejected_count, 0),
      rejected_amount: toInt(today.rejected_amount, 0),
      pending_count: toInt(today.pending_count, 0),
    },
    week: mapDepositBucket(raw.week),
    previous_week: mapDepositBucket(raw.previous_week),
    month: mapDepositBucket(raw.month),
    previous_month: mapDepositBucket(raw.previous_month),
    approved: mapDepositBucket(raw.approved),
    rejected: mapDepositBucket(raw.rejected),
    pending: mapDepositBucket(raw.pending),
    claimed: mapDepositBucket(raw.claimed),
    awaiting: mapDepositBucket(raw.awaiting),
    expired: mapDepositBucket(raw.expired),
    cancelled: mapDepositBucket(raw.cancelled),
    average_approved: toInt(raw.average_approved, 0),
    approval_rate: toInt(raw.approval_rate, 0),
    repeat_people: toInt(raw.repeat_people, 0),
    once_people: toInt(raw.once_people, 0),
    average_review_minutes:
      raw.average_review_minutes == null ? null : toInt(raw.average_review_minutes, 0),
    largest: mapDepositEvent(raw.largest),
    top_user: mapDepositPerson(raw.top_user),
    top_users: Array.isArray(raw.top_users)
      ? raw.top_users.map(mapDepositPerson).filter((row: any): row is AdminDepositPerson => Boolean(row))
      : [],
    frequent_users: Array.isArray(raw.frequent_users)
      ? raw.frequent_users
          .map(mapDepositPerson)
          .filter((row: any): row is AdminDepositPerson => Boolean(row))
      : [],
    channels: Array.isArray(raw.channels)
      ? raw.channels.map((row: any) => ({
          ...mapDepositBucket(row),
          channel: String(row?.channel ?? ""),
        }))
      : [],
    hours: Array.isArray(raw.hours)
      ? raw.hours.map((row: any) => ({
          hour: toInt(row?.hour, 0),
          count: toInt(row?.count, 0),
          amount: toInt(row?.amount, 0),
        }))
      : [],
    reject_notes: Array.isArray(raw.reject_notes)
      ? raw.reject_notes.map((row: any) => ({
          note: String(row?.note ?? ""),
          count: toInt(row?.count, 0),
          amount: toInt(row?.amount, 0),
        }))
      : [],
    recent: Array.isArray(raw.recent)
      ? raw.recent.map(mapDepositEvent).filter((row: any): row is AdminDepositEvent => Boolean(row))
      : [],
    days: Array.isArray(raw.days)
      ? raw.days.map((day: any) => ({
          date: String(day?.date ?? ""),
          count: toInt(day?.count, 0),
          amount: toInt(day?.amount, 0),
          people: toInt(day?.people, 0),
        }))
      : [],
  };
}

function mapAdminCardDeposit(d: Record<string, any>, fallbackId?: string): AdminCardDeposit {
  return {
    id: String(d.id ?? fallbackId ?? ""),
    amount: toInt(d.amount, 0),
    status: String(d.status ?? ""),
    transaction_ref: String(d.transaction_ref ?? ""),
    comment_code: String(d.comment_code ?? d.transaction_ref ?? ""),
    merchant_ref: String(d.merchant_ref ?? ""),
    receiving_card: {
      number: String(d.receiving_card?.number ?? ""),
      masked: String(d.receiving_card?.masked ?? ""),
      cardholder: String(d.receiving_card?.cardholder ?? ""),
      bank: String(d.receiving_card?.bank ?? ""),
    },
    receipt_url: resolveMediaUrl(d.receipt_url) ?? String(d.receipt_url ?? ""),
    claimed_at: d.claimed_at ?? null,
    reviewed_at: d.reviewed_at ?? null,
    review_note: String(d.review_note ?? ""),
    expires_at: String(d.expires_at ?? ""),
    created_at: String(d.created_at ?? ""),
    ledger_entry_id: d.ledger_entry_id ? String(d.ledger_entry_id) : null,
    ledger_entry_hash: String(d.ledger_entry_hash ?? ""),
    idempotency_key: String(d.idempotency_key ?? ""),
    user: {
      id: toInt(d.user?.id, 0),
      full_name: String(d.user?.full_name ?? ""),
      phone: String(d.user?.phone ?? ""),
      email: visibleAccountEmail(d.user?.email),
    },
    wallet_id: toInt(d.wallet_id, 0),
    wallet_number: String(d.wallet_number ?? ""),
    wallet_balance: toInt(d.wallet_balance, 0),
    wallet_frozen: Boolean(d.wallet_frozen),
    client_ip: d.client_ip ?? null,
    user_agent: String(d.user_agent ?? ""),
    client_channel:
      d.client_channel === "mobile" || d.client_channel === "web" ? d.client_channel : "",
    reviewed_by_admin_id: d.reviewed_by_admin_id != null ? toInt(d.reviewed_by_admin_id) : null,
    reviewed_by_admin_email: String(d.reviewed_by_admin_email ?? ""),
  };
}

export async function fetchAdminCardDeposits(params?: {
  status?: string;
  q?: string;
  overdue?: boolean;
  page?: number;
  pageSize?: number;
}): Promise<{
  count: number;
  page: number;
  page_size: number;
  total_pages: number;
  counts: Record<string, number>;
  results: AdminCardDeposit[];
}> {
  const sp = new URLSearchParams();
  if (params?.overdue) sp.set("overdue", "1");
  else if (params?.status) sp.set("status", params.status);
  if (params?.q) sp.set("q", params.q);
  if (params?.page) sp.set("page", String(params.page));
  if (params?.pageSize) sp.set("page_size", String(params.pageSize));
  const qs = sp.toString();
  const raw = await apiJson<{
    count: number;
    page?: number;
    page_size?: number;
    total_pages?: number;
    counts?: Record<string, number>;
    results: Array<Record<string, any>>;
  }>(`/api/v1/admin/wallet/deposits/${qs ? `?${qs}` : ""}`);
  const results = (raw.results ?? []).map((d) => mapAdminCardDeposit(d));
  return {
    count: raw.count ?? results.length,
    page: raw.page ?? params?.page ?? 1,
    page_size: raw.page_size ?? params?.pageSize ?? results.length,
    total_pages: raw.total_pages ?? 1,
    counts: raw.counts ?? {},
    results,
  };
}

export async function fetchAdminDepositStats(): Promise<AdminDepositStats> {
  const raw = await apiJson<Record<string, any>>("/api/v1/admin/wallet/deposits/stats/");
  return mapAdminDepositStats(raw);
}

export async function approveAdminCardDeposit(
  id: string,
  note?: string,
  confirmRef?: string,
): Promise<{ deposit: AdminCardDeposit; balance: number }> {
  const raw = await apiJson<{ deposit: Record<string, any>; balance: string | number }>(
    `/api/v1/admin/wallet/deposits/${id}/approve/`,
    {
      method: "POST",
      body: JSON.stringify({ note: note || "", confirm_ref: confirmRef || "" }),
    },
  );
  return {
    balance: toInt(raw.balance, 0),
    deposit: mapAdminCardDeposit(raw.deposit ?? {}, id),
  };
}

export async function rejectAdminCardDeposit(id: string, note?: string): Promise<unknown> {
  return apiJson(`/api/v1/admin/wallet/deposits/${id}/reject/`, {
    method: "POST",
    body: JSON.stringify({ note: note || "Rad etildi" }),
  });
}

export type AdminFrozenWallet = {
  id: number;
  wallet_number: string;
  balance: string | number;
  is_frozen: boolean;
  frozen_at: string | null;
  frozen_by: string;
  frozen_by_label: string;
  frozen_by_user_id: number | null;
  frozen_by_admin_id: number | null;
  freeze_reason: string;
  freeze_log: Array<Record<string, unknown>>;
  user: { id: number; full_name: string; phone: string; email: string };
  cardholder_name: string;
};

export async function fetchAdminFrozenWallets(params?: {
  q?: string;
}): Promise<{ count: number; results: AdminFrozenWallet[] }> {
  const sp = new URLSearchParams();
  if (params?.q) sp.set("q", params.q);
  const qs = sp.toString();
  return apiJson(`/api/v1/admin/wallet/frozen/${qs ? `?${qs}` : ""}`);
}

export async function setAdminWalletFreeze(
  walletId: number,
  action: "freeze" | "unfreeze",
  reason?: string,
): Promise<AdminFrozenWallet> {
  return apiJson(`/api/v1/admin/wallet/${walletId}/freeze/`, {
    method: "POST",
    body: JSON.stringify({ action, reason: reason || "" }),
  });
}

export type LedgerLookupSuggestion = {
  kind: string;
  kind_label: string;
  value: string;
  title: string;
  subtitle: string;
};

export type LedgerLookupHit = {
  kind: string;
  kind_label: string;
  match_field: string;
  match_explain: string;
  primary_id: string;
  title: string;
  subtitle?: string;
  query?: string;
  owner?: {
    user_id?: number;
    name?: string;
    phone?: string | null;
    wallet_number?: string | null;
    wallet_id?: number;
    balance?: number;
    sender?: { user_id?: number; name?: string; phone?: string | null } | null;
    recipient?: { user_id?: number; name?: string; phone?: string | null } | null;
    sender_wallet?: string | null;
    recipient_wallet?: string | null;
  };
  entry?: {
    id: string;
    entry_type: string;
    entry_type_label: string;
    amount: number;
    balance_after: number;
    reference_type: string;
    reference_id: string;
    entry_hash: string;
    created_at?: string | null;
  } | null;
  chain?: {
    ok: boolean;
    error?: string | null;
    wallet_number: string;
    balance: number;
    entry_count: number;
    steps_total: number;
    truncated?: boolean;
    steps: Array<{
      index: number;
      id: string;
      entry_type: string;
      entry_type_label: string;
      amount: number;
      entry_hash: string;
      ok: boolean;
      focus?: boolean;
      created_at?: string | null;
    }>;
  } | null;
  recipient_chain?: LedgerLookupHit["chain"];
  links: Array<{ label: string; href: string }>;
};

export async function fetchLedgerSuggest(q: string): Promise<{
  ok: boolean;
  q: string;
  suggestions: LedgerLookupSuggestion[];
}> {
  const sp = new URLSearchParams({ q });
  return apiJson(`/api/v1/admin/ledger/suggest/?${sp}`);
}

export async function fetchLedgerLookup(q: string): Promise<{
  ok: boolean;
  query?: string;
  detail?: string;
  count?: number;
  results: LedgerLookupHit[];
}> {
  const sp = new URLSearchParams({ q });
  return apiJson(`/api/v1/admin/ledger/lookup/?${sp}`);
}

export type AdminCustomerInviteRow = {
  id: number;
  joined_at: string | null;
  source: string;
  code_used: string;
  customer: {
    id: number;
    full_name: string;
    phone: string | null;
    email: string | null;
  };
  barber: {
    id: number;
    full_name: string;
    email: string;
    phone: string | null;
    invite_code: string;
    business_kind: string;
  };
  outreach_id: number | null;
};

export type AdminCustomerInviteStats = {
  as_of: string;
  period_days: number;
  total_invites: number;
  invites_in_period: number;
  barbers_with_invites: number;
  outreach_total: number;
  outreach_pending: number;
  top_barbers: Array<{
    barber_id: number;
    full_name: string;
    email: string;
    phone: string;
    invite_code: string;
    invite_count: number;
  }>;
  by_day: Array<{ day: string | null; count: number }>;
  by_source: Array<{ source: string; count: number }>;
};

export type AdminCustomerInviteLeaderboardRow = {
  barber_id: number;
  full_name: string;
  email: string;
  phone: string | null;
  invite_code: string;
  business_kind: string;
  invite_count: number;
  outreach_count: number;
};

export type AdminBarberCustomerInvitesDetail = {
  barber: {
    id: number;
    full_name: string;
    email: string;
    phone: string | null;
    business_kind: string;
  };
  code: string;
  invite_count: number;
  outreach_total: number;
  outreach_pending: number;
  outreach_joined: number;
  invites: AdminCustomerInviteRow[];
  outreaches: Array<{
    id: number;
    full_name: string;
    phone: string | null;
    channel: string;
    note: string;
    status: string;
    joined_customer_id: number | null;
    joined_at: string | null;
    created_at: string | null;
  }>;
};

export async function fetchAdminCustomerInviteStats(days = 30): Promise<AdminCustomerInviteStats> {
  return apiJson(`/api/v1/admin/customer-invites/stats/?days=${days}`);
}

export async function fetchAdminCustomerInviteList(params?: {
  q?: string;
  barber_id?: string | number;
  source?: string;
  page?: number;
}): Promise<{ count: number; results: AdminCustomerInviteRow[] }> {
  const sp = new URLSearchParams();
  if (params?.q) sp.set("q", params.q);
  if (params?.barber_id) sp.set("barber_id", String(params.barber_id));
  if (params?.source) sp.set("source", params.source);
  if (params?.page) sp.set("page", String(params.page));
  const qs = sp.toString();
  return apiJson(qs ? `/api/v1/admin/customer-invites/?${qs}` : "/api/v1/admin/customer-invites/");
}

export async function fetchAdminCustomerInviteLeaderboard(params?: {
  q?: string;
  only_with_invites?: boolean;
  page?: number;
}): Promise<{ count: number; results: AdminCustomerInviteLeaderboardRow[] }> {
  const sp = new URLSearchParams();
  if (params?.q) sp.set("q", params.q);
  if (params?.only_with_invites) sp.set("only_with_invites", "1");
  if (params?.page) sp.set("page", String(params.page));
  const qs = sp.toString();
  return apiJson(
    qs
      ? `/api/v1/admin/customer-invites/leaderboard/?${qs}`
      : "/api/v1/admin/customer-invites/leaderboard/",
  );
}

export async function fetchAdminBarberCustomerInvites(
  barberId: string | number,
): Promise<AdminBarberCustomerInvitesDetail> {
  return apiJson(`/api/v1/admin/barbers/${barberId}/customer-invites/`);
}

export type ReferralTryonUsage = "used" | "unused" | "none";

export type AdminReferralTryonFriend = {
  id: number;
  full_name: string;
  phone: string;
  email: string | null;
  joined_at: string | null;
  try_granted: boolean;
};

export type AdminReferralTryonRow = {
  user_id: number;
  full_name: string;
  phone: string;
  email: string | null;
  friends_count: number;
  tries_granted: number;
  tries_used: number;
  tries_left: number;
  usage: ReferralTryonUsage;
  friends: AdminReferralTryonFriend[];
};

export type AdminReferralTryonResponse = {
  summary: {
    referrers: number;
    friends: number;
    tries_granted: number;
    tries_used: number;
    tries_left: number;
    referrers_used: number;
    referrers_unused: number;
    referrers_without_try: number;
  };
  count: number;
  page: number;
  page_size: number;
  results: AdminReferralTryonRow[];
};

export async function fetchAdminReferralTryon(params?: {
  q?: string;
  used?: "all" | "yes" | "no" | "none";
  page?: number;
}): Promise<AdminReferralTryonResponse> {
  const sp = new URLSearchParams();
  if (params?.q) sp.set("q", params.q);
  if (params?.used && params.used !== "all") sp.set("used", params.used);
  if (params?.page) sp.set("page", String(params.page));
  const qs = sp.toString();
  return apiJson(qs ? `/api/v1/admin/statistics/referral-tryon/?${qs}` : "/api/v1/admin/statistics/referral-tryon/");
}

export type CareProductCategory =
  | "shampoo"
  | "balsam"
  | "conditioner"
  | "mask"
  | "serum"
  | "oil"
  | "spray"
  | "other";

export type AdminCareProduct = {
  id: number;
  name: string;
  title?: string;
  brand: string;
  slug: string;
  category: CareProductCategory | string;
  barcode?: string | null;
  country_of_origin?: string;
  country_code_prefix?: string;
  is_verified?: boolean;
  image_url: string | null;
  external_image_url?: string;
  ingredients_text: string;
  ingredients_raw?: string;
  ingredients: string[];
  usage_uz: string;
  usage_instructions?: string;
  purpose_uz: string;
  suitable_for: string[];
  target_hair_types?: string[];
  not_suitable_for: string[];
  scalp_types: string[];
  target_scalp_types?: string[];
  concerns: string[];
  pros_uz: string;
  cons_uz: string;
  warnings_uz: string;
  is_published: boolean;
  views_count?: number;
  clicks_count?: number;
  viewers_count?: number;
  clickers_count?: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

export type AdminProductLookup = {
  barcode: string;
  source: "db" | "open_beauty_facts" | "upcitemdb" | string | null;
  country: {
    country_name: string;
    countryName?: string;
    prefix: string;
    is_matched: boolean;
    isMatched?: boolean;
  };
  local: AdminCareProduct | null;
  external: {
    title?: string;
    name?: string;
    brand?: string;
    category?: string;
    image_url?: string;
    ingredients_raw?: string;
    ingredients_text?: string;
    country_of_origin?: string;
    country_code_prefix?: string;
    source?: string;
  } | null;
};

export type AdminParvarishStats = {
  products_total: number;
  products_published: number;
  likes_total?: number;
  scans_total: number;
  scans_today: number;
  recent_scans: Array<{
    id: number;
    user_id: number;
    verdict: string;
    safety_score: number;
    extracted_name: string;
    product_name: string;
    created_at: string;
  }>;
};

export type AdminCareProductLikesResponse = {
  total_likes: number;
  products_liked: number;
  products: Array<{
    product_id: number;
    product_name: string;
    brand: string;
    category: string;
    image_url: string | null;
    likes_count: number;
    likers: Array<{
      user_id: number;
      full_name: string;
      phone: string;
      username: string;
      liked_at: string | null;
    }>;
  }>;
};

export type AdminHairCareProfileRow = {
  id: number;
  user_id: number;
  full_name: string;
  phone: string;
  username: string;
  condition: string;
  texture: string;
  color_status: string;
  scalp: string;
  concerns: string[];
  complete: boolean;
  completed_at: string | null;
  updated_at: string | null;
};

export async function fetchAdminHairCareProfiles(params?: {
  q?: string;
}): Promise<{ total: number; complete: number; profiles: AdminHairCareProfileRow[] }> {
  const sp = new URLSearchParams();
  if (params?.q) sp.set("q", params.q);
  const q = sp.toString();
  return apiJson(`/api/v1/admin/parvarish/hair-profiles/${q ? `?${q}` : ""}`);
}

export async function fetchAdminParvarishStats(): Promise<AdminParvarishStats> {
  return apiJson("/api/v1/admin/parvarish/stats/");
}

export type AdminHairAdvisorStats = {
  total_scans: number;
  scans_today: number;
  successful_analyses: number;
  failed_analyses: number;
  ocr_failures: number;
  unknown_products: number;
  unique_scanner_users: number;
  repeat_scanner_users: number;
  ingredients_in_db: number;
  feedback_total: number;
  feedback_helpful: number;
  unverified_products: number;
  ai_explain: { calls: number; avg_latency_ms: number; estimated_cost_usd: number };
  most_scanned_products: Array<{
    care_product_id: number;
    name: string;
    brand: string;
    count: number;
  }>;
  analyses_total?: number;
  hair_products_total?: number;
  hair_products_verified?: number;
  hair_products_unverified?: number;
  hair_products_partial?: number;
  ingredient_data_quality?: Record<string, number>;
  unknown_ingredients_open?: number;
  unknown_ingredients_linked?: number;
  unknown_ingredient_occurrences_total?: number;
  verified_catalog_size?: number;
  verified_catalog_hit_rate?: number;
  product_submissions_total?: number;
  open_candidates?: number;
  status_breakdown?: Record<string, number>;
};

export async function fetchAdminHairAdvisorStats(): Promise<AdminHairAdvisorStats> {
  return apiJson("/api/v1/admin/hair-advisor/stats/");
}

export type AdminHairProductRow = {
  id: number;
  public_id: string;
  barcode: string;
  brand: string;
  name: string;
  category: string;
  data_quality_status: string;
  care_product_id: number | null;
  verified_at: string | null;
  updated_at: string | null;
  ingredient_count: number;
};

export type AdminHairProductListResponse = {
  count: number;
  page: number;
  page_size: number;
  results: AdminHairProductRow[];
};

export async function fetchAdminHairAdvisorProducts(params?: {
  q?: string;
  data_quality_status?: string;
  page?: number;
  page_size?: number;
}): Promise<AdminHairProductListResponse> {
  const sp = new URLSearchParams();
  if (params?.q) sp.set("q", params.q);
  if (params?.data_quality_status) sp.set("data_quality_status", params.data_quality_status);
  if (params?.page) sp.set("page", String(params.page));
  if (params?.page_size) sp.set("page_size", String(params.page_size));
  const q = sp.toString();
  return apiJson(`/api/v1/admin/hair-advisor/products/${q ? `?${q}` : ""}`);
}

export type AdminHairProductDetail = AdminHairProductRow & {
  description: string;
  ingredient_list_raw: string;
  ingredient_list_normalized: string[];
  formula_version: string;
  product_variant: string;
  manufacturer: string;
  sources: Array<{ id: number; source_type: string; external_id: string; fetched_at: string | null }>;
  product_ingredients: Array<{
    ingredient_id: number;
    inci_name: string;
    declared_position: number;
    source_text: string;
  }>;
  audit_history: Array<{ action: string; created_at: string; after_json?: unknown }>;
};

export async function fetchAdminHairAdvisorProduct(
  productId: number,
): Promise<{ product: AdminHairProductDetail }> {
  return apiJson(`/api/v1/admin/hair-advisor/products/${productId}/`);
}

export async function patchAdminHairAdvisorProduct(
  productId: number,
  body: Record<string, unknown>,
): Promise<{ ok: boolean; product: AdminHairProductRow }> {
  return apiJson(`/api/v1/admin/hair-advisor/products/${productId}/`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export type AdminHairIngredientRow = {
  id: number;
  inci_name: string;
  normalized_name: string;
  synonyms: string[];
  multilingual_names: Record<string, string>;
  ingredient_functions: string[];
  evidence_status: string;
  data_quality_status: string;
  source_verified_at: string | null;
};

export type AdminHairIngredientListResponse = {
  count: number;
  page: number;
  page_size: number;
  results: AdminHairIngredientRow[];
};

export async function fetchAdminHairAdvisorIngredients(params?: {
  q?: string;
  data_quality_status?: string;
  page?: number;
  page_size?: number;
}): Promise<AdminHairIngredientListResponse> {
  const sp = new URLSearchParams();
  if (params?.q) sp.set("q", params.q);
  if (params?.data_quality_status) sp.set("data_quality_status", params.data_quality_status);
  if (params?.page) sp.set("page", String(params.page));
  if (params?.page_size) sp.set("page_size", String(params.page_size));
  const q = sp.toString();
  return apiJson(`/api/v1/admin/hair-advisor/ingredients/${q ? `?${q}` : ""}`);
}

export type AdminHairIngredientDetail = AdminHairIngredientRow & {
  description: string;
  evidence: Array<Record<string, unknown>>;
  audit_history: Array<{ action: string; created_at: string; after_json?: unknown }>;
};

export async function fetchAdminHairAdvisorIngredient(
  ingredientId: number,
): Promise<AdminHairIngredientDetail> {
  return apiJson(`/api/v1/admin/hair-advisor/ingredients/${ingredientId}/`);
}

export async function patchAdminHairAdvisorIngredient(
  ingredientId: number,
  body: Record<string, unknown>,
): Promise<{ ok: boolean; id: number }> {
  return apiJson(`/api/v1/admin/hair-advisor/ingredients/${ingredientId}/`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export type AdminUnknownIngredientRow = {
  id: number;
  raw_token: string;
  normalized_token: string;
  occurrence_count: number;
  status: string;
  linked_ingredient_id: number | null;
  linked_ingredient_name: string;
  last_seen_at: string;
  sample_products: Array<{ id: number; brand: string; name: string }>;
  resolution_audit: Array<{ action: string; created_at: string; after_json?: unknown }>;
};

export async function fetchAdminHairAdvisorUnknownIngredients(params?: {
  status?: string;
  page?: number;
  page_size?: number;
}): Promise<{ count: number; page: number; page_size: number; results: AdminUnknownIngredientRow[] }> {
  const sp = new URLSearchParams();
  if (params?.status) sp.set("status", params.status);
  if (params?.page) sp.set("page", String(params.page));
  if (params?.page_size) sp.set("page_size", String(params.page_size));
  const q = sp.toString();
  return apiJson(`/api/v1/admin/hair-advisor/unknown-ingredients/${q ? `?${q}` : ""}`);
}

export async function resolveAdminHairAdvisorUnknownIngredient(body: {
  occurrence_id: number;
  ingredient_id?: number;
  action?: "link" | "alias" | "dismiss";
}): Promise<{ ok: boolean; status?: string }> {
  return apiJson("/api/v1/admin/hair-advisor/unknown-ingredients/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export type AdminHairAdvisorOperations = {
  failed_scans: Array<Record<string, unknown>>;
  recent_analyses: Array<Record<string, unknown>>;
  ai_explain_usage: Array<{
    id: number;
    status: string;
    model: string;
    latency_ms: number;
    cost_usd: number;
    created_at: string | null;
  }>;
};

export async function fetchAdminHairAdvisorOperations(): Promise<AdminHairAdvisorOperations> {
  return apiJson("/api/v1/admin/hair-advisor/operations/");
}

export type AdminProductVerificationDashboard = {
  pending_candidates: number;
  conflicts_open: number;
  verified_candidates: number;
  rejected_candidates: number;
  alerts_unread: number;
  submissions_total: number;
  submissions_today: number;
  most_requested_barcodes: Array<{ barcode: string; c: number }>;
};

export type AdminProductCandidateRow = {
  id: string;
  status: string;
  proposed_brand: string;
  proposed_product_name: string;
  proposed_barcode: string;
  submission_count: number;
  admin_review_priority: number;
  conflicting_fields: unknown[];
  image_url?: string | null;
};

export async function fetchAdminProductVerificationDashboard(): Promise<AdminProductVerificationDashboard> {
  return apiJson("/api/v1/admin/product-verification/dashboard/");
}

export async function fetchAdminProductCandidates(params?: {
  status?: string;
  q?: string;
}): Promise<{ candidates: AdminProductCandidateRow[] }> {
  const sp = new URLSearchParams();
  if (params?.status) sp.set("status", params.status);
  if (params?.q) sp.set("q", params.q);
  const q = sp.toString();
  return apiJson(`/api/v1/admin/product-verification/candidates/${q ? `?${q}` : ""}`);
}

export async function fetchAdminProductCandidateDetail(candidateId: string): Promise<{
  candidate: AdminProductCandidateRow;
  submissions: Array<Record<string, unknown>>;
  conflicts: Array<Record<string, unknown>>;
  reviews: Array<Record<string, unknown>>;
}> {
  return apiJson(`/api/v1/admin/product-verification/candidates/${candidateId}/`);
}

export async function approveAdminProductCandidate(
  candidateId: string,
  body: { corrected_fields?: Record<string, unknown>; review_notes?: string },
): Promise<{ hair_product_id: number; care_product_id: number | null; status: string }> {
  return apiJson(`/api/v1/admin/product-verification/candidates/${candidateId}/approve/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export async function rejectAdminProductCandidate(
  candidateId: string,
  body?: { review_notes?: string },
): Promise<{ status: string }> {
  return apiJson(`/api/v1/admin/product-verification/candidates/${candidateId}/reject/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body ?? {}),
  });
}

export async function mergeAdminProductCandidates(
  sourceId: string,
  targetId: string,
): Promise<{ status: string; submission_count?: number }> {
  return apiJson(`/api/v1/admin/product-verification/candidates/${sourceId}/merge/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ target_candidate_id: targetId }),
  });
}

export async function splitAdminProductCandidate(
  candidateId: string,
  submissionIds: string[],
): Promise<{ status: string; new_candidate_id?: string }> {
  return apiJson(`/api/v1/admin/product-verification/candidates/${candidateId}/split/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ submission_ids: submissionIds }),
  });
}

export async function linkAdminProductCandidateExisting(
  candidateId: string,
  body: { care_product_id: number; review_notes?: string },
): Promise<{ status: string; hair_product_id: number }> {
  return apiJson(`/api/v1/admin/product-verification/candidates/${candidateId}/link-existing/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export async function requestInfoAdminProductCandidate(
  candidateId: string,
  body?: { review_notes?: string },
): Promise<{ status: string }> {
  return apiJson(`/api/v1/admin/product-verification/candidates/${candidateId}/request-info/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body ?? {}),
  });
}

export type AdminAggregationJobRow = {
  id: number;
  submission_id: string;
  status: string;
  attempts: number;
  last_error: string;
  created_at: string | null;
};

export async function fetchAdminAggregationJobs(params?: { status?: string }): Promise<{
  jobs: AdminAggregationJobRow[];
  pending: number;
}> {
  const sp = new URLSearchParams();
  if (params?.status) sp.set("status", params.status);
  const q = sp.toString();
  return apiJson(`/api/v1/admin/product-verification/aggregation-jobs/${q ? `?${q}` : ""}`);
}

export async function fetchAdminCareProductLikes(params?: {
  q?: string;
}): Promise<AdminCareProductLikesResponse> {
  const sp = new URLSearchParams();
  if (params?.q) sp.set("q", params.q);
  const q = sp.toString();
  return apiJson(`/api/v1/admin/parvarish/likes/${q ? `?${q}` : ""}`);
}

export async function fetchAdminCareProducts(params?: {
  q?: string;
  category?: string;
  published?: string;
}): Promise<AdminCareProduct[]> {
  const sp = new URLSearchParams();
  if (params?.q) sp.set("q", params.q);
  if (params?.category) sp.set("category", params.category);
  if (params?.published) sp.set("published", params.published);
  const q = sp.toString();
  return apiJson(`/api/v1/admin/parvarish/products/${q ? `?${q}` : ""}`);
}

export type AdminCareProductPayload = {
  name: string;
  brand?: string;
  category?: string;
  barcode?: string;
  country_of_origin?: string;
  country_code_prefix?: string;
  is_verified?: boolean;
  image_url?: string;
  ingredients_text?: string;
  usage_uz?: string;
  purpose_uz?: string;
  suitable_for?: string[];
  not_suitable_for?: string[];
  scalp_types?: string[];
  concerns?: string[];
  pros_uz?: string;
  cons_uz?: string;
  warnings_uz?: string;
  is_published?: boolean;
  sort_order?: number;
  image?: File | null;
};

function careProductFormData(body: AdminCareProductPayload): FormData {
  const fd = new FormData();
  fd.set("name", body.name);
  fd.set("brand", body.brand || "");
  fd.set("category", body.category || "shampoo");
  fd.set("barcode", body.barcode || "");
  fd.set("country_of_origin", body.country_of_origin || "");
  fd.set("country_code_prefix", body.country_code_prefix || "");
  fd.set("is_verified", body.is_verified === false ? "0" : "1");
  if (body.image_url) fd.set("image_url", body.image_url);
  fd.set("ingredients_text", body.ingredients_text || "");
  fd.set("usage_uz", body.usage_uz || "");
  fd.set("purpose_uz", body.purpose_uz || "");
  fd.set("suitable_for", JSON.stringify(body.suitable_for || []));
  fd.set("not_suitable_for", JSON.stringify(body.not_suitable_for || []));
  fd.set("scalp_types", JSON.stringify(body.scalp_types || []));
  fd.set("concerns", JSON.stringify(body.concerns || []));
  fd.set("pros_uz", body.pros_uz || "");
  fd.set("cons_uz", body.cons_uz || "");
  fd.set("warnings_uz", body.warnings_uz || "");
  fd.set("is_published", body.is_published === false ? "0" : "1");
  fd.set("sort_order", String(body.sort_order ?? 0));
  if (body.image) fd.set("image", body.image);
  return fd;
}

export type AdminCareAiFill = {
  name: string;
  brand: string;
  category: CareProductCategory | string;
  barcode: string;
  country_of_origin: string;
  country_code_prefix: string;
  country_matched: boolean;
  ingredients_text: string;
  ingredients: string[];
  usage_uz: string;
  purpose_uz: string;
  suitable_for: string[];
  not_suitable_for: string[];
  scalp_types: string[];
  concerns: string[];
  pros_uz: string;
  cons_uz: string;
  warnings_uz: string;
  image_roles?: Array<"front" | "back" | "ingredients">;
};

export async function aiFillAdminCareProduct(files: {
  front?: File | null;
  back?: File | null;
  ingredients?: File | null;
  photos?: File[];
}): Promise<AdminCareAiFill> {
  const fd = new FormData();
  if (files.photos?.length) {
    for (const photo of files.photos.slice(0, 3)) {
      fd.append("photos", photo);
    }
  } else {
    if (files.front) fd.set("front", files.front);
    if (files.back) fd.set("back", files.back);
    if (files.ingredients) fd.set("ingredients", files.ingredients);
  }
  return apiJson("/api/v1/admin/products/ai-fill/", { method: "POST", body: fd });
}

export type AdminCareAiCover = {
  cover_image: string;
  source: "ai" | "pad" | string;
  width: number;
  height: number;
};

export async function aiCoverAdminCareProduct(file: File): Promise<AdminCareAiCover> {
  const fd = new FormData();
  fd.set("front", file);
  return apiJson("/api/v1/admin/products/ai-cover/", { method: "POST", body: fd });
}

export async function lookupAdminCareProduct(barcode: string): Promise<AdminProductLookup> {
  const sp = new URLSearchParams({ barcode });
  return apiJson(`/api/v1/admin/products/lookup/?${sp.toString()}`);
}

export async function upsertAdminProduct(body: AdminCareProductPayload): Promise<AdminCareProduct> {
  return apiJson("/api/v1/admin/products/", {
    method: "POST",
    body: careProductFormData(body),
  });
}

export async function createAdminCareProduct(body: AdminCareProductPayload): Promise<AdminCareProduct> {
  return apiJson("/api/v1/admin/parvarish/products/", {
    method: "POST",
    body: careProductFormData(body),
  });
}

export async function patchAdminCareProduct(
  id: number,
  body: AdminCareProductPayload,
): Promise<AdminCareProduct> {
  return apiJson(`/api/v1/admin/parvarish/products/${id}/`, {
    method: "PATCH",
    body: careProductFormData(body),
  });
}

export async function deleteAdminCareProduct(id: number): Promise<void> {
  const res = await apiFetch(`/api/v1/admin/parvarish/products/${id}/`, { method: "DELETE" });
  if (!res.ok && res.status !== 204) {
    const body = await res.json().catch(() => null);
    throw new Error((body as { detail?: string } | null)?.detail || "O'chirilmadi");
  }
}

export async function adminCareDemoAction(action: "seed" | "purge"): Promise<{
  success: boolean;
  message: string;
  deleted_count?: number;
  created_count?: number;
}> {
  return apiJson("/api/v1/admin/parvarish/demo-action/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action }),
  });
}

export type BazaOverview = {
  users: number;
  users_active: number;
  barbers: number;
  salons: number;
  wallets: number;
  wallet_balance_sum: number;
  ledger_entries: number;
  gifts: number;
  bookings: number;
  sessions: number;
  care_products: number;
  care_likes: number;
  care_views: number;
  care_clicks: number;
  gs1_codes: number;
};

export type BazaCountry = {
  id?: number;
  prefix_label: string;
  country_name: string;
  iso: string;
  flag: string;
  flag_url?: string;
  prefix_start?: number;
  prefix_end?: number;
};

export type BazaProductRow = {
  id: number;
  name: string;
  brand: string;
  category: string;
  barcode: string;
  country_of_origin: string;
  flag: string;
  ingredients_text: string;
  views_count: number;
  clicks_count: number;
  viewers_count: number;
  clickers_count: number;
  likes_count: number;
};

export type BazaDossier = {
  user: {
    id: number;
    full_name: string;
    phone: string | null;
    email: string;
    username: string;
    region: string;
    is_active: boolean;
    date_joined: string | null;
    last_login: string | null;
    latitude: string | null;
    longitude: string | null;
    referral_code: string | null;
  };
  wallet: {
    wallet_number: string;
    balance: number;
    is_frozen: boolean;
    freeze_reason: string;
  } | null;
  barber: { id: number; full_name: string; phone: string } | null;
  addresses: Array<{
    id: number;
    label: string;
    address_line: string;
    region: string;
    is_default: boolean;
  }>;
  devices: Array<{
    id: number;
    device_name: string;
    platform: string;
    client_kind: string;
    app_version: string;
    ip_address: string | null;
    last_seen_at: string | null;
  }>;
  transactions: Array<{
    id: string;
    entry_type: string;
    amount: number;
    balance_after: number;
    reference_id: string;
    created_at: string | null;
  }>;
  gifts: Array<{
    id: string;
    amount: number;
    status: string;
    direction: string;
    from_user: string;
    to_user: string;
    from_wallet: string;
    to_wallet: string;
  }>;
  bookings: Array<{
    id: number;
    status: string;
    payment_status: string;
    total_price: number;
    start_at: string | null;
  }>;
  liked_products: Array<{ product_id: number; product_name: string; brand: string }>;
  seen_products: Array<{
    product_id: number;
    product_name: string;
    views: number;
    clicks: number;
  }>;
};

export type BazaSearchResponse = {
  ok: boolean;
  query: string;
  dossiers: BazaDossier[];
  countries: BazaCountry[];
  products: BazaProductRow[];
  ledger?: { ok?: boolean; results?: unknown[]; detail?: string };
};

export async function fetchBazaOverview(): Promise<BazaOverview> {
  return apiJson("/api/v1/admin/baza/overview/");
}

export async function fetchBazaCountries(): Promise<{ results: BazaCountry[] }> {
  return apiJson("/api/v1/admin/baza/countries/");
}

export async function fetchBazaProducts(q?: string): Promise<{ results: BazaProductRow[] }> {
  const sp = new URLSearchParams();
  if (q) sp.set("q", q);
  const qs = sp.toString();
  return apiJson(`/api/v1/admin/baza/products/${qs ? `?${qs}` : ""}`);
}

export async function fetchBazaSearch(q: string): Promise<BazaSearchResponse> {
  const sp = new URLSearchParams({ q });
  return apiJson(`/api/v1/admin/baza/search/?${sp.toString()}`);
}

export type BazaDatasetKind = "wallets" | "users" | "transactions" | "hashes";

export type BazaWalletRow = {
  wallet_id: number;
  wallet_number: string;
  balance: number;
  is_frozen: boolean;
  user_id: number;
  full_name: string;
  phone: string;
  email: string;
};

export type BazaUserRow = {
  user_id: number;
  full_name: string;
  phone: string;
  email: string;
  username: string;
  region: string;
  wallet_number: string;
  is_active: boolean;
};

export type BazaTxRow = {
  id: string;
  entry_type: string;
  amount: number;
  balance_after: number;
  entry_hash: string;
  prev_hash: string;
  wallet_number: string;
  user_id: number | null;
  full_name: string;
  created_at: string | null;
};

export type BazaHashRow = {
  ledger_id: string;
  entry_hash: string;
  prev_hash: string;
  wallet_number: string;
  user_id: number | null;
  full_name: string;
  entry_type: string;
};

export async function fetchBazaDataset<T>(
  kind: BazaDatasetKind,
  q?: string,
): Promise<{ kind: string; count: number; results: T[] }> {
  const sp = new URLSearchParams();
  if (q) sp.set("q", q);
  const qs = sp.toString();
  return apiJson(`/api/v1/admin/baza/${kind}/${qs ? `?${qs}` : ""}`);
}

export async function downloadBazaExport(params: {
  kind: "overview" | "countries" | "products" | "search" | BazaDatasetKind;
  format?: "csv" | "json";
  q?: string;
}): Promise<void> {
  const sp = new URLSearchParams({ kind: params.kind, format: params.format || "csv" });
  if (params.q) sp.set("q", params.q);
  const res = await apiFetch(`/api/v1/admin/baza/export/?${sp.toString()}`);
  if (!res.ok) {
    const j = (await res.json().catch(() => ({}))) as { detail?: string };
    throw new Error(j.detail || "Yuklab olishda xatolik");
  }
  const blob = await res.blob();
  const disposition = res.headers.get("Content-Disposition") || "";
  const match = disposition.match(/filename="?([^"]+)"?/);
  const filename = match?.[1] || `baza-${params.kind}.${params.format || "csv"}`;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/* ── Weather Shield (Ob-havo soch himoyasi) ───────────────────────── */

export type AdminWeatherShieldStats = {
  categories_total: number;
  products_total: number;
  products_published: number;
  actions_today: number;
  actions_total: number;
};

export type AdminWeatherShieldCategory = {
  id: number;
  key: string;
  title_uz: string;
  description_uz: string;
  icon: string;
  sort_order: number;
  is_active: boolean;
  products_count: number;
};

export type AdminWeatherShieldProduct = {
  id: string;
  product_id: number;
  name: string;
  title: string;
  description: string;
  description_uz: string;
  kind: string;
  type: string;
  product_tag: string;
  productTag: string;
  image_url: string;
  icon: string;
  priority: number;
  sort_order: number;
  is_published: boolean;
  category_id: number;
  category_key: string;
  category_title: string;
  hair_conditions: string[];
};

export type AdminWeatherShieldActivity = {
  id: number;
  user_id: number;
  user_email: string;
  product_id: number | null;
  product_name: string;
  category_key: string;
  category_title: string;
  weather_snapshot: Record<string, unknown>;
  completed_at: string;
};

export async function fetchAdminWeatherShieldStats(): Promise<AdminWeatherShieldStats> {
  return apiJson("/api/v1/admin/parvarish/weather-shield/stats/");
}

export async function fetchAdminWeatherShieldCategories(): Promise<AdminWeatherShieldCategory[]> {
  return apiJson("/api/v1/admin/parvarish/weather-shield/categories/");
}

export async function fetchAdminWeatherShieldProducts(
  category?: string,
): Promise<AdminWeatherShieldProduct[]> {
  const sp = new URLSearchParams();
  if (category) sp.set("category", category);
  const q = sp.toString();
  return apiJson(`/api/v1/admin/parvarish/weather-shield/products/${q ? `?${q}` : ""}`);
}

export async function fetchAdminWeatherShieldActivity(
  limit = 50,
): Promise<AdminWeatherShieldActivity[]> {
  return apiJson(`/api/v1/admin/parvarish/weather-shield/activity/?limit=${limit}`);
}

export type AdminWeatherShieldProductPayload = {
  name: string;
  category_id?: number;
  category_key?: string;
  description_uz?: string;
  kind?: string;
  product_tag?: string;
  icon?: string;
  priority?: number;
  sort_order?: number;
  is_published?: boolean;
  hair_conditions?: string;
  external_image_url?: string;
  image?: File | null;
};

function weatherShieldFormData(body: AdminWeatherShieldProductPayload): FormData {
  const fd = new FormData();
  fd.set("name", body.name);
  if (body.category_id != null) fd.set("category_id", String(body.category_id));
  if (body.category_key) fd.set("category_key", body.category_key);
  fd.set("description_uz", body.description_uz || "");
  fd.set("kind", body.kind || "product");
  fd.set("product_tag", body.product_tag || "");
  fd.set("icon", body.icon || "flask-outline");
  fd.set("priority", String(body.priority ?? 2));
  fd.set("sort_order", String(body.sort_order ?? 0));
  fd.set("is_published", body.is_published === false ? "0" : "1");
  if (body.hair_conditions) fd.set("hair_conditions", body.hair_conditions);
  if (body.external_image_url) fd.set("external_image_url", body.external_image_url);
  if (body.image) fd.set("image", body.image);
  return fd;
}

export async function createAdminWeatherShieldProduct(
  body: AdminWeatherShieldProductPayload,
): Promise<AdminWeatherShieldProduct> {
  return apiJson("/api/v1/admin/parvarish/weather-shield/products/", {
    method: "POST",
    body: weatherShieldFormData(body),
  });
}

export type AdminSiteVisitorRow = {
  id: number;
  visitorKey: string;
  name: string;
  phone: string;
  userId: number | null;
  device: string;
  language: string;
  ip: string;
  firstPath: string;
  lastPath: string;
  referrer: string;
  visits: number;
  pageviews: number;
  clicks: number;
  firstSeen: string | null;
  lastSeen: string | null;
};

export type AdminSiteVisitorsResponse = {
  days: number;
  summary: {
    total: number;
    rangeVisitors: number;
    today: number;
    online: number;
    pageviews: number;
    clicks: number;
    newVisitors: number;
  };
  daily: Array<{ date: string; pageviews: number; clicks: number }>;
  visitors: AdminSiteVisitorRow[];
  events: Array<{ id: number; kind: "page" | "click"; path: string; label: string; at: string }>;
};

export async function fetchAdminSiteVisitors(days = 30, visitorId?: number): Promise<AdminSiteVisitorsResponse> {
  const sp = new URLSearchParams({ days: String(days) });
  if (visitorId) sp.set("visitor", String(visitorId));
  return apiJson(`/api/v1/admin/statistics/visitors/?${sp}`);
}

export async function deleteAdminWeatherShieldProduct(productId: number): Promise<void> {
  const res = await apiFetch(`/api/v1/admin/parvarish/weather-shield/products/${productId}/`, {
    method: "DELETE",
  });
  if (!res.ok && res.status !== 204) {
    const body = await res.json().catch(() => null);
    throw new Error((body as { detail?: string } | null)?.detail || "O'chirilmadi");
  }
}

export type AdminContentOverview = {
  article_topics: number;
  locale_versions: number;
  published_locale_versions: number;
  draft_locale_versions: number;
  in_review: number;
  approved: number;
  scheduled: number;
  archived: number;
  pending_ai_reviews: number;
  topics_missing_translation: number;
  locale_rows_with_seo_issues: number;
  recent_updates: Array<{
    id: string;
    slug: string;
    locale: string;
    title: string;
    status: string;
    workflow_status: string;
    updated_at: string;
  }>;
  data_source: string;
  generated_at: string;
};

export async function fetchAdminContentOverview(): Promise<AdminContentOverview> {
  return apiJson("/api/v1/admin/content/overview/");
}

export type AdminContentAuthor = {
  id: string;
  slug: string;
  display_name: string;
  bio: string;
  role: string;
  locale: string;
  avatar_path: string;
  is_active: boolean;
};

export async function fetchAdminContentAuthors(): Promise<AdminContentAuthor[]> {
  return apiJson("/api/v1/admin/content/authors/");
}

export type AdminNewsletterRow = {
  id: string;
  email: string;
  locale: string;
  source_path: string;
  consent_text: string;
  created_at: string;
  unsubscribed_at: string | null;
};

export async function fetchAdminContentNewsletter(params?: { page?: number }) {
  const q = new URLSearchParams();
  if (params?.page) q.set("page", String(params.page));
  const suffix = q.toString() ? `?${q}` : "";
  return apiJson<{ count: number; results: AdminNewsletterRow[] }>(`/api/v1/admin/content/newsletter${suffix}`);
}

export type AdminFeaturedRow = {
  id: string;
  slug: string;
  locale: string;
  title: string;
  homepage_rank: number;
  status: string;
  workflow_status: string;
};

export async function fetchAdminContentFeatured(locale?: string): Promise<AdminFeaturedRow[]> {
  const q = locale ? `?locale=${encodeURIComponent(locale)}` : "";
  return apiJson(`/api/v1/admin/content/featured${q}`);
}

export async function patchAdminContentFeatured(body: {
  article_id: string;
  is_featured?: boolean;
  homepage_rank?: number;
}) {
  return apiJson("/api/v1/admin/content/featured/patch/", { method: "POST", body: JSON.stringify(body) });
}

export type AdminContentMediaRow = {
  id: string;
  folder: string;
  original_filename: string;
  storage_path: string;
  url: string;
  mime_type: string;
  byte_size: number;
  width: number;
  height: number;
  alt_text: string;
  caption: string;
  copyright_notice: string;
  license: string;
  is_archived: boolean;
  usage_count: number;
  created_at: string;
  updated_at: string;
};

export async function fetchAdminContentMedia(params?: { folder?: string; q?: string; page?: number }) {
  const sp = new URLSearchParams();
  if (params?.folder) sp.set("folder", params.folder);
  if (params?.q) sp.set("q", params.q);
  if (params?.page) sp.set("page", String(params.page));
  const suffix = sp.toString() ? `?${sp}` : "";
  return apiJson<{ count: number; folders: string[]; results: AdminContentMediaRow[] }>(
    `/api/v1/admin/content/media${suffix}`,
  );
}

export async function uploadAdminContentMedia(file: File, folder: string) {
  const body = new FormData();
  body.append("file", file);
  body.append("folder", folder);
  const adminToken = localStorage.getItem("mybarber_admin_access");
  const res = await fetch(`${import.meta.env.VITE_API_URL ?? ""}/api/v1/admin/content/media/`, {
    method: "POST",
    credentials: "include",
    headers: adminToken ? { Authorization: `Bearer ${adminToken}` } : {},
    body,
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json() as Promise<AdminContentMediaRow>;
}

export async function patchAdminContentMedia(id: string, patch: Partial<AdminContentMediaRow>) {
  return apiJson(`/api/v1/admin/content/media/${id}/`, { method: "PATCH", body: JSON.stringify(patch) });
}

export async function deleteAdminContentMedia(id: string) {
  const adminToken = localStorage.getItem("mybarber_admin_access");
  const res = await fetch(`${import.meta.env.VITE_API_URL ?? ""}/api/v1/admin/content/media/${id}/`, {
    method: "DELETE",
    credentials: "include",
    headers: adminToken ? { Authorization: `Bearer ${adminToken}` } : {},
  });
  if (!res.ok) throw new Error(await res.text());
}

export type AdminContentLocaleCell = {
  id: string;
  title: string;
  status: string;
  workflow_status: string;
  ai_review_status: string;
  seo_errors: number;
  seo_warnings: number;
  updated_at: string;
  published_at: string | null;
  scheduled_publish_at: string | null;
};

export type AdminContentArticleGroup = {
  slug: string;
  category: string;
  title_primary: string;
  locales: Record<string, AdminContentLocaleCell>;
  missing_locales: string[];
  seo_errors: number;
  seo_warnings: number;
  workflow_summary: string;
  updated_at: string;
  published_locales: string[];
};

export type AdminContentArticleList = {
  count: number;
  page: number;
  page_size: number;
  results: AdminContentArticleGroup[];
};

export async function fetchAdminContentArticles(params?: {
  search?: string;
  category?: string;
  locale?: string;
  status?: string;
  workflow?: string;
  page?: number;
  page_size?: number;
}): Promise<AdminContentArticleList> {
  const sp = new URLSearchParams();
  if (params?.search) sp.set("search", params.search);
  if (params?.category) sp.set("category", params.category);
  if (params?.locale) sp.set("locale", params.locale);
  if (params?.status) sp.set("status", params.status);
  if (params?.workflow) sp.set("workflow", params.workflow);
  if (params?.page) sp.set("page", String(params.page));
  if (params?.page_size) sp.set("page_size", String(params.page_size));
  const q = sp.toString();
  const suffix = q ? `?${q}` : "";
  return apiJson(`/api/v1/admin/content/articles/${suffix}`);
}

export type AdminContentArticle = {
  id: string;
  slug: string;
  locale: string;
  category: string;
  title: string;
  seo_title: string;
  meta_description: string;
  excerpt: string;
  content: string;
  cover_image_path: string;
  cover_image_url: string;
  cover_alt: string;
  cover_width: number;
  cover_height: number;
  author: string;
  author_slug: string;
  is_featured: boolean;
  homepage_rank: number;
  reviewed_by: string;
  sources: Array<{ title?: string; url?: string }>;
  status: string;
  workflow_status: string;
  scheduled_publish_at: string | null;
  content_revision: number;
  ai_review_status: string;
  related_morf_service: string;
  related_style_ids: string[];
  related_slugs: string[];
  conversion_cta_href: string;
  conversion_cta_label: string;
  conversion_event: string;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  published_locales: string[];
  seo_validation: {
    errors: number;
    warnings: number;
    passed: boolean;
    checks: Array<{
      code: string;
      kind: string;
      message: string;
      section: string;
      excerpt: string;
    }>;
  };
  preview_path: string;
  published_snapshot: Record<string, unknown>;
  pending_public_changes: boolean;
};

export async function fetchAdminContentArticle(id: string): Promise<AdminContentArticle> {
  return apiJson(`/api/v1/admin/content/articles/${id}/`);
}

export async function postAdminContentArticleCreate(
  body: Partial<AdminContentArticle> & { slug: string; locale: string; title: string },
): Promise<AdminContentArticle> {
  return apiJson("/api/v1/admin/content/articles/create/", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function patchAdminContentArticle(
  id: string,
  body: Partial<AdminContentArticle> & { expected_revision?: number },
): Promise<AdminContentArticle> {
  return apiJson(`/api/v1/admin/content/articles/${id}/`, { method: "PATCH", body: JSON.stringify(body) });
}

export async function postAdminContentWorkflow(
  id: string,
  action: string,
  extra?: Record<string, unknown>,
): Promise<AdminContentArticle> {
  return apiJson(`/api/v1/admin/content/articles/${id}/workflow/`, {
    method: "POST",
    body: JSON.stringify({ action, ...extra }),
  });
}

export async function postAdminContentPublish(id: string): Promise<AdminContentArticle> {
  return apiJson(`/api/v1/admin/content/articles/${id}/publish/`, { method: "POST" });
}

export async function postAdminContentUnpublish(id: string): Promise<AdminContentArticle> {
  return apiJson(`/api/v1/admin/content/articles/${id}/unpublish/`, { method: "POST" });
}

export async function fetchAdminContentSlugLocales(slug: string): Promise<AdminContentArticle[]> {
  return apiJson(`/api/v1/admin/content/topics/${encodeURIComponent(slug)}/locales/`);
}

export type AdminContentRevision = {
  id: string;
  revision_number: number;
  summary: string;
  snapshot: Record<string, unknown>;
  created_by_admin_id: number | null;
  created_at: string;
};

export async function fetchAdminContentRevisions(id: string): Promise<AdminContentRevision[]> {
  return apiJson(`/api/v1/admin/content/articles/${id}/revisions/`);
}

export async function restoreAdminContentRevision(
  articleId: string,
  revisionId: string,
): Promise<AdminContentArticle> {
  return apiJson(
    `/api/v1/admin/content/articles/${articleId}/revisions/${revisionId}/restore/`,
    { method: "POST" },
  );
}

export type AdminContentSeoRun = {
  id: string;
  article_content_revision: number;
  error_count: number;
  warning_count: number;
  passed: boolean;
  created_at: string;
  issues: Array<{ code: string; kind: string; message: string; section: string; excerpt: string }>;
};

export async function postAdminContentSeoRun(articleId: string): Promise<AdminContentSeoRun> {
  return apiJson(`/api/v1/admin/content/articles/${articleId}/seo/run/`, { method: "POST" });
}

export async function fetchAdminContentSeoRuns(articleId: string): Promise<AdminContentSeoRun[]> {
  return apiJson(`/api/v1/admin/content/articles/${articleId}/seo/runs/`);
}

export type AdminContentAiIssue = {
  id: string;
  category: string;
  severity: string;
  section: string;
  excerpt: string;
  explanation: string;
  suggested_correction: string;
  requires_human: boolean;
  resolution_status: string;
  created_at: string;
};

export type AdminContentAiJob = {
  id: string;
  article_id?: string;
  article_slug?: string;
  article_locale?: string;
  operation: string;
  status: string;
  provider: string;
  is_synthetic?: boolean;
  model_name: string;
  source_revision: number;
  is_stale: boolean;
  error_message: string;
  input_tokens: number;
  output_tokens: number;
  estimated_cost_usd: string;
  result_payload: Record<string, unknown>;
  created_at: string;
  completed_at: string | null;
  progress_percent?: number;
  progress_message?: string;
  retry_count?: number;
  review_issues: AdminContentAiIssue[];
};

export type AdminContentAiProviderStatus = {
  state: "ready" | "unavailable" | "fixture";
  provider: string;
  model: string;
  reason: string;
  is_synthetic?: boolean;
  content_ai_mock_only?: boolean;
  gemini_api_key_configured?: boolean;
  content_ai_provider_setting?: string;
  queue_enabled?: boolean;
  queue?: {
    enabled?: boolean;
    redis?: boolean;
    depth?: number;
    workers?: number;
    queued_db?: number;
    running_db?: number;
  };
  content_ai_fixture_mode?: boolean;
  content_ai_force_sync?: boolean;
};

export async function fetchAdminContentAiProviderStatus(): Promise<AdminContentAiProviderStatus> {
  return apiJson("/api/v1/admin/content/ai/status/");
}

export async function postAdminContentAiReview(articleId: string): Promise<AdminContentAiJob> {
  return apiJson(`/api/v1/admin/content/articles/${articleId}/ai/review/`, { method: "POST" });
}

export async function postAdminContentAiJob(
  articleId: string,
  operation: string,
  input?: Record<string, unknown>,
): Promise<AdminContentAiJob> {
  return apiJson(`/api/v1/admin/content/articles/${articleId}/ai/jobs/create/`, {
    method: "POST",
    body: JSON.stringify({ operation, input }),
  });
}

export async function postAdminContentAiApply(jobId: string): Promise<AdminContentArticle> {
  return apiJson(`/api/v1/admin/content/ai/jobs/${jobId}/apply/`, { method: "POST" });
}

export type AdminContentSeoAnalyticsOverview = {
  connections: {
    gsc: { state: string; property: string; reason: string };
    ga4: { state: string; property: string; reason: string };
  };
  integration_setup?: {
    env_vars: string[];
    has_service_account: boolean;
    credential_issue: string;
    gsc_property_configured: boolean;
    ga4_property_configured: boolean;
    steps: string[];
  };
  gsc_metrics: Array<Record<string, unknown>>;
  ga4_metrics: Array<Record<string, unknown>>;
  gsc_recent?: Array<Record<string, unknown>>;
  ga4_recent?: Array<Record<string, unknown>>;
  first_party?: Array<{
    article_id: string;
    slug: string;
    locale: string;
    title: string;
    page_views: number;
    unique_visitors: number;
    helpful_votes: number;
    bookmarks: number;
  }>;
  article_performance: Array<{
    article_id: string;
    slug: string;
    locale: string;
    title: string;
    preview_path: string;
    gsc_clicks: number;
    gsc_impressions: number;
    ga4_sessions: number;
    ga4_active_users: number;
    ga4_conversions: number;
  }>;
  sync_runs: Array<{
    id: string;
    provider: string;
    status: string;
    rows_ingested: number;
    error_message: string;
    started_at: string;
    finished_at: string | null;
  }>;
  gsc_last_sync: string | null;
  ga4_last_sync: string | null;
  last_updated: string;
};

export async function fetchAdminContentSeoAnalytics(): Promise<AdminContentSeoAnalyticsOverview> {
  return apiJson("/api/v1/admin/content/analytics/overview/");
}

export type AdminContentGrowthOverview = {
  workflow_counts: Record<string, number>;
  topic_clusters: string[];
  publishing_queue_size: number;
  publishing_queue: Array<{
    article_id: string;
    slug: string;
    locale: string;
    title: string;
    readiness_score: number;
    publish_ready: boolean;
    priority_rank: number;
  }>;
  content_performance: Array<{
    article_id: string;
    slug: string;
    locale: string;
    title: string;
    views: number;
    readiness_score: number;
  }>;
};

export async function fetchAdminContentGrowthOverview(): Promise<AdminContentGrowthOverview> {
  return apiJson("/api/v1/admin/content/growth/overview/");
}

export async function postAdminContentSeoAnalyticsSync(target: "gsc" | "ga4" | "all" = "all"): Promise<unknown> {
  return apiJson("/api/v1/admin/content/analytics/sync/", {
    method: "POST",
    body: JSON.stringify({ target }),
  });
}

export async function fetchAdminContentAiJobs(articleId: string): Promise<AdminContentAiJob[]> {
  return apiJson(`/api/v1/admin/content/articles/${articleId}/ai/jobs/`);
}

export async function postAdminContentAiIssueAction(
  issueId: string,
  action: "accept" | "reject" | "apply",
): Promise<AdminContentAiIssue> {
  return apiJson(`/api/v1/admin/content/ai/issues/${issueId}/action/`, {
    method: "POST",
    body: JSON.stringify({ action }),
  });
}

export async function fetchAdminContentAiJobsHealth(): Promise<Record<string, unknown>> {
  return apiJson("/api/v1/admin/content/ai/jobs/health/");
}

export async function fetchAdminContentAiJobsRecent(params?: {
  limit?: number;
  status?: string;
}): Promise<AdminContentAiJob[]> {
  const q = new URLSearchParams();
  if (params?.limit) q.set("limit", String(params.limit));
  if (params?.status) q.set("status", params.status);
  const suffix = q.toString() ? `?${q.toString()}` : "";
  return apiJson(`/api/v1/admin/content/ai/jobs/recent${suffix}`);
}

export async function fetchAdminContentAiJob(jobId: string): Promise<AdminContentAiJob> {
  return apiJson(`/api/v1/admin/content/ai/jobs/${jobId}/`);
}

export async function postAdminContentAiJobCancel(jobId: string): Promise<AdminContentAiJob> {
  return apiJson(`/api/v1/admin/content/ai/jobs/${jobId}/cancel/`, { method: "POST" });
}

export async function postAdminContentAiJobRetry(jobId: string): Promise<AdminContentAiJob> {
  return apiJson(`/api/v1/admin/content/ai/jobs/${jobId}/retry/`, { method: "POST" });
}

export type BrandKnowledgeEntry = {
  id: string;
  category: string;
  key: string;
  locale: string;
  title: string;
  body: string;
  version: number;
  status: string;
};

export async function fetchAdminBrandKnowledge(status?: string): Promise<{ entries: BrandKnowledgeEntry[] }> {
  const q = status ? `?status=${encodeURIComponent(status)}` : "";
  return apiJson(`/api/v1/admin/content/brand/${q}`);
}

export async function postAdminBrandKnowledgeSeed(): Promise<{ created: number }> {
  return apiJson("/api/v1/admin/content/brand/seed/", { method: "POST" });
}

export async function postAdminBrandKnowledgeApprove(entryId: string): Promise<unknown> {
  return apiJson(`/api/v1/admin/content/brand/${entryId}/approve/`, { method: "POST" });
}

export type ContentSocialDraft = {
  id: string;
  platform: string;
  locale: string;
  title: string;
  body: string;
  workflow_status: string;
  template_key: string;
  updated_at: string;
};

export async function fetchAdminSocialDrafts(platform?: string): Promise<{ drafts: ContentSocialDraft[] }> {
  const q = platform ? `?platform=${encodeURIComponent(platform)}` : "";
  return apiJson(`/api/v1/admin/content/social/${q}`);
}

export async function postAdminSocialDraft(body: Partial<ContentSocialDraft>): Promise<{ id: string }> {
  return apiJson("/api/v1/admin/content/social/", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function fetchAdminCreativeModels(): Promise<{ models: { model_id: string }[]; aspect_ratios: string[] }> {
  return apiJson("/api/v1/admin/content/creative/models/");
}

export async function fetchAdminCreativeHistory(): Promise<{ jobs: unknown[] }> {
  return apiJson("/api/v1/admin/content/creative/history/");
}

export async function postAdminCreativeEstimate(body: Record<string, unknown>): Promise<{ estimated_cost_usd: string }> {
  return apiJson("/api/v1/admin/content/creative/estimate/", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function postAdminCreativeGenerate(body: Record<string, unknown>) {
  return apiJson("/api/v1/admin/content/creative/generate/", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function fetchAdminSeoSyncHistory(): Promise<{ runs: unknown[] }> {
  return apiJson("/api/v1/admin/content/analytics/sync-history/");
}

export type AiControlOverview = {
  monitoring: {
    period?: { start: string; end: string };
    totals: {
      requests: number;
      success_rate: number;
      failure_rate: number;
      cost_usd: string;
    };
    latency_ms: { median: number | null; p95: number | null };
    by_provider?: Array<{ provider: string; total: number }>;
  };
  budget: {
    settings: { daily_budget_usd: string; budget_enforce: boolean };
    period: {
      spent_usd: string;
      remaining_usd: string | null;
      percent_used: number;
      blocked: boolean;
      generations: number;
      tryon: number;
    };
  };
  errors: { summary: { total: number; failed: number; success_rate?: number; success?: number } };
  features: string[];
  providers?: {
    gemini: { configured: boolean; chat_model: string; content_model: string };
    runware: { configured: boolean; tryon_model: string };
  };
};

export async function fetchAiControlOverview(params?: {
  start?: string;
  end?: string;
}): Promise<AiControlOverview> {
  const qs = new URLSearchParams();
  if (params?.start) qs.set("start", params.start);
  if (params?.end) qs.set("end", params.end);
  const q = qs.toString();
  const suffix = q ? `?${q}` : "";
  return apiJson(`/api/v1/admin/ai-control/overview/${suffix}`);
}

export type AiControlResolveSmoke = {
  feature: string;
  resolved_model: { provider?: string; model_id?: string };
  prompt_override_preview: string;
  ab_variant: string;
  prompt_version_id: number | null;
};

export async function fetchAiControlResolveSmoke(feature = "tryon"): Promise<AiControlResolveSmoke> {
  const qs = new URLSearchParams({ feature });
  return apiJson(`/api/v1/admin/ai-control/resolve/?${qs.toString()}`);
}

export type AiControlModel = {
  model_id: string;
  provider: string;
  display_name: string;
  supported_features: string[];
  is_active: boolean;
};

export async function fetchAiControlModels(): Promise<AiControlModel[]> {
  return apiJson("/api/v1/admin/ai-control/models/");
}

export async function patchAiControlModel(model_id: string, body: { is_active?: boolean }) {
  return apiJson("/api/v1/admin/ai-control/models/", { method: "PATCH", body: JSON.stringify({ model_id, ...body }) });
}

export type AiControlFeatures = {
  tryon_enabled: boolean;
  analyze_enabled: boolean;
  face_check_enabled: boolean;
  chat_enabled: boolean;
  content_studio_ai_enabled: boolean;
  hair_advisor_ai_enabled: boolean;
};

export async function fetchAiControlFeatures(): Promise<AiControlFeatures & Record<string, unknown>> {
  return apiJson("/api/v1/admin/ai-control/features/");
}

export async function patchAiControlFeatures(body: Partial<AiControlFeatures>) {
  return apiJson("/api/v1/admin/ai-control/features/", { method: "PATCH", body: JSON.stringify(body) });
}

export type AiControlBudgetRow = {
  feature_key: string;
  daily_budget_usd: string;
  budget_enforce: boolean;
  max_concurrent: number;
};

export async function fetchAiControlBudgets(): Promise<AiControlBudgetRow[]> {
  return apiJson("/api/v1/admin/ai-control/budgets/");
}

export async function patchAiControlBudget(body: Record<string, unknown>) {
  return apiJson("/api/v1/admin/ai-control/budgets/", { method: "PATCH", body: JSON.stringify(body) });
}

export type AiControlLogRow = {
  id: number;
  feature_key: string;
  status: string;
  model_id: string;
  latency_ms: number;
  request_summary: string;
  created_at: string;
};

export async function fetchAiControlLogs(params?: { limit?: number }): Promise<AiControlLogRow[]> {
  const qs = params?.limit ? `?limit=${params.limit}` : "";
  return apiJson(`/api/v1/admin/ai-control/logs/${qs}`);
}

export type AiControlPromptRow = {
  id: number;
  feature_key: string;
  slug: string;
  active_version_id: number | null;
  versions_count: number;
  ab_enabled: boolean;
};

export async function fetchAiControlPrompts(): Promise<AiControlPromptRow[]> {
  return apiJson("/api/v1/admin/ai-control/prompts/");
}

export async function fetchAiControlPromptVersions(templateId: string) {
  return apiJson<{ template_id: number; versions: { id: number; version: number; body: string; is_active: boolean }[] }>(
    `/api/v1/admin/ai-control/prompts/${templateId}/versions/`,
  );
}

export async function postAiControlPromptVersionAction(templateId: string, body: Record<string, unknown>) {
  return apiJson(`/api/v1/admin/ai-control/prompts/${templateId}/versions/`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function postAiControlPromptCreate(body: {
  feature_key: string;
  slug: string;
  title?: string;
  body?: string;
  change_notes?: string;
}) {
  return apiJson("/api/v1/admin/ai-control/prompts/", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export type TranslationMemoryEntry = {
  id: string;
  source_locale: string;
  target_locale: string;
  source_text: string;
  target_text: string;
  is_approved: boolean;
};

export async function fetchAdminTranslationMemory(targetLocale?: string): Promise<{ entries: TranslationMemoryEntry[] }> {
  const q = targetLocale ? `?target_locale=${encodeURIComponent(targetLocale)}` : "";
  return apiJson(`/api/v1/admin/content/translation-memory/${q}`);
}

export async function postAdminTranslationMemory(body: {
  source_locale: string;
  target_locale: string;
  source_text: string;
  target_text: string;
}) {
  return apiJson("/api/v1/admin/content/translation-memory/", { method: "POST", body: JSON.stringify(body) });
}

export async function postAdminTranslationMemoryApprove(entryId: string) {
  return apiJson(`/api/v1/admin/content/translation-memory/${entryId}/approve/`, { method: "POST" });
}

export type GlossaryTerm = {
  id: string;
  source_locale: string;
  target_locale: string;
  source_term: string;
  preferred_translation: string;
  notes: string;
};

export async function fetchAdminGlossary(params?: {
  source_locale?: string;
  target_locale?: string;
}): Promise<{ terms: GlossaryTerm[] }> {
  const qs = new URLSearchParams();
  if (params?.source_locale) qs.set("source_locale", params.source_locale);
  if (params?.target_locale) qs.set("target_locale", params.target_locale);
  const suffix = qs.toString() ? `?${qs}` : "";
  return apiJson(`/api/v1/admin/content/glossary/${suffix}`);
}

export async function postAdminGlossary(body: Partial<GlossaryTerm>) {
  return apiJson("/api/v1/admin/content/glossary/", { method: "POST", body: JSON.stringify(body) });
}

export async function postAdminSocialDraftGenerate(
  draftId: string,
  body?: { brief?: string; linked_article_id?: string | null },
): Promise<AdminContentAiJob> {
  return apiJson(`/api/v1/admin/content/social/${draftId}/generate/`, {
    method: "POST",
    body: JSON.stringify(body ?? {}),
  });
}

export async function fetchAdminSocialDraft(draftId: string) {
  return apiJson<{
    id: string;
    platform: string;
    locale: string;
    title: string;
    body: string;
    workflow_status: string;
    ai_job_status?: string;
  }>(`/api/v1/admin/content/social/${draftId}/`);
}

export async function patchAdminSocialDraft(
  draftId: string,
  body: Partial<{ title: string; body: string; workflow_status: string }>,
) {
  return apiJson(`/api/v1/admin/content/social/${draftId}/`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export type AdminReleaseCenter = {
  registry: Record<string, unknown>;
  current_components: Record<string, unknown>;
  mobile_update: Record<string, unknown>[];
  changelogs: Record<string, unknown>[];
  feature_flags: Record<string, unknown>[];
  release_history: Record<string, unknown>[];
  platform_releases: Record<string, unknown>[];
  public_preview: Record<string, unknown>;
};

export async function fetchAdminReleaseCenter() {
  return apiJson<AdminReleaseCenter>("/api/v1/admin/releases/");
}

export async function postAdminReleaseAction(body: { action: string; release_id?: number }) {
  return apiJson<{ ok?: boolean; stats?: Record<string, number> } & Record<string, unknown>>(
    "/api/v1/admin/releases/",
    { method: "POST", body: JSON.stringify(body) },
  );
}

export async function patchAdminMobileUpdate(
  platform: "android" | "ios",
  body: Record<string, unknown>,
) {
  return apiJson(`/api/v1/admin/releases/mobile/${platform}/`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export async function postAdminPlatformRelease(body: Record<string, unknown>) {
  return apiJson<{ ok: boolean; id: number; status: string }>(`/api/v1/admin/releases/platform/`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function postAdminReleasePublish(releaseId: number) {
  return postAdminReleaseAction({ action: "publish_release", release_id: releaseId });
}

export async function postAdminChangelog(body: Record<string, unknown>) {
  return apiJson<{ ok: boolean; id: number }>(`/api/v1/admin/releases/changelog/`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export type AdminNotificationOverview = {
  notifications_total: number;
  dispatches_pending: number;
  dispatches_accepted: number;
  dispatches_failed: number;
  dispatches_skipped: number;
  push_tokens_active: number;
  categories: string[];
  queue_depth: number;
  workers: { workers: Record<string, string>; queue_depth: number };
};

export async function fetchNotificationOverview(): Promise<AdminNotificationOverview> {
  return apiJson("/api/v1/admin/notifications/overview/");
}

export type AdminNotificationDispatchRow = {
  id: number;
  category: string;
  recipient: string;
  channel: string;
  status: string;
  attempts: number;
  error: string | null;
};

export async function fetchNotificationDispatches(page = 1): Promise<Paginated<AdminNotificationDispatchRow>> {
  return apiJson(`/api/v1/admin/notifications/dispatches/?page=${page}`);
}

export async function fetchNotificationTemplates(): Promise<{
  results: Array<{
    category: string;
    version: number;
    preview_uz: string;
  }>;
}> {
  return apiJson("/api/v1/admin/notifications/templates/");
}

export async function fetchNotificationMonitoring(): Promise<Record<string, unknown>> {
  return apiJson("/api/v1/admin/notifications/monitoring/");
}

