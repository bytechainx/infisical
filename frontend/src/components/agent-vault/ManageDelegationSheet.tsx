import { useEffect, useRef, useState } from "react";
import { format } from "date-fns";
import {
  ChevronDownIcon,
  FilterIcon,
  SearchIcon,
  Trash2Icon,
  UsersIcon,
  UsersRoundIcon,
  XIcon
} from "lucide-react";

import { createNotification } from "@app/components/notifications";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  DocumentationLinkBadge,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  Field,
  FieldContent,
  FieldDescription,
  FieldTitle,
  IconButton,
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  Separator,
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  Skeleton,
  Toggle,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { useProject } from "@app/context";
import { getInitials } from "@app/helpers/string";
import { useDebounce } from "@app/hooks";
import {
  useAddAgentVaultDelegationSubjects,
  useDeleteAgentVaultDelegation,
  useGetAgentVaultDelegation,
  useListAvailableAgentVaultDelegationSubjects,
  useRemoveAgentVaultDelegationSubjects,
  useSetAgentVaultDelegation
} from "@app/hooks/api/agentVault";
import { AgentVaultDelegationScope, AgentVaultMemberType } from "@app/hooks/api/agentVault/enums";
import {
  TAgentVaultActor,
  TAgentVaultMissingAccessBundle,
  TAgentVaultProductMember
} from "@app/hooks/api/agentVault/types";
import { AgentVaultDocsUrls } from "@app/pages/agent-vault/agent-vault-docs-urls";

import { MEMBER_KIND, memberDisplayName, memberSubtitle } from "./MemberName";
import { MissingAccessBundlesHint } from "./MissingAccessBundlesHint";
import { PendingInvitationBadge } from "./PendingInvitationBadge";

// users and groups not in the delegation aren't paged, so the list is capped and search narrows it
const AVAILABLE_PREVIEW_LIMIT = 20;
const NOT_IN_DELEGATION_SECTION = "not-in-delegation";
const ALL_TYPES = "all";
const ROW_CLASS_NAME = "flex items-center gap-3 py-3";

type TSubjectType = AgentVaultMemberType.User | AgentVaultMemberType.Group;

const TYPE_OPTIONS = [
  { value: AgentVaultMemberType.User as TSubjectType, label: "用户" },
  { value: AgentVaultMemberType.Group as TSubjectType, label: "组" }
].map((option) => ({ ...option, icon: MEMBER_KIND[option.value].icon }));

export type TDelegationSubjectRow = TAgentVaultActor & {
  addedAt: string;
  missingAccessBundles: TAgentVaultMissingAccessBundle[];
};

const SubjectIdentity = ({
  member,
  badge
}: {
  member: TAgentVaultActor;
  badge?: React.ReactNode;
}) => {
  const name = memberDisplayName(member);
  const { label, icon: Icon } = MEMBER_KIND[member.type];

  return (
    <>
      <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-neutral/10 text-xs font-semibold text-accent">
        {member.type === AgentVaultMemberType.User ? (
          getInitials(name)
        ) : (
          <Icon className="size-4" />
        )}
        <span className="sr-only">{label}</span>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-2">
          <p className="truncate text-sm font-medium text-foreground">{name}</p>
          {badge}
        </div>
        <p className="truncate text-xs text-muted">{memberSubtitle(member)}</p>
      </div>
    </>
  );
};

