import { useCallback, useState } from "react";
import { subject } from "@casl/ability";
import {
  ChevronDownIcon,
  FilterIcon,
  InfoIcon,
  LockIcon,
  MoreHorizontalIcon,
  PlusIcon,
  SearchIcon,
  TrashIcon
} from "lucide-react";
import { twMerge } from "tailwind-merge";

import { AssumePrivilegesDialog } from "@app/components/assume-privileges";
import { createNotification } from "@app/components/notifications";
import { ProjectPermissionCan } from "@app/components/permissions";
import {
  Badge,
  Blur,
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DocumentationLinkBadge,
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  IconButton,
  IdentityRoleBadges,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  OrgIcon,
  Pagination,
  ProjectIcon,
  RowLink,
  Skeleton,
  Spinner,
  SubOrgIcon,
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
import {
  ProjectPermissionActions,
  ProjectPermissionIdentityActions,
  ProjectPermissionSub,
  useOrganization,
  useProject
} from "@app/context";
import {
  getInstancePinningLink,
  getProjectBaseURL,
  getProjectLabel,
  hidesProjects
} from "@app/helpers/project";
import {
  getUserTablePreference,
  PreferenceKey,
  setUserTablePreference
} from "@app/helpers/userTablePreferences";
import { withProjectPermission } from "@app/hoc";
import { usePagination, useResetPageHelper, useScopeVariant } from "@app/hooks";
import {
  IdentityAuthMethod,
  identityAuthToNameMap,
  useDeleteProjectIdentity,
  useDeleteProjectIdentityMembership,
  useGetProjectRoles,
  useListProjectIdentityMemberships
} from "@app/hooks/api";
import { ActorType } from "@app/hooks/api/auditLogs/enums";
import { OrderByDirection } from "@app/hooks/api/generic/types";
import { ProjectIdentityOrderBy } from "@app/hooks/api/projects/types";
import { usePopUp } from "@app/hooks/usePopUp";
import { IdentityAuthMethodModal } from "@app/pages/organization/AccessManagementPage/components/OrgIdentityTab/components/IdentitySection/IdentityAuthMethodModal";
import { IdentityActionConfirmationDialog } from "@app/pages/project/IdentityDetailsByIDPage/components/IdentityActionConfirmationDialog";
import { IdentityAuthMethodSheet } from "@app/views/IdentityAuthMethods";

import { CreateProjectIdentitySheet } from "./components/CreateProjectIdentity/CreateProjectIdentitySheet";

export const IdentityTab = withProjectPermission(
  () => {
    const scopeVariant = useScopeVariant();
    const { currentProject, projectId } = useProject();
    const { isSubOrganization, currentOrg } = useOrganization();
    const productLabel = getProjectLabel(currentProject?.type);
    const projectsHidden = hidesProjects(currentProject?.type);

    const {
      offset,
      limit,
      orderBy,
      orderDirection,
      setOrderDirection,
      search,
      debouncedSearch,
      setPage,
      setSearch,
      perPage,
      page,
      setPerPage
    } = usePagination(ProjectIdentityOrderBy.Name, {
      initPerPage: getUserTablePreference("projectIdentityTable", PreferenceKey.PerPage, 20)
    });

    const handlePerPageChange = (newPerPage: number) => {
      setPerPage(newPerPage);
      setUserTablePreference("projectIdentityTable", PreferenceKey.PerPage, newPerPage);
    };

    const { data: projectRoles } = useGetProjectRoles(projectId, currentProject?.type);

    const [filterRoles, setFilterRoles] = useState<string[]>([]);
    const isTableFiltered = Boolean(filterRoles.length);

    const handleRoleToggle = useCallback(
      (roleSlug: string) =>
        setFilterRoles((prev) => {
          const next = prev.includes(roleSlug)
            ? prev.filter((r) => r !== roleSlug)
            : [...prev, roleSlug];
          setPage(1);
          return next;
        }),
      []
    );

    const { data, isPending, isFetching, refetch } = useListProjectIdentityMemberships(
      {
        projectId,
        projectType: currentProject?.type,
        offset,
        limit,
        orderDirection,
        orderBy,
        search: debouncedSearch,
        roles: filterRoles
      },
      { placeholderData: (prevData) => prevData }
    );

    const { totalCount = 0 } = data ?? {};

    useResetPageHelper({
      totalCount,
      offset,
      setPage
    });

    const { mutateAsync: deleteMembershipMutateAsync } = useDeleteProjectIdentityMembership();
    const { mutateAsync: deleteProjectIdentity } = useDeleteProjectIdentity();

    const { popUp, handlePopUpOpen, handlePopUpClose, handlePopUpToggle } = usePopUp([
      "createIdentity",
      "deleteIdentity",
      "upgradePlan",
      "addOptions",
      "identityAuthMethod",
      "assumePrivileges"
    ] as const);

    const [viewAuthMethodState, setViewAuthMethodState] = useState<{
      identityId: string;
      authMethod: IdentityAuthMethod;
    } | null>(null);

    const onRemoveIdentitySubmit = async (identityId: string, isProjectIdentity: boolean) => {
      if (isProjectIdentity) {
        await deleteProjectIdentity({
          identityId,
          projectId
        });

        createNotification({
          text: `已成功删除 ${projectsHidden ? productLabel : "project"} 机器身份`,
          type: "success"
        });
      } else {
        await deleteMembershipMutateAsync({
          identityId,
          projectId,
          projectType: currentProject?.type
        });

        createNotification({
          text: `已成功从 ${projectsHidden ? productLabel : "project"} 移除机器身份`,
          type: "success"
        });
      }

      handlePopUpClose("deleteIdentity");
    };
    const noAccessIdentityCount = Math.max(
      (page * perPage > totalCount ? totalCount % perPage : perPage) -
        (data?.identityMemberships?.length || 0),
      0
    );

    return (
      <>
        <Card>
          <CardHeader>
            <CardTitle>
              {projectsHidden ? "机器身份" : `${productLabel} 机器身份`}
              <DocumentationLinkBadge href="https://infisical.com/docs/documentation/platform/identities/machine-identities" />
            </CardTitle>
            <CardDescription>
              {`创建并管理 ${productLabel.toLowerCase()} 机器身份`}
            </CardDescription>
            <CardAction>
              <ProjectPermissionCan
                I={ProjectPermissionActions.Create}
                a={ProjectPermissionSub.Identity}
              >
                {(isAllowed) => (
                  <Button
                    variant={scopeVariant}
                    onClick={() => handlePopUpOpen("createIdentity")}
                    isDisabled={!isAllowed}
                  >
                    <PlusIcon />
                    {projectsHidden
                      ? "添加机器身份"
                      : `将机器身份添加到 ${productLabel}`}
                  </Button>
                )}
              </ProjectPermissionCan>
            </CardAction>
          </CardHeader>
          <CardContent>
            <div>
              <div className="mb-4 flex gap-2">
                <InputGroup className="flex-1">
                  <InputGroupAddon>
                    <SearchIcon />
                  </InputGroupAddon>
                  <InputGroupInput
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={
                      projectsHidden
                        ? "按名称搜索机器身份..."
                        : "按名称搜索项目机器身份..."
                    }
                  />
                </InputGroup>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <IconButton
                      aria-label="筛选机器身份"
                      variant={isTableFiltered ? scopeVariant : "outline"}
                    >
                      <FilterIcon />
                    </IconButton>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuLabel>
                      {projectsHidden ? "按角色筛选" : `按 ${productLabel} 角色筛选`}
                    </DropdownMenuLabel>
                    {projectRoles?.map(({ id, slug, name }) => (
                      <DropdownMenuCheckboxItem
                        key={id}
                        checked={filterRoles.includes(slug)}
                        onClick={(e) => {
                          e.preventDefault();
                          handleRoleToggle(slug);
                        }}
                      >
                        {name}
                      </DropdownMenuCheckboxItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              {!isPending && data && data.totalCount === 0 ? (
                <Empty className="border">
                  <EmptyHeader>
                    <EmptyTitle>
                      {/* eslint-disable-next-line no-nested-ternary */}
                      {debouncedSearch.trim().length > 0 || isTableFiltered
                        ? "没有符合搜索条件的机器身份"
                        : projectsHidden
                          ? "尚未添加任何机器身份"
                          : "尚未向此项目添加任何机器身份"}
                    </EmptyTitle>
                    <EmptyDescription>
                      {debouncedSearch.trim().length > 0 || isTableFiltered
                        ? "请调整搜索或筛选条件。"
                        : "添加机器身份以开始使用。"}
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                <>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead
                          className="w-1/4"
                          sortDirection={
                            orderDirection === OrderByDirection.ASC ? "ascending" : "descending"
                          }
                          onSortChange={(direction) =>
                            setOrderDirection(
                              direction === "descending"
                                ? OrderByDirection.DESC
                                : OrderByDirection.ASC
                            )
                          }
                        >
                          名称
                          <ChevronDownIcon
                            className={twMerge(
                              "transition-transform",
                              orderDirection === OrderByDirection.DESC && "rotate-180"
                            )}
                          />
                        </TableHead>
                        <TableHead className="w-1/4">
                          {projectsHidden ? "角色" : `${productLabel} 角色`}
                        </TableHead>
                        <TableHead>管理者</TableHead>
                        <TableHead className="w-5">
                          {isFetching ? (
                            <Spinner size="xs" label="正在刷新机器身份" />
                          ) : null}
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {isPending &&
                        Array.from({ length: 10 }).map((_, i) => (
                          <TableRow key={`skeleton-${i + 1}`}>
                            <TableCell>
                              <Skeleton className="h-4 w-full" />
                            </TableCell>
                            <TableCell>
                              <Skeleton className="h-4 w-full" />
                            </TableCell>
                            <TableCell>
                              <Skeleton className="h-4 w-full" />
                            </TableCell>
                            <TableCell>
                              <Skeleton className="h-4 w-4" />
                            </TableCell>
                          </TableRow>
                        ))}
                      {!isPending &&
                        data &&
                        (data.identityMemberships ?? []).length > 0 &&
                        (data.identityMemberships ?? []).map((identityMember) => {
                          const {
                            identity: {
                              id,
                              name,
                              projectId: identityProjectId,
                              orgId: identityOrgId,
                              authMethods,
                              activeLockoutAuthMethods
                            },
                            roles
                          } = identityMember;
                          return (
                            <TableRow linked key={`st-v3-${id}`}>
                              <TableCell isTruncatable>
                                <RowLink
                                  {...(getInstancePinningLink(
                                    currentOrg.id,
                                    currentProject,
                                    `identities/${id}`
                                  ) ??
                                    ({
                                      to: `${getProjectBaseURL(currentProject.type)}/identities/$identityId`,
                                      params: {
                                        orgId: currentOrg.id,
                                        projectId: currentProject.id,
                                        identityId: id
                                      }
                                    } as const))}
                                >
                                  {name}
                                </RowLink>
                              </TableCell>
                              <TableCell>
                                <IdentityRoleBadges roles={roles} />
                              </TableCell>
                              <TableCell>
                                <Badge
                                  variant={
                                    // eslint-disable-next-line no-nested-ternary
                                    identityProjectId
                                      ? scopeVariant
                                      : isSubOrganization && currentOrg.id === identityOrgId
                                        ? "sub-org"
                                        : "org"
                                  }
                                >
                                  {/* eslint-disable-next-line no-nested-ternary */}
                                  {identityProjectId ? (
                                    <>
                                      <ProjectIcon />
                                      {productLabel}
                                    </>
                                  ) : isSubOrganization && currentOrg.id === identityOrgId ? (
                                    <>
                                      <SubOrgIcon />
                                      子组织
                                    </>
                                  ) : (
                                    <>
                                      <OrgIcon />
                                      组织
                                    </>
                                  )}
                                </Badge>
                              </TableCell>
                              <TableCell data-row-interactive>
                                <div className="flex items-center justify-end gap-2">
                                  {(activeLockoutAuthMethods?.length ?? 0) > 0 && (
                                    <Tooltip>
                                      <TooltipTrigger asChild>
                                        <Badge isSquare variant="danger">
                                          <span className="sr-only">
                                            {`已锁定：${(activeLockoutAuthMethods ?? [])
                                              .map((method) => identityAuthToNameMap[method])
                                              .join(", ")}`}
                                          </span>
                                          <LockIcon />
                                        </Badge>
                                      </TooltipTrigger>
                                      <TooltipContent>
                                        {`已锁定：${(activeLockoutAuthMethods ?? [])
                                          .map((m) => identityAuthToNameMap[m])
                                          .join(", ")}`}
                                      </TooltipContent>
                                    </Tooltip>
                                  )}
                                  <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                      <IconButton
                                        aria-label={`打开 ${name} 的操作`}
                                        variant="ghost"
                                        size="xs"
                                        onClick={(e) => e.stopPropagation()}
                                      >
                                        <MoreHorizontalIcon />
                                      </IconButton>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent sideOffset={2} align="end">
                                      {identityProjectId && (
                                        <DropdownMenuSub>
                                          <DropdownMenuSubTrigger chevronOnLeft>
                                            管理身份验证方式
                                          </DropdownMenuSubTrigger>
                                          <DropdownMenuSubContent>
                                            {(authMethods ?? []).map((method) => (
                                              <DropdownMenuItem
                                                key={method}
                                                onClick={(evt) => {
                                                  evt.stopPropagation();
                                                  evt.preventDefault();
                                                  setViewAuthMethodState({
                                                    identityId: id,
                                                    authMethod: method
                                                  });
                                                }}
                                              >
                                                {identityAuthToNameMap[method]}
                                                {activeLockoutAuthMethods?.includes(method) && (
                                                  <Badge
                                                    isSquare
                                                    variant="danger"
                                                    className="ml-auto"
                                                  >
                                                    <span className="sr-only">已锁定</span>
                                                    <LockIcon className="size-3!" />
                                                  </Badge>
                                                )}
                                              </DropdownMenuItem>
                                            ))}
                                            <ProjectPermissionCan
                                              I={ProjectPermissionIdentityActions.EditAuth}
                                              a={subject(ProjectPermissionSub.Identity, {
                                                identityId: id
                                              })}
                                            >
                                              {(isAllowed) => (
                                                <DropdownMenuItem
                                                  isDisabled={!isAllowed}
                                                  onClick={(evt) => {
                                                    evt.stopPropagation();
                                                    evt.preventDefault();
                                                    handlePopUpOpen("identityAuthMethod", {
                                                      identityId: id,
                                                      name,
                                                      allAuthMethods: authMethods ?? []
                                                    });
                                                  }}
                                                >
                                                  <PlusIcon />
                                                  添加认证方式
                                                </DropdownMenuItem>
                                              )}
                                            </ProjectPermissionCan>
                                          </DropdownMenuSubContent>
                                        </DropdownMenuSub>
                                      )}
                                      <ProjectPermissionCan
                                        I={ProjectPermissionIdentityActions.AssumePrivileges}
                                        a={subject(ProjectPermissionSub.Identity, {
                                          identityId: id
                                        })}
                                      >
                                        {(isAllowed) => (
                                          <Tooltip>
                                            <TooltipTrigger className="block w-full">
                                              <DropdownMenuItem
                                                isDisabled={!isAllowed}
                                                onClick={(evt) => {
                                                  evt.stopPropagation();
                                                  evt.preventDefault();
                                                  handlePopUpOpen("assumePrivileges", {
                                                    identityId: id
                                                  });
                                                }}
                                              >
                                                临时提权
                                                {isAllowed && <InfoIcon className="text-muted" />}
                                              </DropdownMenuItem>
                                            </TooltipTrigger>
                                            {isAllowed && (
                                              <TooltipContent className="max-w-80" side="left">
                                                代入此机器身份的权限，使您能够复现其访问行为。
                                              </TooltipContent>
                                            )}
                                          </Tooltip>
                                        )}
                                      </ProjectPermissionCan>
                                      <ProjectPermissionCan
                                        I={ProjectPermissionActions.Delete}
                                        a={subject(ProjectPermissionSub.Identity, {
                                          identityId: id
                                        })}
                                      >
                                        {(isAllowed) => (
                                          <DropdownMenuItem
                                            variant="danger"
                                            isDisabled={!isAllowed}
                                            onClick={(evt) => {
                                              evt.stopPropagation();
                                              evt.preventDefault();
                                              handlePopUpOpen("deleteIdentity", {
                                                identityId: id,
                                                name,
                                                isProjectIdentity: Boolean(identityProjectId)
                                              });
                                            }}
                                          >
                                            {identityProjectId && <TrashIcon />}
                                            {identityProjectId
                                              ? "删除机器身份"
                                              : `从 ${productLabel} 中移除`}
                                          </DropdownMenuItem>
                                        )}
                                      </ProjectPermissionCan>
                                    </DropdownMenuContent>
                                  </DropdownMenu>
                                </div>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      {!isPending &&
                        data &&
                        data?.totalCount !== 0 &&
                        Array.from(Array(noAccessIdentityCount)).map((_e, i) => (
                          <TableRow key={`hid-identity-${i + 1}`}>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <LockIcon className="size-4 text-muted" aria-hidden="true" />
                                <Blur
                                  className="w-min p-0"
                                  aria-label="受限机器身份"
                                  tooltipText="您没有权限查看此机器身份。"
                                />
                              </div>
                            </TableCell>
                            <TableCell className="text-muted">—</TableCell>
                            <TableCell className="text-muted">—</TableCell>
                            <TableCell />
                          </TableRow>
                        ))}
                    </TableBody>
                  </Table>
                  {!isPending && data && totalCount > 0 && (
                    <Pagination
                      count={totalCount}
                      page={page}
                      perPage={perPage}
                      onChangePage={(newPage) => setPage(newPage)}
                      onChangePerPage={handlePerPageChange}
                    />
                  )}
                </>
              )}
            </div>
          </CardContent>
        </Card>
        <CreateProjectIdentitySheet
          isOpen={popUp.createIdentity.isOpen}
          onOpenChange={(open) => handlePopUpToggle("createIdentity", open)}
        />
        <IdentityActionConfirmationDialog
          open={popUp.deleteIdentity.isOpen}
          title={
            popUp.deleteIdentity.data?.isProjectIdentity
              ? `删除 ${popUp.deleteIdentity.data?.name || "machine identity"}？`
              : `从 ${productLabel} 中移除 ${popUp.deleteIdentity.data?.name || "machine identity"}？`
          }
          description={
            popUp.deleteIdentity.data?.isProjectIdentity
              ? `此操作将永久删除机器身份 ${projectsHidden ? productLabel : "project"} 并吊销其访问权限，且无法撤销。`
              : `该机器身份将失去对此 ${productLabel.toLowerCase()} 的访问权限，但仍会保留在其所属组织中。`
          }
          descriptionAsAlert
          descriptionAlertVariant={
            popUp.deleteIdentity.data?.isProjectIdentity ? "danger" : "warning"
          }
          confirmationText="confirm"
          actionLabel={popUp.deleteIdentity.data?.isProjectIdentity ? "删除" : "移除"}
          onOpenChange={(isOpen) => handlePopUpToggle("deleteIdentity", isOpen)}
          onConfirm={() =>
            onRemoveIdentitySubmit(
              popUp?.deleteIdentity?.data?.identityId,
              popUp?.deleteIdentity?.data?.isProjectIdentity
            )
          }
        />
        <IdentityAuthMethodModal
          popUp={popUp}
          handlePopUpOpen={handlePopUpOpen}
          handlePopUpToggle={handlePopUpToggle}
        />
        {viewAuthMethodState &&
          (() => {
            const viewedIdentity = data?.identityMemberships?.find(
              (m) => m.identity.id === viewAuthMethodState.identityId
            )?.identity;
            if (!viewedIdentity) return null;
            return (
              <IdentityAuthMethodSheet
                open
                onOpenChange={(open) => {
                  if (!open) setViewAuthMethodState(null);
                }}
                identityId={viewAuthMethodState.identityId}
                identityName={viewedIdentity.name}
                authMethod={viewAuthMethodState.authMethod}
                allAuthMethods={viewedIdentity.authMethods ?? []}
                isLockedOut={
                  viewedIdentity.activeLockoutAuthMethods?.includes(
                    viewAuthMethodState.authMethod
                  ) ?? false
                }
                onMutated={refetch}
              />
            );
          })()}
        <AssumePrivilegesDialog
          isOpen={popUp.assumePrivileges.isOpen}
          onOpenChange={(isOpen) => handlePopUpToggle("assumePrivileges", isOpen)}
          actorType={ActorType.IDENTITY}
          actorId={(popUp.assumePrivileges.data as { identityId: string })?.identityId}
        />
      </>
    );
  },
  {
    action: ProjectPermissionActions.Read,
    subject: ProjectPermissionSub.Identity,
    accessRestrictedMode: "dialog"
  }
);
