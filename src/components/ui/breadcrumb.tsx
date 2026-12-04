import Link from "next/link";

export type BreadcrumbItem = {
  current?: boolean;
  href?: string;
  label: string;
};

export function Breadcrumb({
  items,
  label = "Breadcrumb",
}: {
  items: BreadcrumbItem[];
  label?: string;
}) {
  return (
    <nav aria-label={label}>
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
        {items.map((item, index) => {
          const current = item.current ?? index === items.length - 1;
          return <li className="inline-flex min-w-0 items-center gap-2" key={`${item.label}-${index}`}>
            {index > 0 && <span aria-hidden="true" className="text-muted-foreground/60">/</span>}
            {current || !item.href ? (
              <span aria-current={current ? "page" : undefined} className={current ? "font-semibold text-foreground" : "text-muted-foreground"}>{item.label}</span>
            ) : (
              <Link className="rounded-sm text-muted-foreground outline-none transition-colors hover:text-primary focus-visible:ring-2 focus-visible:ring-ring" href={item.href}>{item.label}</Link>
            )}
          </li>;
        })}
      </ol>
    </nav>
  );
}
