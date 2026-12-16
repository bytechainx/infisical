import { useState } from "react";
import { Alert } from "@infisical/cipher/ui/alert";
import { Button } from "@infisical/cipher/ui/button";
import { Card } from "@infisical/cipher/ui/card";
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
import { StatusText } from "@infisical/cipher/ui/text";
import { Tooltip } from "@infisical/cipher/ui/tooltip";
import { useParams } from "@tanstack/react-router";
import { format } from "date-fns";
import { BanIcon, HeartPulseIcon } from "lucide-react";

import { PageTitle } from "@app/components/PageTitle";
import {
  OrgGatewayPermissionActions,
  OrgPermissionSubjects
} from "@app/context/OrgPermissionContext/types";
import type { TGatewayV2WithAuthMethod } from "@app/hooks/api/gateways-v2/types";
import { getGatewayTransportHealth, getLastSeenHeartbeat } from "@app/hooks/api/gateways-v2/utils";

import { Dash } from "../../access/org/detail-parts";
import { useOrgId, useOrgPermission } from "../../access/permissions";
import { saved, toast } from "../../access/toast";
import { AccessRestricted, Muted, orgPermission, RESTRICTED } from "../../access/ui";
import { copyText } from "../../clipboard";
import { useV4Adapter } from "../../data/adapters";
import { orgHref, useGo, v4Path } from "../../links";
import {
  NetworkingAuthMethodForm,
  toNetworkingAuthMethodInput
} from "../../networking/auth-method-form";
import { GatewayCliVersion } from "../../networking/cli-version";
import { ConfirmDialog } from "../../networking/confirm-dialog";
import { GatewayHealth, isGatewayRegistered } from "../../networking/health";
import { NameDialog } from "../../networking/name-dialog";
import { TruncatedValue } from "../../networking/truncated-value";
import { useOrgPageScope } from "../../shell/page-scope";
import { GatewayDeployCard } from "./deploy";
import { ConnectedResourcesCard } from "./resources";

const backHref = (orgId: string) => orgHref(orgId, "/networking?selectedTab=gateways");

const dateTime = (value: string) => format(new Date(value), "PPpp");

const Connection = ({ gateway }: { gateway: TGatewayV2WithAuthMethod }) => {
  const transports = getGatewayTransportHealth(gateway);
  if (!transports.length) return <Muted>未配置</Muted>;
  return (
    <Stack gap={4}>
      {transports.map((transport) => (
        <Stack key={transport.transport} gap={4}>
          <StatusText
            reason={
              transport.probedAt ? `Last seen ${dateTime(transport.probedAt)}` : "Never reached"
            }
            tone={transport.isHealthy ? "ok" : "bad"}
            icon={transport.isHealthy ? "check-c" : "x"}
          >
            {transport.label}
          </StatusText>
          {transport.transport === "direct" && gateway.directAddress && (
            <TruncatedValue value={gateway.directAddress} />
          )}
        </Stack>
      ))}
    </Stack>
  );
};

const AuthenticationCard = ({
  gateway,
  canEdit
}: {
  gateway: TGatewayV2WithAuthMethod;
  canEdit: boolean;
}) => {
  const orgId = useOrgId();
  const updateGateway = useV4Adapter("networking").useUpdateGateway();
  const { authMethod } = gateway;
  return (
    <Card variant="framed" title="认证">
      {authMethod.method === "identity" ? (
        <Alert tone="warn" title="已通过机器身份认证（旧版）">
          <p>此网关仍在使用机器身份。建议创建新网关。</p>
          <a href={backHref(orgId)}>创建新网关</a>
        </Alert>
      ) : (
        <NetworkingAuthMethodForm
          currentMethod={authMethod}
          disabledReason={canEdit ? undefined : RESTRICTED}
          isPending={updateGateway.isPending}
          availableMethods={["token", "aws", "gcp", "kubernetes"]}
          currentGatewayId={gateway.id}
          onUpdate={async (form) => {
            try {
              await updateGateway.mutateAsync({
                gatewayId: gateway.id,
                authMethod: toNetworkingAuthMethodInput(form)
              });
              saved("Auth method updated");
              return true;
            } catch {
              return false;
            }
          }}
        />
      )}
    </Card>
  );
};

