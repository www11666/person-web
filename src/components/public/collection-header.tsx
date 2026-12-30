import Link from "next/link";
import { getServerSession } from "next-auth";
import { ArrowUpRight } from "lucide-react";
import { authOptions } from "@/lib/auth";
import styles from "./collection.module.css";

const sections = {
  archive: ["归档", "写文章", "/admin/posts/new"],
  essay: ["杂谈", "写杂谈", "/admin/essays/new"],
  project: ["项目", "添加项目", "/admin/projects/new"],
  music: ["曲水", "添加曲目", "/admin/tracks/new"],
  friend: ["友链", "添加友链", "/admin/friends/new"],
  tag: ["标签", "管理标签", "/admin/tags"],
  about: ["关于", "编辑资料", "/admin/profile"],
} as const;

export async function CollectionHeader({ section, ownerId, description }: {
  section: keyof typeof sections;
  ownerId: string;
  description: string;
}) {
  const [title, action, href] = sections[section];
  const session = await getServerSession(authOptions);
  return (
    <header className={styles.header}>
      <h1>{title}</h1>
      <p>{description}</p>
      {session?.user?.id === ownerId && (
        <Link href={href} className={styles.action}>{action}<ArrowUpRight size={15} /></Link>
      )}
    </header>
  );
}
