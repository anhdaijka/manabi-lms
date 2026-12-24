"use client";

import { RouteError } from "@/components/shared/route-error";

export default function StudioError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <RouteError
      error={error}
      reset={reset}
      homeHref="/studio"
      title="Không thể tải Teacher Studio"
    />
  );
}
