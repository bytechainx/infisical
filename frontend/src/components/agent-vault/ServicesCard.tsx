import { ReactNode, useMemo, useState } from "react";
import { linkOptions } from "@tanstack/react-router";
import { format } from "date-fns";
import {
  ChevronDownIcon,
  CircleCheckIcon,
  KeyIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  TrashIcon,
  TriangleAlertIcon,
  UnlinkIcon
} from "lucide-react";
import { twMerge } from "tailwind-merge";

import {
  MCP_APP_UNAVAILABLE_LABEL,
  mcpAppUnavailableReason
} from "@app/components/agent-vault/mcpAppAvailability";
import { nativeTargetText } from "@app/components/agent-vault/nativeServiceMeta";
import { OAuthStatusBadge } from "@app/components/agent-vault/service-sheet/OAuthStatus";
import {
  displayHostPattern,
  hostPatternOf,
  isNativeService,
  SERVICE_TYPE_LABELS
} from "@app/components/agent-vault/service-sheet/serviceSchema";
import { ServiceIcon } from "@app/components/agent-vault/ServiceIconStack";
import { createNotification } from "@app/components/notifications";
import {
  Badge,
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmationAlertDialog,
  DocumentationLinkBadge,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  IconButton,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  OverflowBadgeList,
  Pagination,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { useOrganization, useProject } from "@app/context";
import {
  AgentVaultCredentialType,
  AgentVaultOauthStatus,
  AgentVaultServiceType,
  useDeleteAgentVaultService,
  useRemoveAgentVaultAccessBundleService
} from "@app/hooks/api/agentVault";
import { TAgentVaultBundleRef, TAgentVaultService } from "@app/hooks/api/agentVault/types";
import { AgentVaultDocsUrls } from "@app/pages/agent-vault/agent-vault-docs-urls";

export enum ServiceSortColumn {
  Name = "name",
  Type = "type",
  Target = "target",
  Created = "created"
}

const targetOf = (service: TAgentVaultService) => {
  if (isNativeService(service)) return nativeTargetText(service);
  return service.type === AgentVaultServiceType.Mcp ? service.serverUrl : service.hostPattern;
};

// The host, not the shown URL, so MCP servers sort among the HTTP hosts instead of together under "https".
const sortTargetOf = (service: TAgentVaultService) =>
  isNativeService(service) ? service.host : service.hostPattern;

const SORT_COMPARATORS: Record<
  ServiceSortColumn,
  (a: TAgentVaultService, b: TAgentVaultService) => number
> = {
  [ServiceSortColumn.Name]: (a, b) => a.name.localeCompare(b.name),
  [ServiceSortColumn.Type]: (a, b) => a.type.localeCompare(b.type),
  [ServiceSortColumn.Target]: (a, b) => sortTargetOf(a).localeCompare(sortTargetOf(b)),
  [ServiceSortColumn.Created]: (a, b) =>
    new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
};

type TListedService = TAgentVaultService & { accessBundles?: TAgentVaultBundleRef[] };

export type TServicesServerPaging = {
  search: string;
  onSearchChange: (search: string) => void;
  sortColumn: ServiceSortColumn;
  sortDirection: "ascending" | "descending";
  onSortChange: (column: ServiceSortColumn, direction: "ascending" | "descending" | "none") => void;
  page: number;
  perPage: number;
  totalCount: number;
  onChangePage: (page: number) => void;
  onChangePerPage: (perPage: number) => void;
  // Filters the page owns, shown beside the search.
  filters?: ReactNode;
  // Whether a filter other than the search narrows the list, for the empty state.
  isFiltered?: boolean;
};

type Props = {
  // Set on a bundle's page: the services listed are that bundle's, and the row action takes one out of it rather
  // than deleting it from the project.
  accessBundleId?: string;
  services: TListedService[];
  canManage: boolean;
  onAdd: () => void;
  onEdit: (service: TListedService) => void;
  onSetUp: (service: TAgentVaultService) => void;
  // Set when the page lists one page of a server-side search and sort, rather than every service at once.
  serverPaging?: TServicesServerPaging;
  emptyDescription?: string;
  // The first load hasn't finished, so an empty list doesn't mean there are no services yet.
  isPending?: boolean;
  // Set when the list couldn't be read, so a failure never looks like an empty project.
  onRetryLoad?: () => void;
  // Set once an MCP gateway has connected, so the MCP services apps can't use through it say so.
  marksAppAvailability?: boolean;
};

// Two hosts is what the column fits comfortably; the rest go behind the count so the table keeps its
// width no matter how many a service covers.
const HOSTS_SHOWN = 2;

const HostsCell = ({ hostPattern }: { hostPattern: string }) => {
  const hosts = displayHostPattern(hostPattern).split(", ");
  const hidden = hosts.slice(HOSTS_SHOWN);

  return (
    <div className="flex max-w-72 items-center gap-1.5 text-sm">
      <span className="truncate">{hosts.slice(0, HOSTS_SHOWN).join(", ")}</span>
      {hidden.length > 0 && (
        <Tooltip>
          <TooltipTrigger className="shrink-0 text-muted">+{hidden.length}</TooltipTrigger>
          <TooltipContent>{hidden.join(", ")}</TooltipContent>
        </Tooltip>
      )}
    </div>
  );
};

const TargetCell = ({ service }: { service: TAgentVaultService }) => {
  if (service.type === AgentVaultServiceType.Mcp) {
    return (
      <span className="block max-w-72 truncate text-sm" title={service.serverUrl}>
        {service.serverUrl.replace(/^https:\/\//i, "")}
      </span>
    );
  }
  if (service.type === AgentVaultServiceType.Http) {
    return <HostsCell hostPattern={service.hostPattern} />;
  }
  const target = nativeTargetText(service);
  return (
    <span className="block max-w-72 truncate text-sm" title={target}>
      {target}
    </span>
  );
};

// A connection missing scopes still works for what it was granted, so it stays configured but asks to reconnect.
const PersonalSetupBadge = ({
  personalValues,
  onClick
}: {
  personalValues: NonNullable<TAgentVaultService["personalValues"]>;
  onClick: () => void;
}) => {
  if (!personalValues.isConfigured) {
    return (
      <Badge variant="warning" asChild>
        <button type="button" onClick={onClick}>
          <TriangleAlertIcon />
          需要配置
        </button>
      </Badge>
    );
  }
  if (
    personalValues.fields.some(
      (field) => field.oauth?.status === AgentVaultOauthStatus.NeedsAdditionalScopes
    )
  ) {
    return (
      <Badge variant="warning" asChild>
        <button type="button" onClick={onClick}>
          <TriangleAlertIcon />
          缺少权限范围
        </button>
      </Badge>
    );
  }
  return (
    <Badge variant="neutral" asChild>
      <button type="button" onClick={onClick}>
        <CircleCheckIcon />
        已配置
      </button>
    </Badge>
  );
};

export const ServicesCard = ({
  accessBundleId,
  services,
  canManage,
  onAdd,
  onEdit,
  onSetUp,
  serverPaging,
  emptyDescription: emptyDescriptionOverride,
  isPending = false,
  onRetryLoad,
  marksAppAvailability = false
}: Props) => {
  const { projectId } = useProject();
  const { currentOrg } = useOrganization();
  const [localSearch, setLocalSearch] = useState("");
  const search = serverPaging?.search ?? localSearch;
  const setSearch = serverPaging?.onSearchChange ?? setLocalSearch;
  const [serviceToDelete, setServiceToDelete] = useState<TListedService | null>(null);
  const deleteService = useDeleteAgentVaultService(projectId);
  const removeService = useRemoveAgentVaultAccessBundleService(projectId);
  const isBundle = Boolean(accessBundleId);

  const [localSortColumn, setSortColumn] = useState(ServiceSortColumn.Created);
  const [localSortDirection, setSortDirection] = useState<"ascending" | "descending">("descending");
  const sortColumn = serverPaging?.sortColumn ?? localSortColumn;
  const sortDirection = serverPaging?.sortDirection ?? localSortDirection;

  const displayed = useMemo(() => {
    if (serverPaging) return services;
    const term = search.trim().toLowerCase();
    // A bundle holds few services, so the type is matched by search ("mcp", "http") rather than a filter.
    const filtered = services.filter((service) =>
      [
        service.name,
        service.description ?? "",
        hostPatternOf(service) ?? "",
        targetOf(service),
        service.type,
        SERVICE_TYPE_LABELS[service.type]
      ].some((text) => text.toLowerCase().includes(term))
    );

    const ordered = [...filtered].sort(SORT_COMPARATORS[sortColumn]);
    return sortDirection === "ascending" ? ordered : ordered.reverse();
  }, [services, search, sortColumn, sortDirection, serverPaging]);

  const handleSort = (
    column: ServiceSortColumn,
    direction: "ascending" | "descending" | "none"
  ) => {
    if (serverPaging) {
      serverPaging.onSortChange(column, direction);
      return;
    }
    if (direction === "none") {
      setSortColumn(ServiceSortColumn.Created);
      setSortDirection("descending");
      return;
    }
    setSortColumn(column);
    setSortDirection(direction);
  };

  const sortIconClassName = (column: ServiceSortColumn) =>
    twMerge(
      "size-3.5 transition-transform",
      sortColumn === column && sortDirection === "descending" && "rotate-180",
      sortColumn !== column && "opacity-30"
    );

  const hasAny = serverPaging
    ? serverPaging.totalCount > 0 ||
      Boolean(serverPaging.search.trim()) ||
      Boolean(serverPaging.isFiltered)
    : services.length > 0;
  const isNarrowed = serverPaging
    ? Boolean(serverPaging.search.trim()) || Boolean(serverPaging.isFiltered)
    : Boolean(search.trim());
  let emptyDescription = "Try a different search term or filter.";
  if (!isNarrowed && emptyDescriptionOverride) emptyDescription = emptyDescriptionOverride;
  else if (!isNarrowed) {
    emptyDescription = isBundle
      ? "Add services to give this bundle access to external hosts."
      : "Add a service for each API, MCP server, database or SSH server agents need.";
  }

  const handleDelete = async () => {
    try {
      if (!serviceToDelete) return;

      if (accessBundleId) {
        await removeService.mutateAsync({ accessBundleId, serviceId: serviceToDelete.id });
      } else {
        await deleteService.mutateAsync({ serviceId: serviceToDelete.id });
      }
      createNotification({
        text: accessBundleId
          ? `已从此包中移除服务“${serviceToDelete.name}”`
          : `已删除服务“${serviceToDelete.name}”`,
        type: "success"
      });
      setServiceToDelete(null);
    } catch {
      // A failed request returns a 4xx that the global request handler surfaces as a toast
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          服务
          <DocumentationLinkBadge href={AgentVaultDocsUrls.services} />
        </CardTitle>
        <CardDescription>
          {isBundle
            ? "Agent 可通过此访问包访问的服务。每项服务在项目中只需定义一次，且可包含在任意数量的访问包中。"
            : `服务定义了代理可访问的一个 API、MCP 服务器、数据库或 SSH 服务器，以及代理用于该服务的凭据。${canManage ? " Add it to access bundles to give agents access." : ""}`}
        </CardDescription>
        {canManage && (
          <CardAction>
            <Button variant="av" onClick={onAdd}>
              <PlusIcon />
              添加服务
            </Button>
          </CardAction>
        )}
      </CardHeader>

      {hasAny && (
        <CardContent className="flex gap-2">
          <InputGroup>
            <InputGroupAddon>
              <SearchIcon />
            </InputGroupAddon>
            <InputGroupInput
              aria-label="搜索服务"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索服务..."
            />
          </InputGroup>
          {serverPaging?.filters}
        </CardContent>
      )}

      {onRetryLoad && (
        <CardContent>
          <Empty className="border">
            <EmptyHeader>
              <EmptyTitle>无法加载服务</EmptyTitle>
              <EmptyDescription>请检查您的连接并重试。</EmptyDescription>
            </EmptyHeader>
            <Button variant="outline" onClick={onRetryLoad}>
              重试
            </Button>
          </Empty>
        </CardContent>
      )}
      {!onRetryLoad && !isPending && displayed.length === 0 && (
        <CardContent>
          <Empty className="border">
            <EmptyHeader>
              <EmptyTitle>
                {isNarrowed ? "没有与您的搜索匹配的服务" : "暂无服务"}
              </EmptyTitle>
              <EmptyDescription>{emptyDescription}</EmptyDescription>
            </EmptyHeader>
            {canManage && !isNarrowed && (
              <Button variant="av" onClick={onAdd}>
                <PlusIcon />
                添加服务
              </Button>
            )}
          </Empty>
        </CardContent>
      )}
      {!onRetryLoad && (isPending || displayed.length > 0) && (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead
                isTruncatable
                className="w-2/5"
                sortDirection={sortColumn === ServiceSortColumn.Name ? sortDirection : "none"}
                onSortChange={(direction) => handleSort(ServiceSortColumn.Name, direction)}
              >
                名称
                <ChevronDownIcon className={sortIconClassName(ServiceSortColumn.Name)} />
              </TableHead>
              <TableHead
                sortDirection={sortColumn === ServiceSortColumn.Type ? sortDirection : "none"}
                onSortChange={(direction) => handleSort(ServiceSortColumn.Type, direction)}
              >
                类型
                <ChevronDownIcon className={sortIconClassName(ServiceSortColumn.Type)} />
              </TableHead>
              {serverPaging ? (
                <TableHead>目标</TableHead>
              ) : (
                <TableHead
                  sortDirection={sortColumn === ServiceSortColumn.Target ? sortDirection : "none"}
                  onSortChange={(direction) => handleSort(ServiceSortColumn.Target, direction)}
                >
                  目标
                  <ChevronDownIcon className={sortIconClassName(ServiceSortColumn.Target)} />
                </TableHead>
              )}
              {!isBundle && <TableHead>访问包</TableHead>}
              <TableHead
                sortDirection={sortColumn === ServiceSortColumn.Created ? sortDirection : "none"}
                onSortChange={(direction) => handleSort(ServiceSortColumn.Created, direction)}
              >
                已创建
                <ChevronDownIcon className={sortIconClassName(ServiceSortColumn.Created)} />
              </TableHead>
              <TableHead className="w-0" />
              <TableHead variant="action" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isPending &&
              Array.from({ length: 3 }).map((_, index) => (
                // eslint-disable-next-line react/no-array-index-key
                <TableRow key={`service-skeleton-${index}`}>
                  {Array.from({ length: isBundle ? 5 : 6 }).map((__, cell) => (
                    // eslint-disable-next-line react/no-array-index-key
                    <TableCell key={`service-skeleton-${index}-${cell}`}>
                      <Skeleton className="h-4 w-full" />
                    </TableCell>
                  ))}
                  <TableCell variant="action" />
                </TableRow>
              ))}
            {!isPending &&
              displayed.map((service) => (
                <TableRow key={service.id}>
                  <TableCell isTruncatable className="min-w-64">
                    <div className="flex items-center gap-2">
                      <ServiceIcon
                        hostPattern={hostPatternOf(service)}
                        serviceType={service.type}
                      />
                      <span className="truncate" title={service.name}>
                        {service.name}
                      </span>
                      {service.credential.type === AgentVaultCredentialType.OAuth &&
                        service.credential.status &&
                        service.credential.status !== AgentVaultOauthStatus.Connected &&
                        (service.credential.variable ? (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span>
                                <OAuthStatusBadge status={service.credential.status} />
                              </span>
                            </TooltipTrigger>
                            <TooltipContent className="max-w-xs">
                              使用 {service.credential.variable.key} 变量。请在“变量”页面上为其授权。
                            </TooltipContent>
                          </Tooltip>
                        ) : (
                          <OAuthStatusBadge status={service.credential.status} />
                        ))}
                      {marksAppAvailability && mcpAppUnavailableReason(service) && (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span>
                              <Badge variant="neutral">{MCP_APP_UNAVAILABLE_LABEL}</Badge>
                            </span>
                          </TooltipTrigger>
                          <TooltipContent className="max-w-xs">
                            {mcpAppUnavailableReason(service)} 通过 MCP 网关连接的应用暂不支持使用此功能。
                          </TooltipContent>
                        </Tooltip>
                      )}
                      {service.description && (
                        <span
                          className="min-w-0 flex-1 truncate text-sm text-muted"
                          title={service.description}
                        >
                          {service.description}
                        </span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <span className="text-sm">{SERVICE_TYPE_LABELS[service.type]}</span>
                  </TableCell>
                  <TableCell>
                    <TargetCell service={service} />
                  </TableCell>
                  {!isBundle && (
                    <TableCell>
                      {service.accessBundles?.length ? (
                        <OverflowBadgeList
                          items={service.accessBundles}
                          getKey={(bundle) => bundle.id}
                          getLabel={(bundle) => bundle.name}
                          getLinkProps={(bundle) =>
                            linkOptions({
                              to: "/organizations/$orgId/projects/agent-vault/$projectId/access-bundles/$accessBundleId",
                              params: { orgId: currentOrg.id, projectId, accessBundleId: bundle.id }
                            })
                          }
                        />
                      ) : (
                        <span className="text-sm text-muted">&mdash;</span>
                      )}
                    </TableCell>
                  )}
                  <TableCell>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span className="text-sm">
                          {format(new Date(service.createdAt), "MMM d, yyyy")}
                        </span>
                      </TooltipTrigger>
                      <TooltipContent>
                        {format(new Date(service.createdAt), "MMM d, yyyy h:mm a")}
                      </TooltipContent>
                    </Tooltip>
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-center">
                      {service.personalValues && (
                        <PersonalSetupBadge
                          personalValues={service.personalValues}
                          onClick={() => onSetUp(service)}
                        />
                      )}
                    </div>
                  </TableCell>
                  <TableCell variant="action">
                    {(canManage || service.personalValues) && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <IconButton variant="ghost" size="xs" aria-label="打开服务操作">
                            <MoreHorizontalIcon />
                          </IconButton>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent sideOffset={2} align="end">
                          {service.personalValues && (
                            <DropdownMenuItem onClick={() => onSetUp(service)}>
                              <KeyIcon />
                              {service.personalValues.isConfigured
                                ? "更新我的个人值"
                                : "配置我的个人值"}
                            </DropdownMenuItem>
                          )}
                          {canManage && (
                            <>
                              <DropdownMenuItem onClick={() => onEdit(service)}>
                                <PencilIcon />
                                编辑
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                variant="danger"
                                onClick={() => setServiceToDelete(service)}
                              >
                                {isBundle ? <UnlinkIcon /> : <TrashIcon />}
                                {isBundle ? "从捆绑包中移除" : "删除"}
                              </DropdownMenuItem>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </TableCell>
                </TableRow>
              ))}
          </TableBody>
        </Table>
      )}

      {serverPaging && serverPaging.totalCount > 0 && (
        <CardContent className="-mt-5 pt-0">
          <Pagination
            count={serverPaging.totalCount}
            page={serverPaging.page}
            perPage={serverPaging.perPage}
            onChangePage={serverPaging.onChangePage}
            onChangePerPage={serverPaging.onChangePerPage}
          />
        </CardContent>
      )}

      <ConfirmationAlertDialog
        isOpen={Boolean(serviceToDelete)}
        onOpenChange={(isOpen) => {
          if (!isOpen) setServiceToDelete(null);
        }}
        title={
          isBundle
            ? `从此包中移除“${serviceToDelete?.name}”`
            : `删除“${serviceToDelete?.name}”`
        }
        description={
          isBundle
            ? "使用此捆绑包的会话将在下次代理轮询时失去对该服务的访问。该服务仍保留在项目中，无法通过其他捆绑包访问该服务的成员将丢失其对应的个人值。"
            : "它将从所属的每个访问包中移除，Agent 将在下次代理轮询时失去该凭据，且成员为此凭据设置的个人值将被删除。此操作无法撤销。"
        }
        confirmKey={serviceToDelete?.name ?? ""}
        confirmLabel={isBundle ? "Remove" : "Delete"}
        isPending={deleteService.isPending || removeService.isPending}
        onConfirm={handleDelete}
      />
    </Card>
  );
};
