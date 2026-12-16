import { useState } from "react";
import { linkOptions } from "@tanstack/react-router";
import { MoreHorizontalIcon, PencilIcon, PlusIcon, SearchIcon, TrashIcon } from "lucide-react";

import { DeleteHookDialog } from "@app/components/agent-vault/hooks/DeleteHookDialog";
import { HookSheet } from "@app/components/agent-vault/hooks/HookSheet";
import { ServiceIcon } from "@app/components/agent-vault/ServiceIconStack";
import { AgentVaultHooksUpgradeIntent, useUpgradeGate } from "@app/components/license/UpgradeGate";
import {
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DocumentationLinkBadge,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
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
  RowLink,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@app/components/v3";
import {
  ProjectPermissionAgentVaultHookActions,
  ProjectPermissionSub,
  useOrganization,
  useProjectPermission,
  useProject,
  useSubscription
} from "@app/context";
import {
  getUserTablePreference,
  PreferenceKey,
  setUserTablePreference
} from "@app/helpers/userTablePreferences";
import { useDebounce, useResetPageHelper } from "@app/hooks";
import { useGetAgentVaultHook, useListAgentVaultHooks } from "@app/hooks/api/agentVault";
import { TAgentVaultHook } from "@app/hooks/api/agentVault/types";
import { useAgentVaultSheetState } from "@app/hooks/useAgentVaultSheetState";

import { AgentVaultDocsUrls } from "../../agent-vault-docs-urls";

const renderServiceIcon = (service: TAgentVaultHook["usedBy"][number]) => (
  <ServiceIcon hostPattern={service.hostPattern} serviceType={service.type} className="size-4" />
);

const UsedByBadges = ({ usedBy }: { usedBy: TAgentVaultHook["usedBy"] }) => {
  const { projectId } = useProject();
  const { currentOrg } = useOrganization();

  if (usedBy.length === 0) return <span className="text-sm text-muted">未使用</span>;

  return (
    <OverflowBadgeList
      items={usedBy}
      getKey={(service) => service.id}
      getLabel={(service) => service.name}
      getIcon={renderServiceIcon}
      getLinkProps={() =>
        linkOptions({
          to: "/organizations/$orgId/projects/agent-vault/$projectId/services",
          params: { orgId: currentOrg.id, projectId }
        })
      }
    />
  );
};

export const HooksCard = () => {
  const { projectId } = useProject();
  const { currentOrg } = useOrganization();
  const { subscription } = useSubscription();
  const {
    id: openHookId,
    isOpen: isHookOpen,
    openSheet,
    closeSheet
  } = useAgentVaultSheetState("hookId");
  const { permission } = useProjectPermission();
  const { openUpgradeGate, upgradeGate } = useUpgradeGate();
  const isOnPlan = Boolean(subscription.agentVaultHooks);
  const canCreate = permission.can(
    ProjectPermissionAgentVaultHookActions.Create,
    ProjectPermissionSub.AgentVaultHooks
  );
  const canEdit = permission.can(
    ProjectPermissionAgentVaultHookActions.Edit,
    ProjectPermissionSub.AgentVaultHooks
  );
  const canDelete = permission.can(
    ProjectPermissionAgentVaultHookActions.Delete,
    ProjectPermissionSub.AgentVaultHooks
  );

  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebounce(search);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(() =>
    getUserTablePreference("agentVaultHooksTable", PreferenceKey.PerPage, 20)
  );
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [hookToDelete, setHookToDelete] = useState<TAgentVaultHook | null>(null);

  const searchTerm = debouncedSearch.trim();
  const [pagedSearchTerm, setPagedSearchTerm] = useState(searchTerm);
  if (pagedSearchTerm !== searchTerm) {
    setPagedSearchTerm(searchTerm);
    setPage(1);
  }
  const { data, isPending } = useListAgentVaultHooks(projectId, {
    search: searchTerm || undefined,
    limit: perPage,
    offset: (page - 1) * perPage
  });
  const displayed = data?.hooks ?? [];
  const totalCount = data?.totalCount ?? 0;
  useResetPageHelper({ totalCount, offset: (page - 1) * perPage, setPage });
  const hasHooks = totalCount > 0 || Boolean(searchTerm);

  const { data: openHook, isPending: isOpenHookPending } = useGetAgentVaultHook(
    projectId,
    openHookId ?? ""
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          钩子
          <DocumentationLinkBadge href={AgentVaultDocsUrls.hooks} />
        </CardTitle>
        <CardDescription>
          代理发送请求前会先向 Hook 发起询问，仅在获准后才继续发送请求。请为服务选择一个 Hook，以在每次会话中检查该服务的请求。
        </CardDescription>
        {canCreate && (
          <CardAction>
            <Button
              variant="av"
              onClick={() =>
                isOnPlan
                  ? setIsCreateOpen(true)
                  : openUpgradeGate({
                      intent: AgentVaultHooksUpgradeIntent,
                      paywallKey: "agent-vault.hooks"
                    })
              }
            >
              <PlusIcon />
              创建 Hook
            </Button>
          </CardAction>
        )}
      </CardHeader>

      {hasHooks && (
        <CardContent>
          <InputGroup>
            <InputGroupAddon>
              <SearchIcon />
            </InputGroupAddon>
            <InputGroupInput
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索 Hook..."
            />
          </InputGroup>
        </CardContent>
      )}

      {!isPending && displayed.length === 0 ? (
        <CardContent>
          <Empty className="border">
            <EmptyHeader>
              <EmptyTitle>{hasHooks ? "没有钩子匹配您的搜索" : "暂无 Hook"}</EmptyTitle>
              <EmptyDescription>
                {hasHooks
                  ? "试试其他搜索词。"
                  : "创建一个 Hook，然后在服务中选择它。"}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        </CardContent>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead isTruncatable className="w-1/4">
                名称
              </TableHead>
              <TableHead isTruncatable className="w-2/5">
                URL
              </TableHead>
              <TableHead isTruncatable>使用方</TableHead>
              <TableHead variant="action" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isPending &&
              Array.from({ length: 3 }).map((_, index) => (
                // eslint-disable-next-line react/no-array-index-key
                <TableRow key={`hook-skeleton-${index}`}>
                  {Array.from({ length: 3 }).map((__, cell) => (
                    // eslint-disable-next-line react/no-array-index-key
                    <TableCell key={`hook-skeleton-${index}-${cell}`}>
                      <Skeleton className="h-4 w-full" />
                    </TableCell>
                  ))}
                  <TableCell variant="action" />
                </TableRow>
              ))}
            {!isPending &&
              displayed.map((hook) => (
                <TableRow key={hook.id} linked>
                  <TableCell isTruncatable>
                    <RowLink
                      to="/organizations/$orgId/projects/agent-vault/$projectId/hooks"
                      params={{ orgId: currentOrg.id, projectId }}
                      search={{ hookId: hook.id }}
                      className="flex items-center gap-2.5"
                    >
                      <span className="truncate" title={hook.name} data-row-interactive>
                        {hook.name}
                      </span>
                      {hook.description && (
                        <span
                          className="min-w-0 flex-1 truncate text-sm text-muted"
                          title={hook.description}
                          data-row-interactive
                        >
                          {hook.description}
                        </span>
                      )}
                    </RowLink>
                  </TableCell>
                  <TableCell>
                    <span
                      className="block max-w-72 truncate text-sm"
                      title={hook.url}
                      data-row-interactive
                    >
                      {hook.url}
                    </span>
                  </TableCell>
                  <TableCell>
                    <UsedByBadges usedBy={hook.usedBy} />
                  </TableCell>
                  <TableCell variant="action">
                    {(canEdit || canDelete) && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <IconButton
                            variant="ghost"
                            size="xs"
                            aria-label="打开 Hook 操作"
                            onClick={(event) => event.stopPropagation()}
                          >
                            <MoreHorizontalIcon />
                          </IconButton>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                          sideOffset={2}
                          align="end"
                          onClick={(event) => event.stopPropagation()}
                        >
                          {canEdit && (
                            <DropdownMenuItem onClick={() => openSheet(hook.id)}>
                              <PencilIcon />
                              编辑
                            </DropdownMenuItem>
                          )}
                          {canEdit && canDelete && <DropdownMenuSeparator />}
                          {canDelete && (
                            <DropdownMenuItem
                              variant="danger"
                              onClick={() => setHookToDelete(hook)}
                            >
                              <TrashIcon />
                              删除
                            </DropdownMenuItem>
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

      {totalCount > 0 && (
        <CardContent className="-mt-5 pt-0">
          <Pagination
            count={totalCount}
            page={page}
            perPage={perPage}
            onChangePage={setPage}
            onChangePerPage={(newPerPage) => {
              setPerPage(newPerPage);
              setPage(1);
              setUserTablePreference("agentVaultHooksTable", PreferenceKey.PerPage, newPerPage);
            }}
          />
        </CardContent>
      )}

      <HookSheet isOpen={isCreateOpen} onOpenChange={setIsCreateOpen} />

      <HookSheet
        isOpen={isHookOpen}
        onOpenChange={(open) => {
          if (!open) closeSheet();
        }}
        hook={openHook}
        isLoading={isOpenHookPending}
        isReadOnly={!canEdit || !openHook}
      />

      {upgradeGate}

      <DeleteHookDialog
        hook={hookToDelete}
        onOpenChange={(isOpen) => {
          if (!isOpen) setHookToDelete(null);
        }}
      />
    </Card>
  );
};
