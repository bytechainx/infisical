import { useState } from "react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { FilterIcon, PlugIcon, TriangleAlertIcon } from "lucide-react";

import { PersonalValuesDialog } from "@app/components/agent-vault/PersonalValuesDialog";
import { ServiceSheet } from "@app/components/agent-vault/service-sheet";
import { ServicesCard, ServiceSortColumn } from "@app/components/agent-vault/ServicesCard";
import { PageTitle } from "@app/components/PageTitle";
import {
  Alert,
  AlertAction,
  AlertDescription,
  Button,
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuTrigger,
  IconButton,
  PageHeader
} from "@app/components/v3";
import { useProject, useProjectPermission } from "@app/context";
import { canManageAgentVaultServices } from "@app/helpers/agentVaultPermissions";
import {
  getUserTablePreference,
  PreferenceKey,
  setUserTablePreference
} from "@app/helpers/userTablePreferences";
import { useDebounce, useResetPageHelper } from "@app/hooks";
import {
  useListAgentVaultServices,
  useListGrantedAgentVaultServicesRequiringSetup
} from "@app/hooks/api/agentVault";
import { TAgentVaultService } from "@app/hooks/api/agentVault/types";
import { ProjectType } from "@app/hooks/api/projects/types";

import { ConnectAppButton, useAgentVaultMcpEndpoints } from "./components/ConnectAppButton";

const ORDER_BY: Record<ServiceSortColumn, "name" | "type" | "createdAt"> = {
  [ServiceSortColumn.Name]: "name",
  [ServiceSortColumn.Type]: "type",
  // Target isn't sortable on this page, so it never reaches the server.
  [ServiceSortColumn.Target]: "name",
  [ServiceSortColumn.Created]: "createdAt"
};

