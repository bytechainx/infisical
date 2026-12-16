import { useState } from "react";
import { format } from "date-fns";
import { KeyRound, MoreHorizontal, Pencil, Plus, RefreshCw, Search, Trash2 } from "lucide-react";

import { createNotification } from "@app/components/notifications";
import { OrgPermissionCan, PermissionDeniedBanner } from "@app/components/permissions";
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
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmationAlertDialog,
  CopyButton,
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
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@app/components/v3";
import {
  OrgPermissionActions,
  OrgPermissionSubjects,
  useOrganization,
  useOrgPermission
} from "@app/context";
import { usePopUp } from "@app/hooks";
import {
  OauthGrantType,
  TOauthClient,
  useDeleteOauthClient,
  useGetOauthClients,
  useRotateOauthClientSecret
} from "@app/hooks/api";

import { OauthClientModal } from "./OauthClientModal";
import { OauthClientSecretModal } from "./OauthClientSecretModal";

export const OrgOauthClientsTab = () => {
  const { currentOrg } = useOrganization();
  const { permission } = useOrgPermission();
  const { data: oauthClients, isPending } = useGetOauthClients(currentOrg?.id ?? "");
  const [search, setSearch] = useState("");

  const { popUp, handlePopUpOpen, handlePopUpClose, handlePopUpToggle } = usePopUp([
    "clientForm",
    "clientSecret",
    "deleteClient",
    "rotateSecret"
  ] as const);

  const { mutateAsync: deleteOauthClient } = useDeleteOauthClient();
  const { mutateAsync: rotateOauthClientSecret } = useRotateOauthClientSecret();

  const clientPendingDeletion = popUp?.deleteClient?.data as TOauthClient | undefined;

  const onDeleteClient = async () => {
    if (!clientPendingDeletion) return;

    try {
      await deleteOauthClient({ clientDbId: clientPendingDeletion.id });
      createNotification({
        text: "OAuth 应用删除成功",
        type: "success"
      });
      handlePopUpClose("deleteClient");
    } catch {
      // Reported by the mutation cache's global onError; caught here only to keep the dialog open.
    }
  };

  const onRotateSecret = async () => {
    const client = popUp?.rotateSecret?.data as TOauthClient | undefined;
    if (!client) return;

    try {
      const { client: updatedClient, clientSecret } = await rotateOauthClientSecret({
        clientDbId: client.id
      });
      handlePopUpClose("rotateSecret");
      handlePopUpOpen("clientSecret", {
        clientName: updatedClient.name,
        clientId: updatedClient.clientId,
        clientSecret
      });
      createNotification({
        text: "客户端密钥轮换成功",
        type: "success"
      });
    } catch {
      // Reported by the mutation cache's global onError; caught here only to keep the dialog open.
    }
  };

  const filteredClients = (oauthClients ?? []).filter(({ name }) =>
    name.toLowerCase().includes(search.toLowerCase())
  );

  const canRead = permission.can(OrgPermissionActions.Read, OrgPermissionSubjects.OauthClients);

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>
            <KeyRound className="size-4 text-accent" />
            OAuth 应用
          </CardTitle>
          <CardDescription>
            注册外部平台以通过 OAuth 2.0 代表用户请求对 Infisical 的委托访问权限，权限仅限于该用户的现有权限。
          </CardDescription>
          <CardAction>
            <OrgPermissionCan
              I={OrgPermissionActions.Create}
              a={OrgPermissionSubjects.OauthClients}
            >
              {(isAllowed) => (
                <Button
                  variant="outline"
                  isDisabled={!isAllowed}
                  onClick={() => handlePopUpOpen("clientForm")}
                >
                  <Plus />
                  添加应用
                </Button>
              )}
            </OrgPermissionCan>
          </CardAction>
        </CardHeader>
        <CardContent>
          {!canRead ? (
            <PermissionDeniedBanner
              missing={[
                {
                  action: OrgPermissionActions.Read,
                  subject: OrgPermissionSubjects.OauthClients,
                  scope: "org"
                }
              ]}
            />
          ) : (
            <div className="flex flex-col gap-4">
              <InputGroup>
                <InputGroupAddon>
                  <Search />
                </InputGroupAddon>
                <InputGroupInput
                  placeholder="搜索应用"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </InputGroup>
              {!isPending && filteredClients.length === 0 ? (
                <Empty className="border">
                  <EmptyHeader>
                    <EmptyTitle>未找到 OAuth 应用</EmptyTitle>
                    <EmptyDescription>
                      添加应用，允许外部平台通过 OAuth 2.0 代表用户访问 Infisical。
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>名称</TableHead>
                      <TableHead>客户端 ID</TableHead>
                      <TableHead>流程</TableHead>
                      <TableHead>PKCE</TableHead>
                      <TableHead>已创建</TableHead>
                      <TableHead className="w-px text-right" aria-label="操作" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {isPending &&
                      Array.from({ length: 3 }).map((_, idx) => (
                        // eslint-disable-next-line react/no-array-index-key
                        <TableRow key={`oauth-client-skeleton-${idx}`}>
                          <TableCell colSpan={6}>
                            <Skeleton className="h-5 w-full" />
                          </TableCell>
                        </TableRow>
                      ))}
                    {filteredClients.map((client) => {
                      const usesAuthorizationCode = client.grantTypes.includes(
                        OauthGrantType.AuthorizationCode
                      );
                      const usesTokenExchange = client.grantTypes.includes(
                        OauthGrantType.TokenExchange
                      );

                      return (
                        <TableRow key={client.id}>
                          <TableCell className="font-medium text-foreground">
                            {client.name}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1">
                              <span className="font-mono text-xs">{client.clientId}</span>
                              <CopyButton value={client.clientId} ariaLabel="Copy client ID" />
                            </div>
                          </TableCell>
                          <TableCell>
                            {[
                              usesAuthorizationCode && "Authorization code",
                              usesTokenExchange && "Token exchange"
                            ]
                              .filter(Boolean)
                              .join(", ")}
                          </TableCell>
                          <TableCell>
                            {!usesAuthorizationCode && (
                              <span className="text-muted">不适用</span>
                            )}
                            {usesAuthorizationCode &&
                              (client.requirePkce ? "必填" : "可选")}
                          </TableCell>
                          <TableCell>{format(new Date(client.createdAt), "MMM d, yyyy")}</TableCell>
                          <TableCell className="text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <IconButton
                                  variant="ghost"
                                  size="xs"
                                  aria-label={`${client.name} 的操作`}
                                >
                                  <MoreHorizontal />
                                </IconButton>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-44">
                                <OrgPermissionCan
                                  I={OrgPermissionActions.Edit}
                                  a={OrgPermissionSubjects.OauthClients}
                                >
                                  {(isAllowed) => (
                                    <DropdownMenuItem
                                      isDisabled={!isAllowed}
                                      onClick={() => handlePopUpOpen("clientForm", client)}
                                    >
                                      <Pencil />
                                      编辑
                                    </DropdownMenuItem>
                                  )}
                                </OrgPermissionCan>
                                <OrgPermissionCan
                                  I={OrgPermissionActions.Edit}
                                  a={OrgPermissionSubjects.OauthClients}
                                >
                                  {(isAllowed) => (
                                    <DropdownMenuItem
                                      isDisabled={!isAllowed}
                                      onClick={() => handlePopUpOpen("rotateSecret", client)}
                                    >
                                      <RefreshCw />
                                      轮换密钥
                                    </DropdownMenuItem>
                                  )}
                                </OrgPermissionCan>
                                <OrgPermissionCan
                                  I={OrgPermissionActions.Delete}
                                  a={OrgPermissionSubjects.OauthClients}
                                >
                                  {(isAllowed) => (
                                    <DropdownMenuItem
                                      variant="danger"
                                      isDisabled={!isAllowed}
                                      onClick={() => handlePopUpOpen("deleteClient", client)}
                                    >
                                      <Trash2 />
                                      删除
                                    </DropdownMenuItem>
                                  )}
                                </OrgPermissionCan>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </div>
          )}
        </CardContent>
      </Card>
      <OauthClientModal
        popUp={popUp}
        handlePopUpClose={handlePopUpClose}
        onCreated={(client, clientSecret) =>
          handlePopUpOpen("clientSecret", {
            clientName: client.name,
            clientId: client.clientId,
            clientSecret
          })
        }
      />
      <OauthClientSecretModal
        popUp={popUp}
        handlePopUpClose={handlePopUpClose}
        handlePopUpToggle={handlePopUpToggle}
      />
      <ConfirmationAlertDialog
        isOpen={popUp.deleteClient.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("deleteClient", isOpen)}
        title={`删除“${clientPendingDeletion?.name ?? ""}”？`}
        description="使用此应用的外部平台将无法再代表用户访问 Infisical，且现有令牌将被吊销。"
        confirmKey={clientPendingDeletion?.name ?? ""}
        confirmLabel="Delete Application"
        onConfirm={onDeleteClient}
      />
      <AlertDialog
        open={popUp.rotateSecret.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("rotateSecret", isOpen)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia>
              <RefreshCw />
            </AlertDialogMedia>
            <AlertDialogTitle>
              轮换密钥 "
              {(popUp?.rotateSecret?.data as TOauthClient | undefined)?.name}&quot;?
            </AlertDialogTitle>
            <AlertDialogDescription>
              当前客户端密钥将立即失效。您需要在外部平台中更新为新密钥。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction variant="danger" onClick={onRotateSecret}>
              轮换密钥
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
