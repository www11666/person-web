import Link from "next/link";
import { Plus, ImageIcon } from "lucide-react";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/utils";
import { PhotoActions } from "@/components/admin/photo-actions";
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

export const metadata = { title: "照片管理" };

export default async function AdminPhotosPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  const userScope =
    session.user.role === "ADMIN" ? {} : { userId: session.user.id };

  const photos = await prisma.photo.findMany({
    where: { ...userScope },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">照片管理</h1>
        <Link href="/admin/photos/new">
          <Button>
            <Plus className="h-4 w-4" />
            添加照片
          </Button>
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>照片列表（共 {photos.length} 张）</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>预览</TableHead>
                <TableHead>描述</TableHead>
                <TableHead>月份</TableHead>
                <TableHead>排序</TableHead>
                <TableHead>日期</TableHead>
                <TableHead className="text-right">操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {photos.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-12 text-center text-muted-foreground">
                    <ImageIcon className="mx-auto mb-2 h-8 w-8 opacity-30" />
                    还没有照片，点击「添加照片」开始导入
                  </TableCell>
                </TableRow>
              ) : (
                photos.map((photo) => (
                  <TableRow key={photo.id}>
                    <TableCell>
                      <div className="relative h-12 w-12 overflow-hidden rounded-md border border-border bg-muted">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={photo.src}
                          alt={photo.alt}
                          className="h-full w-full object-cover"
                        />
                      </div>
                    </TableCell>
                    <TableCell className="font-medium">{photo.alt}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {photo.month ?? "—"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{photo.sortOrder}</TableCell>
                    <TableCell className="text-muted-foreground">{formatDate(photo.createdAt)}</TableCell>
                    <TableCell>
                      <PhotoActions id={photo.id} alt={photo.alt} />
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
