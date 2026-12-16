import { useQueries, useQuery, UseQueryResult } from "@tanstack/react-query";
import { useLocation } from "@tanstack/react-router";
import {
  Bell,
  FileBadge,
  FileKey,
  FileText,
  GitCompare,
  Inbox,
  Landmark,
  LayoutDashboard,
  PenTool,
  Search,
  Settings,
  Shield,
  ShieldCheck
} from "lucide-react";

import { ResourceIcon, SidebarCollapsibleGroup } from "@app/components/v3";
import { useProject, useProjectPermission } from "@app/context";
import { useListWorkspacePkiAlerts } from "@app/hooks/api";
import {
  APPLICATION_POLICY_TYPES,
  approvalPolicyQuery,
  ApprovalPolicyScope,
  ApprovalPolicyType
} from "@app/hooks/api/approvalPolicies";
import { approvalRequestQuery } from "@app/hooks/api/approvalRequests";
import { ApprovalRequestStatus, TApprovalRequest } from "@app/hooks/api/approvalRequests/types";
import { useCertManagerInstanceState } from "@app/hooks/api/certManagerInstance";
import { useGetPkiAlertsV2 } from "@app/hooks/api/pkiAlertsV2";
import { useListPkiSyncs } from "@app/hooks/api/pkiSyncs";

import { ProjectNavList } from "./ProjectNavLink";
import type { NavItem, Submenu } from "./types";

const REQUESTS_INBOX_POLICY_TYPES = [
  ...APPLICATION_POLICY_TYPES,
  ApprovalPolicyType.CertCodeSigning
] as const;

const countPendingRequests = (requests: TApprovalRequest[]) =>
  requests.filter((r) => r.status === ApprovalRequestStatus.Pending).length;

const sumPendingCounts = (results: UseQueryResult<number>[]) =>
  results.reduce((sum, { data = 0 }) => sum + data, 0);

