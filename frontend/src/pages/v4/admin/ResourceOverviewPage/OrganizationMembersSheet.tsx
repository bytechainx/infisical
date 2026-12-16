import { useMemo, useState } from "react";
import { Badge } from "@infisical/cipher/ui/badge";
import {
  DataTable,
  type DataTableColumn,
  type DataTableRowActions
} from "@infisical/cipher/ui/data-table";
import { DropdownMenuItem, DropdownMenuSeparator } from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { NoResultsState } from "@infisical/cipher/ui/no-results";
import { Pagination } from "@infisical/cipher/ui/pagination";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetHeader,
  SheetTitle
} from "@infisical/cipher/ui/sheet";
import { MailIcon, UserMinusIcon } from "lucide-react";

import { OrgMembershipRole } from "@app/helpers/roles";
import type { OrganizationWithProjects } from "@app/hooks/api/admin/types";
import { OrgMembershipStatus } from "@app/hooks/api/organization/types";

import { saved } from "../../access/toast";
import { useV4Adapter } from "../../data/adapters";
import { ConfirmDialog, fullName, Muted } from "./shared";

type Member = OrganizationWithProjects["members"][number];

const PAGE_SIZE = 15;

const roleLabel = (role: string) =>
  role.replace("-", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

const emailOf = (member: Member) => member.user.username || member.user.email || "";

const canResend = (member: Member) =>
  member.role === OrgMembershipRole.Admin && member.status !== OrgMembershipStatus.Accepted;

export const OrganizationMembersSheet = ({
  organization,
  onOpenChange
}: {
  organization?: OrganizationWithProjects;
  onOpenChange: (open: boolean) => void;
}) => {
  const admin = useV4Adapter("admin");
  const resendInvite = admin.useResendOrgInvite();
  const deleteMembership = admin.useDeleteOrganizationMembership();
  const deleteUser = admin.useDeleteUser();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<{ columnId: string; direction: "asc" | "desc" }>({
    columnId: "name",
    direction: "asc"
  });
  const [removing, setRemoving] = useState<Member>();
  const [deleting, setDeleting] = useState<Member>();
  const members = organization?.members ?? [];

  const filtered = useMemo(() => {
    const needle = search.toLowerCase();
    const value = (member: Member) =>
      sort.columnId === "email"
        ? member.user.email || member.user.username
        : (member.user.firstName ?? member.user.lastName);
    return members
      .filter(({ user }) =>
        [user.firstName, user.lastName, user.username, user.email].some((field) =>
          field?.toLowerCase().includes(needle)
        )
      )
      .sort((a, b) => {
        const [first, second] = [value(a), value(b)];
        if (!first) return 1;
        if (!second) return -1;
        const order = first.toLowerCase().localeCompare(second.toLowerCase());
        return sort.direction === "asc" ? order : -order;
      });
  }, [members, search, sort]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);

  const resend = async (member: Member) => {
    if (!organization) return;
    try {
      await resendInvite.mutateAsync({
        membershipId: member.membershipId,
        organizationId: organization.id
      });
      saved("Successfully resent org invitation");
    } catch {
      // Reported by the mutation cache.
    }
  };

  const columns: DataTableColumn<Member>[] = [
    {
      id: "name",
      header: "名称",
      primary: true,
      sortable: true,
      grow: true,
      text: (member) => fullName(member.user) ?? "",
      render: (member) => fullName(member.user) ?? <Muted>未设置</Muted>
    },
    {
      id: "email",
      header: "邮箱",
      sortable: true,
      grow: true,
      render: emailOf
    },
    {
      id: "role",
      header: "角色",
      width: 200,
      render: (member) => (
        <Inline gap={8} align="center" wrap={false}>
          {member.roleId ? (
            <Badge reason="This member has a custom role assigned." tone="soft">
              {roleLabel(member.role)}
              <Icon name="info" />
            </Badge>
          ) : (
            <Badge tone="soft">{roleLabel(member.role)}</Badge>
          )}
          {member.status !== OrgMembershipStatus.Accepted && <Badge tone="warn">已邀请</Badge>}
        </Inline>
      )
    }
  ];

  const rowActions: DataTableRowActions<Member> = {
    menuLabel: "Member options",
    renderMenu: (member) => (
      <>
        <DropdownMenuItem
          disabledReason={
            (!canResend(member) && "Only pending admin invites can be resent") ||
            (resendInvite.isPending && "Wait for the invite to send") ||
            undefined
          }
          onSelect={() => resend(member)}
        >
          <Icon icon={MailIcon} />
          重新发送邀请
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => setRemoving(member)}>
          <Icon icon={UserMinusIcon} />
          从组织中移除
        </DropdownMenuItem>
        <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(member)}>
          <Icon name="trash" />
          删除用户
        </DropdownMenuItem>
      </>
    )
  };

  return (
    <Sheet
      open={Boolean(organization)}
      onOpenChange={(open) => {
        if (!open) {
          setSearch("");
          setPage(1);
        }
        onOpenChange(open);
      }}
    >
      <SheetContent size="lg" onOpenAutoFocus={(event) => event.preventDefault()}>
        <SheetHeader>
          <SheetTitle>{organization ? `${organization.name} 名成员` : "成员"}</SheetTitle>
        </SheetHeader>
        <SheetBody>
          <Stack gap={16}>
            <Input
              icon="search"
              aria-label="搜索成员"
              placeholder="搜索成员..."
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
            <DataTable
              ghost={false}
              label={`${organization?.name ?? "organization"} 的成员`}
              rows={filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)}
              columns={columns}
              getRowId={(member) => member.membershipId}
              rowLabel={emailOf}
              rowActions={rowActions}
              sort={sort}
              onSortChange={setSort}
              empty={
                members.length ? (
                  <NoResultsState
                    onClear={() => {
                      setSearch("");
                      setPage(1);
                    }}
                  />
                ) : (
                  <EmptyState size="sm" icon="user" title="未找到组织用户" />
                )
              }
              pagination={
                filtered.length > 0 ? (
                  <Pagination
                    label="成员分页"
                    variant="compact"
                    page={current}
                    onPageChange={setPage}
                    total={filtered.length}
                    pageSize={PAGE_SIZE}
                  />
                ) : undefined
              }
            />
          </Stack>
        </SheetBody>
      </SheetContent>
      <ConfirmDialog
        open={Boolean(removing)}
        onOpenChange={(open) => !open && setRemoving(undefined)}
        title={`从 ${organization?.name ?? ""} 中移除 ${removing ? emailOf(removing) : ""}？`}
        description="该用户将失去对此组织的访问权限。您可以稍后重新添加该用户。"
        confirmText="移除"
        actionLabel="移除"
        onConfirm={async () => {
          if (!organization || !removing) return;
          await deleteMembership.mutateAsync({
            organizationId: organization.id,
            membershipId: removing.membershipId
          });
          saved("Successfully removed user from organization");
        }}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(undefined)}
        title={`删除用户 ${deleting ? emailOf(deleting) : ""}？`}
        confirmText="删除"
        onConfirm={async () => {
          if (!deleting) return;
          await deleteUser.mutateAsync(deleting.user.id);
          saved("Successfully deleted user");
        }}
      />
    </Sheet>
  );
};
