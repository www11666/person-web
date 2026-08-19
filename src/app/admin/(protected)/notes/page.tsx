import Link from "next/link";
import { Plus } from "lucide-react";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { parseStringArray, formatDate } from "@/lib/utils";
import { NoteActions } from "@/components/admin/note-actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const metadata = { title: "说说管理" };

export default async function AdminNotesPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  const userScope =
    session.user.role === "ADMIN" ? {} : { userId: session.user.id };

  const notes = await prisma.note.findMany({
    where: { ...userScope },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">说说管理</h1>
        <Link href="/admin/notes/new">
          <Button>
            <Plus className="h-4 w-4" />
            发布说说
          </Button>
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>说说列表（共 {notes.length} 条）</CardTitle>
        </CardHeader>
        <CardContent>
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
              {notes.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-12 text-center text-muted-foreground">
                    还没有说说
                  </TableCell>
                </TableRow>
              ) : (
                notes.map((note) => (
                  <TableRow key={note.id}>
                    <TableCell className="max-w-[300px]">
                      <span className="line-clamp-2">{note.content}</span>
                    </TableCell>
                    <TableCell>{note.mood ?? "—"}</TableCell>
                    <TableCell>{parseStringArray(note.images).length}</TableCell>
                    <TableCell>{note.likes}</TableCell>
                    <TableCell className="text-muted-foreground">{formatDate(note.createdAt)}</TableCell>
                    <TableCell>
                      <NoteActions id={note.id} />
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
