"use client";

import { RouteError } from "@/components/shared/route-error";

export default function LearnError({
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
      homeHref="/learn"
      title="Không thể tải trang học tập"
    />
  );
}
