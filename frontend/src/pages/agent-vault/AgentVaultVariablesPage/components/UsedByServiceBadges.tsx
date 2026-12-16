import { linkOptions } from "@tanstack/react-router";

import { ServiceIcon } from "@app/components/agent-vault/ServiceIconStack";
import { OverflowBadgeList } from "@app/components/v3";
import { useOrganization, useProject } from "@app/context";
import { TAgentVaultVariableUsedByService } from "@app/hooks/api/agentVault/types";

const ServiceBundles = ({ service }: { service: TAgentVaultVariableUsedByService }) => {
  const bundles = service.accessBundles ?? [];
  return (
    <p className="break-all text-muted">
      {bundles.length
        ? `在 ${bundles.map((bundle) => bundle.name).join(", ")} 中`
        : "尚未加入任何访问包"}
    </p>
  );
};

const renderServiceIcon = (service: TAgentVaultVariableUsedByService) => (
  <ServiceIcon hostPattern={service.hostPattern} serviceType={service.type} className="size-4" />
);

const renderServiceBundles = (service: TAgentVaultVariableUsedByService) => (
  <ServiceBundles service={service} />
);

export const UsedByServiceBadges = ({
  usedByServices
}: {
  usedByServices: TAgentVaultVariableUsedByService[];
}) => {
  const { projectId } = useProject();
  const { currentOrg } = useOrganization();

  if (usedByServices.length === 0) return <span className="text-sm text-muted">未使用</span>;

  return (
    <OverflowBadgeList
      items={usedByServices}
      getKey={(service) => service.id}
      getLabel={(service) => service.name}
      getIcon={renderServiceIcon}
      getTooltip={renderServiceBundles}
      getLinkProps={() =>
        linkOptions({
          to: "/organizations/$orgId/projects/agent-vault/$projectId/services",
          params: { orgId: currentOrg.id, projectId }
        })
      }
    />
  );
};
