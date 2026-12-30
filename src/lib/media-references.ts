import { prisma } from "@/lib/prisma";

export async function mediaReferences(userId: string, src: string) {
  const [posts, projects, notes, tracks, photos, wallpapers, users, settings] = await Promise.all([
    prisma.post.findMany({ where: { authorId: userId, deletedAt: undefined, OR: [{ content: { contains: src } }, { coverImage: src }] }, select: { title: true, deletedAt: true }, take: 20 }),
    prisma.project.findMany({ where: { userId, deletedAt: undefined, OR: [{ details: { contains: src } }, { coverImage: src }] }, select: { title: true, deletedAt: true }, take: 20 }),
    prisma.note.findMany({ where: { userId, deletedAt: undefined, OR: [{ images: { contains: src } }, { content: { contains: src } }] }, select: { content: true, deletedAt: true }, take: 20 }),
    prisma.track.findMany({ where: { userId, OR: [{ src }, { cover: src }] }, select: { id: true, title: true }, take: 20 }),
    prisma.photo.findMany({ where: { userId, src }, select: { id: true, alt: true }, take: 20 }),
    prisma.wallpaper.findMany({ where: { userId, OR: [{ src }, { poster: src }] }, select: { id: true, name: true }, take: 20 }),
    prisma.user.findMany({ where: { id: userId, avatar: src }, select: { name: true } }),
    prisma.siteSetting.findFirst({ where: { OR: [{ avatar: src }, { aboutContent: { contains: src } }] }, select: { id: true } }),
  ]);
  return [
    ...posts.map(row => ({ kind: "posts", id: "", title: `${row.deletedAt ? "回收站 · " : ""}文章 / 杂谈 · ${row.title}` })),
    ...projects.map(row => ({ kind: "projects", id: "", title: `${row.deletedAt ? "回收站 · " : ""}项目 · ${row.title}` })),
    ...notes.map(row => ({ kind: "notes", id: "", title: `${row.deletedAt ? "回收站 · " : ""}说说 · ${row.content.slice(0, 30)}` })),
    ...tracks.map(row => ({ kind: "tracks", id: row.id, title: `歌曲 · ${row.title}` })),
    ...photos.map(row => ({ kind: "photos", id: row.id, title: `照片 · ${row.alt}` })),
    ...wallpapers.map(row => ({ kind: "wallpapers", id: row.id, title: `壁纸 · ${row.name}` })),
    ...users.map(row => ({ kind: "profile", id: "", title: `头像 · ${row.name}` })),
    ...(settings ? [{ kind: "settings", id: "", title: "站点设置 / 关于页" }] : []),
  ];
}
