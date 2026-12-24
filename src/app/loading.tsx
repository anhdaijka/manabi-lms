import { Skeleton } from "@/components/ui/skeleton";

export default function RootLoading() {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <div className="h-16 border-b border-slate-200 bg-white px-6 flex items-center justify-between">
        <Skeleton className="h-8 w-36" />
        <Skeleton className="h-9 w-28" />
      </div>
      <div className="mx-auto w-full max-w-5xl px-4 py-12 space-y-5">
        <Skeleton className="h-10 w-2/3 mx-auto" />
        <Skeleton className="h-5 w-1/2 mx-auto" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-6">
          <Skeleton className="h-40 rounded-xl" />
          <Skeleton className="h-40 rounded-xl" />
          <Skeleton className="h-40 rounded-xl" />
        </div>
      </div>
    </div>
  );
}
