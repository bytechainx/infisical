import { useState } from "react";
import { format } from "date-fns";
import {
  CircleCheck,
  CircleX,
  Clock,
  MoreHorizontal,
  Search,
  ShieldCheck,
  Trash2
} from "lucide-react";

import { createNotification } from "@app/components/notifications";
import { OrgPermissionCan } from "@app/components/permissions";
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
  Badge,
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
  OrgPermissionEmailDomainActions,
  OrgPermissionSubjects,
  useOrganization
} from "@app/context";
import { usePopUp } from "@app/hooks";
import { TEmailDomain, useDeleteEmailDomain, useGetEmailDomains } from "@app/hooks/api";

const STATUS_BADGE = {
  pending: { label: "待处理", icon: Clock, variant: "info" as const },
  verified: { label: "已验证", icon: CircleCheck, variant: "success" as const },
  expired: { label: "已过期", icon: CircleX, variant: "danger" as const }
};

type Props = {
  onVerifyDomain: (emailDomain: TEmailDomain) => void;
};

export const OrgEmailDomainsTable = ({ onVerifyDomain }: Props) => {
  const { currentOrg } = useOrganization();
  const { data: emailDomains, isPending } = useGetEmailDomains(currentOrg?.id ?? "");
  const [searchDomain, setSearchDomain] = useState("");
  const { handlePopUpToggle, popUp, handlePopUpOpen, handlePopUpClose } = usePopUp([
    "removeDomain"
  ] as const);
  const { mutateAsync: deleteEmailDomain } = useDeleteEmailDomain();

  const onRemoveDomain = async () => {
    const emailDomainId = (popUp?.removeDomain?.data as { id: string })?.id;
    if (!emailDomainId) return;

    try {
      await deleteEmailDomain({ emailDomainId });
      createNotification({
        text: "邮箱域名移除成功",
        type: "success"
      });
      handlePopUpClose("removeDomain");
    } catch (error) {
      createNotification({
        text: (error as Error)?.message || "移除邮箱域名失败",
        type: "error"
      });
    }
  };

  const filteredDomains = emailDomains
    ? emailDomains.filter(({ domain }) => domain.toLowerCase().includes(searchDomain.toLowerCase()))
    : [];

  return (
    <div className="flex flex-col gap-4">
      <InputGroup>
        <InputGroupAddon>
          <Search />
        </InputGroupAddon>
        <InputGroupInput
          placeholder="搜索域名"
          value={searchDomain}
          onChange={(e) => setSearchDomain(e.target.value)}
        />
      </InputGroup>
      {!isPending && filteredDomains.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>未找到邮箱域名</EmptyTitle>
            <EmptyDescription>添加电子邮件域名以设置您的 IDP。</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>域名</TableHead>
              <TableHead>状态</TableHead>
              <TableHead>验证时间</TableHead>
              <TableHead>到期时间</TableHead>
              <TableHead className="w-px text-right" aria-label="操作" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isPending &&
              Array.from({ length: 3 }).map((_, idx) => (
                // eslint-disable-next-line react/no-array-index-key
                <TableRow key={`email-domain-skeleton-${idx}`}>
                  <TableCell colSpan={5}>
                    <Skeleton className="h-5 w-full" />
                  </TableCell>
                </TableRow>
              ))}
            {filteredDomains.map((emailDomain) => {
              const badge = STATUS_BADGE[emailDomain.status] ?? STATUS_BADGE.pending;
              const StatusIcon = badge.icon;
              return (
                <TableRow key={emailDomain.id}>
                  <TableCell className="font-medium text-foreground">
                    {emailDomain.domain}
                  </TableCell>
                  <TableCell>
                    <Badge variant={badge.variant}>
                      <StatusIcon />
                      {badge.label}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {emailDomain.verifiedAt ? (
                      format(new Date(emailDomain.verifiedAt), "MMM d, yyyy")
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {emailDomain.status === "pending" ? (
                      format(new Date(emailDomain.codeExpiresAt), "MMM d, yyyy")
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-2">
                      {emailDomain.status === "pending" && (
                        <OrgPermissionCan
                          I={OrgPermissionEmailDomainActions.VerifyDomain}
                          a={OrgPermissionSubjects.EmailDomains}
                        >
                          {(isAllowed) =>
                            isAllowed && (
                              <Badge asChild variant="warning">
                                <button type="button" onClick={() => onVerifyDomain(emailDomain)}>
                                  <ShieldCheck />
                                  验证域名
                                </button>
                              </Badge>
                            )
                          }
                        </OrgPermissionCan>
                      )}
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <IconButton
                            variant="ghost"
                            size="xs"
                            aria-label={`${emailDomain.domain} 的操作`}
                          >
                            <MoreHorizontal />
                          </IconButton>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-44">
                          {emailDomain.status === "pending" && (
                            <OrgPermissionCan
                              I={OrgPermissionEmailDomainActions.VerifyDomain}
                              a={OrgPermissionSubjects.EmailDomains}
                            >
                              {(isAllowed) => (
                                <DropdownMenuItem
                                  isDisabled={!isAllowed}
                                  onClick={() => onVerifyDomain(emailDomain)}
                                >
                                  <ShieldCheck />
                                  验证
                                </DropdownMenuItem>
                              )}
                            </OrgPermissionCan>
                          )}
                          <OrgPermissionCan
                            I={OrgPermissionEmailDomainActions.Delete}
                            an={OrgPermissionSubjects.EmailDomains}
                          >
                            {(isAllowed) => (
                              <DropdownMenuItem
                                variant="danger"
                                isDisabled={!isAllowed}
                                onClick={() =>
                                  handlePopUpOpen("removeDomain", {
                                    id: emailDomain.id,
                                    domain: emailDomain.domain
                                  })
                                }
                              >
                                <Trash2 />
                                删除
                              </DropdownMenuItem>
                            )}
                          </OrgPermissionCan>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
      <AlertDialog
        open={popUp.removeDomain.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("removeDomain", isOpen)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia>
              <Trash2 />
            </AlertDialogMedia>
            <AlertDialogTitle>
              移除域名 "
              {(popUp?.removeDomain?.data as { domain?: string })?.domain}
              &quot;?
            </AlertDialogTitle>
            <AlertDialogDescription>
              这将从您的组织中移除该域名。与此域名关联的任何 SSO 登录都将失效。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction variant="danger" onClick={onRemoveDomain}>
              移除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
