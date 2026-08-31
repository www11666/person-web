import { ReseedButton } from "@/components/brand/reseed-button";
import { StatusBar } from "@/components/public/status-bar";

export function Footer({
  latestPublishedAt = null,
}: {
  latestPublishedAt?: string | null;
}) {
  return (
    <footer className="mt-16">
      {/* 只留一道顶部分检线；去横带，状态条直接落在纸/墨上 */}
      <div className="rule-t">
        <StatusBar latestPublishedAt={latestPublishedAt} />
      </div>
      <div className="mx-auto flex max-w-5xl justify-end px-4 pb-9 pt-3 sm:px-6">
        <ReseedButton />
      </div>
    </footer>
  );
}
