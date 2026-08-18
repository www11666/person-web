import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Card } from "@/components/ui/card";

export interface PrevNextPost {
  slug: string;
  title: string;
}

export function PrevNextNav({
  prev,
  next,
  basePath = "/blog",
}: {
  prev: PrevNextPost | null;
  next: PrevNextPost | null;
  basePath?: string;
}) {
  return (
    <div className="mt-12 grid gap-4 sm:grid-cols-2">
      {prev ? (
        <Link href={`${basePath}/${prev.slug}`}>
          <Card className="group h-full p-5 transition-shadow hover:shadow-md">
            <p className="mb-2 flex items-center gap-1 text-xs text-muted-foreground">
              <ArrowLeft className="h-3.5 w-3.5" />
              上一篇
            </p>
            <p className="line-clamp-2 font-medium transition-colors group-hover:text-primary">
              {prev.title}
            </p>
          </Card>
        </Link>
      ) : (
        <div />
      )}
      {next ? (
        <Link href={`${basePath}/${next.slug}`}>
          <Card className="group h-full p-5 text-right transition-shadow hover:shadow-md">
            <p className="mb-2 flex items-center justify-end gap-1 text-xs text-muted-foreground">
              下一篇
              <ArrowRight className="h-3.5 w-3.5" />
            </p>
            <p className="line-clamp-2 font-medium transition-colors group-hover:text-primary">
              {next.title}
            </p>
          </Card>
        </Link>
      ) : (
        <div />
      )}
    </div>
  );
}
