import { useState } from "react";
import { subject } from "@casl/ability";
import { format, formatDistanceToNow } from "date-fns";
import {
  AlertTriangle,
  BanIcon,
  CalendarIcon,
  ClockIcon,
  CloudIcon,
  HexagonIcon,
  MapPinIcon,
  RotateCcw
} from "lucide-react";

import { createNotification } from "@app/components/notifications";
import { ProjectPermissionCan } from "@app/components/permissions";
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
  AlertDialogMedia,
  AlertDialogTitle,
  AlertTitle,
  Badge,
  Button,
  PageLoader,
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  Skeleton,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { ProviderIcon } from "@app/components/v3/platform/ProviderIcon";
import { ProjectPermissionSub, useProjectPermission } from "@app/context";
import { ProjectPermissionHoneyTokenActions } from "@app/context/ProjectPermissionContext/types";
import { HONEY_TOKEN_CREDENTIAL_FIELDS, HONEY_TOKEN_MAP } from "@app/helpers/honeyTokens";
import {
  HoneyTokenManagedBy,
  HoneyTokenStatus,
  HoneyTokenType
} from "@app/hooks/api/honeyTokens/enums";
import { useResetHoneyToken, useRevokeHoneyToken } from "@app/hooks/api/honeyTokens/mutations";
import {
  useGetHoneyTokenById,
  useGetHoneyTokenCredentials
} from "@app/hooks/api/honeyTokens/queries";

import { HoneyTokenEventsSection } from "./HoneyTokenEventsSection";
import { CredentialField } from "./ViewHoneyTokenCredentials/CredentialField";

type Props = {
  projectId: string;
  honeyTokenId: string | null;
  onClose: () => void;
};

