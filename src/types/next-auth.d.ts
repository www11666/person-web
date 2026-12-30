import type { DefaultSession } from "next-auth";

/** 扩展 NextAuth 的 Session / User 类型 */
declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      username: string;
      role: string;
    } & DefaultSession["user"];
  }

  interface User {
    credentialVersion?: string;
    username: string;
    role: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    credentialVersion?: string;
    id?: string;
    username?: string;
    role?: string;
  }
}
