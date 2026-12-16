import { useRef, useState } from "react";
import { LockKeyholeIcon, RefreshCwIcon, RocketIcon } from "lucide-react";

import { createNotification } from "@app/components/notifications";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DocumentationLinkBadge,
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldTitle,
  Input,
  RadioGroup,
  RadioGroupItem,
  Tabs,
  TabsList,
  TabsTrigger
} from "@app/components/v3";
import { useOrgPermission } from "@app/context";
import {
  OrgGatewayPermissionActions,
  OrgPermissionSubjects
} from "@app/context/OrgPermissionContext/types";
import { isInfisicalCloud } from "@app/helpers/platform";
import { useScopeVariant } from "@app/hooks";
import { useMintGatewayToken } from "@app/hooks/api/gateways-v2";
import { GatewayAuthMethodView, TGatewayEnrollmentToken } from "@app/hooks/api/gateways-v2/types";

import { AwsStartCommandContent } from "../GatewayAuthMethod/AwsStartCommandDialog";
import { EnrollmentTokenContent } from "../GatewayAuthMethod/EnrollmentTokenDialog";
import { GcpStartCommandContent } from "../GatewayAuthMethod/GcpStartCommandDialog";
import { KubernetesStartCommandContent } from "../GatewayAuthMethod/KubernetesStartCommandDialog";

// Mirrors the backend's parseDirectAddress so the form rejects exactly what the API would.
const isValidListenAddress = (address: string) => {
  try {
    const parsed = new URL(`tcp://${address}`);
    if (
      !parsed.hostname ||
      !parsed.port ||
      parsed.username ||
      parsed.password ||
      parsed.pathname ||
      parsed.search ||
      parsed.hash
    ) {
      return false;
    }
    const port = Number(parsed.port);
    return Number.isInteger(port) && port >= 1 && port <= 65535;
  } catch {
    return false;
  }
};

type Props = {
  gatewayId: string;
  gatewayName: string;
  directAddress?: string | null;
  relayId?: string | null;
  authMethod: GatewayAuthMethodView;
};

