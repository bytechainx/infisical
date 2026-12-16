import { useRef, useState } from "react";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { Filter, FolderOpen, MoreHorizontal, Plus, Search, Settings, Trash2 } from "lucide-react";

import { createNotification } from "@app/components/notifications";
import { PageTitle } from "@app/components/PageTitle";
import {
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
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
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  IconButton,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  ProviderIcon,
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { Skeleton } from "@app/components/v3/generic/Skeleton";
import { PageHeader } from "@app/components/v3/platform";
import { ROUTE_PATHS } from "@app/const/routes";
import {
  PamAccessType,
  PamAccountType,
  PamResourcePermissionActions,
  TAccessiblePamAccount,
  useDeletePamAccount,
  useDeletePamFolder,
  useListPamAccounts,
  useListPamAccountTypes,
  useListPamFolders,
  usePamFolderActions
} from "@app/hooks/api/pam";
import { ProjectType } from "@app/hooks/api/projects/types";
import { useDebounce } from "@app/hooks/useDebounce";
import { PamSheetTab, usePamSheetState } from "@app/hooks/usePamSheetState";
import { usePopUp } from "@app/hooks/usePopUp";
import { useSlashFocusSearch } from "@app/hooks/useSlashFocusSearch";

import { CopyIdMenuItem } from "../../components/CopyIdMenuItem";
import { LaunchSessionSheet } from "../../components/LaunchSessionSheet";
import { PAM_FOLDER_TABS } from "../../components/pamResourceTabs";
import { RequestAccessSheet } from "../../components/RequestAccessSheet";
import { PamDocsUrls } from "../../pam-docs-urls";
import { AccountDetailSheet } from "../components/AccountDetailSheet";
import { AccountsBreadcrumb } from "../components/AccountsBreadcrumb";
import { CreateAccountSheet } from "../components/CreateAccountSheet";
import { DeleteAccountModal } from "../components/DeleteAccountModal";
import { DeleteFolderModal } from "../components/DeleteFolderModal";
import { FolderAccountRow } from "../components/FolderAccountRow";
import { FolderDetailSheet } from "../components/FolderDetailSheet";
import { ViewCredentialsModal } from "../components/ViewCredentialsModal";

const SKELETON_KEYS = ["s1", "s2", "s3", "s4", "s5"];

export const PamFolderPage = () => {
  const { orgId, folderId } = useParams({ from: ROUTE_PATHS.Pam.FolderPage.id });
  const navigate = useNavigate();

  const [searchInput, setSearchInput] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);
  useSlashFocusSearch(searchInputRef);
  const [selectedAccountType, setSelectedAccountType] = useState<string>("");

  const [debouncedSearch] = useDebounce(searchInput);
  const query = debouncedSearch.trim();

  // Backed by ReadAccounts/ReadFolder, so a folder the caller can't read simply isn't in the list.
  const { data: folders = [], isPending: isLoadingFolders } = useListPamFolders();
  const folder = folders.find((f) => f.id === folderId);

  const { data: accountTypes = [] } = useListPamAccountTypes();
  const { data: accounts = [], isPending: isLoadingAccounts } = useListPamAccounts({
    folderId,
    search: query || undefined,
    accountType: selectedAccountType || undefined
  });

  const { can, isLoading: isLoadingPermissions } = usePamFolderActions(folderId, Boolean(folder));
  // Until the permission set resolves the button is disabled, but the reason isn't known yet, so
  // don't claim it's a permission problem.
  const arePermissionsResolved = Boolean(folder) && !isLoadingPermissions;
  const canCreateAccounts =
    arePermissionsResolved && can(PamResourcePermissionActions.CreateAccounts);
  const canDeleteFolder = arePermissionsResolved && can(PamResourcePermissionActions.DeleteFolder);
  const availableTabs = PAM_FOLDER_TABS.filter(
    (tab) => arePermissionsResolved && (!tab.action || can(tab.action))
  );
  const configureTab =
    availableTabs.find((tab) => tab.value === PamSheetTab.Configuration) ?? availableTabs[0];

  const deleteAccount = useDeletePamAccount();
  const deleteFolder = useDeletePamFolder();

  const { popUp, handlePopUpOpen, handlePopUpClose } = usePopUp([
    "createAccount",
    "deleteAccount",
    "deleteFolder"
  ] as const);

  const accountSheet = usePamSheetState("accountId");
  const folderSheet = usePamSheetState("folderId");

  const [launchAccount, setLaunchAccount] = useState<TAccessiblePamAccount | null>(null);
  const [requestAccount, setRequestAccount] = useState<TAccessiblePamAccount | null>(null);
  const [requestAccessType, setRequestAccessType] = useState(PamAccessType.Session);
  const [credentialAccount, setCredentialAccount] = useState<TAccessiblePamAccount | null>(null);

  const requestSessionAccess = (account: TAccessiblePamAccount) => {
    setRequestAccessType(PamAccessType.Session);
    setRequestAccount(account);
  };

  const requestCredentialAccess = (account: TAccessiblePamAccount) => {
    setRequestAccessType(PamAccessType.Credential);
    setRequestAccount(account);
  };

  const accountsRoute = {
    to: "/organizations/$orgId/pam/accounts",
    params: { orgId }
  } as const;

  const handleDeleteAccount = () => {
    const { accountId, accountType } = popUp.deleteAccount.data as {
      accountId: string;
      accountType: PamAccountType;
    };

    deleteAccount.mutate(
      { accountId, accountType },
      {
        onSuccess: () => {
          createNotification({ text: "账户已删除", type: "success" });
          handlePopUpClose("deleteAccount");
        }
      }
    );
  };

  const handleDeleteFolder = () => {
    deleteFolder.mutate(
      { folderId },
      {
        onSuccess: () => {
          createNotification({ text: "文件夹已删除", type: "success" });
          handlePopUpClose("deleteFolder");
          navigate(accountsRoute);
        }
      }
    );
  };

  const selectedTypeName = accountTypes.find((meta) => meta.type === selectedAccountType)?.name;
  const hasActiveFilters = Boolean(query || selectedAccountType);
  const isLoading = isLoadingFolders || isLoadingAccounts;

  let emptyTitle = "No accounts in this folder";
  let emptyDescription = "Ask your PAM admin to grant you access to an account in this folder.";
  if (hasActiveFilters) {
    emptyTitle = "No accounts match your filters";
    emptyDescription = "Try adjusting your search or filters.";
  } else if (canCreateAccounts) {
    emptyDescription = "Add an account to this folder to get started.";
  }

  if (!isLoadingFolders && !folder) {
    return (
      <>
        <PageTitle title="文件夹" />
        <div className="mx-auto mb-6 w-full max-w-8xl">
          <Empty className="mt-4 border">
            <EmptyHeader>
              <EmptyTitle>未找到文件夹</EmptyTitle>
              <EmptyDescription>
                此文件夹已不存在，或您没有访问权限。
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button variant="outline" size="sm" asChild>
                <Link {...accountsRoute}>返回账户</Link>
              </Button>
            </EmptyContent>
          </Empty>
        </div>
      </>
    );
  }

  return (
    <div className="mx-auto mb-6 w-full max-w-8xl">
      <PageTitle title={folder?.name ?? "文件夹"} />

      <PageHeader
        title="账户"
        description="访问并管理特权账户。"
        scope={ProjectType.PAM}
        icon={FolderOpen}
      />

      <Card className="mt-4">
        <CardHeader>
          <CardTitle>
            账户
            <DocumentationLinkBadge href={PamDocsUrls.accounts.overview} />
            <AccountsBreadcrumb orgId={orgId} folderName={folder?.name} />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <IconButton
                  variant="ghost"
                  size="xs"
                  aria-label="文件夹选项"
                  className="ml-1.5 text-muted"
                >
                  <MoreHorizontal className="size-4" />
                </IconButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" sideOffset={4} className="min-w-48">
                <CopyIdMenuItem id={folderId} />
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div>
                      <DropdownMenuItem
                        isDisabled={!configureTab}
                        onClick={() =>
                          configureTab && folderSheet.openSheet(folderId, configureTab.value)
                        }
                      >
                        <Settings />
                        配置
                      </DropdownMenuItem>
                    </div>
                  </TooltipTrigger>
                  {!configureTab && arePermissionsResolved && (
                    <TooltipContent side="right">
                      您没有配置此文件夹的权限
                    </TooltipContent>
                  )}
                </Tooltip>
                <DropdownMenuSeparator />
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div>
                      <DropdownMenuItem
                        variant="danger"
                        isDisabled={!canDeleteFolder}
                        onClick={() => handlePopUpOpen("deleteFolder")}
                      >
                        <Trash2 />
                        删除文件夹
                      </DropdownMenuItem>
                    </div>
                  </TooltipTrigger>
                  {!canDeleteFolder && arePermissionsResolved && (
                    <TooltipContent side="right">
                      您没有删除此文件夹的权限
                    </TooltipContent>
                  )}
                </Tooltip>
              </DropdownMenuContent>
            </DropdownMenu>
          </CardTitle>
          <CardDescription>
            为您有权限访问的账户启动会话，或管理账户设置。
          </CardDescription>
          <CardAction>
            <div className="flex items-center gap-3">
              <DropdownMenu>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <DropdownMenuTrigger asChild>
                      <IconButton
                        variant={selectedAccountType ? "pam" : "outline"}
                        aria-label="按账户类型筛选"
                      >
                        <Filter />
                      </IconButton>
                    </DropdownMenuTrigger>
                  </TooltipTrigger>
                  <TooltipContent>{selectedTypeName ?? "按账户类型筛选"}</TooltipContent>
                </Tooltip>
                <DropdownMenuContent align="end" sideOffset={4} className="min-w-48">
                  <DropdownMenuLabel>账户类型</DropdownMenuLabel>
                  <DropdownMenuRadioGroup
                    value={selectedAccountType || "all"}
                    onValueChange={(val) => setSelectedAccountType(val === "all" ? "" : val)}
                  >
                    <DropdownMenuRadioItem value="all">所有类型</DropdownMenuRadioItem>
                    {accountTypes.map((meta) => (
                      <DropdownMenuRadioItem key={meta.type} value={meta.type}>
                        <ProviderIcon
                          icon={meta.icon}
                          alt={meta.name}
                          className="size-4 rounded-sm"
                        />
                        {meta.name}
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuContent>
              </DropdownMenu>

              <InputGroup className="w-64">
                <InputGroupAddon align="inline-start">
                  <Search />
                </InputGroupAddon>
                <InputGroupInput
                  ref={searchInputRef}
                  placeholder="搜索账户..."
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                />
              </InputGroup>

              <Tooltip>
                <TooltipTrigger asChild>
                  <span className={canCreateAccounts ? undefined : "cursor-not-allowed"}>
                    <Button
                      variant="pam"
                      isDisabled={!canCreateAccounts}
                      onClick={() => handlePopUpOpen("createAccount")}
                    >
                      <Plus />
                      添加账户
                    </Button>
                  </span>
                </TooltipTrigger>
                <TooltipContent>
                  {canCreateAccounts || !arePermissionsResolved
                    ? "向此文件夹添加账户"
                    : "您没有在此文件夹中创建账户的权限"}
                </TooltipContent>
              </Tooltip>
            </div>
          </CardAction>
        </CardHeader>

        {isLoading && (
          <CardContent>
            <div className="flex flex-col gap-3">
              {SKELETON_KEYS.map((key) => (
                <Skeleton key={key} className="h-10 w-full rounded-md" />
              ))}
            </div>
          </CardContent>
        )}

        {!isLoading && accounts.length === 0 && (
          <CardContent>
            <Empty className="border">
              <EmptyHeader>
                <EmptyTitle>{emptyTitle}</EmptyTitle>
                <EmptyDescription>{emptyDescription}</EmptyDescription>
              </EmptyHeader>
            </Empty>
          </CardContent>
        )}

        {!isLoading && accounts.length > 0 && (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>名称</TableHead>
                <TableHead className="w-20" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {accounts.map((account) => (
                <FolderAccountRow
                  key={account.id}
                  account={account}
                  search={debouncedSearch}
                  onOpenAccount={(id, tab) => accountSheet.openSheet(id, tab)}
                  onLaunchAccount={setLaunchAccount}
                  onRequestAccess={requestSessionAccess}
                  onViewCredentials={setCredentialAccount}
                  onRequestCredentialAccess={requestCredentialAccess}
                  onDeleteAccount={(accountId, accountName, accountType) =>
                    handlePopUpOpen("deleteAccount", { accountId, accountName, accountType })
                  }
                />
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      <CreateAccountSheet
        isOpen={popUp.createAccount.isOpen}
        defaultFolderId={folderId}
        isFolderLocked
        onOpenChange={(open) => {
          if (!open) handlePopUpClose("createAccount");
        }}
        onCreated={(accountId) => accountSheet.openSheet(accountId)}
      />

      <AccountDetailSheet
        isOpen={accountSheet.isOpen}
        accountId={accountSheet.selectedId}
        onOpenChange={(open) => {
          if (!open) accountSheet.closeSheet();
        }}
      />

      <FolderDetailSheet
        isOpen={folderSheet.isOpen}
        folder={folders.find((f) => f.id === folderSheet.selectedId)}
        activeTab={folderSheet.tab}
        onTabChange={folderSheet.setTab}
        onOpenChange={(open) => {
          if (!open) folderSheet.closeSheet();
        }}
      />

      <DeleteAccountModal
        isOpen={popUp.deleteAccount.isOpen}
        accountName={
          (popUp.deleteAccount.data as { accountName: string } | undefined)?.accountName ?? ""
        }
        accountType={
          (popUp.deleteAccount.data as { accountType: PamAccountType } | undefined)?.accountType
        }
        isLoading={deleteAccount.isPending}
        onConfirm={handleDeleteAccount}
        onOpenChange={(open) => {
          if (!open) handlePopUpClose("deleteAccount");
        }}
      />

      <DeleteFolderModal
        isOpen={popUp.deleteFolder.isOpen}
        folderName={folder?.name ?? ""}
        accountCount={folder?.accountCount}
        isLoading={deleteFolder.isPending}
        onConfirm={handleDeleteFolder}
        onOpenChange={(open) => {
          if (!open) handlePopUpClose("deleteFolder");
        }}
      />

      <LaunchSessionSheet
        account={launchAccount}
        isOpen={launchAccount !== null}
        onOpenChange={(open) => {
          if (!open) setLaunchAccount(null);
        }}
      />

      <RequestAccessSheet
        account={requestAccount}
        accessType={requestAccessType}
        isOpen={!!requestAccount}
        onOpenChange={(open) => {
          if (!open) setRequestAccount(null);
        }}
        onGranted={(account, grantedAccessType) => {
          if (grantedAccessType === PamAccessType.Credential) setCredentialAccount(account);
          else setLaunchAccount(account);
        }}
      />

      <ViewCredentialsModal
        accountId={credentialAccount?.id}
        accountName={credentialAccount?.name}
        accountType={credentialAccount?.accountType}
        requireReason={Boolean(credentialAccount?.requireReason)}
        isOpen={credentialAccount !== null}
        onOpenChange={(open) => {
          if (!open) setCredentialAccount(null);
        }}
      />
    </div>
  );
};