export const CertManagerNav = ({
  onSubmenuOpen
}: {
  onSubmenuOpen: (submenu: Submenu) => void;
}) => {
  const { hasProjectRole } = useProjectPermission();
  const { currentProject } = useProject();
  const { search: locationSearch } = useLocation();
  const hasSignerContext = Boolean((locationSearch as { signerId?: string })?.signerId);
  const isCertManagerAdmin = hasProjectRole("admin");
  const projectId = currentProject?.id ?? "";
  const { data: certManagerInstance } = useCertManagerInstanceState();
  // Hide only when the query has resolved AND the project is confirmed legacy. While the query
  // is in flight (data === undefined), stay optimistic so users on the active project don't see
  // the Applications group flicker in on first paint.
  const isLegacyCertManagerProject =
    certManagerInstance !== undefined && certManagerInstance.activeProjectId !== projectId;

  const { data: v2AlertsData } = useGetPkiAlertsV2(
    {},
    { enabled: isCertManagerAdmin && Boolean(projectId) }
  );
  const { data: v1AlertsData } = useListWorkspacePkiAlerts({
    projectId: isCertManagerAdmin ? projectId : ""
  });
  const { data: syncs } = useListPkiSyncs(projectId, {
    enabled: isCertManagerAdmin && Boolean(projectId)
  });
  const { data: policies } = useQuery({
    ...approvalPolicyQuery.list({
      scope: ApprovalPolicyScope.Project,
      scopeId: projectId,
      policyType: ApprovalPolicyType.CertRequest
    }),
    enabled: isCertManagerAdmin && Boolean(projectId)
  });
  const pendingRequestsCount = useQueries({
    queries: REQUESTS_INBOX_POLICY_TYPES.map((policyType) => ({
      ...approvalRequestQuery.list({
        scope: ApprovalPolicyScope.Project,
        scopeId: projectId,
        policyType
      }),
      enabled: Boolean(projectId),
      select: countPendingRequests
    })),
    combine: sumPendingCounts
  });

  const hasLegacyAlerts =
    Boolean(v2AlertsData?.alerts?.some((a) => !a.applicationId)) ||
    Boolean(v1AlertsData?.alerts?.length);
  const hasLegacySyncs = Boolean(syncs?.some((s) => !s.applicationId));
  const hasLegacyPolicies = Boolean(policies?.some((p) => !p.scopeType));
  const hasAnyLegacy = hasLegacyAlerts || hasLegacySyncs || hasLegacyPolicies;

  const overviewItems: NavItem[] = [
    { label: "仪表盘", icon: LayoutDashboard, pathSuffix: "overview" },
    { label: "资产清单", icon: FileKey, pathSuffix: "inventory" },
    {
      label: "发现",
      icon: Search,
      pathSuffix: "discovery",
      activeMatch: /\/discovery/
    },
    {
      label: "审批请求",
      icon: Inbox,
      pathSuffix: "requests",
      badgeCount: pendingRequestsCount || undefined
    }
  ];

  const detailPathRegex = /\/(certificate-profiles|certificate-policies|ca)\//;

  const isApplicationSourcedDetail = (
    pathname: string,
    search: Record<string, unknown>
  ): boolean => {
    if (!detailPathRegex.test(pathname)) return false;
    const { from, profileFrom } = search as { from?: string; profileFrom?: string };
    return from === "application" || (from === "profile" && profileFrom === "application");
  };

  const applicationItems: NavItem[] = [
    {
      label: "应用",
      icon: ResourceIcon,
      pathSuffix: "applications",
      activeMatch: (pathname, search) => isApplicationSourcedDetail(pathname, search)
    }
  ];

  const codeSigningItems: NavItem[] = [
    {
      label: "签名者",
      icon: PenTool,
      pathSuffix: "code-signing",
      activeMatch: hasSignerContext ? /\/code-signing|\/approvals\/[^/]+/ : /\/code-signing/
    }
  ];

  const certificateResourcesItems: NavItem[] = [
    {
      label: "证书颁发机构",
      icon: Landmark,
      pathSuffix: "certificate-authorities",
      activeMatch: (pathname, search) =>
        /\/ca\//.test(pathname) && !isApplicationSourcedDetail(pathname, search)
    },
    {
      label: "证书策略",
      icon: ShieldCheck,
      pathSuffix: "certificate-policies",
      exactPath: true,
      activeMatch: (pathname, search) =>
        /\/certificate-policies\//.test(pathname) && !isApplicationSourcedDetail(pathname, search)
    },
    {
      label: "证书配置文件",
      icon: FileBadge,
      pathSuffix: "certificate-profiles",
      exactPath: true,
      activeMatch: (pathname, search) =>
        /\/certificate-profiles\//.test(pathname) && !isApplicationSourcedDetail(pathname, search)
    }
  ];

  const legacyItems: NavItem[] = [
    { label: "告警", icon: Bell, pathSuffix: "alerting", hidden: !hasLegacyAlerts },
    {
      label: "审批策略",
      icon: ShieldCheck,
      pathSuffix: "approvals",
      search: { selectedTab: "policies" },
      hidden: !hasLegacyPolicies
    },
    {
      label: "证书同步",
      icon: GitCompare,
      pathSuffix: "integrations",
      search: { selectedTab: "pki-syncs" },
      hidden: !hasLegacySyncs
    }
  ];

  const administrationItems: NavItem[] = [
    {
      label: "访问控制",
      icon: Shield,
      pathSuffix: "access-management",
      activeMatch: /\/access-management|\/groups\/|\/identities\/|\/members\/|\/roles\//
    },
    { label: "审计日志", icon: FileText, pathSuffix: "audit-logs" },
    { label: "设置", icon: Settings, pathSuffix: "settings" }
  ];

  const generalItemsForRole = isCertManagerAdmin
    ? overviewItems
    : overviewItems.filter((item) => item.pathSuffix === "requests");

  return (
    <>
      <ProjectNavList items={generalItemsForRole} onSubmenuOpen={onSubmenuOpen} />
      {isLegacyCertManagerProject ? null : (
        <SidebarCollapsibleGroup label="应用">
          <ProjectNavList items={applicationItems} onSubmenuOpen={onSubmenuOpen} />
        </SidebarCollapsibleGroup>
      )}
      <SidebarCollapsibleGroup label="代码签名">
        <ProjectNavList items={codeSigningItems} onSubmenuOpen={onSubmenuOpen} />
      </SidebarCollapsibleGroup>
      {isCertManagerAdmin ? (
        <SidebarCollapsibleGroup label="证书资源">
          <ProjectNavList items={certificateResourcesItems} onSubmenuOpen={onSubmenuOpen} />
        </SidebarCollapsibleGroup>
      ) : null}
      {isCertManagerAdmin && hasAnyLegacy ? (
        <SidebarCollapsibleGroup label="旧版" defaultOpen={false}>
          <ProjectNavList items={legacyItems} onSubmenuOpen={onSubmenuOpen} />
        </SidebarCollapsibleGroup>
      ) : null}
      {isCertManagerAdmin ? (
        <SidebarCollapsibleGroup label="管理">
          <ProjectNavList items={administrationItems} onSubmenuOpen={onSubmenuOpen} />
        </SidebarCollapsibleGroup>
      ) : null}
    </>
  );
};
