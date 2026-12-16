import { Link, useNavigate, useParams, useSearch } from "@tanstack/react-router";
import {
  ChevronLeftIcon,
  CopyIcon,
  DatabaseIcon,
  EllipsisIcon,
  ScanSearchIcon
} from "lucide-react";

import { copyToClipboardOrNotify, createNotification } from "@app/components/notifications";
import { PageTitle } from "@app/components/PageTitle";
import { ProjectPermissionCan } from "@app/components/permissions";
import {
  Badge,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  PageHeader,
  PageLoader,
  ProviderIcon,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger
} from "@app/components/v3";
import { ROUTE_PATHS } from "@app/const/routes";
import { ProjectPermissionSub, useProjectPermission } from "@app/context";
import {
  ProjectPermissionSecretScanningDataSourceActions,
  ProjectPermissionSecretScanningFindingActions
} from "@app/context/ProjectPermissionContext/types";
import {
  RESOURCE_DESCRIPTION_HELPER,
  SECRET_SCANNING_DATA_SOURCE_MAP
} from "@app/helpers/secretScanningV2";
import { OrderByDirection } from "@app/hooks/api/generic/types";
import { ProjectType } from "@app/hooks/api/projects/types";
import {
  SecretScanningDataSource,
  SecretScanningFindingOrderBy,
  SecretScanningFindingStatus,
  useGetSecretScanningDataSource,
  useListSecretScanningFindings,
  useTriggerSecretScanningDataSource
} from "@app/hooks/api/secretScanningV2";

import { DataSourceStatusBadge } from "../components/DataSourceStatusBadge";
import { SecretScanningFindingsTable } from "../components/findings";
import {
  SecretScanningDataSourceSettings,
  SecretScanningResourcesTable,
  SecretScanningScanTable
} from "./components";
import { DataSourceTab } from "./data-source-tabs";

