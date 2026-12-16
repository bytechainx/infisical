import { Link } from "@tanstack/react-router";
import { ExternalLinkIcon } from "lucide-react";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Badge,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  Spinner
} from "@app/components/v3";
import { useOrganization } from "@app/context";
import {
  TGatewayPoolConnectedResources,
  useGetGatewayPoolConnectedResources
} from "@app/hooks/api/gateway-pools";

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  poolId: string;
  poolName: string;
};

const getTotalResourceCount = (resources: TGatewayPoolConnectedResources | undefined): number => {
  if (!resources) return 0;
  return (
    resources.kubernetesAuths.length +
    resources.pkiDiscoveryConfigs.length +
    resources.appConnections.length +
    resources.dynamicSecrets.length +
    resources.iacProjects.length
  );
};

type ResourceRowProps = {
  name: string;
  subtitle: string;
  to?: string;
  params?: Record<string, string>;
  isLast?: boolean;
};

const ResourceRow = ({ name, subtitle, to, params, isLast }: ResourceRowProps) => {
  const className = `flex items-center justify-between px-4 py-2.5 ${
    to ? "transition-colors hover:bg-surface-hover/30" : ""
  } ${!isLast ? "border-b border-border-control" : ""}`;
  const inner = (
    <>
      <div className="flex flex-col gap-0.5">
        <span className="text-sm text-foreground">{name}</span>
        <span className="text-xs text-muted">{subtitle}</span>
      </div>
      {to ? <ExternalLinkIcon className="size-3.5 text-muted" /> : null}
    </>
  );

  if (to && params) {
    return (
      <Link to={to as "/"} params={params} className={className}>
        {inner}
      </Link>
    );
  }
  return <div className={className}>{inner}</div>;
};

export const PoolConnectedResourcesDrawer = ({ isOpen, onOpenChange, poolId, poolName }: Props) => {
  const { currentOrg } = useOrganization();
  const { data: resources, isPending } = useGetGatewayPoolConnectedResources(isOpen ? poolId : "");

  const totalCount = getTotalResourceCount(resources);

  const defaultOpenSections = (
    [
      resources?.kubernetesAuths.length ? "kubernetes-auth" : null,
      resources?.pkiDiscoveryConfigs.length ? "pki-discovery" : null,
      resources?.appConnections.length ? "app-connections" : null,
      resources?.dynamicSecrets.length ? "dynamic-secrets" : null,
      resources?.iacProjects.length ? "iac-projects" : null
    ] as (string | null)[]
  ).filter(Boolean) as string[];

  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
      <SheetContent className="overflow-y-auto">
        <SheetHeader className="border-b border-border-control">
          <SheetTitle>已连接的资源</SheetTitle>
          <SheetDescription>{poolName}</SheetDescription>
        </SheetHeader>

        <div className="flex-1 p-4">
          {isPending ? (
            <div className="flex h-32 items-center justify-center">
              <Spinner size="lg" />
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <p className="text-sm text-label">
                {totalCount > 0 ? (
                  <>
                    {totalCount} 资源{totalCount !== 1 ? "s" : ""} 已连接
                  </>
                ) : (
                  "暂无资源连接到此池"
                )}
              </p>

              {totalCount > 0 && (
                <Accordion type="multiple" defaultValue={defaultOpenSections}>
                  {(resources?.kubernetesAuths.length ?? 0) > 0 && (
                    <AccordionItem value="kubernetes-auth">
                      <AccordionTrigger>
                        <span className="flex-1">Kubernetes 认证</span>
                        <Badge variant="neutral">{resources?.kubernetesAuths.length}</Badge>
                      </AccordionTrigger>
                      <AccordionContent className="group-data-[variant=default]/accordion:p-0">
                        {resources?.kubernetesAuths.map((auth, idx) => (
                          <ResourceRow
                            key={auth.id}
                            name={auth.identityName ?? auth.identityId}
                            subtitle="机器身份"
                            to="/organizations/$orgId/identities/$identityId"
                            params={{
                              orgId: currentOrg.id,
                              identityId: auth.identityId
                            }}
                            isLast={idx === (resources?.kubernetesAuths.length ?? 0) - 1}
                          />
                        ))}
                      </AccordionContent>
                    </AccordionItem>
                  )}

                  {(resources?.pkiDiscoveryConfigs.length ?? 0) > 0 && (
                    <AccordionItem value="pki-discovery">
                      <AccordionTrigger>
                        <span className="flex-1">PKI 发现</span>
                        <Badge variant="neutral">{resources?.pkiDiscoveryConfigs.length}</Badge>
                      </AccordionTrigger>
                      <AccordionContent className="group-data-[variant=default]/accordion:p-0">
                        {resources?.pkiDiscoveryConfigs.map((r, idx) => (
                          <ResourceRow
                            key={r.id}
                            name={r.name}
                            subtitle={r.projectName ? `项目：${r.projectName}` : "PKI 发现"}
                            isLast={idx === (resources?.pkiDiscoveryConfigs.length ?? 0) - 1}
                          />
                        ))}
                      </AccordionContent>
                    </AccordionItem>
                  )}

                  {(resources?.appConnections.length ?? 0) > 0 && (
                    <AccordionItem value="app-connections">
                      <AccordionTrigger>
                        <span className="flex-1">应用连接</span>
                        <Badge variant="neutral">{resources?.appConnections.length}</Badge>
                      </AccordionTrigger>
                      <AccordionContent className="group-data-[variant=default]/accordion:p-0">
                        {resources?.appConnections.map((r, idx) => (
                          <ResourceRow
                            key={r.id}
                            name={r.name}
                            subtitle={`${r.app}${r.projectName ? ` · ${r.projectName}` : ""}`}
                            isLast={idx === (resources?.appConnections.length ?? 0) - 1}
                          />
                        ))}
                      </AccordionContent>
                    </AccordionItem>
                  )}

                  {(resources?.dynamicSecrets.length ?? 0) > 0 && (
                    <AccordionItem value="dynamic-secrets">
                      <AccordionTrigger>
                        <span className="flex-1">动态密钥</span>
                        <Badge variant="neutral">{resources?.dynamicSecrets.length}</Badge>
                      </AccordionTrigger>
                      <AccordionContent className="group-data-[variant=default]/accordion:p-0">
                        {resources?.dynamicSecrets.map((r, idx) => (
                          <ResourceRow
                            key={r.id}
                            name={r.name}
                            subtitle={`${r.type} · ${r.environmentSlug}${r.projectName ? ` · ${r.projectName}` : ""}`}
                            isLast={idx === (resources?.dynamicSecrets.length ?? 0) - 1}
                          />
                        ))}
                      </AccordionContent>
                    </AccordionItem>
                  )}

                  {(resources?.iacProjects.length ?? 0) > 0 && (
                    <AccordionItem value="iac-projects">
                      <AccordionTrigger>
                        <span className="flex-1">基础设施管理项目</span>
                        <Badge variant="neutral">{resources?.iacProjects.length}</Badge>
                      </AccordionTrigger>
                      <AccordionContent className="group-data-[variant=default]/accordion:p-0">
                        {resources?.iacProjects.map((r, idx) => (
                          <ResourceRow
                            key={r.id}
                            name={r.name}
                            subtitle="在此网关池上运行基础设施"
                            to="/organizations/$orgId/projects/infra-management/$projectId/settings"
                            params={{ orgId: currentOrg.id, projectId: r.id }}
                            isLast={idx === (resources?.iacProjects.length ?? 0) - 1}
                          />
                        ))}
                      </AccordionContent>
                    </AccordionItem>
                  )}
                </Accordion>
              )}
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
};
