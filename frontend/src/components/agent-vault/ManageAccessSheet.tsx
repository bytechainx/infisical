import { useEffect, useRef, useState } from "react";
import { FilterIcon, SearchIcon, UsersIcon, XIcon } from "lucide-react";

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
  DocumentationLinkBadge,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  IconButton,
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  Pagination,
  Separator,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  Skeleton,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { useProject } from "@app/context";
import { actorIdsPayload } from "@app/helpers/agentVaultMembers";
import { useDebounce, useResetPageHelper } from "@app/hooks";
import {
  useAddAgentVaultAccessBundleMembers,
  useListAgentVaultAccessBundleMembers,
  useListAvailableAgentVaultAccessBundleMembers,
  useRevokeAgentVaultAccessBundleMembers
} from "@app/hooks/api/agentVault";
import { AgentVaultMemberType } from "@app/hooks/api/agentVault/enums";
import { TAgentVaultMember, TAgentVaultProductActor } from "@app/hooks/api/agentVault/types";
import { AgentVaultDocsUrls } from "@app/pages/agent-vault/agent-vault-docs-urls";

import { AccessBundleGrantRow, AccessBundleMemberRow } from "./AccessBundleMemberRow";
import { MEMBER_KIND, memberDisplayName } from "./MemberName";

const PER_PAGE = 20;
// members without access are not paged, so the list is capped and search narrows it
const AVAILABLE_PREVIEW_LIMIT = 20;
const NO_ACCESS_SECTION = "no-access";
const ALL_TYPES = "all";

const TYPE_OPTIONS = [
  { value: AgentVaultMemberType.User, label: "用户" },
  { value: AgentVaultMemberType.Group, label: "组" },
  { value: AgentVaultMemberType.MachineIdentity, label: "机器身份" }
].map((option) => ({ ...option, icon: MEMBER_KIND[option.value].icon }));

