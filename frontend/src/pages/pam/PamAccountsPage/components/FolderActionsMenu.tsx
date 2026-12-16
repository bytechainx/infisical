import { useState } from "react";
import { MoreHorizontal, Plus, Settings, ShieldCheck, Trash2 } from "lucide-react";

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
  PamFolderCallerAccess,
  PamResourcePermissionActions,
  TPamFolderWithCount,
  usePamFolderActions
} from "@app/hooks/api/pam";
import { PamSheetTab } from "@app/hooks/usePamSheetState";

import { CopyIdMenuItem } from "../../components/CopyIdMenuItem";
import { PAM_FOLDER_TABS } from "../../components/pamResourceTabs";

type Props = {
  folder: TPamFolderWithCount;
  onOpenTab: (tab: PamSheetTab) => void;
  onAddAccount: () => void;
  onDelete: () => void;
  onJoinAsAdmin: () => void;
};

export const FolderActionsMenu = ({
  folder,
  onOpenTab,
  onAddAccount,
  onDelete,
  onJoinAsAdmin
}: Props) => {
  const [isOpen, setIsOpen] = useState(false);

  // Every role sees the same menu with the same items, so permissions only decide what's disabled —
  // fetch them when the menu opens rather than once per visible folder on page load. An org admin
  // with no membership on the folder has none to fetch.
  const { can, isLoading } = usePamFolderActions(
    folder.id,
    isOpen && folder.callerAccess !== PamFolderCallerAccess.None
  );
  // callerAccess is only returned to org admins, the only role that can join a folder as admin.
  const isOrgAdmin = folder.callerAccess !== undefined;
  const canJoinAsAdmin = isOrgAdmin && folder.callerAccess !== PamFolderCallerAccess.Admin;

  // Treat an unresolved permission set as "not allowed" so nothing is actionable until it loads.
  const allowed = (action: PamResourcePermissionActions) => !isLoading && can(action);
  const canCreateAccounts = allowed(PamResourcePermissionActions.CreateAccounts);
  const canDelete = allowed(PamResourcePermissionActions.DeleteFolder);
  // Items are disabled while permissions load, but the reason isn't known yet — don't claim it's
  // a permission problem until the fetch settles.
  const showReason = !isLoading;

  const availableTabs = PAM_FOLDER_TABS.filter((tab) => !tab.action || allowed(tab.action));
  const configureTab =
    availableTabs.find((tab) => tab.value === PamSheetTab.Configuration) ?? availableTabs[0];

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
      <DropdownMenuTrigger asChild>
        <IconButton
          variant="ghost"
          size="xs"
          aria-label="文件夹操作"
          className="text-muted"
          onClick={(e) => e.stopPropagation()}
        >
          <MoreHorizontal className="size-4" />
        </IconButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
        <CopyIdMenuItem id={folder.id} />
        <Tooltip>
          <TooltipTrigger asChild>
            <div>
              <DropdownMenuItem
                isDisabled={!configureTab}
                onClick={() => configureTab && onOpenTab(configureTab.value)}
              >
                <Settings />
                配置
              </DropdownMenuItem>
            </div>
          </TooltipTrigger>
          {!configureTab && showReason && (
            <TooltipContent side="left">
              您没有配置此文件夹的权限
            </TooltipContent>
          )}
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <div>
              <DropdownMenuItem isDisabled={!canCreateAccounts} onClick={onAddAccount}>
                <Plus />
                添加账户
              </DropdownMenuItem>
            </div>
          </TooltipTrigger>
          {!canCreateAccounts && showReason && (
            <TooltipContent side="left">
              您没有在此文件夹中创建账户的权限
            </TooltipContent>
          )}
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <div>
              <DropdownMenuItem isDisabled={!canJoinAsAdmin} onClick={onJoinAsAdmin}>
                <ShieldCheck />
                以管理员身份加入
              </DropdownMenuItem>
            </div>
          </TooltipTrigger>
          {!canJoinAsAdmin && (
            <TooltipContent side="left">
              {isOrgAdmin
                ? "您已是此文件夹的管理员"
                : "仅组织管理员可以以管理员身份加入文件夹"}
            </TooltipContent>
          )}
        </Tooltip>
        <DropdownMenuSeparator />
        <Tooltip>
          <TooltipTrigger asChild>
            <div>
              <DropdownMenuItem variant="danger" isDisabled={!canDelete} onClick={onDelete}>
                <Trash2 />
                删除文件夹
              </DropdownMenuItem>
            </div>
          </TooltipTrigger>
          {!canDelete && showReason && (
            <TooltipContent side="left">
              您没有删除此文件夹的权限
            </TooltipContent>
          )}
        </Tooltip>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
