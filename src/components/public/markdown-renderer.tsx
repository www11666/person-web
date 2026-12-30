import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeSlug from "rehype-slug";
import rehypeHighlight from "rehype-highlight";
import rehypeSanitize from "rehype-sanitize";
import { sanitizeSchema } from "@/lib/markdown";
import { cn } from "@/lib/utils";

export function MarkdownRenderer({
  content,
  className,
  headingIdPrefix,
}: {
  content: string;
  className?: string;
  headingIdPrefix?: string;
}) {
  return (
    <div className={cn("prose-custom", className)}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        remarkRehypeOptions={headingIdPrefix ? { clobberPrefix: headingIdPrefix } : undefined}
        rehypePlugins={[
          [rehypeSlug, { prefix: headingIdPrefix ?? "" }],
          [rehypeHighlight, { detect: false }],
          [rehypeSanitize, sanitizeSchema],
        ]}
        components={{
          a: ({ href, children, ...props }) => {
            const isExternal = href?.startsWith("http");
            return (
              <a
                href={href}
                target={isExternal ? "_blank" : undefined}
                rel={isExternal ? "noopener noreferrer" : undefined}
                {...props}
              >
                {children}
              </a>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
