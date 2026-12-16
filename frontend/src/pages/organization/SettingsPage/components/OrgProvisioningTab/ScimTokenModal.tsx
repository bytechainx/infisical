import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ClipboardCheckIcon, Copy, Info, MoreHorizontal, Trash2 } from "lucide-react";
import { z } from "zod";

import { copyToClipboardOrNotify, createNotification } from "@app/components/notifications";
import {
  Alert,
  AlertDescription,
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
  AlertTitle,
  Button,
  ButtonGroup,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DocumentationLinkBadge,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  IconButton,
  Input,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { useOrganization } from "@app/context";
import { formatDateTime } from "@app/helpers/datetime";
import { useTimedReset } from "@app/hooks";
import { useCreateScimToken, useDeleteScimToken, useGetScimTokens } from "@app/hooks/api";
import { UsePopUpState } from "@app/hooks/usePopUp";

const schema = z.object({
  description: z.string().optional(),
  ttlDays: z.string()
});

export type FormData = z.infer<typeof schema>;

type Props = {
  popUp: UsePopUpState<["scimToken", "deleteScimToken"]>;
  handlePopUpOpen: (
    popUpName: keyof UsePopUpState<["deleteScimToken"]>,
    data?: {
      scimTokenId: string;
    }
  ) => void;
  handlePopUpToggle: (
    popUpName: keyof UsePopUpState<["scimToken", "deleteScimToken"]>,
    state?: boolean
  ) => void;
};

export const ScimTokenModal = ({ popUp, handlePopUpOpen, handlePopUpToggle }: Props) => {
  const { currentOrg } = useOrganization();

  const [token, setToken] = useState("");
  const [, isScimUrlCopied, setScimUrlCopied] = useTimedReset<string>({ initialState: "" });
  const [, isScimTokenCopied, setScimTokenCopied] = useTimedReset<string>({ initialState: "" });

  const { data, isPending } = useGetScimTokens(currentOrg?.id ?? "");
  const { mutateAsync: createScimTokenMutateAsync } = useCreateScimToken();
  const { mutateAsync: deleteScimTokenMutateAsync } = useDeleteScimToken();

  const {
    control,
    handleSubmit,
    reset,
    formState: { isSubmitting }
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      description: "",
      ttlDays: "365"
    }
  });

  const onFormSubmit = async ({ description, ttlDays }: FormData) => {
    if (!currentOrg?.id) return;

    const { scimToken } = await createScimTokenMutateAsync({
      organizationId: currentOrg.id,
      description,
      ttlDays: Number(ttlDays)
    });

    setToken(scimToken);

    createNotification({
      text: "SCIM 令牌创建成功",
      type: "success"
    });
  };

  const onDeleteScimTokenSubmit = async (scimTokenId: string) => {
    if (!currentOrg?.id) return;

    await deleteScimTokenMutateAsync({
      organizationId: currentOrg.id,
      scimTokenId
    });

    handlePopUpToggle("deleteScimToken", false);

    createNotification({
      text: "SCIM 令牌删除成功",
      type: "success"
    });
  };

  const hasToken = Boolean(token);
  const scimUrl = `${window.origin}/api/v1/scim`;
  const hasTokens = !isPending && Boolean(data && data.length > 0);

  return (
    <>
      <Dialog
        open={popUp?.scimToken?.isOpen}
        onOpenChange={(isOpen) => {
          handlePopUpToggle("scimToken", isOpen);
          reset();
          setToken("");
        }}
      >
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-x-2">
              管理 SCIM 凭据
              <DocumentationLinkBadge href="https://infisical.com/docs/documentation/platform/scim/overview" />
            </DialogTitle>
            <DialogDescription>
              生成并管理您的 SCIM 提供商用于身份验证的令牌。
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit(onFormSubmit)} className="flex flex-col gap-4">
            <div className="flex flex-col gap-6">
              <FieldGroup>
                <Field>
                  <FieldLabel>SCIM URL</FieldLabel>
                  <ButtonGroup className="w-full">
                    <Input value={scimUrl} readOnly aria-label="SCIM URL" className="font-mono" />
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <IconButton
                          variant="outline"
                          aria-label="复制 SCIM URL"
                          onClick={async () => {
                            if (!(await copyToClipboardOrNotify(scimUrl))) return;
                            setScimUrlCopied("copied");
                          }}
                        >
                          {isScimUrlCopied ? <ClipboardCheckIcon /> : <Copy />}
                        </IconButton>
                      </TooltipTrigger>
                      <TooltipContent>{isScimUrlCopied ? "已复制" : "复制"}</TooltipContent>
                    </Tooltip>
                  </ButtonGroup>
                </Field>
                {hasToken ? (
                  <>
                    <Field>
                      <FieldLabel>新建 SCIM 令牌</FieldLabel>
                      <ButtonGroup className="w-full">
                        <Input
                          value={token}
                          readOnly
                          aria-label="SCIM 令牌"
                          className="font-mono"
                        />
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <IconButton
                              variant="outline"
                              aria-label="复制 SCIM 令牌"
                              onClick={async () => {
                                if (!(await copyToClipboardOrNotify(token))) return;
                                setScimTokenCopied("copied");
                              }}
                            >
                              {isScimTokenCopied ? <ClipboardCheckIcon /> : <Copy />}
                            </IconButton>
                          </TooltipTrigger>
                          <TooltipContent>{isScimTokenCopied ? "已复制" : "复制"}</TooltipContent>
                        </Tooltip>
                      </ButtonGroup>
                    </Field>
                    <Alert variant="info">
                      <Info />
                      <AlertTitle>立即复制此令牌</AlertTitle>
                      <AlertDescription>之后您将无法再次查看。</AlertDescription>
                    </Alert>
                  </>
                ) : (
                  <>
                    <Controller
                      control={control}
                      name="description"
                      render={({ field, fieldState: { error } }) => (
                        <Field>
                          <FieldLabel htmlFor="scim-token-description">
                            描述（可选）
                          </FieldLabel>
                          <Input
                            id="scim-token-description"
                            placeholder="描述"
                            isError={Boolean(error)}
                            {...field}
                          />
                          <FieldError>{error?.message}</FieldError>
                        </Field>
                      )}
                    />
                    <Controller
                      control={control}
                      name="ttlDays"
                      render={({ field, fieldState: { error } }) => (
                        <Field>
                          <FieldLabel htmlFor="scim-token-ttl">TTL（天）</FieldLabel>
                          <Input
                            id="scim-token-ttl"
                            placeholder="0"
                            type="number"
                            min="0"
                            step="1"
                            isError={Boolean(error)}
                            {...field}
                          />
                          <FieldError>{error?.message}</FieldError>
                        </Field>
                      )}
                    />
                  </>
                )}
              </FieldGroup>
              {!hasToken && (
                <div>
                  <div className="mb-2 text-sm font-medium text-foreground">SCIM 令牌</div>
                  {isPending || hasTokens ? (
                    <Table containerClassName="max-h-[40vh] overflow-y-auto overflow-x-hidden">
                      <TableHeader className="sticky top-0 z-[1] [&_th]:bg-container">
                        <TableRow>
                          <TableHead className="w-full" isTruncatable>
                            描述
                          </TableHead>
                          <TableHead>到期时间</TableHead>
                          <TableHead>创建时间</TableHead>
                          <TableHead className="w-px text-right" aria-label="操作" />
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {isPending &&
                          Array.from({ length: 3 }).map((_, idx) => (
                            // eslint-disable-next-line react/no-array-index-key
                            <TableRow key={`scim-token-skeleton-${idx}`}>
                              <TableCell colSpan={4}>
                                <Skeleton className="h-5 w-full" />
                              </TableCell>
                            </TableRow>
                          ))}
                        {!isPending &&
                          data?.map(({ id, description, ttlDays, createdAt }) => {
                            const isInvalidTTLDays = ttlDays > 9999; // added validation later so some users would still be using this
                            let expiresAt;
                            if (ttlDays > 0) {
                              expiresAt = isInvalidTTLDays
                                ? new Date()
                                : new Date(new Date(createdAt).getTime() + ttlDays * 86400 * 1000);
                            }

                            return (
                              <TableRow key={`scim-token-${id}`}>
                                <TableCell isTruncatable className="font-medium text-foreground">
                                  {description === "" ? (
                                    <span className="text-muted">—</span>
                                  ) : (
                                    description
                                  )}
                                </TableCell>
                                <TableCell>
                                  {expiresAt && !isInvalidTTLDays ? (
                                    formatDateTime({ timestamp: expiresAt })
                                  ) : (
                                    <span className="text-muted">—</span>
                                  )}
                                </TableCell>
                                <TableCell>{formatDateTime({ timestamp: createdAt })}</TableCell>
                                <TableCell className="text-right">
                                  <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                      <IconButton
                                        variant="ghost"
                                        size="xs"
                                        aria-label={`SCIM 令牌 ${description || id} 的操作`}
                                      >
                                        <MoreHorizontal />
                                      </IconButton>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end" className="w-40">
                                      <DropdownMenuItem
                                        variant="danger"
                                        onClick={() => {
                                          handlePopUpOpen("deleteScimToken", {
                                            scimTokenId: id
                                          });
                                        }}
                                      >
                                        <Trash2 />
                                        删除
                                      </DropdownMenuItem>
                                    </DropdownMenuContent>
                                  </DropdownMenu>
                                </TableCell>
                              </TableRow>
                            );
                          })}
                      </TableBody>
                    </Table>
                  ) : (
                    <Empty className="border">
                      <EmptyHeader>
                        <EmptyTitle>暂无 SCIM 令牌</EmptyTitle>
                        <EmptyDescription>
                          在上方创建令牌以对您的 SCIM 提供商进行身份验证。
                        </EmptyDescription>
                      </EmptyHeader>
                    </Empty>
                  )}
                </div>
              )}
            </div>
            <DialogFooter>
              {hasToken ? (
                <DialogClose asChild>
                  <Button type="button" variant="org">
                    知道了
                  </Button>
                </DialogClose>
              ) : (
                <>
                  <DialogClose asChild>
                    <Button type="button" variant="ghost">
                      关闭
                    </Button>
                  </DialogClose>
                  <Button type="submit" variant="org" isPending={isSubmitting}>
                    创建令牌
                  </Button>
                </>
              )}
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={popUp.deleteScimToken.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("deleteScimToken", isOpen)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia>
              <Trash2 />
            </AlertDialogMedia>
            <AlertDialogTitle>删除 SCIM 令牌？</AlertDialogTitle>
            <AlertDialogDescription>
              使用此令牌的任何 SCIM 提供商都将无法再进行身份验证。此操作无法撤销。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="danger"
              onClick={() => {
                const deleteScimTokenData = popUp?.deleteScimToken?.data as {
                  scimTokenId: string;
                };

                return onDeleteScimTokenSubmit(deleteScimTokenData.scimTokenId);
              }}
            >
              删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