export const GatewayDeploySection = ({
  gatewayId,
  gatewayName,
  directAddress,
  relayId,
  authMethod
}: Props) => {
  const scopeVariant = useScopeVariant();
  const isCloud = isInfisicalCloud();
  const isKubernetes = authMethod.method === "kubernetes";
  const isGcp = authMethod.method === "gcp";
  // Relay only for Cloud, which cannot route inward, and for a gateway already running relay alone.
  const isRelayOnlyGateway = Boolean(relayId) && !directAddress;
  const [connectionMode, setConnectionMode] = useState<"relay" | "direct">(
    isCloud || isRelayOnlyGateway ? "relay" : "direct"
  );
  const [listenAddress, setListenAddress] = useState(directAddress ?? "");
  const trimmedListenAddress = listenAddress.trim();
  const hasListenAddressError =
    trimmedListenAddress.length > 0 && !isValidListenAddress(trimmedListenAddress);
  // Keep a malformed address out of a copyable command.
  const commandListenAddress = hasListenAddressError ? "" : trimmedListenAddress;
  const [deploymentMethod, setDeploymentMethod] = useState("");
  const [mintedEnrollment, setMintedEnrollment] = useState<
    (TGatewayEnrollmentToken & { gatewayId: string }) | null
  >(null);
  const [isCommandDirty, setIsCommandDirty] = useState(false);
  const mintSequence = useRef(0);
  const { mutateAsync: mint, isPending: isMinting } = useMintGatewayToken();
  const { permission } = useOrgPermission();
  const enrollment = mintedEnrollment?.gatewayId === gatewayId ? mintedEnrollment : null;
  const canEditGateway = permission.can(
    OrgGatewayPermissionActions.EditGateways,
    OrgPermissionSubjects.Gateway
  );

  if (authMethod.method === "identity") return null;

  const showDeploymentControls =
    authMethod.method === "aws" || isKubernetes || isGcp || Boolean(enrollment);

  // Derived, so switching auth method can't leave a tab selected that the new method lacks.
  let deploymentTabs = ["cli", "systemd"];
  if (isKubernetes) deploymentTabs = ["helm", "cli"];
  if (isGcp) deploymentTabs = ["cli", "systemd", "helm"];
  const activeTab = deploymentTabs.includes(deploymentMethod)
    ? deploymentMethod
    : deploymentTabs[0];

  const handleGenerate = async () => {
    const sequence = mintSequence.current + 1;
    mintSequence.current = sequence;
    try {
      const result = await mint({ gatewayId });
      // Minting deletes the previous token, so a slower earlier response would show a dead one.
      if (mintSequence.current !== sequence) return;
      setMintedEnrollment({ ...result, gatewayId });
    } catch {
      createNotification({ type: "error", text: "生成注册令牌失败" });
    }
  };

  const handleConnectionModeChange = (value: string) => {
    const nextMode = value as "relay" | "direct";
    if (nextMode === connectionMode) return;
    setConnectionMode(nextMode);
    // The command rewrites its flags on mode change, and enrollment tokens are single use.
    if (enrollment) handleGenerate();
  };

  return (
    <Tabs value={activeTab} onValueChange={setDeploymentMethod} className="min-w-0">
      <Card className="min-w-0" aria-labelledby="gateway-deployment-title">
        <CardHeader>
          <CardTitle>
            <h2 id="gateway-deployment-title">部署</h2>
            <DocumentationLinkBadge href="https://infisical.com/docs/documentation/platform/gateways/gateway-deployment" />
          </CardTitle>
          <CardDescription>
            {isKubernetes
              ? "在您的 Kubernetes 集群中运行此网关。"
              : "在目标主机上运行此网关。"}
          </CardDescription>
          {canEditGateway && showDeploymentControls && (
            <CardAction>
              <TabsList variant="filled" aria-label="部署方式">
                {isKubernetes && (
                  <>
                    <TabsTrigger value="helm">Helm</TabsTrigger>
                    <TabsTrigger value="cli">容器命令</TabsTrigger>
                  </>
                )}
                {!isKubernetes && (
                  <>
                    <TabsTrigger value="cli">CLI</TabsTrigger>
                    <TabsTrigger value="systemd">系统服务</TabsTrigger>
                    {isGcp && <TabsTrigger value="helm">Helm</TabsTrigger>}
                  </>
                )}
              </TabsList>
            </CardAction>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {!canEditGateway ? (
            <Alert variant="warning" appearance="borderless">
              <LockKeyholeIcon />
              <AlertTitle>访问受限</AlertTitle>
              <AlertDescription>
                您无权生成网关部署命令。
              </AlertDescription>
            </Alert>
          ) : (
            <>
              {!isCloud && (
                <Field>
                  <FieldLabel>连接模式</FieldLabel>
                  <RadioGroup value={connectionMode} onValueChange={handleConnectionModeChange}>
                    <FieldLabel htmlFor="gateway-connection-mode-direct" variant={scopeVariant}>
                      <Field orientation="horizontal">
                        <FieldContent>
                          <FieldTitle>
                            直接监听
                            <Badge variant={scopeVariant}>推荐</Badge>
                          </FieldTitle>
                          <FieldDescription>
                            Infisical 主动向网关建立连接。当您的自托管 Infisical 可以访问网关地址时，请选择此项。
                          </FieldDescription>
                        </FieldContent>
                        <RadioGroupItem value="direct" id="gateway-connection-mode-direct" />
                      </Field>
                    </FieldLabel>
                    <FieldLabel htmlFor="gateway-connection-mode-relay" variant={scopeVariant}>
                      <Field orientation="horizontal">
                        <FieldContent>
                          <FieldTitle>中继</FieldTitle>
                          <FieldDescription>
                            网关会主动向中继建立出站连接。当 Infisical 运行在网关所在网络之外，或入站连接被 NAT 或防火墙阻断时，请选择此项。
                          </FieldDescription>
                        </FieldContent>
                        <RadioGroupItem value="relay" id="gateway-connection-mode-relay" />
                      </Field>
                    </FieldLabel>
                  </RadioGroup>
                </Field>
              )}

              {connectionMode === "direct" && (
                <Field data-invalid={hasListenAddressError}>
                  <FieldLabel htmlFor="gateway-listen-address">监听地址</FieldLabel>
                  <Input
                    id="gateway-listen-address"
                    value={listenAddress}
                    onChange={(event) => setListenAddress(event.target.value)}
                    placeholder="gateway.internal:8443"
                    isError={hasListenAddressError}
                  />
                  <FieldDescription>Infisical 连接的主机和端口。</FieldDescription>
                  <FieldError isOpen={hasListenAddressError}>
                    输入主机和端口，例如 gateway.internal:8443。
                  </FieldError>
                </Field>
              )}

              {authMethod.method === "aws" && (
                <AwsStartCommandContent
                  gatewayId={gatewayId}
                  gatewayName={gatewayName}
                  isDirect={connectionMode === "direct"}
                  listenAddress={commandListenAddress}
                />
              )}

              {authMethod.method === "gcp" && (
                <GcpStartCommandContent
                  gatewayId={gatewayId}
                  gatewayName={gatewayName}
                  gcpAuthType={authMethod.config.type}
                  allowedServiceAccounts={authMethod.config.allowedServiceAccounts}
                  isDirect={connectionMode === "direct"}
                  listenAddress={commandListenAddress}
                />
              )}

              {isKubernetes && (
                <KubernetesStartCommandContent
                  gatewayId={gatewayId}
                  gatewayName={gatewayName}
                  isDirect={connectionMode === "direct"}
                  listenAddress={commandListenAddress}
                />
              )}

              {authMethod.method === "token" && !enrollment && (
                <Button
                  variant="neutral"
                  size="sm"
                  isPending={isMinting}
                  isDisabled={isMinting}
                  onClick={handleGenerate}
                >
                  <RocketIcon className="size-4" />
                  生成部署命令
                </Button>
              )}

              {authMethod.method === "token" && enrollment && (
                <>
                  <EnrollmentTokenContent
                    gatewayName={gatewayName}
                    enrollmentToken={enrollment.token}
                    expiresAt={enrollment.expiresAt}
                    isDirect={connectionMode === "direct"}
                    listenAddress={commandListenAddress}
                    onCommandDirtyChange={setIsCommandDirty}
                  />
                  <Button
                    variant={isCommandDirty ? "warning" : "neutral"}
                    size="sm"
                    isPending={isMinting}
                    isDisabled={isMinting}
                    onClick={handleGenerate}
                  >
                    <RefreshCwIcon className="size-4" />
                    {isCommandDirty ? "更新所选中继的命令" : "重新生成命令"}
                  </Button>
                </>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </Tabs>
  );
};
