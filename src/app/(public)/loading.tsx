import { Skeleton } from "@/components/ui/skeleton";

export default function PublicLoading() {
  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-2 border-b border-border pb-6 pt-2">
        <Skeleton className="h-3 w-28" />
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-4 w-72" />
      </div>
      <div className="flex flex-col border-y border-border">
        {Array.from({ length: 5 }).map((_, index) => (
          <div key={index} className="flex gap-6 py-5">
            <Skeleton className="h-4 w-16 shrink-0" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}