export const AgentVaultServicesPage = () => {
  const { projectId } = useProject();
  const { permission } = useProjectPermission();
  const canManageServices = canManageAgentVaultServices(permission);

  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebounce(search);
  const [sortColumn, setSortColumn] = useState(ServiceSortColumn.Name);
  const [sortDirection, setSortDirection] = useState<"ascending" | "descending">("ascending");
  const [page, setPage] = useState(1);
  // In the URL, so the Access Bundles banner can open the page filtered and a reload keeps the filter.
  const navigate = useNavigate({
    from: "/organizations/$orgId/projects/agent-vault/$projectId/services"
  });
  const { requiresSetup } = useSearch({
    from: "/_authenticate/_inject-org-details/_org-layout/organizations/$orgId/projects/agent-vault/$projectId/_agent-vault-layout/services"
  });
  const onlyRequiringSetup = Boolean(requiresSetup);
  const toggleRequiringSetup = () => {
    navigate({
      search: { requiresSetup: !onlyRequiringSetup || undefined },
      replace: true
    });
    setPage(1);
  };
  const [perPage, setPerPage] = useState(() =>
    getUserTablePreference("agentVaultServicesTable", PreferenceKey.PerPage, 20)
  );

  const { data, isPending, isError, refetch } = useListAgentVaultServices(projectId, {
    search: debouncedSearch.trim() || undefined,
    requiresSetup: onlyRequiringSetup || undefined,
    orderBy: ORDER_BY[sortColumn],
    orderDirection: sortDirection === "ascending" ? "asc" : "desc",
    limit: perPage,
    offset: (page - 1) * perPage
  });
  const totalCount = data?.totalCount ?? 0;
  useResetPageHelper({ totalCount, offset: (page - 1) * perPage, setPage });

  // Counted over the bundles granted to the caller, the same count the sidebar shows.
  const { data: requiringSetup } = useListGrantedAgentVaultServicesRequiringSetup(projectId);
  const requiringSetupCount = requiringSetup?.totalCount ?? 0;
  const firstRequiringSetup = requiringSetup?.services[0];

  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [serviceToEdit, setServiceToEdit] = useState<TAgentVaultService | null>(null);
  const [serviceToSetUp, setServiceToSetUp] = useState<TAgentVaultService | null>(null);
  const mcpEndpoints = useAgentVaultMcpEndpoints();

  return (
    <div className="mx-auto mb-6 flex w-full max-w-8xl flex-col">
      <PageTitle title="服务" />

      <PageHeader
        scope={ProjectType.AgentVault}
        icon={PlugIcon}
        title="服务"
        description={
          canManageServices
            ? "只需定义一次各个 API、MCP 服务器、数据库和 SSH 服务器，随后即可将其添加到所需的访问包中。"
            : "您的访问包为您提供的服务，以及每项服务需要您提供的个人值。"
        }
      >
        <ConnectAppButton {...mcpEndpoints} />
      </PageHeader>

      {requiringSetupCount > 0 && firstRequiringSetup && (
        <Alert variant="warning" className="mb-6">
          <TriangleAlertIcon />
          <AlertDescription>
            <p>
              {requiringSetupCount === 1
                ? `${firstRequiringSetup.name} 需要您的个人值。`
                : `${requiringSetupCount} 个服务需要您的个人值。`}{" "}
              您的会话无法访问 {requiringSetupCount === 1 ? "它" : "它们"} 直到您设置 {requiringSetupCount === 1 ? "它" : "它们"} 完成。
            </p>
            {!onlyRequiringSetup && (
              <AlertAction>
                <Button variant="outline" size="sm" onClick={toggleRequiringSetup}>
                  查看服务
                </Button>
              </AlertAction>
            )}
          </AlertDescription>
        </Alert>
      )}

      <ServicesCard
        services={data?.services ?? []}
        canManage={canManageServices}
        marksAppAvailability={mcpEndpoints.endpoints.length > 0}
        isPending={isPending}
        onRetryLoad={isError && !data ? () => refetch() : undefined}
        emptyDescription={
          canManageServices
            ? undefined
            : "授予您的访问包中尚不包含任何服务。请联系管理员为您授予。"
        }
        onAdd={() => {
          setServiceToEdit(null);
          setIsSheetOpen(true);
        }}
        onEdit={(service) => {
          setServiceToEdit(service);
          setIsSheetOpen(true);
        }}
        onSetUp={setServiceToSetUp}
        serverPaging={{
          search,
          onSearchChange: (value) => {
            setSearch(value);
            setPage(1);
          },
          sortColumn,
          sortDirection,
          onSortChange: (column, direction) => {
            if (direction === "none") {
              setSortColumn(ServiceSortColumn.Name);
              setSortDirection("ascending");
            } else {
              setSortColumn(column);
              setSortDirection(direction);
            }
            setPage(1);
          },
          page,
          perPage,
          totalCount,
          onChangePage: setPage,
          onChangePerPage: (newPerPage) => {
            setPerPage(newPerPage);
            setPage(1);
            setUserTablePreference("agentVaultServicesTable", PreferenceKey.PerPage, newPerPage);
          },
          isFiltered: onlyRequiringSetup,
          filters: (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <IconButton
                  aria-label="筛选服务"
                  variant={onlyRequiringSetup ? "av" : "outline"}
                >
                  <FilterIcon />
                </IconButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>个人值</DropdownMenuLabel>
                <DropdownMenuCheckboxItem
                  checked={onlyRequiringSetup}
                  onClick={(e) => {
                    e.preventDefault();
                    toggleRequiringSetup();
                  }}
                >
                  <TriangleAlertIcon className="text-warning" />
                  需要配置
                </DropdownMenuCheckboxItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )
        }}
      />

      {canManageServices && (
        <ServiceSheet isOpen={isSheetOpen} onOpenChange={setIsSheetOpen} service={serviceToEdit} />
      )}

      <PersonalValuesDialog
        target={serviceToSetUp ? { service: serviceToSetUp } : null}
        onOpenChange={(isOpen) => {
          if (!isOpen) setServiceToSetUp(null);
        }}
      />
    </div>
  );
};
