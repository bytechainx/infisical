import { useState } from "react";
import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { Card } from "@infisical/cipher/ui/card";
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Icon } from "@infisical/cipher/ui/icon";
import { DetailLayout, Stack } from "@infisical/cipher/ui/layout";
import { DataList } from "@infisical/cipher/ui/list";
import { Loader } from "@infisical/cipher/ui/loader";
import { PageHeader } from "@infisical/cipher/ui/page-header";
import { Pagination } from "@infisical/cipher/ui/pagination";
import { RowLink } from "@infisical/cipher/ui/row-link";
import { useParams } from "@tanstack/react-router";
import { format } from "date-fns";

import { PageTitle } from "@app/components/PageTitle";
import {
  ProjectPermissionHsmConnectorActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import { CaStatus } from "@app/hooks/api/ca/enums";
import { CertStatus } from "@app/hooks/api/certificates/enums";
import type {
  THsmConnector,
  THsmConnectorLinkedCertificate,
  THsmConnectorLinkedCertificateAuthority
} from "@app/hooks/api/hsmConnectors/types";

import { useProjectPermission } from "../../access/permissions";
import { failed, saved, toast } from "../../access/toast";
import { AccessRestricted, Muted, projectPermission, RESTRICTED } from "../../access/ui";
import { copyText } from "../../clipboard";
import { usePageSize } from "../../components/use-page-size";
import { useV4Adapter } from "../../data/adapters";
import { certificateHref, orgHref, useGo, v4Path } from "../../links";
import { TruncatedValue } from "../../networking/truncated-value";
import { useCertManagerProjectId } from "../components/certificate";
import { EditHsmConnectorSheet } from "../SettingsPage/hsm-connector-edit-sheet";
import { DeleteHsmConnectorDialog } from "../SettingsPage/hsm-connectors";

const routeId = v4Path("/organizations/$orgId/cert-manager/hsm-connectors/$connectorId");

const timestamp = (value: string) => format(new Date(value), "MMM d, yyyy 'at' h:mm a");

const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

const statusLabel = (status: string) => capitalize(status.replace(/-/g, " "));

const KeyLabel = ({ value }: { value: string | null }) =>
  value ? <span title={value}>{value}</span> : <Muted>-</Muted>;

const LinkedResources = ({ orgId, connectorId }: { orgId: string; connectorId: string }) => {
  const go = useGo();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize, showPagination] = usePageSize(
    "hsmConnectorLinkedResourcesTable",
    20
  );
  const { data, isPending } = useV4Adapter("hsmConnectors").useLinkedResources(connectorId, {
    offset: (page - 1) * pageSize,
    limit: pageSize
  });
  const certificates = data?.certificates ?? [];
  const authorities = data?.certificateAuthorities ?? [];
  const totalCount = data?.totalCount ?? 0;

  const caColumns: DataTableColumn<THsmConnectorLinkedCertificateAuthority>[] = [
    {
      id: "name",
      header: "名称",
      primary: true,
      grow: true,
      render: (ca) => (
        <RowLink link={go.link(orgHref(orgId, `/cert-manager/ca/${ca.id}`))}>{ca.name}</RowLink>
      )
    },
    { id: "type", header: "类型", width: 120, render: (ca) => capitalize(ca.type) },
    {
      id: "status",
      header: "状态",
      width: 180,
      render: (ca) => (
        <Badge tone={ca.status === CaStatus.ACTIVE ? "ok" : "outline"} dot>
          {statusLabel(ca.status)}
        </Badge>
      )
    },
    {
      id: "key-label",
      header: "HSM 密钥标签",
      mono: true,
      width: 240,
      render: (ca) => <KeyLabel value={ca.hsmKeyLabel} />
    }
  ];

  const certificateColumns: DataTableColumn<THsmConnectorLinkedCertificate>[] = [
    {
      id: "common-name",
      header: "通用名称",
      primary: true,
      grow: true,
      render: (cert) => (
        <RowLink
          link={go.link(`${certificateHref(orgId, cert.id)}?fromHsmConnector=${connectorId}`)}
        >
          {cert.commonName}
        </RowLink>
      )
    },
    {
      id: "status",
      header: "状态",
      width: 120,
      render: (cert) => (
        <Badge tone={cert.status === CertStatus.ACTIVE ? "ok" : "outline"} dot>
          {statusLabel(cert.status)}
        </Badge>
      )
    },
    {
      id: "key-label",
      header: "HSM 密钥标签",
      mono: true,
      width: 240,
      render: (cert) => <KeyLabel value={cert.hsmKeyLabel} />
    },
    {
      id: "expires",
      header: "到期",
      width: 140,
      render: (cert) => (cert.notAfter ? format(new Date(cert.notAfter), "MMM d, yyyy") : null)
    }
  ];

  if (isPending)
    return (
      <Card variant="framed" flush title="证书">
        <DataTable
          label="已关联证书"
          rows={certificates}
          columns={certificateColumns}
          getRowId={(cert) => cert.id}
          rowLabel={(cert) => cert.commonName}
          loading
          loadingRows={3}
        />
      </Card>
    );

  if (!authorities.length && !totalCount)
    return (
      <Card variant="framed" title="已关联资源">
        <EmptyState
          size="sm"
          icon="key"
          title="暂无关联资源"
          description="没有证书或证书颁发机构使用此连接器，您可以将其删除。"
        />
      </Card>
    );

  return (
    <>
      {authorities.length > 0 && (
        <Card variant="framed" flush title="证书颁发机构">
          <DataTable
            label="已关联的证书颁发机构"
            rows={authorities}
            columns={caColumns}
            getRowId={(ca) => ca.id}
            rowLabel={(ca) => ca.name}
          />
        </Card>
      )}
      {totalCount > 0 && (
        <Card variant="framed" flush title="证书">
          <DataTable
            label="已关联证书"
            rows={certificates}
            columns={certificateColumns}
            getRowId={(cert) => cert.id}
            rowLabel={(cert) => cert.commonName}
            pagination={
              showPagination(totalCount) ? (
                <Pagination
                  label="已关联的证书页面"
                  variant="compact"
                  page={page}
                  onPageChange={setPage}
                  total={totalCount}
                  pageSize={pageSize}
                  pageSizeOptions={[20, 50, 100]}
                  onPageSizeChange={(next) => {
                    setPageSize(next);
                    setPage(1);
                  }}
                />
              ) : undefined
            }
          />
        </Card>
      )}
    </>
  );
};

