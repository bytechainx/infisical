import { useState } from "react";
import { formatRelative } from "date-fns";
import {
  CopyIcon,
  MoreHorizontalIcon,
  PlusIcon,
  SearchIcon,
  ServerIcon,
  TrashIcon
} from "lucide-react";

import { copyToClipboardOrNotify, createNotification } from "@app/components/notifications";
import { OrgPermissionCan } from "@app/components/permissions";
import {
  Alert,
  AlertDescription,
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmationAlertDialog,
  DocumentationLinkBadge,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  IconButton,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  RowLink,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableHeadLabel,
  TableRow
} from "@app/components/v3";
import { useOrganization } from "@app/context";
import {
  OrgKmipServerPermissionActions,
  OrgPermissionSubjects
} from "@app/context/OrgPermissionContext/types";
import { withPermission } from "@app/hoc";
import { usePopUp, useScopeVariant } from "@app/hooks";
import { useDeleteKmipServerById, useGetKmipServers } from "@app/hooks/api/kmipServers";
import { TKmipServer } from "@app/hooks/api/kmipServers/types";

import { CreateKmipServerModal } from "./CreateKmipServerModal";

const SKELETON_ROWS = ["first", "second", "third"];
const SKELETON_CELLS = ["name", "created", "actions"];

export const KmipServerTab = withPermission(
  () => {
    const [search, setSearch] = useState("");
    const { data: kmipServers, isPending: isLoading } = useGetKmipServers();
    const { currentOrg } = useOrganization();
    const orgId = currentOrg?.id || "";
    const scopeVariant = useScopeVariant();

    const { popUp, handlePopUpOpen, handlePopUpToggle } = usePopUp([
      "deleteKmipServer",
      "createKmipServer"
    ] as const);

    const deleteKmipServerById = useDeleteKmipServerById();

    const handleDeleteKmipServer = async () => {
      const data = popUp.deleteKmipServer.data as { id: string };
      await deleteKmipServerById.mutateAsync(data.id);

      handlePopUpToggle("deleteKmipServer");
      createNotification({
        type: "success",
        text: "成功删除 KMIP 服务器"
      });
    };

    const filteredKmipServers = kmipServers?.filter((el) =>
      el.name.toLowerCase().includes(search.toLowerCase())
    );

    const kmipServerToDelete = popUp.deleteKmipServer.data as TKmipServer | undefined;
    const isTableEmpty = !isLoading && !filteredKmipServers?.length;

    return (
      <Card>
        <CardHeader>
          <CardTitle>
            KMIP 服务器
            <DocumentationLinkBadge href="https://infisical.com/docs/documentation/platform/kms/kmip-server" />
          </CardTitle>
          <CardDescription>
            创建并配置将 KMIP 请求代理至 Infisical KMS 的 KMIP 服务器
          </CardDescription>
          <CardAction>
            <OrgPermissionCan
              I={OrgKmipServerPermissionActions.CreateKmipServers}
              a={OrgPermissionSubjects.KmipServer}
            >
              {(isAllowed) => (
                <Button
                  variant={scopeVariant}
                  isDisabled={!isAllowed}
                  onClick={() => handlePopUpOpen("createKmipServer")}
                >
                  <PlusIcon />
                  创建 KMIP 服务器
                </Button>
              )}
            </OrgPermissionCan>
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
              placeholder="搜索 KMIP 服务器..."
            />
          </InputGroup>
          {isTableEmpty ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  {kmipServers?.length ? <SearchIcon /> : <ServerIcon />}
                </EmptyMedia>
                <EmptyTitle>
                  {kmipServers?.length
                    ? "没有匹配搜索条件的 KMIP 服务器"
                    : "未配置 KMIP 服务器"}
                </EmptyTitle>
                <EmptyDescription>
                  {kmipServers?.length
                    ? "试试其他搜索词。"
                    : "创建 KMIP 服务器，以将 KMIP 请求代理至 Infisical KMS。"}
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-2/3">
                    <TableHeadLabel>名称</TableHeadLabel>
                  </TableHead>
                  <TableHead>
                    <TableHeadLabel>已创建</TableHeadLabel>
                  </TableHead>
                  <TableHead variant="action" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading &&
                  SKELETON_ROWS.map((row) => (
                    <TableRow key={`kmip-server-skeleton-${row}`}>
                      {SKELETON_CELLS.map((cell) => (
                        <TableCell key={`kmip-server-skeleton-${row}-${cell}`}>
                          <Skeleton className="h-4 w-full" />
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                {filteredKmipServers?.map((el) => (
                  <TableRow key={el.id} linked>
                    <TableCell isTruncatable>
                      <RowLink
                        to="/organizations/$orgId/projects/kms/kmip-servers/$kmipServerId"
                        params={{ orgId, kmipServerId: el.id }}
                      >
                        {el.name}
                      </RowLink>
                    </TableCell>
                    <TableCell>{formatRelative(new Date(el.createdAt), new Date())}</TableCell>
                    <TableCell variant="action">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <IconButton aria-label="KMIP 服务器选项" variant="ghost" size="sm">
                            <MoreHorizontalIcon />
                          </IconButton>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => copyToClipboardOrNotify(el.id)}>
                            <CopyIcon />
                            复制 ID
                          </DropdownMenuItem>
                          <OrgPermissionCan
                            I={OrgKmipServerPermissionActions.DeleteKmipServers}
                            a={OrgPermissionSubjects.KmipServer}
                          >
                            {(isAllowed: boolean) => (
                              <DropdownMenuItem
                                isDisabled={!isAllowed}
                                variant="danger"
                                onClick={() => handlePopUpOpen("deleteKmipServer", el)}
                              >
                                <TrashIcon />
                                删除 KMIP 服务器
                              </DropdownMenuItem>
                            )}
                          </OrgPermissionCan>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
        <ConfirmationAlertDialog
          isOpen={popUp.deleteKmipServer.isOpen}
          onOpenChange={(isOpen) => handlePopUpToggle("deleteKmipServer", isOpen)}
          title={`删除 KMIP 服务器 ${kmipServerToDelete?.name || ""}？`}
          description={
            <Alert variant="danger" appearance="borderless">
              <AlertDescription>
                这将永久移除该 KMIP 服务器 {kmipServerToDelete?.name} 从您的组织中移除。此操作无法撤销。
              </AlertDescription>
            </Alert>
          }
          confirmKey={kmipServerToDelete?.name || ""}
          confirmLabel="Delete KMIP Server"
          isPending={deleteKmipServerById.isPending}
          onConfirm={handleDeleteKmipServer}
        />
        <CreateKmipServerModal
          isOpen={popUp.createKmipServer.isOpen}
          onOpenChange={(isOpen) => handlePopUpToggle("createKmipServer", isOpen)}
        />
      </Card>
    );
  },
  {
    action: OrgKmipServerPermissionActions.ListKmipServers,
    subject: OrgPermissionSubjects.KmipServer,
    accessRestrictedMode: "dialog"
  }
);