const MemberTypeFilter = ({
  value,
  onChange
}: {
  value: AgentVaultMemberType | null;
  onChange: (value: AgentVaultMemberType | null) => void;
}) => (
  <DropdownMenu>
    <Tooltip>
      <TooltipTrigger asChild>
        <DropdownMenuTrigger asChild>
          <IconButton aria-label="筛选成员" size="md" variant={value ? "av" : "outline"}>
            <FilterIcon />
          </IconButton>
        </DropdownMenuTrigger>
      </TooltipTrigger>
      <TooltipContent>筛选成员</TooltipContent>
    </Tooltip>
    <DropdownMenuContent align="end" className="w-60">
      <DropdownMenuLabel>类型</DropdownMenuLabel>
      <DropdownMenuRadioGroup
        value={value ?? ALL_TYPES}
        onValueChange={(next) =>
          onChange(next === ALL_TYPES ? null : (next as AgentVaultMemberType))
        }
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

type TAccessBundle = { id: string; name: string };

const ManageAccessContent = ({
  accessBundle,
  isOpen
}: {
  accessBundle: TAccessBundle;
  isOpen: boolean;
}) => {
  const { projectId } = useProject();
  const [memberToRemove, setMemberToRemove] = useState<TAgentVaultMember | null>(null);
  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebounce(search);
  const [page, setPage] = useState(1);
  const [typeFilter, setTypeFilter] = useState<AgentVaultMemberType | null>(null);
  const [noAccessSection, setNoAccessSection] = useState("");
  const hasPickedInitialSection = useRef(false);

  const searchParam = debouncedSearch.trim() || undefined;
  const actorType = typeFilter ?? undefined;

  const {
    data,
    isPending: isMembersPending,
    isPlaceholderData: isMembersPlaceholder,
    isError: isMembersError,
    isFetching: isMembersFetching
  } = useListAgentVaultAccessBundleMembers(projectId, accessBundle.id, {
    actorType,
    search: searchParam,
    limit: PER_PAGE,
    offset: (page - 1) * PER_PAGE
  });
  const {
    data: available,
    isPending: isAvailablePending,
    isPlaceholderData: isAvailablePlaceholder,
    isError: isAvailableError,
    isFetching: isAvailableFetching
  } = useListAvailableAgentVaultAccessBundleMembers(
    projectId,
    accessBundle.id,
    { actorType, search: searchParam, limit: AVAILABLE_PREVIEW_LIMIT },
    isOpen
  );
  const addMembers = useAddAgentVaultAccessBundleMembers(projectId);
  const revokeMembers = useRevokeAgentVaultAccessBundleMembers(projectId);

  // Both lists keep the previous result while a new filter loads, so rows of the previous type are hidden
  // here. Only a list whose rows that hid entirely reads as loading: an empty previous result keeps
  // showing, as it would for any other refetch.
  const matchesType = (type: AgentVaultMemberType) => !typeFilter || type === typeFilter;
  const shownMembers = data?.members ?? [];
  const members = shownMembers.filter((member) => matchesType(member.type));
  const totalCount = data?.totalCount ?? 0;
  const shownCandidates = available?.members ?? [];
  const candidates = shownCandidates.filter((member) => matchesType(member.type));
  const candidateCount = available?.totalCount ?? 0;
  const isMembersLoading =
    isMembersPending || (isMembersPlaceholder && shownMembers.length > 0 && !members.length);
  const isAvailableLoading =
    isAvailablePending ||
    (isAvailablePlaceholder && shownCandidates.length > 0 && !candidates.length);
  useResetPageHelper({ totalCount, offset: (page - 1) * PER_PAGE, setPage });

  // A bundle no one holds yet has nothing above the fold, so the grant list starts open. This content
  // remounts per bundle, so the first settled result is always this bundle's own.
  useEffect(() => {
    if (isMembersPending || isMembersError || hasPickedInitialSection.current) return;
    hasPickedInitialSection.current = true;
    if (!totalCount) setNoAccessSection(NO_ACCESS_SECTION);
  }, [isMembersPending, isMembersError, totalCount]);

  const typeLabel = TYPE_OPTIONS.find((option) => option.value === typeFilter)?.label.toLowerCase();
  const isAvailableSettled = !isAvailableLoading && !isAvailableError;
  // Until the candidates load, assume there are some, so the copy does not change under the reader.
  const canGrantSomeone = !isAvailableSettled || candidateCount > 0;
  const isSearchMiss = Boolean(searchParam) && !totalCount && isAvailableSettled && !candidateCount;
  // a granted candidate stays in this list until the refetch lands
  const isGrantLocked = addMembers.isPending || isAvailableFetching;
  const memberToRemoveName = memberToRemove ? memberDisplayName(memberToRemove) : "";

  const emptyState = typeLabel
    ? {
        title: "无匹配的访问权限",
        description: canGrantSomeone
          ? `没有 ${typeLabel} 拥有此包的访问权限。请清除筛选条件，或从“无访问权限”部分授予权限。`
          : `没有 ${typeLabel} 拥有此包的访问权限。清除筛选条件以查看所有拥有访问权限的对象。`
      }
    : {
        title: "尚无人拥有访问权限",
        description: canGrantSomeone
          ? "从“无访问权限”部分授予访问权限，以允许成员使用此捆绑包创建会话。"
          : "请先向此项目添加成员，然后再为其授予此访问包。"
      };

  const noCandidatesText = (() => {
    if (searchParam) return `No ${typeLabel ?? "members"} without access match your search.`;
    if (typeLabel) return `No ${typeLabel} without access.`;
    return "Everyone in this project already has this bundle.";
  })();

  const changeFilter = (next: AgentVaultMemberType | null) => {
    setTypeFilter(next);
    setPage(1);
  };

  const handleGrant = async (member: TAgentVaultProductActor) => {
    const name = memberDisplayName(member);

    try {
      const { members: granted } = await addMembers.mutateAsync({
        accessBundleId: accessBundle.id,
        ...actorIdsPayload([member])
      });
      createNotification(
        granted.length
          ? { text: `Granted "${name}" access to ${accessBundle.name}`, type: "success" }
          : { text: `"${name}" already has this access bundle`, type: "info" }
      );
    } catch {
      // A failed request returns a 4xx that the global request handler surfaces as a toast
    }
  };

  const handleRemove = async () => {
    try {
      if (!memberToRemove) return;

      await revokeMembers.mutateAsync({
        accessBundleId: accessBundle.id,
        ...actorIdsPayload([memberToRemove])
      });
      createNotification({
        text: `已从 ${accessBundle.name} 吊销“${memberToRemoveName}”`,
        type: "success"
      });
      setMemberToRemove(null);
    } catch {
      // A failed request returns a 4xx that the global request handler surfaces as a toast
    }
  };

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
          无法加载无访问权限的成员。请关闭此面板并重新打开以重试。
        </p>
      );
    }
    if (!candidates.length) {
      if (isSearchMiss) return null;
      return <p className="py-2.5 text-xs text-muted">{noCandidatesText}</p>;
    }
    return (
      <>
        <section className="flex flex-col">
          {candidates.map((member) => (
            <AccessBundleGrantRow
              key={`${member.type}:${member.id}`}
              member={member}
              isDisabled={isGrantLocked}
              onGrant={() => handleGrant(member)}
            />
          ))}
        </section>
        {candidateCount > candidates.length && !isAvailablePlaceholder && (
          <p className="py-2.5 text-xs text-muted">
            显示前 {AVAILABLE_PREVIEW_LIMIT} 共 {candidateCount}。搜索以查找其他人。
          </p>
        )}
      </>
    );
  };

  return (
    <>
      <SheetHeader>
        <SheetTitle className="flex items-center gap-2">
          管理访问权限
          <DocumentationLinkBadge href={AgentVaultDocsUrls.accessBundles} />
        </SheetTitle>
        <SheetDescription>
          管理谁可以与之创建会话：{" "}
          <span className="font-medium break-words text-foreground">{accessBundle.name}</span>.
        </SheetDescription>
      </SheetHeader>

      <div className="thin-scrollbar flex-1 space-y-4 overflow-y-auto p-4">
        <div className="flex items-center gap-2">
          <InputGroup className="flex-1">
            <InputGroupAddon>
              <SearchIcon />
            </InputGroupAddon>
            <InputGroupInput
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
                if (e.target.value.trim()) setNoAccessSection(NO_ACCESS_SECTION);
              }}
              placeholder="搜索用户、用户组和机器身份..."
            />
            {search && (
              <InputGroupAddon align="inline-end">
                <InputGroupButton
                  aria-label="清除搜索"
                  onClick={() => {
                    setSearch("");
                    setPage(1);
                  }}
                >
                  <XIcon />
                </InputGroupButton>
              </InputGroupAddon>
            )}
          </InputGroup>
          <MemberTypeFilter value={typeFilter} onChange={changeFilter} />
        </div>

        {isMembersError && (
          <p className="text-sm text-danger">
            无法加载拥有访问权限的成员。请关闭此面板并重新打开以重试。
          </p>
        )}

        {isMembersLoading && !isMembersError && (
          <div className="space-y-2">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        )}

        {!isMembersLoading && !isMembersError && !members.length && !searchParam && (
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <UsersIcon />
              </EmptyMedia>
              <EmptyTitle>{emptyState.title}</EmptyTitle>
              <EmptyDescription>{emptyState.description}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}

        {!isMembersLoading && isSearchMiss && (
          <p className="text-sm text-muted">否 {typeLabel ?? "成员"} 符合您的搜索条件。</p>
        )}

        {!isMembersLoading && Boolean(members.length) && (
          <section className="flex flex-col">
            {members.map((member) => (
              <AccessBundleMemberRow
                key={`${member.type}:${member.id}`}
                member={member}
                isDisabled={revokeMembers.isPending || isMembersFetching}
                onRevoke={() => setMemberToRemove(member)}
              />
            ))}
          </section>
        )}

        {!isMembersPending && totalCount > PER_PAGE && (
          <Pagination
            count={totalCount}
            page={page}
            perPage={PER_PAGE}
            onChangePage={setPage}
            onChangePerPage={() => {}}
            perPageList={[PER_PAGE]}
            startAdornment={<span className="text-xs text-muted">有访问权限的成员</span>}
          />
        )}

        {!isMembersPending && (
          <Accordion
            type="single"
            collapsible
            variant="ghost"
            value={noAccessSection}
            onValueChange={setNoAccessSection}
          >
            <AccordionItem value={NO_ACCESS_SECTION}>
              <AccordionTrigger>
                <span className="shrink-0">无访问权限</span>
                <span className="flex-1">
                  <Separator />
                </span>
              </AccordionTrigger>
              <AccordionContent>{renderCandidates()}</AccordionContent>
            </AccordionItem>
          </Accordion>
        )}
      </div>

      <SheetFooter className="border-t">
        <span className="text-xs text-muted">更改会自动保存</span>
      </SheetFooter>

      <AlertDialog
        open={Boolean(memberToRemove)}
        onOpenChange={(open) => {
          if (!open && !revokeMembers.isPending) setMemberToRemove(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>吊销访问权限："{memberToRemoveName}&quot;</AlertDialogTitle>
            <AlertDialogDescription>
              他们将失去此访问包。他们持有的任何活动会话将在下一次代理轮询时停止访问其主机。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel isDisabled={revokeMembers.isPending}>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="danger"
              isPending={revokeMembers.isPending}
              onClick={async (event) => {
                event.preventDefault();
                await handleRemove();
              }}
            >
              撤销访问
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

type Props = {
  accessBundle: TAccessBundle | null;
  onOpenChange: (isOpen: boolean) => void;
};

export const ManageAccessSheet = ({ accessBundle, onOpenChange }: Props) => {
  // Holds the last bundle so the content stays on screen while the sheet animates closed.
  const [shownBundle, setShownBundle] = useState(accessBundle);
  if (
    accessBundle &&
    (accessBundle.id !== shownBundle?.id || accessBundle.name !== shownBundle?.name)
  ) {
    setShownBundle(accessBundle);
  }

  // Keyed per bundle so a second bundle starts with fresh state and queries, rather than showing the
  // previous bundle's results while its own load.
  return (
    <Sheet open={Boolean(accessBundle)} onOpenChange={onOpenChange}>
      <SheetContent className="gap-y-0 sm:max-w-[640px]">
        {shownBundle && (
          <ManageAccessContent
            key={shownBundle.id}
            accessBundle={shownBundle}
            isOpen={Boolean(accessBundle)}
          />
        )}
      </SheetContent>
    </Sheet>
  );
};