const SubjectTypeFilter = ({
  value,
  onChange
}: {
  value: TSubjectType | null;
  onChange: (value: TSubjectType | null) => void;
}) => (
  <DropdownMenu>
    <Tooltip>
      <TooltipTrigger asChild>
        <DropdownMenuTrigger asChild>
          <IconButton
            aria-label="筛选用户和用户组"
            size="md"
            variant={value ? "av" : "outline"}
          >
            <FilterIcon />
          </IconButton>
        </DropdownMenuTrigger>
      </TooltipTrigger>
      <TooltipContent>筛选用户和用户组</TooltipContent>
    </Tooltip>
    <DropdownMenuContent align="end" className="w-60">
      <DropdownMenuLabel>类型</DropdownMenuLabel>
      <DropdownMenuRadioGroup
        value={value ?? ALL_TYPES}
        onValueChange={(next) => onChange(next === ALL_TYPES ? null : (next as TSubjectType))}
      >
        <DropdownMenuRadioItem value={ALL_TYPES}>
          <UsersIcon />
          所有类型
        </DropdownMenuRadioItem>
        {TYPE_OPTIONS.map((option) => (
          <DropdownMenuRadioItem key={option.value} value={option.value}>
            <option.icon />
            {option.label}
          </DropdownMenuRadioItem>
        ))}
      </DropdownMenuRadioGroup>
    </DropdownMenuContent>
  </DropdownMenu>
);

const matchesSearch = (member: TAgentVaultActor, search: string) => {
  if (!search) return true;
  const term = search.toLowerCase();
  return [memberDisplayName(member), memberSubtitle(member)].some((value) =>
    value.toLowerCase().includes(term)
  );
};

type TPendingChange =
  | { kind: "remove"; subject: TDelegationSubjectRow }
  | { kind: "all-members-on" }
  | { kind: "all-members-off" };

type TIdentity = { id: string; name: string };

