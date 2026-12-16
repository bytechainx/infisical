import { Clock, Eye, KeyRound, MoreHorizontal, Rocket, Settings, Trash2 } from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  IconButton,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import {
  isRotatablePamAccountType,
  PamAccessStatus,
  PamAccountType,
  PamResourcePermissionActions
} from "@app/hooks/api/pam";
import { PamSheetTab } from "@app/hooks/usePamSheetState";

import { CopyIdMenuItem } from "../../components/CopyIdMenuItem";
import { PAM_ACCOUNT_TABS } from "../../components/pamResourceTabs";

type Props = {
  accountId: string;
  can: (action: PamResourcePermissionActions) => boolean;
  accountType: PamAccountType;
  isAccessible: boolean;
  requiresApproval: boolean;
  hasApprovalConfig: boolean;
  accessStatus: PamAccessStatus;
  supportsCredentialReveal: boolean;
  credentialAccessStatus: PamAccessStatus;
  onLaunch: () => void;
  onRequestAccess: () => void;
  onViewCredentials: () => void;
  onRequestCredentialAccess: () => void;
  onOpenTab: (tab: PamSheetTab) => void;
  onDelete: () => void;
};

export const AccountActionsMenu = ({
  accountId,
  can,
  accountType,
  isAccessible,
  requiresApproval,
  hasApprovalConfig,
  accessStatus,
  supportsCredentialReveal,
  credentialAccessStatus,
  onLaunch,
  onRequestAccess,
  onViewCredentials,
  onRequestCredentialAccess,
  onOpenTab,
  onDelete
}: Props) => {
  const canLaunch = can(PamResourcePermissionActions.LaunchSessions);
  const canDelete = can(PamResourcePermissionActions.DeleteAccounts);
  const canViewCredentials =
    supportsCredentialReveal && can(PamResourcePermissionActions.ViewCredentials);
  const isRotatable = isRotatablePamAccountType(accountType);

  const isGranted = accessStatus === PamAccessStatus.Granted;
  const isPending = accessStatus === PamAccessStatus.Pending;
  // Only offer request access for accounts that can actually launch once granted; an account that
  // isn't ready (missing credentials/gateway/recording/approval config) should surface the disabled
  // launch state instead, matching the accessible-account flow.
  const needsApproval = requiresApproval && !isGranted && canLaunch && isAccessible;

  // Launch requires: account is provisioned AND user has permission AND (no approval needed OR already granted)
  const canLaunchNow = isAccessible && canLaunch && (!requiresApproval || isGranted);

  const isCredentialPending = credentialAccessStatus === PamAccessStatus.Pending;
  const needsCredentialApproval =
    requiresApproval && credentialAccessStatus !== PamAccessStatus.Granted;

  const availableTabs = PAM_ACCOUNT_TABS.filter(
    (tab) => (tab.value !== PamSheetTab.Rotation || isRotatable) && (!tab.action || can(tab.action))
  );
  const configureTab =
    availableTabs.find((tab) => tab.value === PamSheetTab.Configuration) ?? availableTabs[0];

  let launchDisabledReason = "";
  if (!canLaunch) {
    launchDisabledReason = "You don't have permission to launch sessions";
  } else if (!isAccessible) {
    launchDisabledReason = "This account is not ready to launch";
  } else {
    launchDisabledReason = "Approval required";
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <IconButton
          variant="ghost"
          size="xs"
          aria-label="账户操作"
          className="text-muted hover:text-foreground"
          onClick={(e) => e.stopPropagation()}
        >
          <MoreHorizontal className="size-4" />
        </IconButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
        <CopyIdMenuItem id={accountId} />
        {needsApproval ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <div>
                <DropdownMenuItem onClick={onRequestAccess}>
                  {isPending ? <Clock className="size-4" /> : <KeyRound className="size-4" />}
                  {isPending ? "访问请求待处理" : "请求访问权限"}
                </DropdownMenuItem>
              </div>
            </TooltipTrigger>
            {isPending && <TooltipContent side="left">查看您的待处理请求</TooltipContent>}
          </Tooltip>
        ) : (
          <Tooltip>
            <TooltipTrigger asChild>
              <div>
                <DropdownMenuItem isDisabled={!canLaunchNow} onClick={onLaunch}>
                  <Rocket className="size-4" />
                  启动会话
                </DropdownMenuItem>
              </div>
            </TooltipTrigger>
            {!canLaunchNow && <TooltipContent side="left">{launchDisabledReason}</TooltipContent>}
          </Tooltip>
        )}
        {canViewCredentials &&
          (needsCredentialApproval ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <div>
                  <DropdownMenuItem
                    isDisabled={!hasApprovalConfig}
                    onClick={onRequestCredentialAccess}
                  >
                    {isCredentialPending ? (
                      <Clock className="size-4" />
                    ) : (
                      <KeyRound className="size-4" />
                    )}
                    {isCredentialPending ? "凭据请求待处理" : "请求凭据"}
                  </DropdownMenuItem>
                </div>
              </TooltipTrigger>
              {(isCredentialPending || !hasApprovalConfig) && (
                <TooltipContent side="left">
                  {!hasApprovalConfig
                    ? "此文件夹未配置审批人"
                    : "查看您的待处理请求"}
                </TooltipContent>
              )}
            </Tooltip>
          ) : (
            <DropdownMenuItem onClick={onViewCredentials}>
              <Eye className="size-4" />
              查看凭据
            </DropdownMenuItem>
          ))}
        <DropdownMenuSeparator />
        <Tooltip>
          <TooltipTrigger asChild>
            <div>
              <DropdownMenuItem
                isDisabled={!configureTab}
                onClick={() => configureTab && onOpenTab(configureTab.value)}
              >
                <Settings className="size-4" />
                配置
              </DropdownMenuItem>
            </div>
          </TooltipTrigger>
          {!configureTab && (
            <TooltipContent side="left">
              您无权配置此账户
            </TooltipContent>
          )}
        </Tooltip>
        <DropdownMenuSeparator />
        <Tooltip>
          <TooltipTrigger asChild>
            <div>
              <DropdownMenuItem variant="danger" isDisabled={!canDelete} onClick={onDelete}>
                <Trash2 className="size-4" />
                删除账户
              </DropdownMenuItem>
            </div>
          </TooltipTrigger>
          {!canDelete && (
            <TooltipContent side="left">
              您无权删除此账户
            </TooltipContent>
          )}
        </Tooltip>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
