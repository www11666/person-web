/** 栏目页统一头部：标题 + 描述，下排检线。 */
export function PageHeader({
  title,
  description,
}: {
  title: React.ReactNode;
  description?: string;
}) {
  return (
    <header className="flex flex-col gap-2 border-b border-border pb-6 pt-2 animate-fade-up">
      <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">{title}</h1>
      {description && <p className="max-w-2xl text-muted-foreground">{description}</p>}
    </header>
  );
}