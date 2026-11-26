import { ExternalLink } from "lucide-react";
import type { CkanDataset } from "../types";

interface Props {
  datasets: CkanDataset[];
}

export function DatasetsCatalog({ datasets }: Props) {
  return (
    <section aria-label="data.gov.ma open data catalog" className="surface-card p-5">
      <div className="mb-4">
        <h2 className="text-base font-semibold" style={{ color: "var(--text-primary)" }}>
          data.gov.ma Open Data Catalog
        </h2>
        <p className="mt-0.5 text-xs" style={{ color: "var(--text-muted)" }}>
          Public datasets indexed from Morocco&apos;s official CKAN portal
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b uppercase tracking-wider" style={{ borderColor: "var(--border-subtle)", color: "var(--text-muted)" }}>
              <th className="py-2.5 pr-4">Dataset</th>
              <th className="py-2.5 pr-4">Organization</th>
              <th className="py-2.5 pr-4">Formats</th>
              <th className="py-2.5 pr-4">Updated</th>
              <th className="py-2.5">Source</th>
            </tr>
          </thead>
          <tbody className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
            {datasets.slice(0, 10).map((ds) => (
              <tr key={ds.dataset_id}>
                <td className="py-3 pr-4 font-medium" style={{ color: "var(--text-primary)" }}>{ds.title}</td>
                <td className="py-3 pr-4" style={{ color: "var(--text-secondary)" }}>{ds.organization}</td>
                <td className="py-3 pr-4 font-mono" style={{ color: "var(--text-muted)" }}>{ds.formats}</td>
                <td className="tabular-nums py-3 pr-4" style={{ color: "var(--text-muted)" }}>{ds.last_modified}</td>
                <td className="py-3">
                  <a
                    href={ds.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium hover:underline"
                    style={{ color: "var(--accent-secondary-text)" }}
                  >
                    Open <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
