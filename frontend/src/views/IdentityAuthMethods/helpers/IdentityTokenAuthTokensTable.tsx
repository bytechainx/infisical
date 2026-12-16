import { useState } from "react";
import { subject } from "@casl/ability";
import { format } from "date-fns";
import { BanIcon, CopyIcon, EllipsisIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";

import { copyToClipboardOrNotify, createNotification } from "@app/components/notifications";
import { VariablePermissionCan } from "@app/components/permissions";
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  IconButton,
  Pagination,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@app/components/v3";
import {
  OrgPermissionIdentityActions,
  OrgPermissionSubjects,
  ProjectPermissionIdentityActions,
  ProjectPermissionSub
} from "@app/context";
import { usePopUp, useResetPageHelper, useRouteProjectId } from "@app/hooks";
import { useGetIdentityTokensTokenAuth, useRevokeIdentityTokenAuthToken } from "@app/hooks/api";
import { IdentityTokenModal } from "@app/pages/organization/IdentityDetailsByIDPage/components";

type Props = {
  identityId: string;
};

export const IdentityTokenAuthTokensTable = ({ identityId }: Props) => {
  const { popUp, handlePopUpOpen, handlePopUpToggle, handlePopUpClose } = usePopUp([
    "token",
    "revokeToken"
  ] as const);

  const projectId = useRouteProjectId();

  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(5);
  const offset = (page - 1) * perPage;

  const { data, isPending } = useGetIdentityTokensTokenAuth({
    identityId,
    offset,
    limit: perPage
  });
  const tokens = data?.tokens ?? [];
  const totalCount = data?.totalCount ?? 0;

  useResetPageHelper({ totalCount, offset, setPage });

  const { mutateAsync: revokeToken } = useRevokeIdentityTokenAuthToken();

  const onRevokeTokenSubmit = async ({
    identityId: parentIdentityId,
    tokenId,
    name
  }: {
    identityId: string;
    tokenId: string;
    name: string;
  }) => {
    await revokeToken({
      identityId: parentIdentityId,
      tokenId
    });

    handlePopUpClose("revokeToken");

    createNotification({
      text: `已成功吊销令牌 ${name ?? ""}`,
      type: "success"
    });
  };

  const revokeTokenData = popUp?.revokeToken?.data as
    | { identityId: string; tokenId: string; name: string }
    | undefined;

  return (
    <div className="col-span-2 mt-3 flex flex-col gap-2">
      <div className="flex items-end justify-between border-b border-border pb-2">
        <span className="text-foreground">访问令牌</span>
        <VariablePermissionCan
          type={projectId ? "project" : "org"}
          I={projectId ? ProjectPermissionIdentityActions.Edit : OrgPermissionIdentityActions.Edit}
          a={
            projectId
              ? subject(ProjectPermissionSub.Identity, {
                  identityId
                })
              : OrgPermissionSubjects.Identity
          }
        >
          {(isAllowed) => (
            <Button
              size="xs"
              variant="outline"
              isDisabled={!isAllowed}
              onClick={() => {
                handlePopUpOpen("token", {
                  identityId
                });
              }}
            >
              <PlusIcon />
              添加令牌
            </Button>
          )}
        </VariablePermissionCan>
      </div>
      {isPending || totalCount > 0 ? (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-full" isTruncatable>
                  名称
                </TableHead>
                <TableHead>使用次数</TableHead>
                <TableHead>到期</TableHead>
                <TableHead className="w-5" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {isPending &&
                Array.from({ length: perPage }, (_, index) => (
                  <TableRow key={`token-skeleton-${index}`}>
                    <TableCell colSpan={4}>
                      <Skeleton className="h-4 w-full" />
                    </TableCell>
                  </TableRow>
                ))}
              {tokens.map((token) => {
                const {
                  createdAt,
                  isAccessTokenRevoked,
                  name,
                  accessTokenTTL,
                  accessTokenNumUsesLimit,
                  accessTokenNumUses,
                  id
                } = token;

                let expiresAt: Date | undefined;
                if (accessTokenTTL > 0) {
                  expiresAt = new Date(new Date(createdAt).getTime() + accessTokenTTL * 1000);
                }

                return (
                  <TableRow key={id}>
                    <TableCell isTruncatable>{name || "—"}</TableCell>
                    <TableCell>
                      {`${accessTokenNumUses}${accessTokenNumUsesLimit ? `/${accessTokenNumUsesLimit}` : ""}`}
                    </TableCell>
                    <TableCell>
                      {/* eslint-disable-next-line no-nested-ternary */}
                      {isAccessTokenRevoked
                        ? "已撤销"
                        : expiresAt
                          ? format(expiresAt, "yyyy-MM-dd")
                          : "—"}
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <IconButton variant="ghost" size="xs" aria-label="令牌操作">
                            <EllipsisIcon />
                          </IconButton>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            onClick={async () => {
                              if (!(await copyToClipboardOrNotify(id))) return;
                              createNotification({
                                text: "已将令牌 ID 复制到剪贴板",
                                type: "success"
                              });
                            }}
                          >
                            <CopyIcon />
                            复制令牌 ID
                          </DropdownMenuItem>
                          <VariablePermissionCan
                            type={projectId ? "project" : "org"}
                            I={
                              projectId
                                ? ProjectPermissionIdentityActions.Edit
                                : OrgPermissionIdentityActions.Edit
                            }
                            a={
                              projectId
                                ? subject(ProjectPermissionSub.Identity, {
                                    identityId
                                  })
                                : OrgPermissionSubjects.Identity
                            }
                          >
                            {(isAllowed) => (
                              <DropdownMenuItem
                                isDisabled={!isAllowed}
                                onClick={() => {
                                  handlePopUpOpen("token", {
                                    identityId,
                                    tokenId: id,
                                    name
                                  });
                                }}
                              >
                                <PencilIcon />
                                编辑令牌
                              </DropdownMenuItem>
                            )}
                          </VariablePermissionCan>
                          {!isAccessTokenRevoked && (
                            <VariablePermissionCan
                              type={projectId ? "project" : "org"}
                              I={
                                projectId
                                  ? ProjectPermissionIdentityActions.Edit
                                  : OrgPermissionIdentityActions.Edit
                              }
                              a={
                                projectId
                                  ? subject(ProjectPermissionSub.Identity, {
                                      identityId
                                    })
                                  : OrgPermissionSubjects.Identity
                              }
                            >
                              {(isAllowed) => (
                                <DropdownMenuItem
                                  variant="danger"
                                  isDisabled={!isAllowed}
                                  onClick={() => {
                                    handlePopUpOpen("revokeToken", {
                                      identityId,
                                      tokenId: id,
                                      name
                                    });
                                  }}
                                >
                                  <BanIcon />
                                  吊销令牌
                                </DropdownMenuItem>
                              )}
                            </VariablePermissionCan>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          {!isPending && (
            <Pagination
              count={totalCount}
              page={page}
              perPage={perPage}
              perPageList={[5, 10, 20]}
              onChangePage={(newPage) => setPage(newPage)}
              onChangePerPage={(newPerPage) => {
                setPerPage(newPerPage);
                setPage(1);
              }}
            />
          )}
        </>
      ) : (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>尚未生成任何访问令牌</EmptyTitle>
            <EmptyDescription>创建访问令牌即可开始</EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
      <AlertDialog
        open={popUp.revokeToken.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("revokeToken", isOpen)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia>
              <Trash2Icon />
            </AlertDialogMedia>
            <AlertDialogTitle>
              撤销 {revokeTokenData?.name ? `“${revokeTokenData.name}”` : "令牌"}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              该令牌将不再可用。此操作不可逆。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="danger"
              onClick={() => {
                if (revokeTokenData) onRevokeTokenSubmit(revokeTokenData);
              }}
            >
              撤销
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <IdentityTokenModal popUp={popUp} handlePopUpToggle={handlePopUpToggle} />
    </div>
  );
};
