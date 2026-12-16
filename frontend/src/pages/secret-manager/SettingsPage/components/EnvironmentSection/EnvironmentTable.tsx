import { useState } from "react";
import { format, intervalToDuration } from "date-fns";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  Ellipsis,
  HourglassIcon,
  PencilIcon,
  RotateCcwIcon,
  Trash2Icon
} from "lucide-react";

import { createNotification } from "@app/components/notifications";
import { ProjectPermissionCan } from "@app/components/permissions";
import {
  Badge,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  IconButton,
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
  ProjectPermissionSub,
  useProject,
  useSubscription
} from "@app/context";
import { useUpdateWsEnvironment } from "@app/hooks/api";
import { ProjectDeletedEnvActor } from "@app/hooks/api/projects/types";
import { UsePopUpState } from "@app/hooks/usePopUp";

type PopUpKeys = "updateEnv" | "deleteEnv" | "restoreEnv" | "hardDeleteEnv";

type EnvPayload = { name: string; slug: string; id: string; deleteAfter?: string };

type Props = {
  handlePopUpOpen: (popUpName: keyof UsePopUpState<[PopUpKeys]>, env: EnvPayload) => void;
  isExternalMutationPending: boolean;
  onMutationPendingChange: (isPending: boolean) => void;
};

export const getActorLabel = (actor: ProjectDeletedEnvActor | null): string => {
  if (!actor) return "Someone";
  if (actor.type === "identity") return actor.name || "An identity";

  return actor.firstName || actor.username || actor.email || "A user";
};

export const formatRemainingDuration = (target: Date): string | null => {
  const now = new Date();
  if (target.getTime() <= now.getTime()) return null;

  const duration = intervalToDuration({ start: now, end: target });
  const parts: Array<[number | undefined, string]> = [
    [duration.years, "y"],
    [duration.months, "mo"],
    [duration.days, "d"],
    [duration.hours, "h"],
    [duration.minutes, "m"]
  ];

  const nonZero = parts.filter(([value]) => value && value > 0).slice(0, 2);
  if (nonZero.length === 0) return "<1m";

  return nonZero.map(([value, suffix]) => `${value}${suffix}`).join(" ");
};

