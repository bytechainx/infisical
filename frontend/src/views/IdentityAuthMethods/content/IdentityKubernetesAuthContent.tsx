import { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { BanIcon, EyeIcon, EyeOffIcon } from "lucide-react";

import {
  Badge,
  DetailGroup,
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  PageLoader,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { useOrgPermission, useSubscription } from "@app/context";
import {
  OrgPermissionMachineIdentityAuthTemplateActions,
  OrgPermissionSubjects
} from "@app/context/OrgPermissionContext/types";
import { gatewaysQueryKeys, useGetIdentityKubernetesAuth } from "@app/hooks/api";
import { gatewayPoolsQueryKeys } from "@app/hooks/api/gateway-pools/queries";
import { IdentityKubernetesAuthTokenReviewMode } from "@app/hooks/api/identities/types";
import { MachineIdentityAuthMethod } from "@app/hooks/api/identityAuthTemplates";
import { useGetAvailableTemplates } from "@app/hooks/api/identityAuthTemplates/queries";

import { IdentityAuthAccessTokenFields, IdentityAuthFieldDisplay } from "../helpers";
import { ViewAuthMethodProps } from "../types";

export const IdentityKubernetesAuthContent = ({ identityId }: ViewAuthMethodProps) => {
  const { subscription } = useSubscription();
  const { permission } = useOrgPermission();

  const canAttachTemplates = permission.can(
    OrgPermissionMachineIdentityAuthTemplateActions.AttachTemplates,
    OrgPermissionSubjects.MachineIdentityAuthTemplate
  );

  const { data: gateways } = useQuery(gatewaysQueryKeys.list());
  const { data: pools } = useQuery({
    ...gatewayPoolsQueryKeys.list(),
    enabled: Boolean(subscription?.gatewayPool)
  });

  const { data, isPending } = useGetIdentityKubernetesAuth(identityId);

  const { data: templates } = useGetAvailableTemplates(MachineIdentityAuthMethod.KUBERNETES, {
    enabled:
      canAttachTemplates &&
      Boolean(subscription?.machineIdentityAuthTemplates) &&
      Boolean(data?.templateId)
  });

  if (isPending) {
    return <PageLoader />;
  }

  if (!data) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <BanIcon />
          </EmptyMedia>
          <EmptyTitle>未找到与此身份关联的 Kubernetes Auth。</EmptyTitle>
        </EmptyHeader>
      </Empty>
    );
  }

  const linkedTemplateName = templates?.find((template) => template.id === data.templateId)?.name;
  const configurationLabel = data.templateId
    ? (linkedTemplateName ?? "Linked template")
    : "Custom Configuration";

  const reviewModeLabel =
    data.tokenReviewMode === IdentityKubernetesAuthTokenReviewMode.Gateway
      ? "Gateway as Reviewer"
      : "Manual Token Reviewer JWT (API)";

  let gatewayDisplay: string | null = null;
  if (data.gatewayPoolId) {
    gatewayDisplay =
      pools?.find((pool) => pool.id === data.gatewayPoolId)?.name ?? data.gatewayPoolId;
  } else if (data.gatewayId) {
    gatewayDisplay =
      gateways?.find((gateway) => gateway.id === data.gatewayId)?.name ?? data.gatewayId;
  }

  // the JWT is write-only and reads back as "", so the flags say whether one is stored
  let tokenReviewerJwtDisplay: ReactNode = null;
  if (data.isTokenReviewerJwtTemplateSourced || data.hasTokenReviewerJwt) {
    tokenReviewerJwtDisplay = (
      <Tooltip>
        <TooltipTrigger asChild>
          <Badge variant="neutral">
            <EyeOffIcon />
            已配置
          </Badge>
        </TooltipTrigger>
        <TooltipContent side="right" className="max-w-md">
          {data.isTokenReviewerJwtTemplateSourced
            ? "此 JWT 复制自认证模板且为只写模式，因此无法查看。请编辑认证方式以替换或移除它。"
            : "此 JWT 为只写模式，因此无法查看。请编辑认证方式以替换或移除它。"}
        </TooltipContent>
      </Tooltip>
    );
  }

  return (
    <DetailGroup className="grid grid-cols-2 gap-x-6 gap-y-5">
      <IdentityAuthFieldDisplay className="col-span-2" label="配置">
        {configurationLabel}
      </IdentityAuthFieldDisplay>
      <IdentityAuthAccessTokenFields
        accessTokenTTL={data.accessTokenTTL}
        accessTokenMaxTTL={data.accessTokenMaxTTL}
        accessTokenNumUsesLimit={data.accessTokenNumUsesLimit}
        accessTokenTrustedIps={data.accessTokenTrustedIps}
      />
      <IdentityAuthFieldDisplay
        className="col-span-2"
        label="Kubernetes 主机 / 基础 Kubernetes API URL"
      >
        {data.kubernetesHost}
      </IdentityAuthFieldDisplay>
      <IdentityAuthFieldDisplay label="令牌审核模式">
        {reviewModeLabel}
      </IdentityAuthFieldDisplay>
      <IdentityAuthFieldDisplay label="网关">{gatewayDisplay}</IdentityAuthFieldDisplay>
      <IdentityAuthFieldDisplay className="col-span-2" label="令牌审查 JWT">
        {tokenReviewerJwtDisplay}
      </IdentityAuthFieldDisplay>
      <IdentityAuthFieldDisplay className="col-span-2" label="允许的服务账户名称">
        {data.allowedNames
          ?.split(",")
          .map((name) => name.trim())
          .join(", ")}
      </IdentityAuthFieldDisplay>
      <IdentityAuthFieldDisplay className="col-span-2" label="允许的命名空间">
        {data.allowedNamespaces
          ?.split(",")
          .map((namespace) => namespace.trim())
          .join(", ")}
      </IdentityAuthFieldDisplay>
      <IdentityAuthFieldDisplay className="col-span-2" label="允许的受众">
        {data.allowedAudience}
      </IdentityAuthFieldDisplay>
      <IdentityAuthFieldDisplay className="col-span-2" label="CA 证书">
        {data.caCert && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Badge variant="neutral">
                <EyeIcon />
                显示
              </Badge>
            </TooltipTrigger>
            <TooltipContent side="right" className="max-w-xl p-2">
              <p className="rounded-sm bg-container p-2 break-words">{data.caCert}</p>
            </TooltipContent>
          </Tooltip>
        )}
      </IdentityAuthFieldDisplay>
    </DetailGroup>
  );
};