const PageContent = () => {
  const navigate = useNavigate();
  const { permission } = useProjectPermission();
  const { type, dataSourceId, orgId } = useParams({
    from: ROUTE_PATHS.SecretScanning.DataSourceByIdPage.id,
    select: (params) => ({
      ...params,
      type: params.type as SecretScanningDataSource
    })
  });
  const { selectedTab = DataSourceTab.Findings, resourceId } = useSearch({
    from: ROUTE_PATHS.SecretScanning.DataSourceByIdPage.id
  });

  const canReadFindings = permission.can(
    ProjectPermissionSecretScanningFindingActions.Read,
    ProjectPermissionSub.SecretScanningFindings
  );

  const { data: dataSource, isPending } = useGetSecretScanningDataSource({ type, dataSourceId });

  const { data: unresolvedFindings } = useListSecretScanningFindings(
    {
      projectId: dataSource?.projectId ?? "",
      dataSourceId,
      status: SecretScanningFindingStatus.Unresolved,
      orderBy: SecretScanningFindingOrderBy.CreatedAt,
      orderDirection: OrderByDirection.DESC,
      offset: 0,
      limit: 1
    },
    { enabled: Boolean(dataSource) && canReadFindings, refetchInterval: 30000 }
  );

  const triggerDataSourceScan = useTriggerSecretScanningDataSource();

  const details = SECRET_SCANNING_DATA_SOURCE_MAP[type];

  if (isPending) return <PageLoader />;

  if (!dataSource) {
    return (
      <div className="flex h-full w-full items-center justify-center px-20">
        <Empty className="max-w-2xl border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <DatabaseIcon />
            </EmptyMedia>
            <EmptyTitle>未找到数据源</EmptyTitle>
            <EmptyDescription>
              未找到 {details.name ?? "密钥扫描"} ID 为{" "}
              {dataSourceId}.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      </div>
    );
  }

  const resourceDetails = RESOURCE_DESCRIPTION_HELPER[dataSource.type];
  const unresolvedCount = unresolvedFindings?.totalCount ?? 0;

  const handleTabChange = (tab: DataSourceTab) =>
    navigate({
      to: ROUTE_PATHS.SecretScanning.DataSourceByIdPage.path,
      params: { orgId, type, dataSourceId },
      search: { selectedTab: tab }
    });

  const handleFindingsResourceChange = (nextResourceId: string | null) =>
    navigate({
      to: ROUTE_PATHS.SecretScanning.DataSourceByIdPage.path,
      params: { orgId, type, dataSourceId },
      search: { selectedTab: DataSourceTab.Findings, resourceId: nextResourceId ?? undefined },
      replace: true
    });

  const handleCopyId = async () => {
    if (!(await copyToClipboardOrNotify(dataSource.id))) return;
    createNotification({ text: "数据源 ID 已复制到剪贴板", type: "info" });
  };

  const handleTriggerScan = async () => {
    await triggerDataSourceScan.mutateAsync({
      dataSourceId: dataSource.id,
      type: dataSource.type,
      projectId: dataSource.projectId
    });

    createNotification({
      text: `已触发对“${dataSource.name}”的扫描`,
      type: "success"
    });
  };

  return (
    <div className="h-full bg-page">
      <div className="mx-auto flex flex-col justify-between bg-page text-foreground-inverse">
        <div className="mx-auto mb-6 w-full max-w-8xl">
          <PageHeader
            scope={ProjectType.SecretScanning}
            backLink={
              <Link to="/organizations/$orgId/secret-scanning/data-sources" params={{ orgId }}>
                <ChevronLeftIcon size={16} />
                数据源
              </Link>
            }
            title={
              <span className="inline-flex max-w-full items-center gap-x-3">
                <span className="truncate" title={dataSource.name}>
                  {dataSource.name}
                </span>
                <Badge variant="neutral">
                  <ProviderIcon
                    alt={`${details.name} 数据源`}
                    icon={details.image}
                    className="size-3"
                  />
                  {details.name}
                </Badge>
                <DataSourceStatusBadge dataSource={dataSource} />
              </span>
            }
            description={
              dataSource.connection
                ? `已通过应用连接 ${dataSource.connection.name} 连接`
                : `${details.name} 数据源`
            }
          >
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline">
                  选项
                  <EllipsisIcon />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={handleCopyId}>
                  <CopyIcon />
                  复制数据源 ID
                </DropdownMenuItem>
                <ProjectPermissionCan
                  I={ProjectPermissionSecretScanningDataSourceActions.TriggerScans}
                  a={ProjectPermissionSub.SecretScanningDataSources}
                >
                  {(isAllowed: boolean) => (
                    <DropdownMenuItem
                      isDisabled={
                        !isAllowed || dataSource.isDisconnected || triggerDataSourceScan.isPending
                      }
                      onClick={handleTriggerScan}
                    >
                      <ScanSearchIcon />
                      全部扫描 {resourceDetails.pluralTitle}
                    </DropdownMenuItem>
                  )}
                </ProjectPermissionCan>
              </DropdownMenuContent>
            </DropdownMenu>
          </PageHeader>
          <Tabs value={selectedTab} onValueChange={(tab) => handleTabChange(tab as DataSourceTab)}>
            <TabsList variant="ss" aria-label="数据源分段">
              <TabsTrigger value={DataSourceTab.Findings}>
                发现项
                {unresolvedCount > 0 && <Badge variant="danger">{unresolvedCount}</Badge>}
              </TabsTrigger>
              <TabsTrigger value={DataSourceTab.Resources}>
                {resourceDetails.pluralTitle}
              </TabsTrigger>
              <TabsTrigger value={DataSourceTab.ScanHistory}>扫描历史</TabsTrigger>
              <TabsTrigger value={DataSourceTab.Settings}>设置</TabsTrigger>
            </TabsList>
            <TabsContent value={DataSourceTab.Findings}>
              <ProjectPermissionCan
                renderGuardBanner
                passThrough={false}
                I={ProjectPermissionSecretScanningFindingActions.Read}
                a={ProjectPermissionSub.SecretScanningFindings}
              >
                <SecretScanningFindingsTable
                  key={dataSource.id}
                  dataSource={dataSource}
                  resourceId={resourceId ?? null}
                  onResourceIdChange={handleFindingsResourceChange}
                  description="此数据源中检测到的密钥。"
                />
              </ProjectPermissionCan>
            </TabsContent>
            <TabsContent value={DataSourceTab.Resources}>
              <SecretScanningResourcesTable dataSource={dataSource} />
            </TabsContent>
            <TabsContent value={DataSourceTab.ScanHistory}>
              <SecretScanningScanTable dataSource={dataSource} />
            </TabsContent>
            <TabsContent value={DataSourceTab.Settings}>
              <SecretScanningDataSourceSettings
                dataSource={dataSource}
                onDeleted={() =>
                  navigate({
                    to: "/organizations/$orgId/secret-scanning/data-sources",
                    params: { orgId }
                  })
                }
              />
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
};

export const SecretScanningDataSourceByIdPage = () => {
  return (
    <>
      <PageTitle title="密钥扫描数据源" />
      <link rel="icon" href="/infisical.ico" />
      <ProjectPermissionCan
        renderGuardBanner
        passThrough={false}
        I={ProjectPermissionSecretScanningDataSourceActions.Read}
        a={ProjectPermissionSub.SecretScanningDataSources}
      >
        <PageContent />
      </ProjectPermissionCan>
    </>
  );
};
