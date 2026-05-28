import { cn } from "@/lib/utils";

export function DataTable({
  headers,
  children,
  className,
}: {
  headers: string[];
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("overflow-x-auto", className)}>
      <table className="min-w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-default text-left text-muted">
            {headers.map((header) => (
              <th key={header} className="px-3 py-2 font-semibold">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export function DataRow({
  children,
  className,
  ...props
}: React.HTMLAttributes<HTMLTableRowElement>) {
  return (
    <tr className={cn("border-b border-default last:border-b-0", className)} {...props}>
      {children}
    </tr>
  );
}

export function DataCell({ className, children }: { className?: string; children: React.ReactNode }) {
  return <td className={cn("px-3 py-2 align-top", className)}>{children}</td>;
}
