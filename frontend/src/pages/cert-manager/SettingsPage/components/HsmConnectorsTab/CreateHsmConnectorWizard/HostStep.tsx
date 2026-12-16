import { Controller, useForm } from "react-hook-form";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "@tanstack/react-router";
import { ServerIcon } from "lucide-react";

import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel
} from "@app/components/v3";
import { GatewayPicker } from "@app/components/v3/platform/GatewayPicker/GatewayPicker";
import { useOrganization, useSubscription } from "@app/context";
import { gatewayPoolsQueryKeys } from "@app/hooks/api/gateway-pools/queries";
import { TGatewayV2 } from "@app/hooks/api/gateways-v2/types";
import { gatewaysQueryKeys } from "@app/hooks/api/gateways/queries";

import { HostForm } from "./schemas";

type Props = {
  form: ReturnType<typeof useForm<HostForm>>;
};

export const isHsmCapableGateway = (gateway: TGatewayV2) => gateway.capabilities?.pkcs11 === true;

// The HSM forms store the route as "gateway:<id>" or "pool:<id>"; the picker works with the two ids.
export const toGatewayPickerValue = (reachedFrom: string) => {
  const [kind, id] = reachedFrom.split(":");
  return {
    gatewayId: kind === "gateway" && id ? id : null,
    gatewayPoolId: kind === "pool" && id ? id : null
  };
};

export const fromGatewayPickerValue = ({
  gatewayId,
  gatewayPoolId
}: {
  gatewayId: string | null;
  gatewayPoolId: string | null;
}) => {
  if (gatewayPoolId) return `pool:${gatewayPoolId}`;
  if (gatewayId) return `gateway:${gatewayId}`;
  return "";
};

export const HostStep = ({ form }: Props) => {
  const { orgId } = useParams({ strict: false });
  const { currentOrg } = useOrganization();
  const { subscription } = useSubscription();
  const isPoolRequired = Boolean(currentOrg?.requireGatewayPools);
  const showPools = Boolean(subscription?.gatewayPool) || isPoolRequired;

  const { data: gateways = [], isPending: isGatewaysLoading } = useQuery(gatewaysQueryKeys.list());
  const { data: pools = [], isPending: isPoolsLoading } = useQuery({
    ...gatewayPoolsQueryKeys.list(),
    enabled: showPools
  });
  const isLoading = isGatewaysLoading || (showPools && isPoolsLoading);
  const hasPools = showPools && pools.length > 0;
  const hasUsableRoute = isPoolRequired ? hasPools : hasPools || gateways.some(isHsmCapableGateway);

  return (
    <FieldGroup>
      <Controller
        name="reachedFrom"
        control={form.control}
        render={({ field, fieldState: { error } }) => (
          <Field>
            <FieldLabel>
              网关 <span className="text-danger">*</span>
            </FieldLabel>
            <FieldContent>
              <GatewayPicker
                isRequired
                value={toGatewayPickerValue(field.value)}
                onChange={(next) => field.onChange(fromGatewayPickerValue(next))}
                filterGateway={isHsmCapableGateway}
                placeholder="选择网关或网关池..."
                isError={Boolean(error)}
              />
              <FieldDescription>
                A{" "}
                <a
                  href="https://infisical.com/docs/documentation/platform/gateways/overview"
                  target="_blank"
                  rel="noreferrer"
                  className="underline"
                >
                  网关
                </a>{" "}
                是一个轻量级代理，可代表 Infisical 执行 HSM 操作。它运行在您的网络内部，负责处理与您的 HSM 之间的通信。
              </FieldDescription>
              <FieldError errors={[error]} />
            </FieldContent>
          </Field>
        )}
      />

      {!isLoading && !hasUsableRoute && (
        <div className="rounded-md border border-border bg-surface-raised p-4">
          <div className="flex items-start gap-3">
            <ServerIcon className="mt-0.5 size-4 shrink-0 text-muted" />
            {isPoolRequired ? (
              <div className="min-w-0 flex-1 space-y-2 text-sm">
                <p className="font-medium text-foreground">尚未创建任何网关池</p>
                <p className="text-muted">
                  您的组织要求 HSM 连接器通过网关池进行连接。请将支持 PKCS#11 的网关添加到网关池中，然后返回选择。{" "}
                  <Link
                    to="/organizations/$orgId/networking"
                    params={{ orgId: orgId ?? "" }}
                    search={{ selectedTab: "gateways", gatewayView: "gateway-pools" }}
                    className="text-project hover:underline"
                  >
                    在网络中创建池
                  </Link>
                  .
                </p>
              </div>
            ) : (
              <div className="min-w-0 flex-1 space-y-2 text-sm">
                <p className="font-medium text-foreground">
                  暂无网关连接到 HSM
                </p>
                <p className="text-muted">
                  必须在能够访问您 HSM 的机器上运行支持 PKCS#11 的网关。此操作需由具备网络和基础设施访问权限的人员进行配置。{" "}
                  <a
                    href="https://infisical.com/docs/documentation/platform/pki/settings/hsm-connectors"
                    target="_blank"
                    rel="noreferrer"
                    className="text-project hover:underline"
                  >
                    阅读 HSM 连接器设置指南
                  </a>
                  .
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </FieldGroup>
  );
};
