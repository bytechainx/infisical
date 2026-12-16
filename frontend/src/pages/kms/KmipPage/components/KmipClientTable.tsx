import {
  ChevronDownIcon,
  FileBadgeIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  TrashIcon
} from "lucide-react";

import { KmipUpgradeIntent, UpgradeGate } from "@app/components/license/UpgradeGate";
import { ProjectPermissionCan } from "@app/components/permissions";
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
  DropdownMenuTrigger,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  IconButton,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  Pagination,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableHeadLabel,
  TableRow,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import {
  ProjectPermissionKmipActions,
  ProjectPermissionSub,
  useProject,
  useProjectPermission,
  useSubscription
} from "@app/context";
import {
  getUserTablePreference,
  PreferenceKey,
  setUserTablePreference
} from "@app/helpers/userTablePreferences";
import { usePagination, usePopUp, useResetPageHelper } from "@app/hooks";
import { OrderByDirection } from "@app/hooks/api/generic/types";
import { useGetKmipClientsByProjectId } from "@app/hooks/api/kmip";
import { KmipClientOrderBy, TKmipClient } from "@app/hooks/api/kmip/types";

import { CreateKmipClientCertificateModal } from "./CreateKmipClientCertificateModal";
import { DeleteKmipClientModal } from "./DeleteKmipClientModal";
import { KmipClientCertificateModal } from "./KmipClientCertificateModal";
import { KmipClientModal } from "./KmipClientModal";

