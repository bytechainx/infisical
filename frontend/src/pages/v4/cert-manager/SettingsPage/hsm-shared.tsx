import { Alert } from "@infisical/cipher/ui/alert";
import { Button } from "@infisical/cipher/ui/button";
import { Combobox } from "@infisical/cipher/ui/combobox";
import { DocumentationLink } from "@infisical/cipher/ui/documentation-link";
import { Link } from "@tanstack/react-router";
import { z } from "zod";

import type { TGatewayV2 } from "@app/hooks/api/gateways-v2/types";
import type { THsmConnector } from "@app/hooks/api/hsmConnectors/types";
import { slugSchema } from "@app/lib/schemas";

import { errorMessage } from "../../access/toast";
import { useV4Adapter } from "../../data/adapters";
import type { HsmPlan } from "../../data/cert-manager-settings/contract-hsm";
import { orgHref, useGo } from "../../links";
import { gatewayRouteOptions, useGatewaySetUpAction } from "../../networking/gateway-picker";

export const HSM_DOCS_URL =
  "https://infisical.com/docs/documentation/platform/pki/settings/hsm-connectors";

export const DEFAULT_KEY_PREFIX = "infisical-";

export const nameSchema = slugSchema({ min: 1, max: 32, field: "Name" });
export const descriptionSchema = z
  .string()
  .trim()
  .max(256, "请使用不超过 256 个字符")
  .optional();
export const routeSchema = z.string().min(1, "选择一个可访问您 HSM 的网关");
export const slotLabelSchema = z
  .string()
  .min(1, "输入槽位标签")
  .max(128, "最多使用 128 个字符");
export const pinSchema = z.string().min(1, "输入 PIN 码").max(512, "最多使用 512 个字符");
export const keyPrefixSchema = z.string().trim().max(64, "请使用不超过 64 个字符").optional();

const ROUND_TRIP_FAILURE = /^Test round trip failed \(([a-z0-9_]+)\): (.+)$/s;

export const verifyFailure = (
  error: unknown,
  fallback: string
): { field?: "pin" | "slotLabel"; message: string } => {
  const message = errorMessage(error) ?? fallback;
  const match = ROUND_TRIP_FAILURE.exec(message);
  if (!match) return { message };
  const [, code, detail] = match;
  if (code.startsWith("pin_")) return { field: "pin", message: detail };
  if (code.includes("slot") || code.includes("token"))
    return { field: "slotLabel", message: detail };
  return { message: detail };
};

export const firstIssue = (schema: z.ZodTypeAny, value: unknown) => {
  const result = schema.safeParse(value);
  return result.success ? undefined : result.error.issues[0]?.message;
};

export const routeOf = (connector: Pick<THsmConnector, "gatewayId" | "gatewayPoolId">) => {
  if (connector.gatewayId) return `gateway:${connector.gatewayId}`;
  if (connector.gatewayPoolId) return `pool:${connector.gatewayPoolId}`;
  return "";
};

export const routeIds = (route: string) => {
  const [kind, id] = route.split(":");
  return {
    gatewayId: kind === "gateway" ? id : undefined,
    gatewayPoolId: kind === "pool" ? id : undefined
  };
};

const isHsmCapable = (gateway: TGatewayV2) => gateway.capabilities?.pkcs11 === true;

export const useHsmRoutes = (plan: HsmPlan, selected: string) => {
  const adapter = useV4Adapter("certManagerSettings");
  const showPools = plan.gatewayPool || plan.requireGatewayPools;
  const selectedGatewayId = routeIds(selected).gatewayId;
  const gatewaysQuery = adapter.useHsmGateways();
  const allGateways = adapter.useHsmAllGateways({ enabled: Boolean(selectedGatewayId) }).data;
  const poolsQuery = adapter.useHsmGatewayPools({ enabled: showPools });
  const listed = (gatewaysQuery.data ?? []).filter(
    (gateway) => isHsmCapable(gateway) || gateway.id === selectedGatewayId
  );
  const unlisted =
    selectedGatewayId && !listed.some((gateway) => gateway.id === selectedGatewayId)
      ? allGateways?.find((gateway) => gateway.id === selectedGatewayId)
      : undefined;
  const gateways = unlisted ? [unlisted, ...listed] : listed;
  const pools = showPools ? (poolsQuery.data ?? []) : [];
  const isPending = gatewaysQuery.isPending || (showPools && poolsQuery.isPending);
  const hasUsableRoute = plan.requireGatewayPools
    ? pools.length > 0
    : pools.length > 0 || gateways.some(isHsmCapable);
  return { gateways, pools, isPending, hasUsableRoute };
};

export const HsmRoutePicker = ({
  plan,
  value,
  onChange,
  invalid,
  id
}: {
  plan: HsmPlan;
  value: string;
  onChange: (route: string) => void;
  invalid?: boolean;
  id?: string;
}) => {
  const { gateways, pools, isPending } = useHsmRoutes(plan, value);
  const setUpAction = useGatewaySetUpAction(plan.requireGatewayPools);
  return (
    <Combobox
      id={id}
      label="网关"
      value={value}
      disabled={isPending}
      invalid={invalid}
      placeholder="选择网关或网关池"
      searchPlaceholder="搜索网关"
      emptyText={plan.requireGatewayPools ? "暂无网关池" : "暂无网关"}
      footer={setUpAction}
      options={gatewayRouteOptions({
        pools,
        gateways,
        isBlocked: (gatewayId) => plan.requireGatewayPools && value !== `gateway:${gatewayId}`
      })}
      onValueChange={(next) => {
        if (next && next !== value) onChange(next);
      }}
    />
  );
};

export const NoHsmRouteNotice = ({ orgId, plan }: { orgId: string; plan: HsmPlan }) => {
  const go = useGo();
  if (plan.requireGatewayPools)
    return (
      <Alert
        tone="info"
        title="尚未创建任何网关池"
        actions={
          <Button variant="link" asChild>
            <Link
              {...go.link(
                orgHref(orgId, "/networking?selectedTab=gateways&gatewayView=gateway-pools")
              )}
            >
              在网络中创建池
            </Link>
          </Button>
        }
      >
        您的组织要求 HSM 连接器使用网关池。请将支持 PKCS#11 的网关添加到网关池中，然后返回选择。
      </Alert>
    );
  return (
    <Alert
      tone="info"
      title={
        <>
          尚无网关可访问 HSM{" "}
          <DocumentationLink href={HSM_DOCS_URL} subject="HSM connectors" />
        </>
      }
    >
      支持 PKCS#11 的网关必须运行在可访问您 HSM 的机器上。这需要由具备网络和基础设施访问权限的人员进行配置。
    </Alert>
  );
};
