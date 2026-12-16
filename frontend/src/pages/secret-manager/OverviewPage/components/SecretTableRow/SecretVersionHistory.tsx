import { useState } from "react";
import { subject } from "@casl/ability";
import { Link, linkOptions } from "@tanstack/react-router";
import { format } from "date-fns";
import {
  BanIcon,
  ClockIcon,
  CopyIcon,
  EyeIcon,
  EyeOffIcon,
  HardDriveIcon,
  RotateCcwIcon,
  ServerCogIcon,
  Trash2Icon,
  UserIcon
} from "lucide-react";
import { twMerge } from "tailwind-merge";

import { createNotification } from "@app/components/notifications";
import { ProjectPermissionCan } from "@app/components/permissions";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
  Badge,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  IconButton,
  Skeleton,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { ProjectPermissionActions, ProjectPermissionSub, useProject } from "@app/context";
import { copyToClipboard } from "@app/helpers/clipboard";
import { useGetSecretVersion, useRedactSecretValue, useUpdateSecretV3 } from "@app/hooks/api";
import { ActorType } from "@app/hooks/api/auditLogs/enums";
import { showSecretWriteErrors } from "@app/hooks/api/secrets/errors";
import { fetchSecretVersionValue } from "@app/hooks/api/secrets/queries";
import { SecretType, SecretVersions } from "@app/hooks/api/types";

import {
  getChangeRequestId,
  useNotifyChangeRequestSubmitted
} from "../../useNotifyChangeRequestSubmitted";

type Props = {
  secretId: string;
  secretKey: string;
  environment: string;
  secretPath: string;
  isRotatedSecret: boolean;
  canReadValue: boolean;
};

type VersionItemProps = {
  secretId: string;
  secretKey: string;
  environment: string;
  secretPath: string;
  version: SecretVersions;
  currentVersion: number;
  isRotatedSecret: boolean;
  canReadValue: boolean;
  onRestoreSuccess: () => void;
  isLast: boolean;
};

