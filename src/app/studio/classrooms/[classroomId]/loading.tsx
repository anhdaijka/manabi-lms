import { Skeleton } from "@/components/ui/skeleton";

export default function ClassroomTabLoading() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-12 w-full rounded-xl" />
      <Skeleton className="h-64 w-full rounded-xl" />
    </div>
  );
}