const GatewayDetailsByIDPageContent = () => {
  const scope = useOrgPageScope();
  const { gatewayId } = useParams({
    from: v4Path("/organizations/$orgId/networking/gateways/$gatewayId")
  });
  const orgId = useOrgId();
  const go = useGo();
  const networking = useV4Adapter("networking");
  const { permission, isPending: permissionPending } = useOrgPermission();
  const canList = permission.can(
    OrgGatewayPermissionActions.ListGateways,
    OrgPermissionSubjects.Gateway
  );
  const { data: gateway, isPending } = networking.useGateway(gatewayId);
  const updateGateway = networking.useUpdateGateway();
  const deleteGateway = networking.useDeleteGateway();
  const revokeGateway = networking.useRevokeGateway();
  const heartbeat = networking.useTriggerGatewayHeartbeat();
  const [dialog, setDialog] = useState<"rename" | "revoke" | "delete">();

  if (permissionPending || (canList && isPending))
    return <Loader size="page" label="正在加载网关" />;
  if (!canList)
    return (
      <AccessRestricted
        missing={[
          orgPermission(OrgGatewayPermissionActions.ListGateways, OrgPermissionSubjects.Gateway)
        ]}
      />
    );
  if (!gateway)
    return (
      <EmptyState
        icon="server"
        title="未找到网关"
        actions={
          <Button variant="outline" asChild>
            <a href={backHref(orgId)}>返回网关</a>
          </Button>
        }
      />
    );

  const can = (action: OrgGatewayPermissionActions) =>
    permission.can(action, OrgPermissionSubjects.Gateway);
  const canEdit = can(OrgGatewayPermissionActions.EditGateways);
  const canDelete = can(OrgGatewayPermissionActions.DeleteGateways);
  const canRevoke = can(OrgGatewayPermissionActions.RevokeGatewayAccess);
  const lastSeen = getLastSeenHeartbeat(gateway);

  const onHeartbeat = async () => {
    try {
      await heartbeat.mutateAsync(gateway.id);
      toast({ tone: "ok", title: "健康检查成功，网关状态正常" });
    } catch {
      toast({ tone: "bad", title: "健康检查失败，网关不可达" });
    }
  };

  return (
    <Stack gap={24}>
      <PageHeader
        scope={scope}
        breadcrumb={[{ label: "网关", link: go.link(backHref(orgId)) }]}
        title={gateway.name}
        actions={
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" iconRight="more">
                选项
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                onSelect={async () => {
                  if (await copyText(gateway.id))
                    toast({ tone: "neutral", title: "网关 ID 已复制到剪贴板" });
                }}
              >
                <Icon name="copy" />
                复制网关 ID
              </DropdownMenuItem>
              <DropdownMenuItem
                disabledReason={canEdit ? undefined : RESTRICTED}
                onSelect={() => setDialog("rename")}
              >
                <Icon name="pencil" />
                重命名网关
              </DropdownMenuItem>
              {isGatewayRegistered(gateway) && (
                <DropdownMenuItem
                  disabledReason={
                    heartbeat.isPending ? "Wait for the health check to finish" : undefined
                  }
                  onSelect={onHeartbeat}
                >
                  <Icon icon={HeartPulseIcon} />
                  触发健康检查
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              {gateway.canRevoke && (
                <DropdownMenuItem
                  variant="destructive"
                  disabledReason={canRevoke ? undefined : RESTRICTED}
                  onSelect={() => setDialog("revoke")}
                >
                  <Icon icon={BanIcon} />
                  撤销访问
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                variant="destructive"
                disabledReason={canDelete ? undefined : RESTRICTED}
                onSelect={() => setDialog("delete")}
              >
                <Icon name="trash" />
                删除网关
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        }
      />
      <DetailLayout
        asideLabel="Details"
        aside={
          <Card variant="framed" title="详情">
            <DataList
              variant="props"
              density="compact"
              items={[
                ["Name", gateway.name],
                [
                  "ID",
                  <TruncatedValue
                    key="id"
                    value={gateway.id}
                    copyLabel="Copy gateway ID to clipboard"
                  />
                ],
                ["Health", <GatewayHealth key="health" gateway={gateway} size="md" />],
                ["Connection", <Connection key="connection" gateway={gateway} />],
                ["CLI version", <GatewayCliVersion key="cli-version" gateway={gateway} />],
                [
                  "Last seen",
                  lastSeen ? (
                    <Tooltip key="seen" content={new Date(lastSeen).toUTCString()}>
                      <span>{dateTime(lastSeen)}</span>
                    </Tooltip>
                  ) : (
                    <Dash key="seen" />
                  )
                ],
                ["Created", dateTime(gateway.createdAt)]
              ]}
            />
          </Card>
        }
      >
        <Stack gap={24}>
          <GatewayDeployCard gateway={gateway} />
          <ConnectedResourcesCard gatewayId={gateway.id} />
          <AuthenticationCard gateway={gateway} canEdit={canEdit} />
        </Stack>
      </DetailLayout>
      <NameDialog
        open={dialog === "rename"}
        onOpenChange={(open) => setDialog(open ? "rename" : undefined)}
        title="重命名网关"
        initialName={gateway.name}
        submitLabel="Rename"
        onSubmit={async (name) => {
          await updateGateway.mutateAsync({ gatewayId: gateway.id, name });
          saved("Gateway renamed");
        }}
      />
      <ConfirmDialog
        open={dialog === "revoke"}
        onOpenChange={(open) => setDialog(open ? "revoke" : undefined)}
        title={`撤销 ${gateway.name} 的访问权限？`}
        description="网关将断开连接，且当前活跃令牌将失效。必须重新进行身份验证才能重新连接。"
        confirmText="撤销"
        action="Revoke access"
        onConfirm={async () => {
          await revokeGateway.mutateAsync({ gatewayId: gateway.id });
          saved("Gateway access revoked");
        }}
      />
      <ConfirmDialog
        open={dialog === "delete"}
        onOpenChange={(open) => setDialog(open ? "delete" : undefined)}
        title={`删除 ${gateway.name}？`}
        description="此操作将从您的组织中永久移除该网关。删除后无法撤销。"
        confirmText="删除"
        action="Delete gateway"
        onConfirm={async () => {
          await deleteGateway.mutateAsync(gateway.id);
          saved("Successfully deleted gateway");
          go(backHref(orgId));
        }}
      />
    </Stack>
  );
};

export const GatewayDetailsByIDPage = () => (
  <>
    <PageTitle title="网关" />
    <GatewayDetailsByIDPageContent />
  </>
);