const HoneyTokenDetailsContent = ({
  honeyTokenId,
  projectId
}: {
  honeyTokenId: string;
  projectId: string;
}) => {
  const { data: honeyToken, isPending } = useGetHoneyTokenById({
    honeyTokenId,
    projectId,
    enabled: Boolean(honeyTokenId && projectId)
  });

  const { mutateAsync: resetHoneyToken } = useResetHoneyToken();
  const { mutateAsync: revokeHoneyToken, isPending: isRevoking } = useRevokeHoneyToken();
  const { permission } = useProjectPermission();
  const [isRevokeOpen, setIsRevokeOpen] = useState(false);
  const [isResetOpen, setIsResetOpen] = useState(false);
  const honeyTokenSubject = subject(ProjectPermissionSub.HoneyTokens, {
    environment: honeyToken?.environment?.slug ?? "",
    secretPath: honeyToken?.folder?.path ?? ""
  });

  const canReadCredentials = permission.can(
    ProjectPermissionHoneyTokenActions.ReadCredentials,
    honeyTokenSubject
  );
  const { data: credentials, isPending: isCredentialsPending } = useGetHoneyTokenCredentials({
    honeyTokenId,
    projectId,
    enabled: Boolean(honeyTokenId && projectId && canReadCredentials)
  });

  if (isPending) {
    return (
      <>
        <SheetHeader className="sr-only">
          <SheetTitle>蜜罐令牌详情</SheetTitle>
        </SheetHeader>
        <div className="flex h-full w-full items-center justify-center p-8">
          <PageLoader />
        </div>
      </>
    );
  }

  if (!honeyToken) {
    return (
      <>
        <SheetHeader className="sr-only">
          <SheetTitle>蜜罐令牌详情</SheetTitle>
        </SheetHeader>
        <div className="p-4 text-center text-sm text-muted">未找到蜜罐令牌。</div>
      </>
    );
  }

  const isTriggered = honeyToken.status === HoneyTokenStatus.Triggered;
  const isRevoked = honeyToken.status === HoneyTokenStatus.Revoked;
  const tokenInfo = HONEY_TOKEN_MAP[honeyToken.type as HoneyTokenType];

  let statusBadgeVariant: "danger" | "neutral" | "success" = "success";
  let statusLabel = "Active";
  if (isTriggered) {
    statusBadgeVariant = "danger";
    statusLabel = "Triggered";
  } else if (isRevoked) {
    statusBadgeVariant = "neutral";
    statusLabel = "Revoked";
  }

  const handleReset = async () => {
    await resetHoneyToken({ honeyTokenId: honeyToken.id, projectId });
    createNotification({
      text: `蜜罐令牌“${honeyToken.name}”已重置`,
      type: "success"
    });
  };

  const handleRevoke = async () => {
    await revokeHoneyToken({ honeyTokenId: honeyToken.id, projectId });
    createNotification({
      text: `已成功吊销蜜罐令牌“${honeyToken.name}”`,
      type: "success"
    });
    setIsRevokeOpen(false);
  };

  return (
    <>
      <SheetHeader className="gap-4">
        <div className="flex items-start pr-8">
          <div className="flex items-center gap-3">
            {tokenInfo && (
              <ProviderIcon
                icon={tokenInfo.image}
                className="h-10 w-10 shrink-0"
                alt={`${tokenInfo.name} 徽标`}
              />
            )}
            <div className="flex min-w-0 flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <SheetTitle className="truncate">{honeyToken.name}</SheetTitle>
                <Badge variant={statusBadgeVariant}>
                  {isTriggered && <AlertTriangle size={12} className="mr-1" />}
                  {statusLabel}
                </Badge>
              </div>
              <p className="text-xs text-foreground/85">
                {honeyToken.description || `${tokenInfo?.name ?? "Honey"} 令牌`}
              </p>
            </div>
          </div>
        </div>
      </SheetHeader>

      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-4">
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-2">
            <Tooltip>
              <TooltipTrigger asChild>
                <Badge variant="shaded" iconPosition="left">
                  <CalendarIcon size={13} />
                  已创建 {formatDistanceToNow(new Date(honeyToken.createdAt), { addSuffix: true })}
                </Badge>
              </TooltipTrigger>
              <TooltipContent>
                {format(new Date(honeyToken.createdAt), "MMMM do, yyyy 'at' h:mm a")}
              </TooltipContent>
            </Tooltip>
            {honeyToken.environment && (
              <Badge variant="shaded" iconPosition="left">
                <MapPinIcon size={13} />
                {honeyToken.environment.name}
                {honeyToken.folder?.path && honeyToken.folder.path !== "/"
                  ? ` — ${honeyToken.folder.path}`
                  : ""}
              </Badge>
            )}
            <Badge variant="shaded" iconPosition="left">
              <CloudIcon size={13} />
              {honeyToken.config.managedBy === HoneyTokenManagedBy.Instance
                ? "Infisical 托管"
                : "自托管"}
            </Badge>
            <Badge variant="shaded" iconPosition="left">
              <HexagonIcon size={13} />
              {honeyToken.openEvents} 打开事件{honeyToken.openEvents !== 1 && "s"}
            </Badge>
            <Badge variant="shaded" iconPosition="left">
              <ClockIcon size={13} />
              已生效 {formatDistanceToNow(new Date(honeyToken.createdAt))}
            </Badge>
          </div>

          {isRevoked && (
            <Alert variant="info">
              <BanIcon />
              <AlertTitle>蜜罐令牌已吊销</AlertTitle>
              <AlertDescription>
                AWS IAM 凭据已被吊销，且诱饵密钥已移除。该蜜罐令牌记录及其事件将保留用于审计。
              </AlertDescription>
            </Alert>
          )}

          {isTriggered && (
            <Alert variant="warning">
              <AlertTriangle />
              <AlertTitle>接下来如何处理？</AlertTitle>
              <AlertDescription className="gap-2">
                <p>
                  如果这是误报，请重置蜜罐令牌以使其恢复活跃状态并隐藏历史事件。
                </p>
                <p>
                  如果此活动存在可疑迹象，请遵循贵公司的安全事件响应计划，轮换存储在该蜜罐令牌旁的任何真实密钥，然后撤销并替换该蜜罐令牌。
                </p>
              </AlertDescription>
            </Alert>
          )}
        </div>

        {!isRevoked && (
          <ProjectPermissionCan
            I={ProjectPermissionHoneyTokenActions.ReadCredentials}
            a={honeyTokenSubject}
          >
            {(isAllowed) =>
              isAllowed && (
                <div>
                  {isCredentialsPending && (
                    <div className="flex flex-col gap-2 py-2">
                      <Skeleton className="h-8 w-full rounded-md" />
                      <Skeleton className="h-8 w-full rounded-md" />
                    </div>
                  )}
                  {!isCredentialsPending && credentials && (
                    <div className="flex flex-col gap-4">
                      {(HONEY_TOKEN_CREDENTIAL_FIELDS[honeyToken.type as HoneyTokenType] ?? []).map(
                        ({ key, label }) => {
                          const mapping = honeyToken.secretsMapping as Record<string, string>;
                          const secretName = mapping[key];
                          const value =
                            (secretName ? credentials[secretName] : undefined) ?? credentials[key];
                          return <CredentialField key={key} label={label} value={value} />;
                        }
                      )}
                    </div>
                  )}
                  {!isCredentialsPending && !credentials && (
                    <p className="text-xs text-muted">暂无可用凭据。</p>
                  )}
                </div>
              )
            }
          </ProjectPermissionCan>
        )}

        <HoneyTokenEventsSection honeyTokenId={honeyTokenId} projectId={projectId} />
      </div>

      {!isRevoked && (
        <SheetFooter className="shrink-0 items-center border-t">
          {isTriggered && (
            <ProjectPermissionCan
              I={ProjectPermissionHoneyTokenActions.Reset}
              a={honeyTokenSubject}
            >
              {(isAllowed) => (
                <Button
                  variant="outline"
                  onClick={() => setIsResetOpen(true)}
                  isDisabled={!isAllowed}
                >
                  <RotateCcw />
                  重置
                </Button>
              )}
            </ProjectPermissionCan>
          )}
          <ProjectPermissionCan I={ProjectPermissionHoneyTokenActions.Revoke} a={honeyTokenSubject}>
            {(isAllowed) => (
              <Button
                className="ml-auto"
                variant="danger"
                onClick={() => setIsRevokeOpen(true)}
                isDisabled={!isAllowed}
              >
                <BanIcon />
                撤销
              </Button>
            )}
          </ProjectPermissionCan>
        </SheetFooter>
      )}

      <AlertDialog open={isResetOpen} onOpenChange={setIsResetOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia>
              <RotateCcw />
            </AlertDialogMedia>
            <AlertDialogTitle>重置 {honeyToken.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              这将把蜜罐令牌状态恢复为活跃并隐藏过往事件。该蜜罐令牌将在出现新活动时再次触发，其凭据保持不变。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                await handleReset();
                setIsResetOpen(false);
              }}
            >
              重置
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog
        isPending={isRevoking}
        open={isRevokeOpen}
        confirmationValue={honeyToken.name}
        onOpenChange={setIsRevokeOpen}
      >
        <AlertDialogContent className="sm:max-w-xl!">
          <AlertDialogHeader>
            <AlertDialogTitle>确定要撤销 {honeyToken.name}?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <Alert variant="danger" appearance="borderless">
                <AlertDescription>
                  这将吊销 AWS IAM 凭证，并从此环境中移除关联的诱饵密钥。蜜罐令牌记录及其事件将予以保留以供审计。
                </AlertDescription>
              </Alert>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogConfirmationField
            onConfirm={() => {
              handleRevoke().catch(() => undefined);
            }}
          />
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="danger"
              onClick={(event) => {
                event.preventDefault();
                handleRevoke().catch(() => undefined);
              }}
            >
              撤销
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

export const HoneyTokenDetailsDrawer = ({ projectId, honeyTokenId, onClose }: Props) => {
  const isOpen = Boolean(honeyTokenId);

  return (
    <Sheet
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent className="flex h-full flex-col gap-y-0 overflow-hidden sm:max-w-3xl">
        {isOpen && honeyTokenId && (
          <HoneyTokenDetailsContent honeyTokenId={honeyTokenId} projectId={projectId} />
        )}
      </SheetContent>
    </Sheet>
  );
};
