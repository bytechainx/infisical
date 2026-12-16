import { useMemo, useRef, useState } from "react";
import { ChevronDown, FolderOpen, FolderPlus, Plus, Search } from "lucide-react";

import { createNotification } from "@app/components/notifications";
import { PageTitle } from "@app/components/PageTitle";
import {
  Button,
  ButtonGroup,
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
  DropdownMenuTrigger,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  IconButton,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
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
import { useOrganization } from "@app/context";
import {
  PamAccessType,
  PamAccountType,
  PamResourcePermissionActions,
  TAccessiblePamAccount,
  TPamAccountListItem,
  useDeletePamAccount,
  useDeletePamFolder,
  useGetPamAccessCapabilities,
  useGrantPamFolderAdminAccess,
  useListPamAccounts,
  useListPamFolders
} from "@app/hooks/api/pam";
import { ProjectType } from "@app/hooks/api/projects/types";
import { useDebounce } from "@app/hooks/useDebounce";
import { usePamSheetState } from "@app/hooks/usePamSheetState";
import { usePopUp } from "@app/hooks/usePopUp";
import { useSlashFocusSearch } from "@app/hooks/useSlashFocusSearch";

import { LaunchSessionSheet } from "../components/LaunchSessionSheet";
import { RequestAccessSheet } from "../components/RequestAccessSheet";
import { MY_ACCOUNTS_ACTION } from "../constants";
import { PamDocsUrls } from "../pam-docs-urls";
import { AccountDetailSheet } from "./components/AccountDetailSheet";
import { AccountsBreadcrumb } from "./components/AccountsBreadcrumb";
import { CreateAccountSheet } from "./components/CreateAccountSheet";
import { CreateFolderModal } from "./components/CreateFolderModal";
import { DeleteAccountModal } from "./components/DeleteAccountModal";
import { DeleteFolderModal } from "./components/DeleteFolderModal";
import { FolderAccountRows } from "./components/FolderAccountRows";
import { FolderDetailSheet } from "./components/FolderDetailSheet";
import { JoinFolderAsAdminModal } from "./components/JoinFolderAsAdminModal";
import { MyAccountsFolderRow } from "./components/MyAccountsFolderRow";
import { ViewCredentialsModal } from "./components/ViewCredentialsModal";

const SKELETON_KEYS = ["s1", "s2", "s3", "s4", "s5"];

export const PamAccountsPage = () => {
  const { currentOrg } = useOrganization();
  const [searchInput, setSearchInput] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);
  useSlashFocusSearch(searchInputRef);

  // Every role sees the same folder/account structure; permissions only disable actions on a row,
  // never hide it. Capabilities just drive the create affordances and the empty-state copy.
  const { data: capabilities } = useGetPamAccessCapabilities();

  // Backed by ReadAccounts/ReadFolder, so every role gets its visible subset (not a 403). Org admins
  // also get the folders they aren't a member of, marked so they can join one as admin.
  const { data: folders = [], isLoading: isLoadingFolders } = useListPamFolders({
    includeNonMemberFolders: true
  });

  // Folders where the user can create accounts — gates the "Add Account" affordance.
  const { data: creatableFolders = [] } = useListPamFolders({
    filterByAction: PamResourcePermissionActions.CreateAccounts
  });
  // Product admins qualify even with zero folders: the create sheet lets them add one inline.
  const canManage = creatableFolders.length > 0 || Boolean(capabilities?.isProductAdmin);

  const { data: myAccountFolders } = useListPamFolders({ filterByAction: MY_ACCOUNTS_ACTION });
  const myAccountCount = myAccountFolders?.reduce((sum, folder) => sum + folder.accountCount, 0);

  const deleteAccount = useDeletePamAccount();
  const deleteFolder = useDeletePamFolder();
  const grantFolderAdminAccess = useGrantPamFolderAdminAccess();

  // For regular users - request access flow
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

  const { popUp, handlePopUpOpen, handlePopUpClose } = usePopUp([
    "createAccount",
    "deleteAccount",
    "createFolder",
    "deleteFolder",
    "joinFolderAsAdmin"
  ] as const);

  const accountSheet = usePamSheetState("accountId");
  const folderSheet = usePamSheetState("folderId");

  const [launchAccount, setLaunchAccount] = useState<TAccessiblePamAccount | null>(null);

  // Debounced so typing doesn't fire a request per keystroke; the filter query, the rows it
  // produces, and the match highlighting all read from the same settled value.
  const [debouncedSearch] = useDebounce(searchInput);
  const query = debouncedSearch.trim();
  const filterActive = Boolean(query);

  // Filtering is done server-side in a single request across every folder the caller can read, so
  // searching doesn't have to open (and fetch) each folder just to filter its rows in the client.
  const { data: matches = [], isLoading: isLoadingMatches } = useListPamAccounts(
    { search: query || undefined },
    { enabled: filterActive }
  );

  // Group the flat match list back under its folder so the tree layout is unchanged while filtering.
  const matchesByFolder = useMemo(() => {
    const grouped: Record<string, TPamAccountListItem[]> = {};
    matches.forEach((account) => {
      if (!account.folderId) return;
      grouped[account.folderId] = [...(grouped[account.folderId] ?? []), account];
    });
    return grouped;
  }, [matches]);

  // While searching, only folders with matches are worth rendering.
  const visibleFolders = filterActive
    ? folders.filter((folder) => (matchesByFolder[folder.id]?.length ?? 0) > 0)
    : folders;

  // First search has no cached matches to fall back on, so show skeletons instead of an empty table.
  const isSearching = filterActive && isLoadingMatches;
  const showEmpty = !isLoadingFolders && !isSearching && visibleFolders.length === 0;

  // Compute empty state messages to avoid nested ternaries
  let emptyTitle: string;
  let emptyDescription: string;
  if (filterActive) {
    emptyTitle = "No accounts match your search";
    emptyDescription = "Try a different search term.";
  } else if (canManage) {
    emptyTitle = "No accounts yet";
    emptyDescription =
      "Create your first account to get started. You'll need at least one account template.";
  } else {
    emptyTitle = "No accounts available";
    emptyDescription = "Ask your PAM admin to grant you access to a folder or account.";
  }

  const handleDelete = () => {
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

  const handleJoinFolderAsAdmin = () => {
    const { folderId, folderName } = popUp.joinFolderAsAdmin.data as {
      folderId: string;
      folderName: string;
    };

    grantFolderAdminAccess.mutate(
      { folderId },
      {
        onSuccess: () => {
          createNotification({ text: `您现在已成为 ${folderName} 的管理员`, type: "success" });
          handlePopUpClose("joinFolderAsAdmin");
        }
      }
    );
  };

  const handleDeleteFolder = () => {
    const { folderId } = popUp.deleteFolder.data as { folderId: string };

    deleteFolder.mutate(
      { folderId },
      {
        onSuccess: () => {
          createNotification({ text: "文件夹已删除", type: "success" });
          handlePopUpClose("deleteFolder");
        }
      }
    );
  };

  return (
    <div className="mx-auto mb-6 w-full max-w-8xl">
      <PageTitle title="账户" />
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
            <AccountsBreadcrumb orgId={currentOrg.id} />
          </CardTitle>
          <CardDescription>
            为您有权限访问的账户启动会话，或管理账户设置。
          </CardDescription>
          <CardAction>
            <div className="flex items-center gap-3">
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

              <ButtonGroup>
                {/* Always rendered — disabled rather than hidden, so the affordance is discoverable
                    and the reason it's unavailable is explained in the tooltip. */}
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span className={canManage ? undefined : "cursor-not-allowed"}>
                      <Button
                        variant="pam"
                        isDisabled={!canManage}
                        className="rounded-r-none"
                        onClick={() => handlePopUpOpen("createAccount")}
                      >
                        <Plus />
                        添加账户
                      </Button>
                    </span>
                  </TooltipTrigger>
                  {!canManage && (
                    <TooltipContent>
                      您无权在任何文件夹中创建账户
                    </TooltipContent>
                  )}
                </Tooltip>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <IconButton
                      variant="pam"
                      aria-label="更多创建选项"
                      className="border-l-transparent"
                    >
                      <ChevronDown />
                    </IconButton>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    align="end"
                    sideOffset={4}
                    className="min-w-48"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <DropdownMenuLabel>新建</DropdownMenuLabel>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <div>
                          <DropdownMenuItem
                            isDisabled={!capabilities?.isProductAdmin}
                            onClick={() => handlePopUpOpen("createFolder")}
                          >
                            <FolderPlus />
                            添加文件夹
                          </DropdownMenuItem>
                        </div>
                      </TooltipTrigger>
                      {!capabilities?.isProductAdmin && (
                        <TooltipContent side="left">
                          仅产品管理员可创建文件夹
                        </TooltipContent>
                      )}
                    </Tooltip>
                  </DropdownMenuContent>
                </DropdownMenu>
              </ButtonGroup>
            </div>
          </CardAction>
        </CardHeader>

        {(isLoadingFolders || isSearching) && (
          <CardContent>
            <div className="flex flex-col gap-3">
              {SKELETON_KEYS.map((key) => (
                <Skeleton key={key} className="h-10 w-full rounded-md" />
              ))}
            </div>
          </CardContent>
        )}

        {showEmpty && (
          <CardContent>
            <Empty className="border">
              <EmptyHeader>
                <EmptyTitle>{emptyTitle}</EmptyTitle>
                <EmptyDescription>{emptyDescription}</EmptyDescription>
              </EmptyHeader>
            </Empty>
          </CardContent>
        )}

        {!isLoadingFolders && !isSearching && !showEmpty && (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>名称</TableHead>
                <TableHead className="w-20" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {!filterActive && <MyAccountsFolderRow accountCount={myAccountCount} />}
              {visibleFolders.map((folder) => (
                <FolderAccountRows
                  key={folder.id}
                  folder={folder}
                  search={debouncedSearch}
                  accounts={filterActive ? (matchesByFolder[folder.id] ?? []) : undefined}
                  onOpenAccount={(id, tab) => accountSheet.openSheet(id, tab)}
                  onLaunchAccount={setLaunchAccount}
                  onRequestAccess={requestSessionAccess}
                  onViewCredentials={setCredentialAccount}
                  onRequestCredentialAccess={requestCredentialAccess}
                  onDeleteAccount={(accountId, accountName, accountType) =>
                    handlePopUpOpen("deleteAccount", {
                      accountId,
                      accountName,
                      accountType
                    })
                  }
                  onOpenFolder={(tab) => folderSheet.openSheet(folder.id, tab)}
                  onFolderAddAccount={() =>
                    handlePopUpOpen("createAccount", { folderId: folder.id })
                  }
                  onFolderDelete={() =>
                    handlePopUpOpen("deleteFolder", {
                      folderId: folder.id,
                      folderName: folder.name,
                      accountCount: folder.accountCount
                    })
                  }
                  onFolderJoinAsAdmin={() =>
                    handlePopUpOpen("joinFolderAsAdmin", {
                      folderId: folder.id,
                      folderName: folder.name
                    })
                  }
                />
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      {/* Modals and sheets are rendered for every role; their contents are permission-gated
          internally, and the actions that open them are disabled when the user lacks access. */}
      <CreateAccountSheet
        isOpen={popUp.createAccount.isOpen}
        defaultFolderId={(popUp.createAccount.data as { folderId?: string } | undefined)?.folderId}
        onOpenChange={(open) => {
          if (!open) handlePopUpClose("createAccount");
        }}
        onCreated={(accountId) => accountSheet.openSheet(accountId)}
      />

      <CreateFolderModal
        isOpen={popUp.createFolder.isOpen}
        onOpenChange={(open) => {
          if (!open) handlePopUpClose("createFolder");
        }}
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
        onConfirm={handleDelete}
        onOpenChange={(open) => {
          if (!open) handlePopUpClose("deleteAccount");
        }}
      />

      <DeleteFolderModal
        isOpen={popUp.deleteFolder.isOpen}
        folderName={
          (popUp.deleteFolder.data as { folderName: string } | undefined)?.folderName ?? ""
        }
        accountCount={
          (popUp.deleteFolder.data as { accountCount: number } | undefined)?.accountCount
        }
        isLoading={deleteFolder.isPending}
        onConfirm={handleDeleteFolder}
        onOpenChange={(open) => {
          if (!open) handlePopUpClose("deleteFolder");
        }}
      />

      <JoinFolderAsAdminModal
        isOpen={popUp.joinFolderAsAdmin.isOpen}
        folderName={
          (popUp.joinFolderAsAdmin.data as { folderName: string } | undefined)?.folderName ?? ""
        }
        isLoading={grantFolderAdminAccess.isPending}
        onConfirm={handleJoinFolderAsAdmin}
        onOpenChange={(open) => {
          if (!open) handlePopUpClose("joinFolderAsAdmin");
        }}
      />

      {/* Shared components */}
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
