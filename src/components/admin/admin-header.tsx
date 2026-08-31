"use client";

import { Menu, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface AdminHeaderProps {
  userName: string;
  onOpenSidebar: () => void;
}

export function AdminHeader({ userName, onOpenSidebar }: AdminHeaderProps) {
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-background/85 px-4 backdrop-blur sm:px-6 lg:bg-muted/30">
      <Button
        variant="ghost"
        size="icon"
        className="lg:hidden"
        aria-label="打开菜单"
        onClick={onOpenSidebar}
      >
        <Menu className="h-5 w-5" />
      </Button>

      <div className="hidden text-sm text-muted-foreground lg:block">
        欢迎回来，祝你写作愉快
      </div>

      <div className="flex items-center gap-2 rounded-full border border-border bg-card py-1 pl-1 pr-3 transition-shadow hover:shadow-sm">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-primary">
          <UserRound className="h-4 w-4" />
        </span>
        <span className="text-sm font-medium">{userName}</span>
      </div>
    </header>
  );
}