function VersionItem({
  secretId,
  secretKey,
  environment,
  secretPath,
  version,
  currentVersion,
  isRotatedSecret,
  canReadValue,
  onRestoreSuccess,
  isLast
}: VersionItemProps) {
  const notifyChangeRequestSubmitted = useNotifyChangeRequestSubmitted(secretPath);
  const { currentProject } = useProject();
  const { mutateAsync: updateSecret, isPending: isRestoring } = useUpdateSecretV3();
  const { mutateAsync: redactSecretValue, isPending: isRedacting } = useRedactSecretValue();

  const [secretValue, setSecretValue] = useState<string | null>(null);
  const [isValueVisible, setIsValueVisible] = useState(false);
  const [isFetchingValue, setIsFetchingValue] = useState(false);
  const [isRestoreDialogOpen, setIsRestoreDialogOpen] = useState(false);
  const [isRedactDialogOpen, setIsRedactDialogOpen] = useState(false);

  const isCurrentVersion = version.version === currentVersion;
  const canRestore = !isRotatedSecret && canReadValue && !isCurrentVersion;

  const getModifiedByName = (
    userType: string | undefined | null,
    userName: string | null | undefined
  ) => {
    switch (userType) {
      case ActorType.PLATFORM:
        return "System";
      case ActorType.IDENTITY:
        return userName || "Deleted Identity";
      case ActorType.USER:
        return userName || "Deleted User";
      default:
        return "Unknown";
    }
  };

  const handleFetchSecretValue = async () => {
    if (secretValue !== null) return secretValue;
    try {
      setIsFetchingValue(true);
      const value = await fetchSecretVersionValue(secretId, version.version);
      setSecretValue(value);
      return value;
    } catch (e) {
      console.error(e);
      createNotification({ type: "error", text: "获取密钥版本值失败" });
      throw e;
    } finally {
      setIsFetchingValue(false);
    }
  };

  const getActorLink = (actor: NonNullable<SecretVersions["actor"]>) => {
    if (!actor.membershipId || !actor.actorId) return null;
    const params = { orgId: currentProject.orgId, projectId: currentProject.id };

    if (actor.actorType === ActorType.USER && actor.groupId) {
      return linkOptions({
        to: "/organizations/$orgId/projects/secret-management/$projectId/groups/$groupId",
        params: { ...params, groupId: actor.groupId },
        search: { username: actor.name ?? undefined }
      });
    }
    if (actor.actorType === ActorType.USER) {
      return linkOptions({
        to: "/organizations/$orgId/projects/secret-management/$projectId/members/$membershipId",
        params: { ...params, membershipId: actor.membershipId }
      });
    }
    if (actor.actorType === ActorType.IDENTITY) {
      return linkOptions({
        to: "/organizations/$orgId/projects/secret-management/$projectId/identities/$identityId",
        params: { ...params, identityId: actor.actorId }
      });
    }
    return null;
  };

  const actorLink = version.actor ? getActorLink(version.actor) : null;
  const actorName = version.actor
    ? getModifiedByName(version.actor.actorType, version.actor.name)
    : "";

  const handleToggleVisibility = async () => {
    if (!isValueVisible) {
      await handleFetchSecretValue();
    }
    setIsValueVisible(!isValueVisible);
  };

  const handleCopyValue = async () => {
    try {
      const value = await handleFetchSecretValue();
      await copyToClipboard(value || "");
      createNotification({ type: "success", text: "值已复制到剪贴板" });
    } catch {
      // Error notification already handled in handleFetchSecretValue
    }
  };

  const handleRestore = async () => {
    // For redacted versions, restore with empty string
    const value = version.isRedacted ? "" : await handleFetchSecretValue().catch(() => null);
    if (value === null) return;

    const result = await updateSecret({
      projectId: currentProject.id,
      environment,
      secretPath,
      secretKey,
      secretValue: value,
      type: SecretType.Shared
    }).catch((error: unknown) => {
      showSecretWriteErrors([{ error }]);
      return undefined;
    });
    if (!result) return;

    if ("approval" in result) {
      notifyChangeRequestSubmitted([environment], "Requested change has been sent for review", [
        getChangeRequestId(result)
      ]);
    } else {
      createNotification({
        type: "success",
        text: `密钥已恢复至版本 ${version.version}`
      });
    }

    setIsRestoreDialogOpen(false);
    onRestoreSuccess();
  };

  const handleRedact = async () => {
    await redactSecretValue({ versionId: version.id, secretId });
    createNotification({
      type: "success",
      text: "密钥值已成功脱敏，不再持久化存储或可供查看。"
    });
    setIsRedactDialogOpen(false);
    onRestoreSuccess();
  };

  return (
    <div className="relative flex gap-4">
      {/* Timeline indicator */}
      <div className="relative flex flex-col items-center">
        <div
          className={`absolute top-2 left-0 size-3 rounded-full border-2 ${
            isCurrentVersion ? "border-info/60 bg-info/10" : "border-border bg-transparent"
          }`}
        />
        {!isLast && <div className="absolute top-5 -bottom-2 left-[5.5px] w-px bg-border" />}
      </div>

      {/* Content */}
      <div className="flex-1 pb-6 pl-2">
        {/* Header row */}
        <div className="mb-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span
              className={twMerge(
                "text-sm font-semibold",
                isCurrentVersion && "text-info",
                version.isRedacted && "text-muted",
                !isCurrentVersion && !version.isRedacted && "text-foreground"
              )}
            >
              v{version.version}
            </span>
            {isCurrentVersion && <Badge variant="info">当前</Badge>}
            {version.isRedacted && (
              <Badge variant="neutral" className="gap-1">
                <EyeOffIcon className="size-3" />
                已脱敏
              </Badge>
            )}
            <div className="flex items-center gap-1 text-xs text-muted">
              <ClockIcon className="size-3" />
              {format(new Date(version.createdAt), "MMM d, yyyy, h:mm a")}
            </div>
          </div>

          {/* Actions */}
          {canReadValue && (
            <div className="flex items-center gap-1">
              <AlertDialog open={isRestoreDialogOpen} onOpenChange={setIsRestoreDialogOpen}>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogMedia>
                      <RotateCcwIcon />
                    </AlertDialogMedia>
                    <AlertDialogTitle>恢复密钥版本</AlertDialogTitle>
                    <AlertDialogDescription>
                      确定要将此密钥恢复到版本 {version.version}？这将覆盖当前值。
                      {version.isRedacted && (
                        <span className="mt-2 block text-danger">
                          注意：此版本已被脱敏，因此该值将设为空。
                        </span>
                      )}
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>取消</AlertDialogCancel>
                    <AlertDialogAction onClick={handleRestore}>恢复</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
              <AlertDialog open={isRedactDialogOpen} onOpenChange={setIsRedactDialogOpen}>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogMedia>
                      <Trash2Icon />
                    </AlertDialogMedia>
                    <AlertDialogTitle>脱敏密钥版本</AlertDialogTitle>
                    <AlertDialogDescription>
                      确定要抹除该密钥值，对应版本 {version.version}？此操作不可逆。
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>取消</AlertDialogCancel>
                    <AlertDialogAction variant="danger" onClick={handleRedact}>
                      脱敏
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>

              {!version.secretValueHidden && !version.isRedacted && (
                <>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <IconButton
                        variant="ghost"
                        size="xs"
                        onClick={handleCopyValue}
                        isDisabled={isFetchingValue}
                      >
                        <CopyIcon />
                      </IconButton>
                    </TooltipTrigger>
                    <TooltipContent>复制值</TooltipContent>
                  </Tooltip>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <IconButton
                        variant="ghost"
                        size="xs"
                        onClick={handleToggleVisibility}
                        isDisabled={isFetchingValue}
                      >
                        {isValueVisible ? <EyeOffIcon /> : <EyeIcon />}
                      </IconButton>
                    </TooltipTrigger>
                    <TooltipContent>{isValueVisible ? "隐藏值" : "显示值"}</TooltipContent>
                  </Tooltip>
                </>
              )}
              {canRestore && (
                <ProjectPermissionCan
                  I={ProjectPermissionActions.Edit}
                  a={subject(ProjectPermissionSub.Secrets, {
                    environment,
                    secretPath,
                    secretName: secretKey,
                    secretTags: ["*"]
                  })}
                >
                  {(isAllowed) => (
                    <Tooltip>
                      <TooltipTrigger>
                        <IconButton
                          variant="ghost"
                          size="xs"
                          onClick={() => setIsRestoreDialogOpen(true)}
                          isDisabled={isRestoring || isFetchingValue || !isAllowed}
                        >
                          <RotateCcwIcon />
                        </IconButton>
                      </TooltipTrigger>
                      <TooltipContent>
                        {isAllowed ? "恢复版本" : "访问被拒绝"}
                      </TooltipContent>
                    </Tooltip>
                  )}
                </ProjectPermissionCan>
              )}
              {!isRotatedSecret && !version.isRedacted && !isCurrentVersion && (
                <ProjectPermissionCan
                  I={ProjectPermissionActions.Edit}
                  a={subject(ProjectPermissionSub.Secrets, {
                    environment,
                    secretPath,
                    secretName: secretKey,
                    secretTags: ["*"]
                  })}
                >
                  {(isAllowed) => (
                    <Tooltip>
                      <TooltipTrigger>
                        <IconButton
                          variant="ghost"
                          size="xs"
                          className="hover:text-danger"
                          onClick={() => setIsRedactDialogOpen(true)}
                          isDisabled={isRedacting || !isAllowed}
                        >
                          <Trash2Icon />
                        </IconButton>
                      </TooltipTrigger>
                      <TooltipContent>
                        {isAllowed ? "脱敏密钥值" : "访问被拒绝"}
                      </TooltipContent>
                    </Tooltip>
                  )}
                </ProjectPermissionCan>
              )}
            </div>
          )}
        </div>

        {/* Value input display */}
        {version.isRedacted ? (
          <>
            <div className="mb-2 min-w-0 rounded-md border border-border bg-container px-3 py-2 font-mono text-sm text-foreground">
              <span className="blur-sm select-none">xxxxxxxxxxxxxxxxxxxx</span>
            </div>
            {version.redactedByActor && (
              <div className="mb-1 flex items-center gap-1.5 text-xs text-muted">
                <EyeOffIcon className="size-3" />
                <span>
                  脱敏人：{" "}
                  <span className="font-medium">
                    {!version.redactedByActor.projectMembershipId
                      ? `${version.redactedByActor.username || version.redactedByActor.email}（已从项目中移除）`
                      : version.redactedByActor.username ||
                        version.redactedByActor.email ||
                        "未知用户"}
                  </span>
                  {version.redactedAt && (
                    <span> 于 {format(new Date(version.redactedAt), "MMM d, yyyy, h:mm a")}</span>
                  )}
                </span>
              </div>
            )}
          </>
        ) : (
          <Tooltip open={canReadValue && !version.secretValueHidden ? false : undefined}>
            <TooltipTrigger asChild>
              <div className="mb-2 min-w-0 rounded-md border border-border bg-container px-3 py-2 font-mono text-sm [overflow-wrap:anywhere] whitespace-pre-wrap text-foreground">
                {/* eslint-disable-next-line no-nested-ternary */}
                {isValueVisible ? (
                  isFetchingValue ? (
                    <span className="tracking-widest">••••••••••••••••••••</span>
                  ) : (
                    secretValue || <span className="text-muted-foreground">空</span>
                  )
                ) : (
                  <span className="tracking-widest">••••••••••••••••••••</span>
                )}
              </div>
            </TooltipTrigger>
            <TooltipContent>访问被拒绝</TooltipContent>
          </Tooltip>
        )}

        {/* Modified by */}
        {version.actor && (
          <div className="flex items-center gap-1.5 text-xs text-muted">
            {/* eslint-disable-next-line no-nested-ternary */}
            {version.actor.actorType === ActorType.USER ? (
              <UserIcon className="size-3" />
            ) : version.actor.actorType === ActorType.IDENTITY ? (
              <HardDriveIcon className="size-3" />
            ) : (
              <ServerCogIcon className="size-3" />
            )}
            <span>
              {version.version === 1 ? "已创建" : "已修改"} 由{" "}
              {actorLink ? (
                <Link {...actorLink} className="font-medium text-accent underline">
                  {actorName}
                </Link>
              ) : (
                <span className="font-medium text-accent">{actorName}</span>
              )}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

export function SecretVersionHistory({
  secretId,
  secretKey,
  environment,
  secretPath,
  isRotatedSecret,
  canReadValue
}: Props) {
  const {
    data: secretVersions,
    isLoading,
    refetch
  } = useGetSecretVersion({
    limit: 100,
    offset: 0,
    secretId
  });

  if (isLoading) {
    return (
      <div className="flex flex-col px-4 pt-4">
        {Array.from(Array(6)).map((_, index, arr) => (
          <div key={(index + 1).toString()} className="relative flex h-[122px] gap-4">
            {/* Timeline indicator skeleton */}
            <div className="relative flex flex-col items-center">
              <Skeleton className="absolute top-1.5 left-0 size-3 rounded-full" />
              {index < arr.length - 1 && (
                <div className="absolute top-4.5 -bottom-2 left-[5.5px] w-px bg-border" />
              )}
            </div>

            {/* Content skeleton */}
            <div className="flex-1 pb-6 pl-2">
              {/* Header row skeleton */}
              <div className="mb-2 flex items-center gap-2">
                <Skeleton className="h-5 w-8" />
                {index === 0 && <Skeleton className="h-5 w-16" />}
                <Skeleton className="h-4 w-36" />
              </div>

              {/* Value input skeleton */}
              <Skeleton className="mb-2 h-10 w-full rounded-md" />

              {/* Modified by skeleton */}
              <div className="flex items-center gap-1.5">
                <Skeleton className="size-3 rounded-full" />
                <Skeleton className="h-4 w-32" />
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  // should never happen as we disable
  if (!secretVersions || secretVersions.length === 0) {
    return (
      <Empty className="bg-transparent">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <BanIcon />
          </EmptyMedia>
          <EmptyTitle>访问被拒绝</EmptyTitle>
          <EmptyDescription>
            您没有权限查看此密钥历史记录
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  const currentVersion = secretVersions[0].version;

  return (
    <div className="flex flex-col overflow-y-auto px-4 pt-4">
      {secretVersions.map((version, index) => (
        <VersionItem
          key={version.id}
          secretId={secretId}
          secretKey={secretKey}
          environment={environment}
          secretPath={secretPath}
          version={version}
          currentVersion={currentVersion}
          isRotatedSecret={isRotatedSecret}
          canReadValue={canReadValue}
          onRestoreSuccess={() => refetch()}
          isLast={index === secretVersions.length - 1}
        />
      ))}
    </div>
  );
}
