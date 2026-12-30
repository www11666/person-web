import Link from "next/link";
import { maintenanceStatus } from "@/lib/maintenance";
import { HudPageHeader } from "@/components/admin/hud-page-header";

export const dynamic = "force-dynamic";
export const metadata = { title: "备份与维护" };

export default async function MaintenancePage() {
  const data = await maintenanceStatus();
  const date = (value: string) => new Date(value).toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" });
  return <div className="grid gap-6">
    <HudPageHeader code="19" title="备份与维护" sub="备份、恢复验证与需要处理的问题" />
    <div className="grid gap-4 sm:grid-cols-2">
      {[{ title: "最近备份", value: data.backup }, { title: "最近恢复演练", value: data.restore }].map(item => <section key={item.title} className="grid gap-2 rounded-lg border border-border bg-card p-5">
        <h2 className="font-medium">{item.title}</h2>
        <p>{item.value ? (item.value.success ? "验证通过" : "失败，请重试") : "尚无记录"}</p>
        {item.value && <><time>{date(item.value.at)}</time><p className="break-all text-sm text-muted-foreground">{item.value.backup} · {item.value.files ?? 0} 个文件</p></>}
      </section>)}
    </div>
    <section className="grid gap-3 rounded-lg border border-border p-5">
      <h2 className="font-medium">执行备份与恢复演练</h2>
      <p className="text-sm text-muted-foreground">停止站点写入后，在服务器项目目录运行下面的命令，每次使用新的备份目录名。演练会创建独立副本并检查文件和数据库。</p>
      <pre className="overflow-x-auto rounded bg-card p-3 text-xs">{"python scripts/site-backup.py sqlite storage/backups/新的备份名\npython scripts/site-backup.py rehearse storage/backups/新的备份名"}</pre>
      <p className="text-sm text-muted-foreground">请另存一份到私有外部存储。Docker / PostgreSQL 部署使用 docs/backup.md 中的 Compose 流程。</p>
    </section>
    <section className="grid gap-3 rounded-lg border border-border p-5">
      <h2 className="font-medium">最近的接口失败</h2>
      <p className="text-sm text-muted-foreground">修复原因后，返回原页面重试。上传任务中的失败文件可单独重试。</p>
      {data.failures.length ? <ul className="grid gap-3">{data.failures.map((item, index) => <li key={index} className="break-words border-b border-border pb-2 text-sm"><time className="text-muted-foreground">{date(item.at)}</time><p>{item.message}</p></li>)}</ul> : <p className="text-sm">暂无失败记录</p>}
      <div className="flex gap-4 text-sm text-primary"><Link href="/admin/photos">照片管理</Link><Link href="/admin/tracks">音乐管理</Link></div>
    </section>
  </div>;
}
