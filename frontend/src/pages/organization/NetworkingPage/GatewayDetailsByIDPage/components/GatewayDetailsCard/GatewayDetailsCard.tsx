import { Link } from "@tanstack/react-router";
import { format } from "date-fns";
import {
  CheckIcon,
  CircleCheckIcon,
  CircleXIcon,
  ClipboardListIcon,
  TriangleAlertIcon
} from "lucide-react";

import { copyToClipboardOrNotify, createNotification } from "@app/components/notifications";
import { OrgPermissionCan } from "@app/components/permissions";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Detail,
  DetailGroup,
  DetailGroupHeader,
  DetailLabel,
  DetailValue,
  IconButton,
  Separator,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { useOrganization } from "@app/context";
import {
  OrgGatewayPermissionActions,
  OrgPermissionSubjects
} from "@app/context/OrgPermissionContext/types";
import { useTimedReset } from "@app/hooks";
import { useUpdateGateway } from "@app/hooks/api/gateways-v2";
import { TGatewayV2, TGatewayV2WithAuthMethod } from "@app/hooks/api/gateways-v2/types";
import {
  getGatewayTransportHealth,
  getLastSeenHeartbeat,
  isGatewayHealthy
} from "@app/hooks/api/gateways-v2/utils";

import { GatewayCliVersion, isGatewayUnregistered } from "../../../components/GatewayCliVersion";
import {
  NetworkingAuthMethodForm,
  toNetworkingAuthMethodInput
} from "../../../components/NetworkingAuthMethodForm";

const HealthBadge = ({ gateway }: { gateway: TGatewayV2 }) => {
  if (isGatewayUnregistered(gateway)) {
    return <Badge variant="warning">未注册</Badge>;
  }
  if (isGatewayHealthy(gateway)) {
    return <Badge variant="success">健康</Badge>;
  }
  return <Badge variant="danger">不可达</Badge>;
};

export const GatewayDetailsCard = ({ gateway }: { gateway: TGatewayV2WithAuthMethod }) => {
  const [, isCopyingId, setCopyTextId] = useTimedReset<string>({
    initialState: "Copy ID to clipboard"
  });
  const { currentOrg } = useOrganization();
  const orgId = currentOrg?.id || "";
  const { mutateAsync: updateGateway, isPending: isUpdatingAuthMethod } = useUpdateGateway();

  const { authMethod } = gateway;
  const isIdentityGateway = authMethod.method === "identity";
  const effectiveHeartbeat = getLastSeenHeartbeat(gateway);
  const transportHealth = getGatewayTransportHealth(gateway);

  return (
    <Card className="w-full">
      <CardHeader className="border-b">
        <CardTitle>详情</CardTitle>
      </CardHeader>
      <CardContent>
        <DetailGroup>
          <DetailGroupHeader>常规</DetailGroupHeader>
          <Detail>
            <DetailLabel>ID</DetailLabel>
            <DetailValue className="flex items-center gap-x-1">
              <span className="font-mono text-xs">{gateway.id}</span>
              <Tooltip>
                <TooltipTrigger asChild>
                  <IconButton
                    aria-label="复制网关 ID"
                    onClick={async () => {
                      if (!(await copyToClipboardOrNotify(gateway.id))) return;
                      setCopyTextId("Copied");
                    }}
                    variant="ghost"
                    size="xs"
                  >
                    {isCopyingId ? <CheckIcon /> : <ClipboardListIcon className="text-label" />}
                  </IconButton>
                </TooltipTrigger>
                <TooltipContent>复制网关 ID 到剪贴板</TooltipContent>
              </Tooltip>
            </DetailValue>
          </Detail>
          <Detail>
            <DetailLabel>健康</DetailLabel>
            <DetailValue>
              <HealthBadge gateway={gateway} />
            </DetailValue>
          </Detail>
          <Detail>
            <DetailLabel>连接</DetailLabel>
            <DetailValue className="flex flex-col items-start gap-1">
              {transportHealth.length ? (
                transportHealth.map((transport) => (
                  <span key={transport.transport} className="flex items-center gap-2">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Badge
                          variant={transport.isHealthy ? "success" : "danger"}
                          iconPosition="left"
                          className="cursor-default"
                        >
                          {transport.isHealthy ? (
                            <CircleCheckIcon className="size-3" />
                          ) : (
                            <CircleXIcon className="size-3" />
                          )}
                          {transport.label}
                        </Badge>
                      </TooltipTrigger>
                      <TooltipContent>
                        {transport.probedAt
                          ? `上次活动 ${format(new Date(transport.probedAt), "PPpp")}`
                          : "从未触达"}
                      </TooltipContent>
                    </Tooltip>
                    {transport.transport === "direct" && gateway.directAddress ? (
                      <span className="text-xs text-muted">{gateway.directAddress}</span>
                    ) : null}
                  </span>
                ))
              ) : (
                <span className="text-muted">未配置</span>
              )}
            </DetailValue>
          </Detail>
          <Detail>
            <DetailLabel>上次在线</DetailLabel>
            <DetailValue>
              {effectiveHeartbeat ? (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span className="cursor-default">
                      {format(new Date(effectiveHeartbeat), "PPpp")}
                    </span>
                  </TooltipTrigger>
                  <TooltipContent>{new Date(effectiveHeartbeat).toUTCString()}</TooltipContent>
                </Tooltip>
              ) : (
                <span className="text-muted">—</span>
              )}
            </DetailValue>
          </Detail>
          <Detail>
            <DetailLabel>CLI 版本</DetailLabel>
            <DetailValue>
              <GatewayCliVersion gateway={gateway} />
            </DetailValue>
          </Detail>
          <Detail>
            <DetailLabel>已创建</DetailLabel>
            <DetailValue>{format(new Date(gateway.createdAt), "PPpp")}</DetailValue>
          </Detail>
        </DetailGroup>
        <Separator className="my-4" />
        <DetailGroup>
          <DetailGroupHeader>认证</DetailGroupHeader>
          {isIdentityGateway && (
            <Alert variant="warning">
              <TriangleAlertIcon />
              <AlertTitle>已通过机器身份认证（旧版）</AlertTitle>
              <AlertDescription>
                <p>
                  此网关仍在使用机器身份。建议创建新网关。
                </p>
                <Link
                  to="/organizations/$orgId/networking"
                  params={{ orgId }}
                  search={{ selectedTab: "gateways" }}
                  className="underline underline-offset-4"
                >
                  创建新网关
                </Link>
              </AlertDescription>
            </Alert>
          )}
          {!isIdentityGateway && (
            <OrgPermissionCan
              I={OrgGatewayPermissionActions.EditGateways}
              a={OrgPermissionSubjects.Gateway}
            >
              {(isAllowed) => (
                <NetworkingAuthMethodForm
                  currentMethod={authMethod}
                  isDisabled={!isAllowed}
                  isPending={isUpdatingAuthMethod}
                  availableMethods={["token", "aws", "gcp", "kubernetes"]}
                  currentGatewayId={gateway.id}
                  onUpdate={async (form) => {
                    try {
                      await updateGateway({
                        gatewayId: gateway.id,
                        authMethod: toNetworkingAuthMethodInput(form)
                      });
                      createNotification({ type: "success", text: "身份验证方式已更新" });
                      return true;
                    } catch {
                      createNotification({
                        type: "error",
                        text: "更新认证方式失败"
                      });
                      return false;
                    }
                  }}
                />
              )}
            </OrgPermissionCan>
          )}
        </DetailGroup>
      </CardContent>
    </Card>
  );
};
