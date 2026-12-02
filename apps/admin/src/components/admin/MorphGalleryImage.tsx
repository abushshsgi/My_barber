import { useEffect, useRef, useState } from "react";
import { ImageOff } from "lucide-react";
import { needsPrivateMediaRefresh } from "@/lib/media-url";

type MorphGalleryImageProps = {
  src: string | null;
  alt: string;
  onRefreshMedia?: () => void;
};

export function MorphGalleryImage({ src, alt, onRefreshMedia }: MorphGalleryImageProps) {
  const [failed, setFailed] = useState(false);
  const refreshedRef = useRef(false);

  useEffect(() => {
    setFailed(false);
    refreshedRef.current = false;
  }, [src]);

  if (!src || failed) {
    return (
      <div className="flex aspect-[3/4] flex-col items-center justify-center gap-2 bg-muted px-3 text-center text-sm text-muted-foreground">
        <ImageOff className="size-6 opacity-60" />
        <span>Rasm fayli yo‘q</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      className="aspect-[3/4] w-full object-cover"
      onError={() => {
        if (needsPrivateMediaRefresh(src) && onRefreshMedia && !refreshedRef.current) {
          refreshedRef.current = true;
          onRefreshMedia();
          return;
        }
        setFailed(true);
      }}
    />
  );
}