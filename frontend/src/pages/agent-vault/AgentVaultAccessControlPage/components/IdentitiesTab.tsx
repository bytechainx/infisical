import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  Trash2Icon,
  VaultIcon
} from "lucide-react";

import { ProductRoleBadge } from "@app/components/agent-vault/ProductRoleBadge";
import { createNotification } from "@app/components/notifications";
import { ProjectPermissionCan } from "@app/components/permissions";
import { HighlightText } from "@app/components/utilities/HighlightText";
import {
  Badge,
  Button,
  Card,
  CardContent,
  ConfirmationAlertDialog,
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
  OrgIcon,
  Pagination,
  RowLink,
  Skeleton,
  SubOrgIcon,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@app/components/v3";
import {
  ProjectPermissionIdentityActions,
  ProjectPermissionSub,
  useOrganization,
  useProject
} from "@app/context";
import {
  getUserTablePreference,
  PreferenceKey,
  setUserTablePreference
} from "@app/helpers/userTablePreferences";
import { useDebounce, useResetPageHelper, useResetPageOnSearch } from "@app/hooks";
import {
  agentVaultKeys,
  useListAgentVaultMembers,
  useRevokeAgentVaultMembers
} from "@app/hooks/api/agentVault";
import { AgentVaultMemberType } from "@app/hooks/api/agentVault/enums";
import { TAgentVaultProductMemberOf } from "@app/hooks/api/agentVault/types";
import { useDeleteProjectIdentity, useUpdateProjectIdentity } from "@app/hooks/api/projectIdentity";
import { CreateProjectIdentitySheet } from "@app/pages/project/AccessControlPage/components/IdentityTab/components/CreateProjectIdentity/CreateProjectIdentitySheet";

import { ProductRoleDialog } from "./ProductRoleDialog";

type TMachineIdentityMember = TAgentVaultProductMemberOf<AgentVaultMemberType.MachineIdentity>;

export const IdentitiesTab = () => {
  const { currentProject, projectId } = useProject();
  const { currentOrg, isSubOrganization } = useOrganization();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebounce(search);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(() =>
    getUserTablePreference("agentVaultAccessControlTable", PreferenceKey.PerPage, 20)
  );

  const { data, isPending } = useListAgentVaultMembers(projectId, {
    actorType: AgentVaultMemberType.MachineIdentity,
    search: debouncedSearch.trim() || undefined,
    limit: perPage,
    offset: (page - 1) * perPage
  });
  const revokeMembers = useRevokeAgentVaultMembers(projectId);
  const deleteIdentity = useDeleteProjectIdentity();
  const updateIdentity = useUpdateProjectIdentity();

  const filtered = data?.members ?? [];
  const totalCount = data?.totalCount ?? 0;
  useResetPageHelper({ totalCount, offset: (page - 1) * perPage, setPage });
  useResetPageOnSearch({ debouncedSearch, setPage });

  const isFiltered = Boolean(debouncedSearch.trim());

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [toEdit, setToEdit] = useState<TMachineIdentityMember | null>(null);
  const [toRemove, setToRemove] = useState<TMachineIdentityMember | null>(null);

  // An identity created here is scoped to the Agent Vault project, so detaching it would orphan it.
  const isAgentVaultManaged = (member: TMachineIdentityMember) => member.isManagedByAgentVault;

  const renderManagedByBadge = (identity: TMachineIdentityMember) => {
    if (isAgentVaultManaged(identity)) {
      return (
        <Badge variant="av">
          <VaultIcon />
          代理保险库
        </Badge>
      );
    }
    if (isSubOrganization && currentOrg.id === identity.orgId) {
      return (
        <Badge variant="sub-org">
          <SubOrgIcon />
          子组织
        </Badge>
      );
    }
    return (
      <Badge variant="org">
        <OrgIcon />
        组织
      </Badge>
    );
  };

  const handleRemove = async () => {
    try {
      if (!toRemove) return;

      if (isAgentVaultManaged(toRemove)) {
        // Identities are created here with delete protection on, which the delete endpoint refuses.
        await updateIdentity.mutateAsync({
          identityId: toRemove.id,
          projectId: currentProject.id,
          hasDeleteProtection: false
        });
        await deleteIdentity.mutateAsync({
          identityId: toRemove.id,
          projectId: currentProject.id
        });
        queryClient.invalidateQueries({
          queryKey: agentVaultKeys.members(currentOrg.id, projectId)
        });
        createNotification({ text: `已删除“${toRemove.name}”`, type: "success" });
      } else {
        await revokeMembers.mutateAsync({ machineIdentityIds: [toRemove.id] });
        createNotification({ text: `已移除“${toRemove.name}”`, type: "success" });
      }

      setToRemove(null);
    } catch {
      // A failed request returns a 4xx that the global request handler surfaces as a toast
    }
  };

  return (
    <Card>
      <CardContent className="flex items-center gap-3">
        <InputGroup className="flex-1">
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜索机器身份..."
          />
        </InputGroup>
        <ProjectPermissionCan
          I={ProjectPermissionIdentityActions.Create}
          a={ProjectPermissionSub.Identity}
        >
          {(isAllowed) => (
            <Button variant="av" isDisabled={!isAllowed} onClick={() => setIsAddOpen(true)}>
              <PlusIcon />
              添加机器身份
            </Button>
          )}
        </ProjectPermissionCan>
      </CardContent>

      {!isPending && filtered.length === 0 ? (
        <CardContent>
          <Empty className="border">
            <EmptyHeader>
              <EmptyTitle>
                {isFiltered
                  ? "没有符合您搜索条件的机器身份"
                  : "暂无机器身份"}
              </EmptyTitle>
              <EmptyDescription>
                {isFiltered
                  ? "试试其他搜索词。"
                  : "添加机器身份以授予其访问权限。"}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        </CardContent>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead isTruncatable className="w-2/3">
                名称
              </TableHead>
              <TableHead>产品角色</TableHead>
              <TableHead>管理者</TableHead>
              <TableHead variant="action" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isPending &&
              Array.from({ length: 3 }).map((_, index) => (
                // eslint-disable-next-line react/no-array-index-key
                <TableRow key={`identity-skeleton-${index}`}>
                  {Array.from({ length: 4 }).map((__, cell) => (
                    // eslint-disable-next-line react/no-array-index-key
                    <TableCell key={`identity-skeleton-${index}-${cell}`}>
                      <Skeleton className="h-4 w-full" />
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            {!isPending &&
              filtered.map((identity) => (
                <TableRow key={identity.id} linked>
                  <TableCell isTruncatable className="min-w-32" title={identity.name}>
                    <RowLink
                      to="/organizations/$orgId/projects/agent-vault/$projectId/identities/$identityId"
                      params={{ orgId: currentOrg.id, projectId, identityId: identity.id }}
                    >
                      <HighlightText text={identity.name} highlight={debouncedSearch} />
                    </RowLink>
                  </TableCell>
                  <TableCell>
                    <ProductRoleBadge role={identity.role} />
                  </TableCell>
                  <TableCell>{renderManagedByBadge(identity)}</TableCell>
                  <TableCell variant="action">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <IconButton variant="ghost" size="xs" aria-label="打开身份操作">
                          <MoreHorizontalIcon />
                        </IconButton>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent sideOffset={2} align="end">
                        <DropdownMenuItem onClick={() => setToEdit(identity)}>
                          <PencilIcon />
                          更改角色
                        </DropdownMenuItem>
                        <DropdownMenuItem variant="danger" onClick={() => setToRemove(identity)}>
                          <Trash2Icon />
                          {isAgentVaultManaged(identity) ? "删除" : "移除"}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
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
              setUserTablePreference(
                "agentVaultAccessControlTable",
                PreferenceKey.PerPage,
                newPerPage
              );
            }}
          />
        </CardContent>
      )}

      <CreateProjectIdentitySheet isOpen={isAddOpen} onOpenChange={setIsAddOpen} />

      <ProductRoleDialog
        member={toEdit}
        onOpenChange={() => setToEdit(null)}
        subject={toEdit?.name ?? ""}
      />

      <ConfirmationAlertDialog
        isOpen={Boolean(toRemove)}
        onOpenChange={(isOpen) => {
          if (!isOpen) setToRemove(null);
        }}
        title={
          toRemove && isAgentVaultManaged(toRemove)
            ? `删除“${toRemove.name}”`
            : `移除“${toRemove?.name ?? ""}”`
        }
        description={
          toRemove && isAgentVaultManaged(toRemove)
            ? "此机器身份由 Agent Vault 管理。删除它将同时移除该身份及其访问权限。此操作无法撤销。"
            : "它将失去对此项目以及授予它的所有访问包、服务和技能的访问权限。机器身份不会被删除，因为它不由 Agent Vault 管理。"
        }
        confirmKey={toRemove?.name ?? ""}
        confirmLabel={toRemove && isAgentVaultManaged(toRemove) ? "Delete" : "Remove"}
        isPending={revokeMembers.isPending || updateIdentity.isPending || deleteIdentity.isPending}
        onConfirm={handleRemove}
      />
    </Card>
  );
};
