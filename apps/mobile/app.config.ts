import type { ExpoConfig, ConfigContext } from "expo/config";

/**
 * Maps API key — Android native MapView uchun majburiy.
 * Lokal: apps/mobile/.env → EXPO_PUBLIC_GOOGLE_MAPS_API_KEY
 * EAS: preview/production environment variable
 */
function mapsApiKey(): string {
  return (process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY || "").trim();
}

export default ({ config }: ConfigContext): ExpoConfig => {
  const googleMapsApiKey = mapsApiKey();

  return {
    ...config,
    name: "Mysaloon",
    slug: "mysaloon",
    version: "3.5.0",
    orientation: "portrait",
    icon: "./assets/icon.png",
    userInterfaceStyle: "light",
    scheme: "mysaloon",
    // Reanimated 4 + worklets — faqat New Architecture.
    // ExpoConfig tipida hali yo‘q, runtime da qo‘llaniladi.
    ...( { newArchEnabled: true } as object ),
    ios: {
      supportsTablet: true,
      bundleIdentifier: "uz.mysaloon.mobile",
      infoPlist: {
        NSLocationWhenInUseUsageDescription:
          "Yaqin salonlarni ko'rsatish uchun joylashuvingiz kerak.",
        NSMicrophoneUsageDescription:
          "Morf AI bilan ovozli suhbat uchun mikrofon kerak.",
        ITSAppUsesNonExemptEncryption: false,
      },
      config: googleMapsApiKey
        ? { googleMapsApiKey }
        : undefined,
    },
    android: {
      versionCode: 350,
      package: "uz.mysaloon.mobile",
      googleServicesFile: "./google-services.json",
      permissions: ["ACCESS_COARSE_LOCATION", "ACCESS_FINE_LOCATION", "RECORD_AUDIO"],
      // expo-audio defaults enableBackgroundPlayback to true and injects this
      // permission. Playback here is in-app only (beep + Morph TTS), so block
      // it even if a library manifest tries to merge it back. Do not block
      // FOREGROUND_SERVICE — WorkManager still declares that permission.
      blockedPermissions: ["android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK"],
      adaptiveIcon: {
        // Icon allaqachon to‘liq dark gradient fon bilan — solid bg = APK ikonkasi to‘g‘ri.
        backgroundColor: "#0A0A14",
        foregroundImage: "./assets/android-icon-foreground.png",
        monochromeImage: "./assets/android-icon-monochrome.png",
      },
      predictiveBackGestureEnabled: false,
      config: googleMapsApiKey
        ? { googleMaps: { apiKey: googleMapsApiKey } }
        : undefined,
    },
    web: {
      favicon: "./assets/favicon.png",
    },
    plugins: [
      [
        "expo-navigation-bar",
        {
          // relative — kontent system nav ORQASIDA emas, USTIDA (Samsung/Redmi 3-tugma).
          appearance: "light",
          behavior: "inset-swipe",
          visibility: "show",
          position: "relative",
        },
      ],
      "./plugins/withUncompressedNativeLibs",
      [
        "expo-splash-screen",
        {
          backgroundColor: "#000000",
          image: "./assets/splash-icon.png",
          imageWidth: 220,
        },
      ],
      [
        "expo-audio",
        {
          microphonePermission:
            "Morf AI bilan ovozli suhbat uchun mikrofon kerak.",
          // Default true adds FOREGROUND_SERVICE_MEDIA_PLAYBACK and
          // AudioControlsService (mediaPlayback). The app never plays audio
          // in the background or uses lock-screen / PiP controls.
          enableBackgroundPlayback: false,
        },
      ],
      [
        "expo-notifications",
        {
          icon: "./assets/notification-icon.png",
          color: "#111111",
          defaultChannel: "default",
          sounds: [],
        },
      ],
      "expo-image",
      "expo-asset",
      "expo-font",
      "expo-web-browser",
      "expo-secure-store",
      "@react-native-firebase/app",
      "@react-native-firebase/analytics",
      [
        "@react-native-google-signin/google-signin",
        {
          // iOS URL scheme = reversed Web client ID (client_type 3)
          iosUrlScheme:
            "com.googleusercontent.apps.1080867624985-2c0i66qgdsaap0vqm0mickmk574h8cor",
        },
      ],
      [
        "expo-camera",
        {
          cameraPermission:
            "Mahsulot tarkibini skan qilish uchun kamera kerak.",
          recordAudioAndroid: false,
        },
      ],
      [
        "expo-image-picker",
        {
          photosPermission:
            "Try-on va chek yuklash uchun galereyaga ruxsat kerak.",
          cameraPermission:
            "Yuz skani va mahsulot skani uchun kameraga ruxsat kerak.",
        },
      ],
      [
        "expo-media-library",
        {
          photosPermission:
            "Parvarish story rasmini galereyaga saqlash uchun ruxsat kerak.",
          savePhotosPermission:
            "Parvarish story rasmini galereyaga saqlash uchun ruxsat kerak.",
        },
      ],
      [
        "expo-location",
        {
          locationWhenInUsePermission:
            "Yaqin salonlarni ko'rsatish uchun joylashuvingiz kerak.",
        },
      ],
      googleMapsApiKey
        ? [
            "react-native-maps",
            {
              androidGoogleMapsApiKey: googleMapsApiKey,
              iosGoogleMapsApiKey: googleMapsApiKey,
            },
          ]
        : "react-native-maps",
      [
        "expo-build-properties",
        {
          android: {
            // Uncompressed .so + extractNativeLibs=false (plugin) —
            // compressed JNI dlopen crash; extracted libs fail 16 KB pages.
            enableMinifyInReleaseBuilds: false,
            enableShrinkResourcesInReleaseBuilds: false,
            useLegacyPackaging: false,
            buildArchs: ["armeabi-v7a", "arm64-v8a"],
            extraProguardRules: [
              "-keep class expo.modules.** { *; }",
              "-keep class com.facebook.react.** { *; }",
              "-keep class com.facebook.hermes.** { *; }",
              "-keep class com.swmansion.reanimated.** { *; }",
              "-keep class com.swmansion.worklets.** { *; }",
              "-keep class com.swmansion.rnscreens.** { *; }",
              "-keep class com.swmansion.gesturehandler.** { *; }",
              "-dontwarn expo.modules.core.interfaces.services.KeepAwakeManager",
              "-dontwarn expo.modules.kotlin.types.AnyTypeProvider",
              "-dontwarn expo.modules.kotlin.types.LazyKType",
            ].join("\n"),
          },
        },
      ],
    ],
    extra: {
      apiUrl:
        process.env.EXPO_PUBLIC_API_URL?.trim() || "https://api.mysaloon.uz",
      googleClientId:
        process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID ||
        // Web OAuth client (client_type 3) — Firebase mysaloon-4227d
        "1080867624985-2c0i66qgdsaap0vqm0mickmk574h8cor.apps.googleusercontent.com",
      googleAndroidClientId:
        process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID ||
        "1080867624985-4vh8ldmm2c2ftvp1rd3ft961evn289tj.apps.googleusercontent.com",
      googleMapsApiKey: googleMapsApiKey || undefined,
      eas: {
        projectId: "7a541b52-f3c6-4bef-a463-8feaf27eba52",
      },
    },
  };
};
