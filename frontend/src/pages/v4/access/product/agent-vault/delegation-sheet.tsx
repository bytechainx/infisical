import { useState } from "react";
import { FilterBar, type FilterBarFilter } from "@infisical/cipher/patterns/filter-bar";
import { Alert } from "@infisical/cipher/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@infisical/cipher/ui/alert-dialog";
import { Button } from "@infisical/cipher/ui/button";
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
import { DocumentationLink } from "@infisical/cipher/ui/documentation-link";
import { DropdownMenuItem } from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { NoResultsState } from "@infisical/cipher/ui/no-results";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle
} from "@infisical/cipher/ui/sheet";
import { Switch } from "@infisical/cipher/ui/switch";
import { Heading } from "@infisical/cipher/ui/text";
import { Trash2Icon, UsersRoundIcon } from "lucide-react";

import { AgentVaultDelegationScope, AgentVaultMemberType } from "@app/hooks/api/agentVault/enums";
import type { TAgentVaultProductMember } from "@app/hooks/api/agentVault/types";

import { useV4Adapter } from "../../../data/adapters";
import { useDebounced } from "../../org/use-debounced";
import { useProjectScope } from "../../project/scope";
import { formatDate } from "../../roles";
import { failed, saved } from "../../toast";
import { Muted } from "../../ui";
import {
  DELEGATION_DOCS_URL,
  hasMissingAccess,
  MissingAccessHint,
  delegationSubjects,
  subjectOnBehalfOf,
  type DelegationSubject
} from "./delegation-common";
import { memberDisplayName, PendingInvitationBadge } from "./shared";

const CANDIDATE_LIMIT = 20;
const TYPE_FIELD = "type";

type Identity = { id: string; name: string };
const pendingInvitation = (member: TAgentVaultProductMember) =>
  member.type === AgentVaultMemberType.User && member.isOrgMembershipPending ? (
    <PendingInvitationBadge />
  ) : null;
type Change =
  | { kind: "remove"; subject: DelegationSubject }
  | { kind: "all-members-on" }
  | { kind: "all-members-off" };