export const KmipClientTable = () => {
  const { currentProject } = useProject();

  const projectId = currentProject?.id ?? "";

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
  } = usePagination(KmipClientOrderBy.Name, {
    initPerPage: getUserTablePreference("kmipClientTable", PreferenceKey.PerPage, 20)
  });

  const handlePerPageChange = (newPerPage: number) => {
    setPerPage(newPerPage);
    setUserTablePreference("kmipClientTable", PreferenceKey.PerPage, newPerPage);
  };

  const { data, isPending, isFetching } = useGetKmipClientsByProjectId({
    projectId,
    offset,
    limit,
    search: debouncedSearch,
    orderBy,
    orderDirection
  });

  const { permission } = useProjectPermission();
  const { subscription } = useSubscription();

  const { kmipClients = [], totalCount = 0 } = data ?? {};
  useResetPageHelper({
    totalCount,
    offset,
    setPage
  });

  const { popUp, handlePopUpOpen, handlePopUpToggle } = usePopUp([
    "upsertKmipClient",
    "deleteKmipClient",
    "generateKmipClientCert",
    "displayKmipClientCert",
    "upgradePlan"
  ] as const);

  const cannotEditKmipClient = permission.cannot(
    ProjectPermissionKmipActions.UpdateClients,
    ProjectPermissionSub.Kmip
  );

  const cannotDeleteKmipClient = permission.cannot(
    ProjectPermissionKmipActions.DeleteClients,
    ProjectPermissionSub.Kmip
  );

  const cannotGenerateKmipClientCertificate = permission.cannot(
    ProjectPermissionKmipActions.GenerateClientCertificates,
    ProjectPermissionSub.Kmip
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          KMIP 客户端
          <DocumentationLinkBadge href="https://infisical.com/docs/documentation/platform/kms/kmip-clients" />
        </CardTitle>
        <CardDescription>
          管理连接到此项目 KMIP 服务器的客户端。
        </CardDescription>
        <CardAction>
          <ProjectPermissionCan
            I={ProjectPermissionKmipActions.CreateClients}
            a={ProjectPermissionSub.Kmip}
          >
            {(isAllowed) => (
              <Button
                variant="project"
                onClick={() => {
                  if (subscription && !subscription.kmip) {
                    handlePopUpOpen("upgradePlan", {
                      isEnterpriseFeature: true
                    });
                    return;
                  }

                  handlePopUpOpen("upsertKmipClient", null);
                }}
                isDisabled={!isAllowed}
              >
                <PlusIcon />
                添加 KMIP 客户端
              </Button>
            )}
          </ProjectPermissionCan>
        </CardAction>
      </CardHeader>
      <CardContent>
        <InputGroup className="mb-4">
          <InputGroupAddon align="inline-start">
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="按名称搜索客户端..."
            aria-label="按名称搜索 KMIP 客户端"
          />
        </InputGroup>
        {!isPending && kmipClients.length === 0 ? (
          <Empty className="border">
            <EmptyHeader>
              <EmptyTitle>
                {debouncedSearch.trim()
                  ? "没有匹配搜索条件的 KMIP 客户端"
                  : "暂无 KMIP 客户端"}
              </EmptyTitle>
              <EmptyDescription>
                {debouncedSearch.trim()
                  ? "试试其他搜索词。"
                  : "添加 KMIP 客户端以授予对您 KMS 项目的访问权限。"}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead
                  sortDirection={
                    orderDirection === OrderByDirection.ASC ? "ascending" : "descending"
                  }
                  onSortChange={(direction) =>
                    setOrderDirection(
                      direction === "descending" ? OrderByDirection.DESC : OrderByDirection.ASC
                    )
                  }
                >
                  名称
                  <ChevronDownIcon
                    className={orderDirection === OrderByDirection.DESC ? "rotate-180" : undefined}
                  />
                </TableHead>
                <TableHead>
                  <TableHeadLabel>描述</TableHeadLabel>
                </TableHead>
                <TableHead>
                  <TableHeadLabel>权限</TableHeadLabel>
                </TableHead>
                <TableHead variant="action">
                  {isFetching && !isPending ? (
                    <span className="sr-only">正在刷新客户端</span>
                  ) : null}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isPending &&
                [0, 1, 2].map((row) => (
                  <TableRow key={row}>
                    {[0, 1, 2, 3].map((cell) => (
                      <TableCell key={cell}>
                        <Skeleton className="h-4 w-full" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              {!isPending &&
                kmipClients.length > 0 &&
                kmipClients.map((kmipClient) => {
                  const { name, id, description, permissions } = kmipClient;

                  return (
                    <TableRow key={id}>
                      <TableCell>{name}</TableCell>
                      <TableCell className="max-w-80 break-all">
                        {description?.trim() || <span className="text-muted italic">无</span>}
                      </TableCell>
                      <TableCell className="max-w-40">
                        {permissions.length ? permissions.join(", ") : "—"}
                      </TableCell>
                      <TableCell variant="action">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <IconButton
                              variant="ghost"
                              size="sm"
                              aria-label={`${name} 的选项`}
                            >
                              <MoreHorizontalIcon />
                            </IconButton>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <Tooltip open={cannotGenerateKmipClientCertificate ? undefined : false}>
                              <TooltipTrigger asChild>
                                <DropdownMenuItem
                                  onClick={() =>
                                    handlePopUpOpen("generateKmipClientCert", kmipClient)
                                  }
                                  isDisabled={cannotGenerateKmipClientCertificate}
                                  isDisabledFocusable={cannotGenerateKmipClientCertificate}
                                >
                                  <FileBadgeIcon />
                                  生成证书
                                </DropdownMenuItem>
                              </TooltipTrigger>
                              <TooltipContent side="left">访问受限</TooltipContent>
                            </Tooltip>
                            <Tooltip open={cannotEditKmipClient ? undefined : false}>
                              <TooltipTrigger asChild>
                                <DropdownMenuItem
                                  onClick={() => handlePopUpOpen("upsertKmipClient", kmipClient)}
                                  isDisabled={cannotEditKmipClient}
                                  isDisabledFocusable={cannotEditKmipClient}
                                >
                                  <PencilIcon />
                                  编辑 KMIP 客户端
                                </DropdownMenuItem>
                              </TooltipTrigger>
                              <TooltipContent side="left">访问受限</TooltipContent>
                            </Tooltip>
                            <Tooltip open={cannotDeleteKmipClient ? undefined : false}>
                              <TooltipTrigger asChild>
                                <DropdownMenuItem
                                  onClick={() => handlePopUpOpen("deleteKmipClient", kmipClient)}
                                  isDisabled={cannotDeleteKmipClient}
                                  isDisabledFocusable={cannotDeleteKmipClient}
                                  variant="danger"
                                >
                                  <TrashIcon />
                                  删除 KMIP 客户端
                                </DropdownMenuItem>
                              </TooltipTrigger>
                              <TooltipContent side="left">访问受限</TooltipContent>
                            </Tooltip>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  );
                })}
            </TableBody>
          </Table>
        )}
        {!isPending && totalCount > 0 && (
          <Pagination
            count={totalCount}
            page={page}
            perPage={perPage}
            onChangePage={(newPage) => setPage(newPage)}
            onChangePerPage={handlePerPageChange}
          />
        )}
      </CardContent>
      <DeleteKmipClientModal
        isOpen={popUp.deleteKmipClient.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("deleteKmipClient", isOpen)}
        kmipClient={popUp.deleteKmipClient.data as TKmipClient}
      />
      <KmipClientModal
        isOpen={popUp.upsertKmipClient.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("upsertKmipClient", isOpen)}
        kmipClient={popUp.upsertKmipClient.data as TKmipClient | null}
      />
      <CreateKmipClientCertificateModal
        isOpen={popUp.generateKmipClientCert.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("generateKmipClientCert", isOpen)}
        kmipClient={popUp.generateKmipClientCert.data as TKmipClient | null}
        displayNewClientCertificate={(certificate) =>
          handlePopUpOpen("displayKmipClientCert", certificate)
        }
      />
      <KmipClientCertificateModal
        isOpen={popUp.displayKmipClientCert.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("displayKmipClientCert", isOpen)}
        certificate={popUp.displayKmipClientCert.data}
      />
      <UpgradeGate
        paywallKey="kms.kmip-client"
        isOpen={popUp.upgradePlan.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("upgradePlan", isOpen)}
        intent={{
          ...KmipUpgradeIntent,
          isEnterpriseFeature: Boolean(popUp.upgradePlan.data?.isEnterpriseFeature)
        }}
      />
    </Card>
  );
};
