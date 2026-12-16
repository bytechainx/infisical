import { Card } from "@infisical/cipher/ui/card";
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { RowLink } from "@infisical/cipher/ui/row-link";

import { ProviderLabel } from "../../components/provider-label";
import {
  type ConnectedResource,
  useGatewayResourceRows
} from "../../networking/connected-resources";

export const ConnectedResourcesCard = ({ gatewayId }: { gatewayId: string }) => {
  const { rows, isPending } = useGatewayResourceRows(gatewayId);

  const columns: DataTableColumn<ConnectedResource>[] = [
    {
      id: "name",
      header: "名称",
      primary: true,
      grow: true,
      render: (row) => <RowLink link={row.link}>{row.name}</RowLink>
    },
    {
      id: "type",
      header: "类型",
      render: (row) => <ProviderLabel provider={{ name: row.type, image: row.image }} />
    },
    { id: "location", header: "位置", render: (row) => row.location }
  ];

  return (
    <Card variant="framed" title="已连接的资源" flush>
      <DataTable
        label="已连接的资源"
        rows={rows}
        columns={columns}
        loading={isPending}
        getRowId={(row) => row.id}
        rowLabel={(row) => row.name}
        empty={<EmptyState size="sm" media="bare" icon="link" title="暂无已连接的资源" />}
      />
    </Card>
  );
};