const ManageDelegationContent = ({
  identity,
  isOpen
}: {
  identity: TIdentity;
  isOpen: boolean;
}) => {
  const { projectId } = useProject();
  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebounce(search);
  const [typeFilter, setTypeFilter] = useState<TSubjectType | null>(null);
  const [notInDelegationSection, setNotInDelegationSection] = useState("");
  const [pendingChange, setPendingChange] = useState<TPendingChange | null>(null);
  const hasPickedInitialSection = useRef(false);

  const searchParam = debouncedSearch.trim() || undefined;
  const { data, isPending } = useGetAgentVaultDelegation(projectId, identity.id, isOpen);
  const delegation = data ?? null;
  const isAllMembers = delegation?.scope === AgentVaultDelegationScope.AllMembers;

  const {
    data: available,
    isPending: isAvailablePending,
    isPlaceholderData: isAvailablePlaceholder,
    isError: isAvailableError,
    isFetching: isAvailableFetching
  } = useListAvailableAgentVaultDelegationSubjects(
    projectId,
    identity.id,
    { actorType: typeFilter ?? undefined, search: searchParam, limit: AVAILABLE_PREVIEW_LIMIT },
    isOpen && !isAllMembers
  );

  const setDelegation = useSetAgentVaultDelegation(projectId);
  const deleteDelegation = useDeleteAgentVaultDelegation(projectId);
  const addSubjects = useAddAgentVaultDelegationSubjects(projectId);
  const removeSubjects = useRemoveAgentVaultDelegationSubjects(projectId);
  // Every write's response replaces the cached delegation, so one at a time keeps a slower earlier
  // response from overwriting a later one.
  const isChanging =
    setDelegation.isPending ||
    deleteDelegation.isPending ||
    removeSubjects.isPending ||
    addSubjects.isPending;

  const subjects: TDelegationSubjectRow[] = [
    ...(delegation?.groups ?? []).map((group) => ({
      type: AgentVaultMemberType.Group as const,
      ...group
    })),
    ...(delegation?.users ?? []).map((user) => ({
      type: AgentVaultMemberType.User as const,
      ...user
    }))
  ];
  // The delegation is read whole, so search and the type filter narrow it here.
  const shownSubjects = subjects.filter(
    (subject) =>
      (!typeFilter || subject.type === typeFilter) && matchesSearch(subject, searchParam ?? "")
  );

  // The candidate list keeps the previous result while a new filter loads, so rows of the previous type
  // are hidden here, and a list that hides everything reads as loading rather than empty.
  const candidates = (available?.members ?? []).filter(
    (member): member is TAgentVaultProductMember & { type: TSubjectType } =>
      member.type !== AgentVaultMemberType.MachineIdentity &&
      (!typeFilter || member.type === typeFilter)
  );
  const candidateCount = available?.totalCount ?? 0;
  const isAvailableLoading = isAvailablePending || (isAvailablePlaceholder && !candidates.length);
  // an added candidate stays in this list until the refetch lands
  const isAddLocked = isChanging || isAvailableFetching;

  // A delegation that names no one has nothing above the fold, so the add list starts open. This
  // content remounts per identity, so the first settled result is always this identity's own.
  useEffect(() => {
    if (isPending || hasPickedInitialSection.current) return;
    hasPickedInitialSection.current = true;
    if (!subjects.length) setNotInDelegationSection(NOT_IN_DELEGATION_SECTION);
  }, [isPending, subjects.length]);

  const isFiltered = Boolean(searchParam || typeFilter);
  const isSearchMiss =
    isFiltered &&
    !shownSubjects.length &&
    !isAvailableLoading &&
    !isAvailableError &&
    !candidateCount;

  const handleAdd = async (member: TAgentVaultProductMember & { type: TSubjectType }) => {
    const name = memberDisplayName(member);
    try {
      await addSubjects.mutateAsync({
        machineIdentityId: identity.id,
        ...(member.type === AgentVaultMemberType.User
          ? { userIds: [member.id] }
          : { groupIds: [member.id] })
      });
      createNotification({ text: `已将“${name}”添加到委托`, type: "success" });
    } catch {
      // A failed request returns a 4xx that the global request handler surfaces as a toast
    }
  };

  const applyPendingChange = async () => {
    if (!pendingChange) return;
    try {
      if (pendingChange.kind === "all-members-on") {
        await setDelegation.mutateAsync({
          machineIdentityId: identity.id,
          scope: AgentVaultDelegationScope.AllMembers
        });
        createNotification({
          text: `“${identity.name}”现在可代表每位项目成员执行操作`,
          type: "success"
        });
      } else if (pendingChange.kind === "all-members-off") {
        await deleteDelegation.mutateAsync({ machineIdentityId: identity.id });
        createNotification({
          text: `“${identity.name}”的委托已移除`,
          type: "success"
        });
        setNotInDelegationSection(NOT_IN_DELEGATION_SECTION);
      } else {
        const { subject } = pendingChange;
        const remaining = await removeSubjects.mutateAsync({
          machineIdentityId: identity.id,
          ...(subject.type === AgentVaultMemberType.User
            ? { userIds: [subject.id] }
            : { groupIds: [subject.id] })
        });
        createNotification({
          text: remaining
            ? `已将“${memberDisplayName(subject)}”从委托中移除`
            : `已移除“${memberDisplayName(subject)}”，这同时移除了“${identity.name}”的委托`,
          type: "success"
        });
      }
      setPendingChange(null);
    } catch {
      // A failed request returns a 4xx that the global request handler surfaces as a toast
    }
  };

  const pendingCopy = () => {
    if (!pendingChange) return { title: "", description: "", action: "" };
    if (pendingChange.kind === "all-members-on") {
      return {
        title: "代表所有成员操作",
        description: `“${identity.name}”可以代表每位项目成员（包括项目管理员和后续添加的用户）启动会话。${subjects.length ? "This replaces the users and groups listed now. " : ""}任何能够以此机器身份登录的人都可以使用其个人值。`,
        action: "Allow All Members"
      };
    }
    if (pendingChange.kind === "all-members-off") {
      return {
        title: "停止代为所有成员执行操作",
        description: `在您添加用户或用户组之前，“${identity.name}”将无法再代表任何人启动会话，且其已启动的会话将在下次代理轮询时停止工作。`,
        action: "Stop"
      };
    }
    const { subject } = pendingChange;
    const name = memberDisplayName(subject);
    const whose =
      subject.type === AgentVaultMemberType.Group ? `the members of "${name}"` : `"${name}"`;
    return {
      title: `从委托中移除“${name}”`,
      description: `“${identity.name}”将无法再代表 ${whose} 启动会话，且其为这些成员启动的会话将在下次代理轮询时停止工作。${subjects.length === 1
          ? " This is the last user or group, so the delegation is removed."
          : ""}`,
      action: "Remove"
    };
  };
  const copy = pendingCopy();

  const renderCandidates = () => {
    if (isAvailableLoading) {
      return (
        <div className="space-y-2 py-2">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      );
    }
    if (isAvailableError) {
      return (
        <p className="py-2.5 text-xs text-danger">
          无法加载可添加的用户和用户组。请关闭此面板并重新打开以重试。
        </p>
      );
    }
    if (!candidates.length) {
      if (isSearchMiss) return null;
      return (
        <p className="py-2.5 text-xs text-muted">
          {isFiltered
            ? "委托范围外没有符合您搜索和筛选条件的用户或用户组。"
            : "此项目中的所有用户和用户组均已在委派列表中。"}
        </p>
      );
    }
    return (
      <>
        <section className="flex flex-col">
          {candidates.map((member) => (
            <div key={`${member.type}:${member.id}`} className={ROW_CLASS_NAME}>
              <SubjectIdentity
                member={member}
                badge={
                  <PendingInvitationBadge
                    isPending={
                      member.type === AgentVaultMemberType.User && member.isOrgMembershipPending
                    }
                  />
                }
              />
              <Button
                variant="av"
                size="sm"
                className="shrink-0"
                isDisabled={isAddLocked}
                aria-label={`将 ${memberDisplayName(member)} 添加到委托`}
                onClick={() => handleAdd(member)}
              >
                添加
              </Button>
            </div>
          ))}
        </section>
        {candidateCount > candidates.length && (
          <p className="py-2.5 text-xs text-muted">
            显示前 {AVAILABLE_PREVIEW_LIMIT} 共 {candidateCount}。搜索以查找其他人。
          </p>
        )}
      </>
    );
  };

  const renderSubjects = () => {
    if (!subjects.length && !isFiltered) {
      return (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <UsersIcon />
            </EmptyMedia>
            <EmptyTitle>暂无用户或用户组</EmptyTitle>
            <EmptyDescription>
              从“未在委派中”部分添加用户和用户组，以允许此机器身份代表其发起会话。
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      );
    }
    if (!shownSubjects.length) return null;
    return (
      <section className="flex flex-col">
        {shownSubjects.map((subject) => (
          <div key={`${subject.type}:${subject.id}`} className={ROW_CLASS_NAME}>
            <SubjectIdentity member={subject} />
            <MissingAccessBundlesHint
              bundles={subject.missingAccessBundles}
              machineIdentityName={identity.name}
              onBehalfOf={
                subject.type === AgentVaultMemberType.Group
                  ? `members of "${memberDisplayName(subject)}"`
                  : `"${memberDisplayName(subject)}"`
              }
            />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="shrink-0"
                  aria-label={`委托中：${memberDisplayName(subject)}`}
                >
                  委派中
                  <ChevronDownIcon />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuLabel>
                  已添加 {format(new Date(subject.addedAt), "MMM d, yyyy")}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant="danger"
                  onClick={() => setPendingChange({ kind: "remove", subject })}
                >
                  <Trash2Icon />
                  移除
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        ))}
      </section>
    );
  };

  return (
    <>
      <SheetHeader>
        <SheetTitle className="flex items-center gap-2">
          管理委托
          <DocumentationLinkBadge href={AgentVaultDocsUrls.sessionsOnBehalfOfUsers} />
        </SheetTitle>
      </SheetHeader>

      <div className="thin-scrollbar flex-1 space-y-4 overflow-y-auto p-4">
        <Field orientation="horizontal" className="rounded-md border border-border p-4">
          <FieldContent>
            <FieldTitle>所有项目成员</FieldTitle>
            <FieldDescription>
              代表此项目中的每位用户执行操作，包括管理员及后续添加的用户。
            </FieldDescription>
          </FieldContent>
          <Toggle
            id="agent-vault-delegation-all-members"
            variant="av"
            checked={isAllMembers}
            disabled={isPending || isChanging}
            onCheckedChange={(checked) =>
              setPendingChange({ kind: checked ? "all-members-on" : "all-members-off" })
            }
          />
        </Field>

        {isPending && (
          <div className="space-y-2">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        )}

        {!isPending && isAllMembers && (
          <div className="flex items-center gap-2.5 rounded-md border border-border px-4 py-3">
            <UsersRoundIcon className="size-4 shrink-0 text-muted" />
            <p className="min-w-0 flex-1 text-sm text-muted">
              已覆盖所有项目成员。关闭此选项可改为手动选择用户和用户组。
            </p>
            {delegation && (
              <MissingAccessBundlesHint
                bundles={delegation.missingAccessBundles}
                machineIdentityName={identity.name}
                onBehalfOf="project members"
              />
            )}
          </div>
        )}

        {!isPending && !isAllMembers && (
          <>
            <div className="flex items-center gap-2">
              <InputGroup className="flex-1">
                <InputGroupAddon>
                  <SearchIcon />
                </InputGroupAddon>
                <InputGroupInput
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    if (e.target.value.trim()) setNotInDelegationSection(NOT_IN_DELEGATION_SECTION);
                  }}
                  placeholder="搜索用户和用户组..."
                />
                {search && (
                  <InputGroupAddon align="inline-end">
                    <InputGroupButton aria-label="清除搜索" onClick={() => setSearch("")}>
                      <XIcon />
                    </InputGroupButton>
                  </InputGroupAddon>
                )}
              </InputGroup>
              <SubjectTypeFilter value={typeFilter} onChange={setTypeFilter} />
            </div>

            {isSearchMiss && (
              <p className="text-sm text-muted">
                没有符合您搜索和筛选条件的用户或用户组。
              </p>
            )}

            {renderSubjects()}

            <Accordion
              type="single"
              collapsible
              variant="ghost"
              value={notInDelegationSection}
              onValueChange={setNotInDelegationSection}
            >
              <AccordionItem value={NOT_IN_DELEGATION_SECTION}>
                <AccordionTrigger>
                  <span className="shrink-0">未在委派中</span>
                  <span className="flex-1">
                    <Separator />
                  </span>
                </AccordionTrigger>
                <AccordionContent>{renderCandidates()}</AccordionContent>
              </AccordionItem>
            </Accordion>
          </>
        )}
      </div>

      <SheetFooter className="border-t">
        <span className="text-xs text-muted">更改会自动保存</span>
      </SheetFooter>

      <AlertDialog
        open={Boolean(pendingChange)}
        onOpenChange={(open) => {
          if (!open && !isChanging) setPendingChange(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{copy.title}</AlertDialogTitle>
            <AlertDialogDescription>{copy.description}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel isDisabled={isChanging}>取消</AlertDialogCancel>
            <AlertDialogAction
              variant={pendingChange?.kind === "all-members-on" ? "av" : "danger"}
              isPending={isChanging}
              onClick={async (event) => {
                event.preventDefault();
                await applyPendingChange();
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

type Props = {
  machineIdentity: TIdentity | null;
  onOpenChange: (isOpen: boolean) => void;
};

export const ManageDelegationSheet = ({ machineIdentity, onOpenChange }: Props) => {
  // Holds the last identity so the content stays on screen while the sheet animates closed.
  const [shownIdentity, setShownIdentity] = useState(machineIdentity);
  if (
    machineIdentity &&
    (machineIdentity.id !== shownIdentity?.id || machineIdentity.name !== shownIdentity?.name)
  ) {
    setShownIdentity(machineIdentity);
  }

  // Keyed per identity so another identity starts with fresh state rather than this one's filters.
  return (
    <Sheet open={Boolean(machineIdentity)} onOpenChange={onOpenChange}>
      <SheetContent className="gap-y-0 sm:max-w-[640px]">
        {shownIdentity && (
          <ManageDelegationContent
            key={shownIdentity.id}
            identity={shownIdentity}
            isOpen={Boolean(machineIdentity)}
          />
        )}
      </SheetContent>
    </Sheet>
  );
};