const ConnectorDetail = ({
  orgId,
  projectId,
  connector
}: {
  orgId: string;
  projectId: string;
  connector: THsmConnector;
}) => {
  const go = useGo();
  const settings = useV4Adapter("certManagerSettings");
  const { permission } = useProjectPermission(projectId);
  const { data: plan } = settings.useHsmPlan(orgId);
  const { data: gateways = [] } = settings.useHsmAllGateways({
    enabled: Boolean(connector.gatewayId)
  });
  const { data: pools = [] } = settings.useHsmGatewayPools({
    enabled: Boolean(connector.gatewayPoolId)
  });
  const test = settings.useTestHsmConnector();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const listHref = orgHref(orgId, "/cert-manager/settings?selectedTab=hsm-connectors");

  const blocked = (action: ProjectPermissionHsmConnectorActions) =>
    permission.can(action, ProjectPermissionSub.HsmConnectors) ? undefined : RESTRICTED;
  const editBlocked =
    blocked(ProjectPermissionHsmConnectorActions.Edit) ?? (plan ? undefined : "Loading your plan");
  const deleteBlocked = blocked(ProjectPermissionHsmConnectorActions.Delete);

  const reachedFrom = () => {
    if (connector.gatewayId)
      return gateways.find((entry) => entry.id === connector.gatewayId)?.name ?? "(deleted)";
    if (connector.gatewayPoolId)
      return pools.find((entry) => entry.id === connector.gatewayPoolId)?.name ?? "(deleted)";
    return "-";
  };

  const verify = async () => {
    const result = await test.mutateAsync({ connectorId: connector.id }).catch((error: unknown) => {
      failed(`Couldn't verify ${connector.name}`, error);
      return undefined;
    });
    if (!result) return;
    if (result.ok) {
      toast({
        tone: "ok",
        title: `HSM 连接器 ${connector.name} 已验证`,
        description: "网关已连接至 HSM，且插槽处于在线状态。"
      });
      return;
    }
    const firstFailed = result.members.find((member) => !member.ok);
    toast({
      tone: "bad",
      title: `无法验证 ${connector.name}`,
      description:
        firstFailed && !firstFailed.ok
          ? `${firstFailed.errorCode}: ${firstFailed.errorMessage}`
          : "针对 HSM 的验证失败。"
    });
  };

  return (
    <Stack gap={24}>
      <PageHeader
        breadcrumb={[{ label: "HSM 连接器", link: go.link(listHref) }]}
        title={connector.name}
        actions={
          <>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button layout="trigger" variant="outline" icon="more">
                  更多
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  onSelect={async () => {
                    if (await copyText(connector.id)) saved("Connector ID copied");
                  }}
                >
                  <Icon name="copy" />
                  复制连接器 ID
                </DropdownMenuItem>
                <DropdownMenuItem disabledReason={editBlocked} onSelect={() => setEditing(true)}>
                  <Icon name="pencil" />
                  编辑详情
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant="destructive"
                  disabledReason={deleteBlocked}
                  onSelect={() => setDeleting(true)}
                >
                  <Icon name="trash" />
                  删除连接器
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Button
              variant="primary"
              icon="check-c"
              loading={test.isPending}
              disabledReason={blocked(ProjectPermissionHsmConnectorActions.Test)}
              onClick={verify}
            >
              验证
            </Button>
          </>
        }
      />
      <DetailLayout
        asideLabel="HSM connector details"
        aside={
          <Card variant="framed" title="详情">
            <DataList
              variant="props"
              density="compact"
              items={[
                [
                  "Connector ID",
                  <TruncatedValue
                    key="id"
                    value={connector.id}
                    copyLabel="Copy connector ID to clipboard"
                  />
                ],
                ...(connector.description
                  ? ([["Description", connector.description]] as const)
                  : []),
                ["Reached from", reachedFrom()],
                ["Slot label", <code key="slot">{connector.slotLabel}</code>],
                [
                  "Key label prefix",
                  connector.keyNamePrefix ? (
                    <code key="prefix">{connector.keyNamePrefix}</code>
                  ) : (
                    <Muted key="prefix">-</Muted>
                  )
                ],
                ...(connector.createdAt
                  ? ([["Created", timestamp(connector.createdAt)]] as const)
                  : []),
                ...(connector.updatedAt
                  ? ([["Last updated", timestamp(connector.updatedAt)]] as const)
                  : [])
              ]}
            />
          </Card>
        }
      >
        <LinkedResources orgId={orgId} connectorId={connector.id} />
      </DetailLayout>
      {plan && (
        <EditHsmConnectorSheet
          connector={editing ? connector : undefined}
          plan={plan}
          onClose={() => setEditing(false)}
        />
      )}
      <DeleteHsmConnectorDialog
        connector={deleting ? connector : undefined}
        onClose={() => setDeleting(false)}
        onDeleted={() => go(listHref)}
      />
    </Stack>
  );
};