const Content = ({ identity }: { identity: Identity }) => {
  const { projectId } = useProjectScope();
  const av = useV4Adapter("agentVault");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounced(search.trim());
  const [filters, setFilters] = useState<FilterBarFilter[]>([]);
  const [change, setChange] = useState<Change>();

  const typeValues = filters.find((filter) => filter.field === TYPE_FIELD)?.values ?? [];
  const typeFilter =
    typeValues.length === 1
      ? (typeValues[0] as AgentVaultMemberType.User | AgentVaultMemberType.Group)
      : undefined;

  const delegationQuery = av.useDelegation(projectId, identity.id);
  const delegation = delegationQuery.data ?? null;
  const isAllMembers = delegation?.scope === AgentVaultDelegationScope.AllMembers;
  const available = av.useAvailableDelegationSubjects(
    projectId,
    identity.id,
    { actorType: typeFilter, search: debouncedSearch || undefined, limit: CANDIDATE_LIMIT },
    !isAllMembers
  );
  const setDelegation = av.useSetDelegation(projectId);
  const deleteDelegation = av.useDeleteDelegation(projectId);
  const addSubjects = av.useAddDelegationSubjects(projectId);
  const removeSubjects = av.useRemoveDelegationSubjects(projectId);
  const changing =
    setDelegation.isPending ||
    deleteDelegation.isPending ||
    addSubjects.isPending ||
    removeSubjects.isPending;

  const needle = debouncedSearch.toLowerCase();
  const subjects = delegationSubjects(delegation);
  const shown = subjects.filter(
    (subject) =>
      (!typeFilter || subject.type === typeFilter) &&
      (!needle || `${subject.name} ${subject.subtitle}`.toLowerCase().includes(needle))
  );
  const candidates = (available.data?.members ?? []).filter(
    (member) =>
      member.type !== AgentVaultMemberType.MachineIdentity &&
      (!typeFilter || member.type === typeFilter)
  );
  const candidateCount = available.data?.totalCount ?? 0;
  const isAvailableLoading =
    available.isPending || (available.isPlaceholderData && !candidates.length);
  const searching = Boolean(debouncedSearch || typeFilter);

  const add = async (member: (typeof candidates)[number]) => {
    const name = memberDisplayName(member);
    try {
      await addSubjects.mutateAsync({
        machineIdentityId: identity.id,
        ...(member.type === AgentVaultMemberType.User
          ? { userIds: [member.id] }
          : { groupIds: [member.id] })
      });
      saved(`${name} added to the delegation`);
    } catch (error) {
      failed("Failed to add to the delegation", error);
    }
  };

  const apply = async () => {
    if (!change) return;
    try {
      if (change.kind === "all-members-on") {
        await setDelegation.mutateAsync({
          machineIdentityId: identity.id,
          scope: AgentVaultDelegationScope.AllMembers
        });
        saved(`${identity.name} now acts on behalf of every project member`);
      } else if (change.kind === "all-members-off") {
        await deleteDelegation.mutateAsync({ machineIdentityId: identity.id });
        saved(`Delegation for ${identity.name} removed`);
      } else {
        const { subject } = change;
        const remaining = await removeSubjects.mutateAsync({
          machineIdentityId: identity.id,
          ...(subject.type === AgentVaultMemberType.User
            ? { userIds: [subject.id] }
            : { groupIds: [subject.id] })
        });
        saved(
          remaining
            ? `${subject.name} removed from the delegation`
            : `${subject.name} removed, which removes the delegation for ${identity.name}`
        );
      }
      setChange(undefined);
    } catch (error) {
      failed("Failed to update the delegation", error);
    }
  };

  let copy = { title: "", description: "", action: "" };
  if (change?.kind === "all-members-on")
    copy = {
      title: "确定要代表所有成员操作吗？",
      description: `${identity.name} 可以代表所有项目成员（包括项目管理员和后续添加的用户）启动会话。${subjects.length ? "This replaces the users and groups listed now. " : ""}任何能够以此机器身份登录的人都可以使用其个人值。`,
      action: "Allow all members"
    };
  else if (change?.kind === "all-members-off")
    copy = {
      title: "确定要停止代为所有成员执行操作吗？",
      description: `${identity.name} 在您添加用户或用户组之前，无法再代表任何人启动会话，且其已启动的会话将在下次代理轮询时停止工作。`,
      action: "Stop"
    };
  else if (change)
    copy = {
      title: `确定要从委托中移除 ${change.subject.name} 吗？`,
      description: `${identity.name} 无法再代表 ${subjectOnBehalfOf(change.subject)} 启动会话，且为其启动的会话将在下次代理轮询时停止工作。${subjects.length === 1 ? " This is the last user or group, so the delegation is removed." : ""}`,
      action: "Remove"
    };

  const inDelegationColumns: DataTableColumn<DelegationSubject>[] = [
    {
      id: "subject",
      header: "用户或用户组",
      grow: true,
      text: (subject) => subject.name,
      secondary: (subject) => subject.subtitle
    },
    {
      id: "added",
      header: "已添加",
      stack: "meta",
      render: (subject) => <span>{formatDate(subject.addedAt)}</span>
    },
    {
      id: "excluded",
      header: "排除的访问权限",
      render: (subject) =>
        hasMissingAccess(subject) && (
          <MissingAccessHint
            access={subject}
            machineIdentityName={identity.name}
            onBehalfOf={subjectOnBehalfOf(subject)}
          />
        )
    }
  ];

  const candidateColumns: DataTableColumn<(typeof candidates)[number]>[] = [
    {
      id: "subject",
      header: "用户或用户组",
      grow: true,
      text: memberDisplayName,
      secondary: (member) =>
        member.type === AgentVaultMemberType.User ? member.email || member.username : "Group",
      badges: pendingInvitation
    },
    {
      id: "add",
      header: "",
      render: (member) => (
        <Button
          variant="outline"
          size="sm"
          disabledReason={
            (changing && "Wait for the delegation to update") ||
            (available.isFetching ? "Loading members" : undefined)
          }
          aria-label={`将 ${memberDisplayName(member)} 添加到委托`}
          onClick={() => add(member)}
        >
          添加
        </Button>
      )
    }
  ];

  const candidatesEmpty = searching ? (
    <NoResultsState
      filters={Boolean(typeFilter)}
      onClear={() => {
        setSearch("");
        setFilters([]);
      }}
    />
  ) : (
    <EmptyState
      size="sm"
      icon="user"
      title="此项目中的所有用户和用户组均已在委派列表中"
    />
  );

  return (
    <>
      <SheetHeader>
        <SheetTitle badges={<DocumentationLink href={DELEGATION_DOCS_URL} subject="delegation" />}>
          管理委托
        </SheetTitle>
      </SheetHeader>
      <SheetBody>
        <Stack gap={24}>
          <Switch
            layout="row"
            label="所有项目成员"
            description="代表此项目中的每位用户执行操作，包括管理员及后续添加的用户。"
            checked={isAllMembers}
            disabled={delegationQuery.isPending || changing}
            onChange={(checked) =>
              setChange({ kind: checked ? "all-members-on" : "all-members-off" })
            }
          />
          {isAllMembers && delegation && (
            <Alert>
              <Inline gap={8}>
                <Icon icon={UsersRoundIcon} size="var(--cipher-size-icon-small)" />
                已覆盖所有项目成员。关闭此选项可改为手动选择用户和用户组。
                <MissingAccessHint
                  access={delegation}
                  machineIdentityName={identity.name}
                  onBehalfOf="project members"
                />
              </Inline>
            </Alert>
          )}
          {!isAllMembers && (
            <>
              <FilterBar
                label="委托筛选条件"
                editor="batched"
                fields={[
                  {
                    key: TYPE_FIELD,
                    label: "类型",
                    type: "multi-select",
                    options: [
                      { value: AgentVaultMemberType.User, label: "用户" },
                      { value: AgentVaultMemberType.Group, label: "组" }
                    ]
                  }
                ]}
                value={filters}
                onChange={setFilters}
                search={
                  <Input
                    icon="search"
                    aria-label="搜索用户和用户组..."
                    placeholder="搜索用户和用户组..."
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                  />
                }
              />
              <Stack gap={8}>
                <Heading level={3} size="subsection">
                  委派中
                </Heading>
                <DataTable
                  ghost={false}
                  label="委派中"
                  rows={shown}
                  columns={inDelegationColumns}
                  stackBelow={560}
                  rowActions={{
                    renderMenu: (subject) => (
                      <DropdownMenuItem
                        variant="destructive"
                        onSelect={() => setChange({ kind: "remove", subject })}
                      >
                        <Icon icon={Trash2Icon} />
                        移除
                      </DropdownMenuItem>
                    )
                  }}
                  getRowId={(subject) => subject.key}
                  rowLabel={(subject) => subject.name}
                  loading={delegationQuery.isPending}
                  loadingRows={3}
                  empty={
                    searching ? (
                      <NoResultsState
                        filters={Boolean(typeFilter)}
                        onClear={() => {
                          setSearch("");
                          setFilters([]);
                        }}
                      />
                    ) : (
                      <EmptyState
                        size="sm"
                        icon="user"
                        title="暂无用户或用户组"
                        description="在下方添加用户或用户组，以允许此机器身份代表其发起会话。"
                      />
                    )
                  }
                />
              </Stack>
              <Stack gap={8}>
                <Heading level={3} size="subsection">
                  未在委派中
                </Heading>
                <DataTable
                  ghost={false}
                  label="未在委派中"
                  rows={candidates}
                  columns={candidateColumns}
                  getRowId={(member) => `${member.type}:${member.id}`}
                  rowLabel={memberDisplayName}
                  loading={isAvailableLoading}
                  loadingRows={3}
                  empty={
                    available.error ? (
                      <EmptyState
                        size="sm"
                        icon="alert"
                        title="无法加载可添加的用户和用户组"
                      />
                    ) : (
                      candidatesEmpty
                    )
                  }
                />
                {candidateCount > candidates.length && (
                  <Muted>
                    {`当前显示前 ${CANDIDATE_LIMIT} 项（共 ${candidateCount} 项）。请搜索以查找其他人员。`}
                  </Muted>
                )}
              </Stack>
            </>
          )}
        </Stack>
      </SheetBody>
      <SheetFooter>
        <Muted>更改会自动保存</Muted>
      </SheetFooter>
      <AlertDialog
        open={Boolean(change)}
        onOpenChange={(open) => !open && !changing && setChange(undefined)}
      >
        <AlertDialogContent
          tone={change?.kind === "all-members-on" ? "neutral" : "danger"}
          pending={changing}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>{copy.title}</AlertDialogTitle>
            <AlertDialogDescription>{copy.description}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant={change?.kind === "all-members-on" ? "primary" : "destructive"}
              onClick={(event) => {
                event.preventDefault();
                apply();
              }}
            >
              {copy.action}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

export const ManageDelegationSheet = ({
  machineIdentity,
  onOpenChange
}: {
  machineIdentity?: Identity;
  onOpenChange: (open: boolean) => void;
}) => {
  const [shown, setShown] = useState(machineIdentity);
  if (machineIdentity && (machineIdentity.id !== shown?.id || machineIdentity.name !== shown?.name))
    setShown(machineIdentity);

  return (
    <Sheet open={Boolean(machineIdentity)} onOpenChange={onOpenChange}>
      <SheetContent size="lg">{shown && <Content key={shown.id} identity={shown} />}</SheetContent>
    </Sheet>
  );
};
