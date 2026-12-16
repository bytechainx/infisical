import { type ReactNode } from "react";
import { format } from "date-fns";
import { ChevronRightIcon, Ellipsis, HourglassIcon, RotateCcwIcon, Trash2Icon } from "lucide-react";

import { createNotification } from "@app/components/notifications";
import {
  Alert,
  AlertDescription,
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogConfirmationField,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Badge,
  Button,
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableRow,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { cn } from "@app/components/v3/utils";
import { OrgPermissionSubjects, useOrgPermission } from "@app/context";
import { OrgPermissionAdminConsoleAction } from "@app/context/OrgPermissionContext/types";
import { getProjectLucideIcon, getProjectTitle } from "@app/helpers/project";
import { usePopUp } from "@app/hooks";
import {
  useGetDeletedProjects,
  usePermanentlyDeleteProject,
  useRestoreProject
} from "@app/hooks/api";
import { DeletedProject, ProjectType } from "@app/hooks/api/projects/types";
import {
  formatRemainingDuration,
  getActorLabel
} from "@app/pages/secret-manager/SettingsPage/components/EnvironmentSection/EnvironmentTable";

const CONFIRM_KEYWORD = "confirm";

// The rows join the projects table, so they span the same columns.
const PROJECT_TABLE_COLUMN_COUNT = 5;

const PendingDeletionBadge = ({
  project,
  children
}: {
  project: DeletedProject;
  children: ReactNode;
}) => {
  const deleteAfterDate = new Date(project.deleteAfter);
  const remaining = formatRemainingDuration(deleteAfterDate);

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge variant="warning">
          <HourglassIcon />
          {children}
        </Badge>
      </TooltipTrigger>
      <TooltipContent className="max-w-xs">
        <div className="flex flex-col gap-1">
          <span className="text-sm font-semibold text-foreground">
            {remaining
              ? `距离永久删除还有 ${remaining}`
              : "即将被永久删除"}
          </span>
          <span className="text-xs text-accent">
            {remaining
              ? `已计划于 ${format(deleteAfterDate, "MMM d, yyyy, h:mm a")}`
              : "等待下次清理扫描"}
          </span>
          <span className="text-xs text-accent">
            软删除操作人 {getActorLabel(project.deletedBy)} ·{" "}
            {format(new Date(project.softDeletedAt), "MMM d, yyyy")}
          </span>
        </div>
      </TooltipContent>
    </Tooltip>
  );
};

const DeletedProjectRow = ({
  project,
  actions
}: {
  project: DeletedProject;
  actions: ReactNode;
}) => {
  const ProjectIcon = getProjectLucideIcon(project.type);
  const remaining = formatRemainingDuration(new Date(project.deleteAfter));

  return (
    <TableRow>
      <TableCell className="w-0">
        <div className="inline-flex shrink-0 items-center justify-center rounded-sm border border-dashed border-border p-1">
          <ProjectIcon className="h-3.5 w-3.5 shrink-0 text-muted" />
        </div>
      </TableCell>
      <TableCell isTruncatable className="text-muted line-through">
        {project.name}
      </TableCell>
      <TableCell isTruncatable className="text-xs text-muted">
        已删除 {format(new Date(project.softDeletedAt), "MMM d, yyyy")}
      </TableCell>
      <TableCell className="w-0">
        <PendingDeletionBadge project={project}>
          {remaining ? `将于 ${remaining} 后删除` : "即将删除"}
        </PendingDeletionBadge>
      </TableCell>
      <TableCell className="w-0 text-right">{actions}</TableCell>
    </TableRow>
  );
};

