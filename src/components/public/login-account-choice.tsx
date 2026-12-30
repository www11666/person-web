"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { LoginForm } from "@/components/admin/login-form";
import { loginDestination } from "@/lib/login-destination";
import styles from "./auth-tech.module.css";

export function LoginAccountChoice({ username, callbackUrl }: { username: string; callbackUrl: string | null }) {
  const [expanded, setExpanded] = useState(false);
  const [destination, setDestination] = useState("/");

  useEffect(() => {
    setDestination(loginDestination(callbackUrl, window.location.origin, "/"));
  }, [callbackUrl]);

  return (
    <>
      <dl className={styles.currentAccount}>
        <dt>当前账号</dt>
        <dd>{username}</dd>
      </dl>
      <div className={styles.accountActions}>
        <Link href={destination} prefetch={false} className="auth-btn">继续使用</Link>
        <button
          type="button"
          className={styles.switchAccount}
          aria-expanded={expanded}
          aria-controls="switch-account-form"
          onClick={() => setExpanded(value => !value)}
        >
          {expanded ? "收起登录表单" : "重新登录"}
        </button>
      </div>
      <div id="switch-account-form" hidden={!expanded} className={styles.accountForm}>
        {expanded && <LoginForm focusUsername />}
      </div>
    </>
  );
}