const Page = () => {
  const { orgId, connectorId } = useParams({ from: routeId });
  const { projectId, isPending: isResolving } = useCertManagerProjectId(orgId);
  const { permission, isPending: isCheckingAccess } = useProjectPermission(projectId ?? "");
  const { data: connector, isPending } = useV4Adapter("hsmConnectors").useHsmConnector(connectorId);
  if (isResolving || isCheckingAccess || isPending)
    return <Loader size="page" label="正在加载 HSM 连接器" />;
  if (
    !permission.can(ProjectPermissionHsmConnectorActions.Read, ProjectPermissionSub.HsmConnectors)
  )
    return (
      <AccessRestricted
        missing={[
          projectPermission(
            ProjectPermissionHsmConnectorActions.Read,
            ProjectPermissionSub.HsmConnectors
          )
        ]}
      />
    );
  if (!connector || !projectId)
    return (
      <EmptyState
        icon="key"
        title="未找到 HSM 连接器"
        description="它可能已被删除，或你没有访问权限。"
        actions={
          <Button variant="outline" asChild>
            <a href={orgHref(orgId, "/cert-manager/settings?selectedTab=hsm-connectors")}>
              返回 HSM 连接器
            </a>
          </Button>
        }
      />
    );
  return <ConnectorDetail orgId={orgId} projectId={projectId} connector={connector} />;
};

export const HsmConnectorDetailsByIDPage = () => (
  <>
    <PageTitle title="HSM 连接器" />
    <Page />
  </>
);
