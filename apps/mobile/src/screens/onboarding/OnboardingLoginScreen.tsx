import { AuthFlow } from "../../components/auth/AuthFlow";

type Props = {
  onBack: () => void;
  /** Saqlanadi, lekin ekranda ko‘rsatilmaydi. */
  onOpenDevGallery?: () => void;
};

/** Onboardingdagi majburiy kirish. Illyustratsiya va dev yorlig‘i yo‘q. */
export function OnboardingLoginScreen({ onBack }: Props) {
  return <AuthFlow onExit={onBack} />;
}
