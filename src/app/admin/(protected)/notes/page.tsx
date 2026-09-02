import Link from "next/link";
import { CalendarDays, Heart, Image as ImageIcon, Plus, StickyNote } from "lucide-react";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { parseStringArray, formatDate } from "@/lib/utils";
import { NoteActions } from "@/components/admin/note-actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CountUp } from "@/components/public/count-up";
import { HudPageHeader } from "@/components/admin/hud-page-header";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const metadata = { title: "说说管理" };

/** 心情方章配色：明快 / 温暖两族点亮，其余归静默舱灰（避免满屏色块） */
const MOOD_OK = ["开心", "快乐", "高兴", "兴奋", "得意", "满足", "惊喜", "幸福"];
const MOOD_WARM = ["温暖", "感动", "治愈", "安心", "期待", "想念"];

function moodFlagClass(mood: string) {
  if (MOOD_OK.some((keyword) => mood.includes(keyword))) return "flag flag-ok";
  if (MOOD_WARM.some((keyword) => mood.includes(keyword))) return "flag flag-warn";
  return "flag flag-muted";
}

export default async function AdminNotesPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  const userScope =
    session.user.role === "ADMIN" ? {} : { userId: session.user.id };

  const notes = await prisma.note.findMany({
    where: { ...userScope },
    orderBy: { createdAt: "desc" },
  });

  // 阵列读数全部由已取列表派生，不追加查询
  const since = Date.now() - 30 * 24 * 60 * 60 * 1000;
  const stats = [
    { label: "条目总数", value: notes.length, icon: StickyNote },
    { label: "收到点赞", value: notes.reduce((sum, note) => sum + note.likes, 0), icon: Heart },
    {
      label: "近 30 天",
      value: notes.filter((note) => new Date(note.createdAt).getTime() >= since).length,
      icon: CalendarDays,
    },
    {
      label: "带图说说",
      value: notes.filter((note) => parseStringArray(note.images).length > 0).length,
      icon: ImageIcon,
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <HudPageHeader
        code="03"
        title="说说管理"
        sub="碎碎念的发布与维护"
        actions={
          <Link href="/admin/notes/new">
            <Button className="press">
              <Plus className="h-4 w-4" aria-hidden="true" />
              发布说说
            </Button>
          </Link>
        }
      />

      {/* —— 阵列读数 —— */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {stats.map((stat, index) => (
          <Card
            key={stat.label}
            className="hud-panel ink-rise relative"
            style={{ "--rise-i": index } as React.CSSProperties}
          >
            <CardContent className="flex flex-col gap-3 p-5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] tracking-[0.22em] text-muted-foreground">
                  {stat.label}
                </span>
                <stat.icon className="h-3.5 w-3.5 text-primary/50" aria-hidden="true" />
              </div>
              <p className="text-[26px] font-semibold leading-none tracking-tight">
                <CountUp value={String(stat.value)} delay={index * 60} />
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* —— 说说列表 —— */}
      <Card className="hud-panel relative">
        <div className="hud-scan-clip" aria-hidden="true">
          <span className="hud-scan" />
        </div>
        <div className="flex items-baseline gap-2.5 border-b border-border px-5 py-4">
          <span className="font-mono text-[10px] tracking-[0.25em] text-primary/70">01</span>
          <h2 className="font-display text-base font-semibold">说说列表</h2>
          <span className="text-xs text-muted-foreground">
            共 <CountUp value={String(notes.length)} className="font-mono tabular" /> 条
          </span>
          <span className="ml-auto hidden font-mono text-[10px] tracking-widest text-muted-foreground/50 sm:block">
            按创建时间倒序
          </span>
        </div>
        {notes.length === 0 ? (
          <CardContent className="flex flex-col items-center gap-3 py-16">
            <StickyNote className="h-6 w-6 text-muted-foreground/30" aria-hidden="true" />
            <p className="text-sm text-muted-foreground">还没有说说，碎碎念从这里开始</p>
            <Link
              href="/admin/notes/new"
              className="underline-accent text-sm text-primary transition-colors hover:text-primary/80"
            >
              发布第一条说说
            </Link>
          </CardContent>
        ) : (
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>内容</TableHead>
                  <TableHead>心情</TableHead>
                  <TableHead>图片</TableHead>
                  <TableHead>点赞</TableHead>
                  <TableHead>日期</TableHead>
                  <TableHead className="text-right">操作</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {notes.map((note, index) => {
                  const imageCount = parseStringArray(note.images).length;
                  return (
                    <TableRow
                      key={note.id}
                      className="console-row ink-rise"
                      style={{ "--rise-i": index } as React.CSSProperties}
                    >
                      <TableCell className="max-w-[340px]">
                        <span className="line-clamp-2 leading-relaxed text-foreground/90">
                          {note.content}
                        </span>
                      </TableCell>
                      <TableCell>
                        {note.mood ? (
                          <span
                            className={`console-stamp ${moodFlagClass(note.mood)}`}
                            style={{ "--rise-i": index } as React.CSSProperties}
                          >
                            <span className="flag-dot" aria-hidden="true" />
                            {note.mood}
                          </span>
                        ) : (
                          <span className="text-muted-foreground/45">—</span>
                        )}
                      </TableCell>
                      <TableCell className="font-mono text-xs tabular">
                        {imageCount > 0 ? (
                          <span className="inline-flex items-center gap-1.5 text-foreground/80">
                            <ImageIcon className="h-3.5 w-3.5 text-primary/60" aria-hidden="true" />
                            {imageCount}
                          </span>
                        ) : (
                          <span className="text-muted-foreground/45">0</span>
                        )}
                      </TableCell>
                      <TableCell className="font-mono text-xs tabular">
                        <span className={note.likes > 0 ? "text-foreground/85" : "text-muted-foreground/45"}>
                          {note.likes}
                        </span>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">
                        {formatDate(note.createdAt)}
                      </TableCell>
                      <TableCell>
                        <NoteActions id={note.id} />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        )}
      </Card>
    </div>
  );
}