export const EnvironmentTable = ({
  handlePopUpOpen,
  isExternalMutationPending,
  onMutationPendingChange
}: Props) => {
  const { currentProject } = useProject();
  const { subscription } = useSubscription();

  const updateEnvironment = useUpdateWsEnvironment();
  const [pendingAction, setPendingAction] = useState<
    { id: string; direction: "up" | "down" } | undefined
  >();

  const activeEnvironments = currentProject.environments ?? [];
  const deletedEnvironments = currentProject.deletedEnvironments ?? [];

  const handleReorderEnv = async (id: string, position: number, direction: "up" | "down") => {
    if (!currentProject?.id || isExternalMutationPending || updateEnvironment.isPending) {
      return;
    }

    setPendingAction({ id, direction });
    onMutationPendingChange(true);

    try {
      await updateEnvironment.mutateAsync({
        projectId: currentProject.id,
        id,
        position
      });

      createNotification({
        text: "环境重新排序成功",
        type: "success"
      });
    } finally {
      setPendingAction(undefined);
      onMutationPendingChange(false);
    }
  };

  const isMutationPending = isExternalMutationPending || updateEnvironment.isPending;

  const isMoreEnvironmentsAllowed =
    subscription?.environmentLimit && activeEnvironments
      ? activeEnvironments.length <= subscription.environmentLimit
      : true;

  const environmentsOverPlanLimit =
    subscription?.environmentLimit && activeEnvironments
      ? Math.max(0, activeEnvironments.length - subscription.environmentLimit)
      : 0;

  if (!activeEnvironments.length && !deletedEnvironments.length) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyTitle>未找到环境</EmptyTitle>
          <EmptyDescription>
            创建您的首个环境，按阶段整理密钥。
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>名称</TableHead>
          <TableHead>标识</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {activeEnvironments.map(({ name, slug, id }, pos) => (
          <TableRow key={id}>
            <TableCell>{name}</TableCell>
            <TableCell>{slug}</TableCell>
            <TableCell>
              <div className="flex items-center justify-end gap-1">
                <ProjectPermissionCan
                  I={ProjectPermissionActions.Edit}
                  a={ProjectPermissionSub.Environments}
                >
                  {(isAllowed) => (
                    <IconButton
                      aria-label="下移"
                      variant="ghost-muted"
                      onClick={() =>
                        handleReorderEnv(id, Math.min(activeEnvironments.length, pos + 2), "down")
                      }
                      isPending={pendingAction?.id === id && pendingAction.direction === "down"}
                      isDisabled={
                        pos === activeEnvironments.length - 1 || !isAllowed || isMutationPending
                      }
                    >
                      <ArrowDownIcon />
                    </IconButton>
                  )}
                </ProjectPermissionCan>
                <ProjectPermissionCan
                  I={ProjectPermissionActions.Edit}
                  a={ProjectPermissionSub.Environments}
                >
                  {(isAllowed) => (
                    <IconButton
                      aria-label="上移"
                      variant="ghost-muted"
                      onClick={() => handleReorderEnv(id, Math.max(1, pos), "up")}
                      isPending={pendingAction?.id === id && pendingAction.direction === "up"}
                      isDisabled={pos === 0 || !isAllowed || isMutationPending}
                    >
                      <ArrowUpIcon />
                    </IconButton>
                  )}
                </ProjectPermissionCan>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <IconButton
                      aria-label="环境选项"
                      variant="ghost-muted"
                      isDisabled={isMutationPending}
                    >
                      <Ellipsis />
                    </IconButton>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <ProjectPermissionCan
                      I={ProjectPermissionActions.Edit}
                      a={ProjectPermissionSub.Environments}
                    >
                      {(isAllowed) => (
                        <Tooltip open={!isMoreEnvironmentsAllowed ? undefined : false}>
                          <TooltipTrigger asChild>
                            <DropdownMenuItem
                              isDisabled={
                                !isAllowed || !isMoreEnvironmentsAllowed || isMutationPending
                              }
                              onClick={() => handlePopUpOpen("updateEnv", { name, slug, id })}
                            >
                              <PencilIcon />
                              编辑环境
                            </DropdownMenuItem>
                          </TooltipTrigger>
                          <TooltipContent side="left">
                            您已超出当前方案允许的环境数量限制。要编辑现有环境，请升级方案或至少移除 {environmentsOverPlanLimit} 环境
                            {environmentsOverPlanLimit === 1 ? "" : "s"}.
                          </TooltipContent>
                        </Tooltip>
                      )}
                    </ProjectPermissionCan>
                    <ProjectPermissionCan
                      I={ProjectPermissionActions.Delete}
                      a={ProjectPermissionSub.Environments}
                    >
                      {(isAllowed) => (
                        <DropdownMenuItem
                          variant="danger"
                          isDisabled={!isAllowed || isMutationPending}
                          onClick={() => handlePopUpOpen("deleteEnv", { name, slug, id })}
                        >
                          <Trash2Icon />
                          删除环境
                        </DropdownMenuItem>
                      )}
                    </ProjectPermissionCan>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </TableCell>
          </TableRow>
        ))}
        {deletedEnvironments.map(({ name, slug, id, deleteAfter, softDeletedAt, deletedBy }) => {
          const deleteAfterDate = new Date(deleteAfter);
          const remaining = formatRemainingDuration(deleteAfterDate);

          return (
            <TableRow key={id} className="bg-warning/[0.025]">
              <TableCell className="text-warning/80 line-through">{name}</TableCell>
              <TableCell className="text-warning/80 line-through">{slug}</TableCell>
              <TableCell>
                <div className="flex items-center justify-end gap-2">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Badge variant="warning">
                        <HourglassIcon />
                        待删除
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
                            : "等待下次每日清理扫描"}
                        </span>
                        <span className="text-xs text-accent">
                          软删除操作人 {getActorLabel(deletedBy)} ·{" "}
                          {format(new Date(softDeletedAt), "MMM d, yyyy")}
                        </span>
                      </div>
                    </TooltipContent>
                  </Tooltip>
                  <ProjectPermissionCan
                    I={ProjectPermissionActions.Delete}
                    a={ProjectPermissionSub.Environments}
                  >
                    {(isAllowed) => (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild disabled={!isAllowed || isMutationPending}>
                          <IconButton
                            aria-label="环境选项"
                            variant="ghost-muted"
                            isDisabled={!isAllowed || isMutationPending}
                          >
                            <Ellipsis />
                          </IconButton>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            isDisabled={isMutationPending}
                            onClick={() =>
                              handlePopUpOpen("restoreEnv", { name, slug, id, deleteAfter })
                            }
                          >
                            <RotateCcwIcon />
                            恢复环境
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            variant="danger"
                            isDisabled={isMutationPending}
                            onClick={() =>
                              handlePopUpOpen("hardDeleteEnv", { name, slug, id, deleteAfter })
                            }
                          >
                            <Trash2Icon />
                            立即删除
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </ProjectPermissionCan>
                </div>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
};