const DeletedProjectCard = ({
  project,
  actions
}: {
  project: DeletedProject;
  actions: ReactNode;
}) => {
  const ProjectIcon = getProjectLucideIcon(project.type);
  const remaining = formatRemainingDuration(new Date(project.deleteAfter));

  return (
    <Card className="h-full">
      <CardHeader>
        <div className="flex min-w-0 items-start gap-3">
          <div className="shrink-0 rounded-sm border border-dashed border-border p-2">
            <ProjectIcon className="size-5.5 shrink-0 text-muted" />
          </div>
          <div className="min-w-0 flex-1">
            <CardTitle className="text-base text-muted">
              <span className="min-w-0 truncate line-through">{project.name}</span>
            </CardTitle>
            <p className="truncate text-sm leading-5 text-muted">{getProjectTitle(project.type)}</p>
          </div>
        </div>
        <CardAction>{actions}</CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex">
          <PendingDeletionBadge project={project}>
            {remaining ? `待删除 · 剩余 ${remaining}` : "待删除"}
          </PendingDeletionBadge>
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-dashed border-border pt-3 text-xs text-muted">
          <span>
            已删除{" "}
            <span className="font-medium text-accent">
              {format(new Date(project.softDeletedAt), "MMM d, yyyy")}
            </span>
          </span>
          <span className="truncate">
            由 <span className="font-medium text-accent">{getActorLabel(project.deletedBy)}</span>
          </span>
        </div>
      </CardContent>
    </Card>
  );
};

type Props = {
  projectType: ProjectType;
  searchFilter: string;
  // "table-rows" joins the caller's projects table; "table" brings its own for when there is none.
  layout: "table-rows" | "table" | "grid";
  // Owned by the caller because the group remounts whenever the list reloads or changes layout.
  isExpanded: boolean;
  onExpandedChange: (isExpanded: boolean) => void;
};

