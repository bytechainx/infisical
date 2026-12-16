import { useMemo, useState } from "react";
import { TriangleAlertIcon } from "lucide-react";

import {
  Alert,
  AlertDescription,
  AlertTitle,
  CodeBlock,
  Field,
  FieldDescription,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  TabsContent
} from "@app/components/v3";
import { useGetRelays } from "@app/hooks/api/relays/queries";

type Props = {
  gatewayId: string;
  gatewayName: string;
  isDirect: boolean;
  listenAddress: string;
};

const AUTO_RELAY_OPTION = { id: "_auto", name: "Auto Select Relay" };

const PLACEHOLDER_ADDRESS = "<gateway-address>:8443";

export const KubernetesStartCommandContent = ({
  gatewayId,
  gatewayName,
  isDirect,
  listenAddress
}: Props) => {
  const { protocol, hostname, port } = window.location;
  const portSuffix = port && port !== "80" ? `:${port}` : "";
  const siteURL = `${protocol}//${hostname}${portSuffix}`;

  const { data: relays, isPending: isRelaysLoading } = useGetRelays();
  const [relay, setRelay] = useState<{ id: string; name: string }>(AUTO_RELAY_OPTION);

  const resolvedRelayName = isDirect || relay.id === "_auto" ? "" : relay.name;

  const helmCommand = useMemo(() => {
    // The chart derives both ports from listenAddress.
    const directPart = isDirect
      ? ` \\\n  --set gateway.listenAddress=${listenAddress || PLACEHOLDER_ADDRESS}`
      : "";
    const relayPart = resolvedRelayName
      ? ` \\\n  --set gateway.relayName=${resolvedRelayName}`
      : "";
    return `helm repo add infisical https://dl.cloudsmith.io/public/infisical/helm-charts/helm/charts/
helm install infisical-gateway infisical/infisical-gateway \\
  --namespace infisical-gateway --create-namespace \\
  --set gateway.name=${gatewayName} \\
  --set gateway.domain=${siteURL} \\
  --set gateway.enrollment.method=kubernetes \\
  --set gateway.enrollment.kubernetes.gatewayId=${gatewayId}${relayPart}${directPart}`;
  }, [gatewayName, gatewayId, isDirect, listenAddress, resolvedRelayName, siteURL]);

  const cliCommand = useMemo(() => {
    const relayPart = resolvedRelayName ? ` --target-relay-name=${resolvedRelayName}` : "";
    const directPart = isDirect ? ` --listen-address=${listenAddress || PLACEHOLDER_ADDRESS}` : "";
    return `infisical gateway start ${gatewayName} --enroll-method=kubernetes --gateway-id=${gatewayId}${relayPart}${directPart} --domain=${siteURL}`;
  }, [gatewayName, gatewayId, isDirect, listenAddress, resolvedRelayName, siteURL]);

  return (
    <div className="min-w-0 space-y-4">
      <TabsContent value="helm" className="mt-0 min-w-0 space-y-3">
        <CodeBlock value={helmCommand} label="安装 Chart" />
        {isDirect && (
          <Alert variant="warning" appearance="borderless">
            <TriangleAlertIcon />
            <AlertTitle>安装前请检查 Chart 的镜像标签</AlertTitle>
            <AlertDescription>
              <code>gateway.listenAddress</code> 需要一个 CLI 镜像，支持{" "}
              <code>--listen-address</code>。该 Chart 的默认标签早于此标志引入，因此请添加{" "}
              <code>--set image.tag=&lt;version&gt;</code> 为包含该功能的版本。否则，Pod 将在以下位置陷入 CrashLoop： <code>unknown flag: --listen-address</code>.
            </AlertDescription>
          </Alert>
        )}
      </TabsContent>
      <TabsContent value="cli" className="mt-0 min-w-0">
        <CodeBlock value={cliCommand} label="容器命令" />
        <p className="mt-2 text-xs text-muted">
          在集群内部运行，因为它会读取 Pod 的服务账户令牌。该域名必须可从 Pod 访问，因此无法使用环回地址。
        </p>
      </TabsContent>
      {!isDirect && (
        <Field>
          <Select
            value={relay.id}
            onValueChange={(id: string) =>
              setRelay(
                [AUTO_RELAY_OPTION, ...(relays || [])].find((item) => item.id === id) ||
                  AUTO_RELAY_OPTION
              )
            }
            disabled={isRelaysLoading}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="选择中继" />
            </SelectTrigger>
            <SelectContent>
              {[AUTO_RELAY_OPTION, ...(relays || [])].map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {relay.id !== "_auto" && (
            <FieldDescription>
              * 自动选择将选用健康的中继，并在需要时进行故障转移。
            </FieldDescription>
          )}
        </Field>
      )}
      <p className="text-xs text-muted">
        网关必须在与已配置允许列表匹配的命名空间和服务账户中运行。
      </p>
    </div>
  );
};
