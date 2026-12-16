import { Alert } from "@infisical/cipher/ui/alert";
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
import { Stack } from "@infisical/cipher/ui/layout";

import {
  ProjectPermissionPkiSyncActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import {
  PkiApplicationResourceActions,
  PkiApplicationResourceSub
} from "@app/hooks/api/pkiApplications/types";
import type { TPkiSync } from "@app/hooks/api/pkiSyncs/types";
import { isRemovedFromSyncDestination } from "@app/pages/cert-manager/CertificatesPage/components/CertificatesTable.utils";

import { useProjectPermission } from "../../access/permissions";
import { ProviderLabel } from "../../components/provider-label";
import { useV4Adapter } from "../../data/adapters";
import { destinationNameOf } from "./pki-syncs/shared";

export const useCertificateHoldingSyncs = ({
  projectId,
  certificateId,
  applicationId,
  isEnabled
}: {
  projectId: string;
  certificateId?: string;
  applicationId?: string | null;
  isEnabled: boolean;
}) => {
  const { permission } = useProjectPermission(projectId);
  const { data: appPermission } = useV4Adapter("pkiApplications").useApplicationPermissions(
    applicationId ?? ""
  );
  const canReadSyncs =
    permission.can(ProjectPermissionPkiSyncActions.Read, ProjectPermissionSub.PkiSyncs) ||
    Boolean(
      applicationId &&
      appPermission?.permission?.can(
        PkiApplicationResourceActions.Read,
        PkiApplicationResourceSub.PkiSyncs
      )
    );
  const isQueryEnabled = isEnabled && Boolean(projectId) && Boolean(certificateId) && canReadSyncs;
  const { data: syncs = [], isPending } = useV4Adapter("pkiSyncs").useSyncsWithCertificate(
    projectId,
    certificateId ?? "",
    { enabled: isQueryEnabled },
    applicationId ?? undefined
  );
  return {
    holdingSyncs: syncs.filter((sync) => sync.hasCertificate),
    isLoadingHoldingSyncs: isQueryEnabled && isPending
  };
};

const columns: DataTableColumn<TPkiSync>[] = [
  {
    id: "name",
    header: "证书同步",
    primary: true,
    grow: true,
    minWidth: 120,
    wrap: true,
    text: (sync) => sync.name,
    render: (sync) => sync.name
  },
  {
    id: "destination",
    header: "目标",
    width: 130,
    wrap: true,
    text: (sync) => destinationNameOf(sync.destination),
    render: (sync) => <ProviderLabel kind="pki-sync" value={sync.destination} size="sm" />
  },
  {
    id: "removal",
    header: "移除",
    width: 100,
    text: (sync) => (isRemovedFromSyncDestination(sync) ? "On" : "Off"),
    render: (sync) => (isRemovedFromSyncDestination(sync) ? "On" : "Off")
  }
];

export const CertificateSyncImpact = ({ holdingSyncs }: { holdingSyncs: TPkiSync[] }) =>
  holdingSyncs.length ? (
    <Stack gap={12}>
      <Alert tone="warn" title="以下证书同步将受此更改影响">
        开启移除选项后，同步会将此证书从其目标位置删除。
      </Alert>
      <DataTable
        label="受影响的证书同步"
        rows={holdingSyncs}
        columns={columns}
        getRowId={(sync) => sync.id}
        rowLabel={(sync) => sync.name}
      />
    </Stack>
  ) : null;
