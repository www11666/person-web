import { Skeleton } from "@/components/ui/skeleton";

/** 指令台加载态：与仪表盘同构的骨架（页头 / 统计阵列 / 双面板 / 表格） */
export default function AdminLoading() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-end justify-between gap-4">
        <div className="space-y-2 pl-4">
          <Skeleton className="h-3 w-14" />
          <Skeleton className="h-7 w-32" />
        </div>
        <Skeleton className="h-10 w-24" />
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 6 }).map((_, index) => (
          <Skeleton key={index} className="h-[104px]" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-5">
        <Skeleton className="hidden h-64 lg:col-span-3 lg:block" />
        <Skeleton className="h-64 lg:col-span-2" />
      </div>
      <Skeleton className="h-72" />
    </div>
  );
}
