"use client";

import { useRef } from "react";
import { createRequestKey } from "@/lib/request-key";

export function useSaveHeaders() {
  const attempt = useRef<{ body: string; key: string }>();
  return (values: unknown) => {
    const body = JSON.stringify(values);
    if (attempt.current?.body !== body) attempt.current = { body, key: createRequestKey() };
    return { "Content-Type": "application/json", "Idempotency-Key": attempt.current.key };
  };
}
