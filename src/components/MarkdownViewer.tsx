import React from "react";
import Markdown from "react-markdown";
import { cn } from "../lib/utils";

export function MarkdownViewer({ content, className }: { content: string, className?: string }) {
  return (
    <div className={cn(
      "prose prose-sm md:prose-base max-w-none prose-a:no-underline hover:prose-a:underline prose-code:px-1.5 prose-code:py-0.5",
      className
    )}>
      <Markdown>{content}</Markdown>
    </div>
  );
}
