import type { ReactNode } from "react";
import { Card } from "@infisical/cipher/ui/card";
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Meta } from "@infisical/cipher/ui/text";

import { PkiSync } from "@app/hooks/api/pkiSyncs/enums";
import type { TPkiSync, TWindowsIisBinding } from "@app/hooks/api/pkiSyncs/types";

const bindingId = (binding: TWindowsIisBinding) =>
  `${binding.siteName}|${binding.ipAddress}|${binding.port}|${binding.hostname ?? ""}`;

const columns: DataTableColumn<TWindowsIisBinding>[] = [
  {
    id: "site",
    header: "站点",
    primary: true,
    grow: true,
    minWidth: 160,
    wrap: 2,
    text: (binding) => binding.siteName
  },
  {
    id: "ipAddress",
    header: "IP 地址",
    width: 136,
    mono: true,
    text: (binding) => binding.ipAddress
  },
  {
    id: "port",
    header: "端口",
    width: 80,
    mono: true,
    text: (binding) => String(binding.port)
  },
  {
    id: "hostname",
    header: "主机名",
    grow: true,
    minWidth: 160,
    wrap: 2,
    text: (binding) => binding.hostname || "Any hostname",
    render: (binding) => binding.hostname || <Meta>任意主机名</Meta>
  },
  {
    id: "sni",
    header: "SNI",
    width: 64,
    text: (binding) => (binding.sni ? "On" : "Off")
  }
];

export function PkiSyncIisBindingsCard({
  pkiSync,
  action
}: {
  pkiSync: TPkiSync;
  action?: ReactNode;
}) {
  if (pkiSync.destination !== PkiSync.WindowsCertificateStore) return null;
  const bindings = pkiSync.syncOptions.iisBindings ?? [];

  return (
    <Card
      variant="framed"
      title="IIS 绑定"
      hint="The HTTPS bindings this sync serves its certificate on."
      action={action}
    >
      <DataTable
        label="IIS 绑定"
        rows={bindings}
        columns={columns}
        getRowId={bindingId}
        rowLabel={(binding) => `${binding.siteName} ${binding.ipAddress}:${binding.port}`}
        empty={
          <EmptyState
            size="sm"
            media="bare"
            icon="server"
            title="无 IIS 绑定"
            description="Infisical 会将证书导入存储区，而不会更改 IIS 绑定。"
          />
        }
      />
    </Card>
  );
}
