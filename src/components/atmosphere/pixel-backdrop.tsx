"use client";

import Image from "next/image";
import { PIXEL_SCENE_MAP } from "@/lib/constants/atmosphere";
import { useStudyAtmosphere } from "@/components/atmosphere/study-atmosphere-provider";
import { ParticleCanvas } from "@/components/atmosphere/particle-canvas";

export function PixelBackdropLayer() {
  const { activeScene, activeParticle, prefs } = useStudyAtmosphere();
  const sceneConfig = PIXEL_SCENE_MAP[activeScene];

  return (
    <>
      {sceneConfig?.image && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
        >
          <Image
            src={sceneConfig.image}
            alt=""
            fill
            priority={false}
            sizes="100vw"
            referrerPolicy="no-referrer"
            className="object-cover pixel-art transition-opacity duration-500"
            style={{ opacity: prefs.backdropOpacity }}
          />
          {/* Subtle readability veil adapting cleanly to Light/Dark theme */}
          <div className="absolute inset-0 bg-gradient-to-b from-background/55 via-background/40 to-background/65" />
        </div>
      )}
      <ParticleCanvas effect={activeParticle} />
    </>
  );
}
