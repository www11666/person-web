"use client";

import type { PointerEvent, ReactNode } from "react";
import { AuthAtmosphere } from "./auth-atmosphere";
import styles from "./auth-tech.module.css";

function followMouse(event: PointerEvent<HTMLElement>) {
  const card = event.currentTarget;
  if (event.pointerType !== "mouse" || card.matches(":focus-within")) return;
  const bounds = card.getBoundingClientRect();
  const x = (event.clientX - bounds.left) / bounds.width * 2 - 1;
  const y = (event.clientY - bounds.top) / bounds.height * 2 - 1;
  const angle = Math.min(1, Math.hypot(x, y)) * 1.5;
  card.style.setProperty("--pointer-tilt", angle > .01 ? `${-y} ${x} 0 ${angle}deg` : "none");
}

export function AuthShell({ title, form }: { title: string; form: ReactNode }) {
  return (
    <main className={styles.page}>
      <section className={styles.sheet} aria-labelledby="auth-heading"
        onPointerMove={followMouse}
        onPointerLeave={event => event.currentTarget.style.removeProperty("--pointer-tilt")}
        onFocusCapture={event => event.currentTarget.style.removeProperty("--pointer-tilt")}>
        <header className={styles.heading}>
          <h1 id="auth-heading" className={styles.title}>{title}</h1>
        </header>
        <div className={styles.form}>{form}</div>
      </section>
      <AuthAtmosphere />
    </main>
  );
}
