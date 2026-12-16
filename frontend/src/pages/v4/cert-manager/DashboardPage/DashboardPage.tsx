import { useState } from "react";
import { Button } from "@infisical/cipher/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger
} from "@infisical/cipher/ui/collapsible";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Grid, Inline, Stack } from "@infisical/cipher/ui/layout";
import { Loader } from "@infisical/cipher/ui/loader";
import { PageHeader } from "@infisical/cipher/ui/page-header";
import { Skeleton } from "@infisical/cipher/ui/skeleton";
import { Heading } from "@infisical/cipher/ui/text";
import { TooltipProvider } from "@infisical/cipher/ui/tooltip";
import { Navigate, useParams } from "@tanstack/react-router";

import { PageTitle } from "@app/components/PageTitle";
import {
  ProjectPermissionCertificateActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import { useLocalStorageState } from "@app/hooks";
import { certKeyAlgorithmToNameMap, isPqcAlgorithm } from "@app/hooks/api/certificates/constants";
import type { TDashboardDistribution, TDashboardStats } from "@app/hooks/api/certificates/types";

import { AccessRestricted, projectPermission } from "../../access/ui";
import { useV4Adapter } from "../../data/adapters";
import { v4Path } from "../../links";
import { CertManagerNotSetUp, useCertManagerProjectId } from "../components/certificate";
import { enrollmentLabel } from "../InventoryPage/inventory-filters";
import { AlgorithmReadiness } from "./components/AlgorithmReadiness";
import { AttentionList } from "./components/AttentionList";
import { CodeSigningSection } from "./components/CodeSigningSection";
import type { InventoryFilters } from "./components/dashboard.utils";
import { DonutCard, type DonutSlice } from "./components/DonutCard";
import { StatusBand, StatusBandLoading } from "./components/StatusBand";
import { TrendCard } from "./components/TrendCard";
import { ValidityReadinessSection } from "./components/ValidityReadinessSection";

const foldTail = (
  data: TDashboardDistribution[],
  format: (label: string) => string,
  filtersOf: (entry: TDashboardDistribution) => InventoryFilters | undefined
): DonutSlice[] =>
  data
    .filter((entry) => entry.count > 0)
    .sort((a, b) => b.count - a.count)
    .map((entry) => ({
      label: format(entry.label),
      count: entry.count,
      filters: filtersOf(entry)
    }));

const algorithmName = (label: string) =>
  (certKeyAlgorithmToNameMap as Record<string, string>)[label] ?? label.replace(/_/g, " ");

const expirationSlices = (stats: TDashboardStats): DonutSlice[] => {
  const count = (buckets: string[]) => {
    const wanted = new Set(buckets);
    return stats.expirationBuckets
      .filter((entry) => wanted.has(entry.bucket))
      .reduce((sum, entry) => sum + entry.count, 0);
  };
  return [
    {
      label: "7 天以内",
      count: count(["expired", "0-7d"]),
      color: "var(--cipher-bad)",
      filters: { filterExpiresDays: "7" }
    },
    {
      label: "7 至 30 天",
      count: count(["8-30d"]),
      color: "var(--cipher-warn)",
      filters: { filterExpiresAfterDays: "7", filterExpiresDays: "30" }
    },
    {
      label: "超过 30 天",
      count: count(["31-60d", "61-90d", "90d+"]),
      color: "var(--cipher-ok)",
      filters: { filterExpiresAfterDays: "30" }
    }
  ];
};

const pqcSlices = (stats: TDashboardStats): DonutSlice[] => {
  const sum = (pqc: boolean) =>
    stats.distributions.byAlgorithm
      .filter((entry) => isPqcAlgorithm(entry.label) === pqc)
      .reduce((total, entry) => total + entry.count, 0);
  return [
    {
      label: "PQC 就绪",
      count: sum(true),
      color: "var(--cipher-ok)",
      filters: { viewId: "system-pqc" }
    },
    {
      label: "经典",
      count: sum(false),
      color: "var(--chart-2)",
      filters: { viewId: "system-non-pqc" }
    }
  ];
};

const BreakdownSection = ({ stats, projectId }: { stats: TDashboardStats; projectId: string }) => {
  const adapter = useV4Adapter("certificates");
  const [pqcTrendRange, setPqcTrendRange] = useState("30d");
  const { data: pqcTrend } = adapter.usePqcTrend(projectId, pqcTrendRange);
  const [isBreakdownOpen, setIsBreakdownOpen] = useLocalStorageState(
    "certManagerDashboardBreakdownOpen",
    true
  );
  return (
    <Collapsible open={isBreakdownOpen} onOpenChange={setIsBreakdownOpen}>
      <Stack gap={16}>
        <Inline gap={12} justify="between">
          <Heading level={2}>明细</Heading>
          <CollapsibleTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              iconRight={isBreakdownOpen ? "chev-down" : "chev-right"}
              aria-label={isBreakdownOpen ? "隐藏明细" : "显示明细"}
            >
              {isBreakdownOpen ? "隐藏" : "显示"}
            </Button>
          </CollapsibleTrigger>
        </Inline>
        <CollapsibleContent>
          <Stack gap={32}>
            <Stack gap={16}>
              <Heading level={3} size="subsection">
                分布
              </Heading>
              <Grid gap={16} columns={2}>
                <DonutCard
                  title="按注册方式"
                  label="注册方式"
                  slices={foldTail(
                    stats.distributions.byEnrollmentMethod,
                    (label) => (enrollmentLabel as Record<string, string>)[label] ?? label,
                    (entry) =>
                      entry.label === "Other" ? undefined : { filterEnrollmentType: entry.label }
                  )}
                />
                <DonutCard
                  title="按算法"
                  label="算法"
                  slices={foldTail(stats.distributions.byAlgorithm, algorithmName, (entry) =>
                    entry.label === "Unknown" ? undefined : { filterKeyAlgorithm: entry.label }
                  )}
                />
                <DonutCard
                  title="按签发 CA"
                  label="签发 CA"
                  slices={foldTail(
                    stats.distributions.byCA,
                    (label) => label,
                    (entry) => (entry.id ? { filterCaId: entry.id } : undefined)
                  )}
                />
                <DonutCard
                  title="按距离过期时间"
                  label="过期剩余时间"
                  emptyTitle="暂无过期数据"
                  slices={expirationSlices(stats)}
                />
              </Grid>
            </Stack>
            <ValidityReadinessSection stats={stats} projectId={projectId} />
            {stats.totals.total > 0 && (
              <Stack gap={16}>
                <Heading level={3} size="subsection">
                  后量子就绪度
                </Heading>
                <Grid gap={16} columns={2}>
                  <DonutCard title="PQC 就绪度" label="算法类型" slices={pqcSlices(stats)}>
                    <AlgorithmReadiness stats={stats} />
                  </DonutCard>
                  <TrendCard
                    title="PQC 采用情况"
                    data={pqcTrend?.periods}
                    range={pqcTrendRange}
                    onRangeChange={setPqcTrendRange}
                    emptyTitle="此时间段内未签发任何证书"
                    series={[
                      { key: "pqc", label: "PQC 就绪", color: "var(--cipher-ok)" },
                      {
                        key: "nonPqc",
                        label: "经典",
                        color: "var(--chart-2)",
                        dashed: true
                      }
                    ]}
                  />
                </Grid>
              </Stack>
            )}
            <CodeSigningSection projectId={projectId} />
          </Stack>
        </CollapsibleContent>
      </Stack>
    </Collapsible>
  );
};

const Dashboard = () => {
  const { orgId } = useParams({ from: "/v4/organizations/$orgId/cert-manager/overview" });
  const adapter = useV4Adapter("certificates");
  const { projectId, isPending: isProjectPending } = useCertManagerProjectId(orgId);
  const id = projectId ?? "";
  const [trendRange, setTrendRange] = useState("30d");
  const access = adapter.useProjectPermission({ projectId: id });
  const {
    data: stats,
    isPending: isStatsPending,
    error: statsError
  } = adapter.useDashboardStats(id);
  const { data: trend } = adapter.useActivityTrend(id, trendRange);
  const { data: weekTrend } = adapter.useActivityTrend(id, "7d");
  const { data: history } = adapter.useStatusHistory(id);

  if (isProjectPending) return <Loader size="page" label="正在加载仪表盘" />;
  if (!projectId) return <CertManagerNotSetUp orgId={orgId} />;
  if (access.isPending) return <Loader size="page" label="正在加载仪表盘" />;

  const isAdmin = access.data?.memberships.some((membership) =>
    membership.roles.some((role) => role.role === "admin")
  );
  if (!isAdmin)
    return (
      <Navigate
        replace
        to={v4Path("/organizations/$orgId/cert-manager/applications")}
        params={{ orgId }}
      />
    );

  const canRead = access.data?.permission.can(
    ProjectPermissionCertificateActions.Read,
    ProjectPermissionSub.Certificates
  );

  let body;
  if (!canRead)
    body = (
      <AccessRestricted
        missing={[
          projectPermission(
            ProjectPermissionCertificateActions.Read,
            ProjectPermissionSub.Certificates
          )
        ]}
      />
    );
  else if (statsError)
    body = (
      <EmptyState
        icon="alert"
        title="证书统计信息加载失败"
        description="请重新加载页面并重试。"
      />
    );
  else if (isStatsPending || !stats)
    body = (
      <Stack gap={32} role="status" aria-label="正在加载证书统计信息">
        <StatusBandLoading />
        <Skeleton height={256} />
      </Stack>
    );
  else
    body = (
      <Stack gap={32}>
        <StatusBand
          stats={stats}
          history={history}
          issuedThisWeek={weekTrend?.periods
            .slice(-7)
            .reduce((sum, period) => sum + period.issued, 0)}
        />
        <AttentionList stats={stats} />
        <TrendCard
          title="证书活动"
          data={trend?.periods}
          range={trendRange}
          onRangeChange={setTrendRange}
          emptyTitle="此时间段内无活动"
          series={[
            { key: "issued", label: "已签发", color: "var(--chart-1)" },
            { key: "expired", label: "已过期", color: "var(--cipher-bad)", dashed: true },
            { key: "revoked", label: "已撤销", color: "var(--chart-2)", dashed: true },
            { key: "renewed", label: "已续订", color: "var(--cipher-ok)" }
          ]}
        />
        <BreakdownSection stats={stats} projectId={projectId} />
      </Stack>
    );

  return (
    <TooltipProvider>
      <Stack gap={24}>
        <PageHeader title="仪表盘" />
        {body}
      </Stack>
    </TooltipProvider>
  );
};

export const DashboardPage = () => (
  <>
    <PageTitle title="证书仪表盘" />
    <Dashboard />
  </>
);
