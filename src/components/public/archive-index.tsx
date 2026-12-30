"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { ArrowUpRight, Search, X } from "lucide-react";
import styles from "./archive-index.module.css";

export interface ArchiveGroup {
  year: string;
  items: { slug: string; title: string; date: string }[];
}

export function ArchiveIndex({ groups, basePath = "/blog" }: { groups: ArchiveGroup[]; basePath?: string }) {
  const [query, setQuery] = useState("");
  const [selectedYear, setSelectedYear] = useState("");
  const searchInput = useRef<HTMLInputElement>(null);
  const needle = query.trim().toLocaleLowerCase();
  const matches = groups
    .filter(group => !selectedYear || group.year === selectedYear)
    .map(group => ({
      ...group,
      items: group.year.includes(needle)
        ? group.items
        : group.items.filter(item => item.title.toLocaleLowerCase().includes(needle)),
    }))
    .filter(group => group.items.length > 0);
  const matchCount = matches.reduce((count, group) => count + group.items.length, 0);
  const filtered = Boolean(needle || selectedYear);

  return (
    <div className={styles.index}>
      <div className={styles.toolbar}>
        <div className={styles.search}>
          <Search size={17} aria-hidden />
          <input ref={searchInput} type="text" inputMode="search" aria-label="搜索文章标题或年份"
            placeholder="搜索文章标题或年份" value={query} onChange={event => setQuery(event.target.value)} />
          {query && (
            <button type="button" aria-label="清空搜索" onClick={() => { setQuery(""); searchInput.current?.focus(); }}>
              <X size={16} aria-hidden />
            </button>
          )}
        </div>
        <select aria-label="筛选年份" value={selectedYear} onChange={event => setSelectedYear(event.target.value)}>
          <option value="">全部年份</option>
          {groups.map(group => <option key={group.year} value={group.year}>{group.year} 年</option>)}
        </select>
      </div>
      <p role="status" className={styles.status}>{filtered ? `找到 ${matchCount} 篇文章` : ""}</p>
      {matches.length === 0 && (
        <div className={styles.empty}>
          <p>没有找到匹配的文章</p>
          <button type="button" onClick={() => { setQuery(""); setSelectedYear(""); searchInput.current?.focus(); }}>清除筛选</button>
        </div>
      )}
      {matches.map(group => (
        <section key={group.year} aria-labelledby={`archive-${group.year}`} className={styles.yearGroup}>
          <div className={styles.yearLabel}>
            <h2 id={`archive-${group.year}`} className="font-display">{group.year}</h2>
            <span>{group.items.length} 篇</span>
          </div>
          <ul className={styles.items}>
            {group.items.map(item => (
              <li key={item.slug}>
                <Link href={basePath + "/" + item.slug} className={styles.row}>
                  <span className={styles.title}>{item.title}</span>
                  <time dateTime={`${group.year}-${item.date.replace(".", "-")}`} className={styles.date}>{item.date}</time>
                  <ArrowUpRight size={16} aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