export const RecentlyDeletedProjects = ({
  projectType,
  searchFilter,
  layout,
  isExpanded,
  onExpandedChange
}: Props) => {
  const { permission } = useOrgPermission();
  const canAccessAllProjects = permission.can(
    OrgPermissionAdminConsoleAction.AccessAllProjects,
    OrgPermissionSubjects.AdminConsole
  );
  // Only Secrets Management projects get a restore grace period; other types are deleted outright.
  const isRestorable = projectType === ProjectType.SecretManager;

  const {
    data: deletedProjects = [],
    isError,
    refetch
  } = useGetDeletedProjects(projectType, {
    enabled: canAccessAllProjects && isRestorable
  });
  const restoreProject = useRestoreProject();
  const permanentlyDeleteProject = usePermanentlyDeleteProject();
  const isMutationPending = restoreProject.isPending || permanentlyDeleteProject.isPending;

  const { popUp, handlePopUpOpen, handlePopUpClose, handlePopUpToggle } = usePopUp([
    "restoreProject",
    "permanentlyDeleteProject"
  ] as const);

  const restoreProjectData = popUp?.restoreProject?.data as
    | { id: string; name: string }
    | undefined;

  const permanentlyDeleteProjectData = popUp?.permanentlyDeleteProject?.data as
    | { id: string; name: string }
    | undefined;

  const onProjectRestoreSubmit = async () => {
    if (!restoreProjectData?.id || restoreProject.isPending) return;

    await restoreProject.mutateAsync({ projectId: restoreProjectData.id });

    createNotification({
      text: "项目恢复成功",
      type: "success"
    });

    handlePopUpClose("restoreProject");
  };

  const onProjectPermanentlyDeleteSubmit = async () => {
    if (!permanentlyDeleteProjectData?.id || permanentlyDeleteProject.isPending) return;

    await permanentlyDeleteProject.mutateAsync({ projectId: permanentlyDeleteProjectData.id });

    createNotification({
      text: "成功删除项目",
      type: "success"
    });

    handlePopUpClose("permanentlyDeleteProject");
  };

  const projects = deletedProjects.filter(({ name }) =>
    name.toLowerCase().includes(searchFilter.toLowerCase())
  );

  if (!canAccessAllProjects || !isRestorable || (!isError && !projects.length)) return null;

  const renderActions = ({ id, name }: DeletedProject) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild disabled={isMutationPending}>
        <IconButton
          aria-label={`${name} 的选项`}
          variant="ghost-muted"
          size="xs"
          isDisabled={isMutationPending}
        >
          <Ellipsis />
        </IconButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => handlePopUpOpen("restoreProject", { id, name })}>
          <RotateCcwIcon />
          恢复项目
        </DropdownMenuItem>
        <DropdownMenuItem
          variant="danger"
          onClick={() => handlePopUpOpen("permanentlyDeleteProject", { id, name })}
        >
          <Trash2Icon />
          立即删除
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const disclosureLabel = (
    <>
      <ChevronRightIcon
        aria-hidden
        className={cn(
          "size-4 shrink-0 text-accent transition-transform duration-200 ease-in-out motion-reduce:transition-none",
          isExpanded && "rotate-90"
        )}
      />
      <span className="font-medium text-label">最近删除</span>
      {!isError && <Badge variant="neutral">{projects.length}</Badge>}
      <span className="truncate text-muted">删除后 14 天内可恢复</span>
    </>
  );

  const loadError = (
    <div className="flex items-center gap-3 text-xs text-muted">
      无法加载已删除的项目。
      <Button variant="outline" size="xs" onClick={() => refetch()}>
        重试
      </Button>
    </div>
  );

  const dialogs = (
    <>
      <AlertDialog
        isPending={restoreProject.isPending}
        open={popUp.restoreProject.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("restoreProject", isOpen)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>恢复 {restoreProjectData?.name ?? "项目"}?</AlertDialogTitle>
            <AlertDialogDescription>
              该项目将恢复可访问状态，其密钥、环境和历史记录均会保留。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <Button
              variant="project"
              size="sm"
              onClick={() => onProjectRestoreSubmit().catch(() => undefined)}
              isPending={restoreProject.isPending}
            >
              恢复项目
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog
        isPending={permanentlyDeleteProject.isPending}
        open={popUp.permanentlyDeleteProject.isOpen}
        confirmationValue={CONFIRM_KEYWORD}
        onOpenChange={(isOpen) => handlePopUpToggle("permanentlyDeleteProject", isOpen)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              永久删除 {permanentlyDeleteProjectData?.name ?? "项目"}?
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <Alert variant="danger" appearance="borderless">
                <AlertDescription>
                  跳过剩余宽限期并永久删除{" "}
                  {permanentlyDeleteProjectData?.name} 及其所有数据。此操作不可撤销。
                </AlertDescription>
              </Alert>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogConfirmationField
            inputProps={{ placeholder: `在此输入 ${CONFIRM_KEYWORD}` }}
            onConfirm={() => onProjectPermanentlyDeleteSubmit().catch(() => undefined)}
          />
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="danger"
              onClick={(event) => {
                event.preventDefault();
                onProjectPermanentlyDeleteSubmit().catch(() => undefined);
              }}
            >
              立即删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );

  if (layout === "grid") {
    return (
      <div className="flex flex-col gap-4">
        <button
          type="button"
          aria-expanded={isExpanded}
          onClick={() => onExpandedChange(!isExpanded)}
          className="flex cursor-pointer items-center gap-2 rounded-sm text-left text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {disclosureLabel}
          <span aria-hidden className="ml-2 h-px flex-1 bg-border" />
        </button>
        {isExpanded &&
          (isError ? (
            loadError
          ) : (
            <div className="grid grid-cols-1 gap-4 @xl:grid-cols-2 @4xl:grid-cols-3">
              {projects.map((project) => (
                <DeletedProjectCard
                  key={project.id}
                  project={project}
                  actions={renderActions(project)}
                />
              ))}
            </div>
          ))}
        {dialogs}
      </div>
    );
  }

  const rows = (
    <>
      <TableRow>
        <TableCell colSpan={PROJECT_TABLE_COLUMN_COUNT} className="p-0">
          <button
            type="button"
            aria-expanded={isExpanded}
            onClick={() => onExpandedChange(!isExpanded)}
            className="flex h-10 w-full cursor-pointer items-center gap-2 px-3 text-left text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
          >
            {disclosureLabel}
          </button>
        </TableCell>
      </TableRow>
      {isExpanded &&
        (isError ? (
          <TableRow>
            <TableCell colSpan={PROJECT_TABLE_COLUMN_COUNT}>{loadError}</TableCell>
          </TableRow>
        ) : (
          projects.map((project) => (
            <DeletedProjectRow
              key={project.id}
              project={project}
              actions={renderActions(project)}
            />
          ))
        ))}
    </>
  );

  if (layout === "table") {
    return (
      <>
        <Table>
          <TableBody>{rows}</TableBody>
        </Table>
        {dialogs}
      </>
    );
  }

  return (
    <>
      {rows}
      {dialogs}
    </>
  );
};
