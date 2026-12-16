import { useState } from "react";
import { MoreHorizontalIcon, Trash2Icon, UserPlusIcon } from "lucide-react";

import { createNotification } from "@app/components/notifications";
import {
  Badge,
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmationAlertDialog,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  IconButton,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@app/components/v3";
import {
  PkiApplicationResourceActions,
  PkiApplicationResourceSub,
  TPkiApplicationMember,
  useGetPkiApplicationPermissions,
  useRemovePkiApplicationMember,
  useUpdatePkiApplicationMemberRole
} from "@app/hooks/api/pkiApplications";
import { usePopUp } from "@app/hooks/usePopUp";

import { AddApplicationMemberModal } from "./AddApplicationMemberModal";

type Props = {
  members: TPkiApplicationMember[];
  applicationId: string;
};

type ActorType = "user" | "identity" | "group";

const memberType = (m: TPkiApplicationMember): { label: string; type: ActorType | null } => {
  if (m.actorUserId) return { label: "用户", type: "user" };
  if (m.actorIdentityId) return { label: "机器", type: "identity" };
  if (m.actorGroupId) return { label: "组", type: "group" };
  return { label: "—", type: null };
};

const displayPrimary = (m: TPkiApplicationMember): string => {
  if (m.details?.name?.trim()) return m.details.name;
  if (m.details?.username?.trim()) return m.details.username;
  if (m.details?.email?.trim()) return m.details.email;
  if (m.details?.slug?.trim()) return m.details.slug;
  return m.actorUserId ?? m.actorIdentityId ?? m.actorGroupId ?? "—";
};

const memberRef = (
  m: TPkiApplicationMember
): { kind: "user" | "identity" | "group"; memberId: string } => {
  if (m.actorUserId) return { kind: "user", memberId: m.actorUserId };
  if (m.actorIdentityId) return { kind: "identity", memberId: m.actorIdentityId };
  if (m.actorGroupId) return { kind: "group", memberId: m.actorGroupId };
  throw new Error("Membership has no associated user, identity, or group.");
};

export const ApplicationMembersTab = ({ members, applicationId }: Props) => {
  const updateRole = useUpdatePkiApplicationMemberRole();
  const removeMember = useRemovePkiApplicationMember();
  const { popUp, handlePopUpOpen, handlePopUpToggle, handlePopUpClose } = usePopUp([
    "removeMember"
  ] as const);
  const [isAddOpen, setIsAddOpen] = useState(false);

  const { data: permissionData } = useGetPkiApplicationPermissions(applicationId);
  const ability = permissionData?.permission;
  const canAddMember = Boolean(
    ability?.can(PkiApplicationResourceActions.Create, PkiApplicationResourceSub.Member)
  );
  const canEditMember = Boolean(
    ability?.can(PkiApplicationResourceActions.Edit, PkiApplicationResourceSub.Member)
  );
  const canDeleteMember = Boolean(
    ability?.can(PkiApplicationResourceActions.Delete, PkiApplicationResourceSub.Member)
  );

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>成员</CardTitle>
          <CardDescription>
            被授予此应用访问权限的用户、机器身份和用户组。
          </CardDescription>
          <CardAction>
            <Button variant="outline" onClick={() => setIsAddOpen(true)} isDisabled={!canAddMember}>
              <UserPlusIcon />
              添加成员
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent>
          {members.length === 0 ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyTitle>暂无成员</EmptyTitle>
                <EmptyDescription>
                  添加用户、身份或用户组，以授予对此应用的访问权限。
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>成员</TableHead>
                  <TableHead>类型</TableHead>
                  <TableHead>角色</TableHead>
                  <TableHead>已添加</TableHead>
                  <TableHead className="w-5" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {members.map((m) => {
                  const { label } = memberType(m);
                  return (
                    <TableRow key={m.membershipId} className="[&>td]:py-3">
                      <TableCell isTruncatable>
                        <div className="text-foreground">{displayPrimary(m)}</div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="neutral">{label}</Badge>
                      </TableCell>
                      <TableCell>
                        <Select
                          value={m.role}
                          disabled={!canEditMember}
                          onValueChange={async (role) => {
                            try {
                              await updateRole.mutateAsync({
                                applicationId,
                                ...memberRef(m),
                                role
                              });
                              createNotification({ type: "success", text: "角色已更新" });
                            } catch (err) {
                              const detail =
                                err instanceof Error ? err.message : "Failed to update role.";
                              createNotification({ type: "error", text: detail });
                            }
                          }}
                        >
                          <SelectTrigger size="sm" className="w-32">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem
                              value="admin"
                              description="管理成员、配置文件和策略"
                            >
                              管理员
                            </SelectItem>
                            <SelectItem
                              value="operator"
                              description="签发证书并提交请求"
                            >
                              运算符
                            </SelectItem>
                            <SelectItem
                              value="auditor"
                              description="查看证书与活动"
                            >
                              审计员
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell className="text-accent">
                        {new Date(m.createdAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <IconButton variant="ghost" size="xs">
                              <MoreHorizontalIcon />
                            </IconButton>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent className="min-w-40" align="end" sideOffset={2}>
                            <DropdownMenuItem
                              variant="danger"
                              isDisabled={!canDeleteMember}
                              onClick={() => handlePopUpOpen("removeMember", m)}
                            >
                              <Trash2Icon />
                              移除成员
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <AddApplicationMemberModal
        applicationId={applicationId}
        isOpen={isAddOpen}
        onOpenChange={setIsAddOpen}
        existingMembers={members}
      />

      <ConfirmationAlertDialog
        isOpen={popUp.removeMember.isOpen}
        title="确定要移除成员吗？"
        description="该成员将立即失去对此应用的访问权限。其对其他应用的访问权限保持不变。"
        onOpenChange={(o) => handlePopUpToggle("removeMember", o)}
        confirmKey="confirm"
        onConfirm={async () => {
          const m = popUp.removeMember.data as TPkiApplicationMember | undefined;
          if (!m) return;
          try {
            await removeMember.mutateAsync({
              applicationId,
              ...memberRef(m)
            });
            createNotification({ type: "success", text: "已移除成员" });
            handlePopUpClose("removeMember");
          } catch (err) {
            const detail = err instanceof Error ? err.message : "Failed to remove member.";
            createNotification({ type: "error", text: detail });
          }
        }}
      />
    </>
  );
};
