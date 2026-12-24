import { Skeleton } from "@/components/ui/skeleton";

export default function LearnClassroomLoading() {
  return (
    <div className="max-w-4xl mx-auto space-y-4">
      <Skeleton className="h-14 w-full rounded-xl" />
      <Skeleton className="h-28 w-full rounded-xl" />
      <Skeleton className="h-48 w-full rounded-xl" />
    </div>
  );
}
