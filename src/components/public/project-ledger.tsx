import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Code2 } from "lucide-react";
import { isProjectCoverSource } from "@/lib/project-cover";
import styles from "./project-ledger.module.css";

export type LedgerProject = {
  id: string;
  title: string;
  description: string;
  tags: string[];
  coverImage: string | null;
  link: string | null;
  repo: string | null;
  detailHref?: string;
};

export function ProjectLedger({ projects }: { projects: LedgerProject[] }) {
  return (
    <ul className={styles.grid}>
      {projects.map((project, index) => {
        const featured = index === 0;
        const href = project.link || project.repo;
        return (
          <li key={project.id} className={featured ? styles.feature : styles.row}>
            {featured && (
              <svg aria-hidden="true" focusable="false" viewBox="0 0 240 150" className={styles.particles}>
                {[78, 104, 133].map((radius, ring) => (
                  <g key={radius} transform="translate(195 158)">
                    <circle r={radius} fill="none" stroke="currentColor" strokeWidth=".75" opacity=".22" />
                    <g className={styles.stream}>
                      {Array.from({ length: 32 }, (_, i) => {
                        const angle = i * Math.PI / 16 + ring * .22;
                        const distance = radius + 2 * Math.sin(i * 3);
                        return <circle key={i} cx={(Math.cos(angle) * distance).toFixed(2)}
                          cy={(Math.sin(angle) * distance).toFixed(2)} r={i % 5 === 0 ? 2.3 : 1.15}
                          fill="currentColor" opacity={i % 5 === 0 ? .95 : .5} />;
                      })}
                    </g>
                  </g>
                ))}
              </svg>
            )}
            {isProjectCoverSource(project.coverImage) && <div className={styles.cover}>
              <Image src={project.coverImage} alt="" fill sizes="(min-width: 768px) 460px, 90vw" className="object-cover" />
            </div>}
            <div className={styles.copy}>
              <h3>{project.detailHref ? <Link href={project.detailHref}>{project.title}</Link>
                : href ? <a href={href} target="_blank" rel="noopener noreferrer">{project.title}</a> : project.title}</h3>
              {project.description && <p className={styles.description}>{project.description}</p>}
              {project.tags.length > 0 && <p className={styles.tags}>{project.tags.join(" · ")}</p>}
              {(project.detailHref || project.link || project.repo) && <div className={styles.links}>
                {project.detailHref && <Link href={project.detailHref}>查看项目详情 <ArrowUpRight size={15} aria-hidden /></Link>}
                {project.link && <a href={project.link} target="_blank" rel="noopener noreferrer">访问项目 <ArrowUpRight size={15} /></a>}
                {project.repo && <a href={project.repo} target="_blank" rel="noopener noreferrer"><Code2 size={15} /> 源代码</a>}
              </div>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
