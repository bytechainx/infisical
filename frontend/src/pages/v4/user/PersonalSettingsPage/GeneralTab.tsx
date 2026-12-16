import { useState } from "react";
import { Alert } from "@infisical/cipher/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@infisical/cipher/ui/alert-dialog";
import { Button } from "@infisical/cipher/ui/button";
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
import { DropdownMenuItem } from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Field } from "@infisical/cipher/ui/field";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";
import { Pagination } from "@infisical/cipher/ui/pagination";
import { SettingsCard, useAutosave } from "@infisical/cipher/ui/settings-card";
import { toast } from "@infisical/cipher/ui/sonner";
import { Tooltip } from "@infisical/cipher/ui/tooltip";
import { useNavigate, useRouteContext } from "@tanstack/react-router";
import { LogOut } from "lucide-react";
import { z } from "zod";

import type { TokenVersion } from "@app/hooks/api/users/types";
import { timeAgo } from "@app/lib/fn/date";
import { formatSessionUserAgent } from "@app/lib/fn/string";

import { failed } from "../../access/toast";
import { copyText } from "../../clipboard";
import { usePageSize } from "../../components/use-page-size";
import { usePersonalSettings } from "../../data/personal/contract";
import { orgHref, v4Path } from "../../links";
import { resolveV4Href } from "../../resolveV4Href";
import { useSwitchToClassic } from "../../shell/switch-to-classic";

const SESSION_PAGE_SIZES = [10, 20, 50];

const nameSchema = z.string().trim().min(1, "输入您的姓名。");

const fullDate = (date: Date) =>
  date.toLocaleString(undefined, {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });

const useSignedOutHref = () => {
  const { v4Mode } = useRouteContext({ from: "/v4/personal-settings" });
  return v4Mode === "demo" ? orgHref("demo", "/projects") : resolveV4Href(v4Path("/login"), v4Mode);
};

const Profile = () => {
  const personal = usePersonalSettings();
  const { data: user } = personal.useUser();
  const rename = personal.useRenameUser();
  const savedName = [user?.firstName, user?.lastName].filter(Boolean).join(" ");
  const [error, setError] = useState<string>();
  const { value, edit, save, reset, status, pending } = useAutosave({
    value: savedName,
    errorMessage: "无法更新您的名称。请重试。",
    onSave: async (newName) => {
      await rename.mutateAsync({ newName });
      toast.success("名称已更新");
    }
  });

  const commit = () => {
    const parsed = nameSchema.safeParse(value);
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }
    if (parsed.data === savedName) {
      reset();
      return;
    }
    save(parsed.data);
  };

  return (
    <SettingsCard title="配置" loading={!user} saveStatus={status}>
      <Field label="名称" error={error}>
        <Input
          value={value}
          invalid={Boolean(error)}
          disabled={pending}
          autoComplete="name"
          onChange={(event) => {
            edit(event.target.value);
            setError(undefined);
          }}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              commit();
            }
            if (event.key === "Escape") {
              reset();
              setError(undefined);
            }
          }}
        />
      </Field>
    </SettingsCard>
  );
};

const sessionCreated = (session: TokenVersion) => (
  <Tooltip content={fullDate(new Date(session.createdAt))}>
    <span className="cursor-help">已创建 {timeAgo(new Date(session.createdAt), new Date())}</span>
  </Tooltip>
);

const Sessions = () => {
  const navigate = useNavigate();
  const personal = usePersonalSettings();
  const signedOutHref = useSignedOutHref();
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = usePageSize("userSessionsTable", 10);
  const { data, isPending, error, refetch } = personal.useSessions({
    offset: (page - 1) * perPage,
    limit: perPage
  });
  const sessions = data?.sessions ?? [];
  const total = data?.totalCount ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / perPage));
  if (page > pageCount && !isPending) setPage(pageCount);
  const revokeSession = personal.useRevokeSession();
  const revokeAll = personal.useRevokeAllSessions();
  const [revoking, setRevoking] = useState<TokenVersion | null>(null);
  const [revokingAll, setRevokingAll] = useState(false);
  const [pending, setPending] = useState(false);

  const columns: DataTableColumn<TokenVersion>[] = [
    {
      id: "ip",
      header: "IP 地址",
      primary: true,
      grow: true,
      text: (row) => row.ip || "Unknown IP"
    },
    {
      id: "device",
      header: "设备",
      width: 220,
      render: (row) => formatSessionUserAgent(row.userAgent).os || "Unknown operating system",
      secondary: (row) => formatSessionUserAgent(row.userAgent).browser || "Unknown browser"
    },
    {
      id: "lastUsed",
      header: "上次访问",
      width: 200,
      render: (row) => (
        <Tooltip content={fullDate(new Date(row.lastUsed))}>
          <time dateTime={new Date(row.lastUsed).toISOString()} className="w-fit cursor-help">
            {timeAgo(new Date(row.lastUsed), new Date())}
          </time>
        </Tooltip>
      ),
      secondary: sessionCreated
    }
  ];

  const signOutSession = async () => {
    if (!revoking) return;
    setPending(true);
    try {
      await revokeSession.mutateAsync(revoking.id);
      toast.success("会话已注销");
      setRevoking(null);
    } catch (cause) {
      failed("Failed to sign out session", cause);
    } finally {
      setPending(false);
    }
  };

  const signOutEverywhere = async () => {
    setPending(true);
    try {
      await revokeAll.mutateAsync();
      setRevokingAll(false);
      personal.endSession();
      navigate({ href: signedOutHref });
    } catch (cause) {
      failed("Failed to sign out everywhere", cause);
    } finally {
      setPending(false);
    }
  };

  const revokingBrowser = revoking ? formatSessionUserAgent(revoking.userAgent).browser : "";

  let body = (
    <DataTable
      label="会话"
      rows={sessions}
      columns={columns}
      loading={isPending}
      loadingRows={3}
      getRowId={(row) => row.id}
      rowLabel={(row) => row.ip || row.id}
      rowActions={{
        inline: [{ label: "退出登录", icon: LogOut, onSelect: (row) => setRevoking(row) }],
        renderMenu: (row) => (
          <DropdownMenuItem
            onSelect={async () => {
              if (await copyText(row.id)) toast.success("已复制会话 ID");
            }}
          >
            <Icon name="copy" />
            复制会话 ID
          </DropdownMenuItem>
        )
      }}
      pagination={
        total > 0 ? (
          <Pagination
            variant="compact"
            page={page}
            pageCount={pageCount}
            total={total}
            pageSize={perPage}
            pageSizeOptions={SESSION_PAGE_SIZES}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPerPage(size);
              setPage(1);
            }}
          />
        ) : undefined
      }
    />
  );
  if (error)
    body = (
      <Alert
        tone="bad"
        title="无法加载会话"
        actions={
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            重试
          </Button>
        }
      >
        请检查您的连接并重试。
      </Alert>
    );
  else if (!isPending && total === 0)
    body = <EmptyState size="sm" media="bare" icon="monitor" title="暂无活动会话" />;

  return (
    <>
      <SettingsCard
        flush
        title="会话"
        description="有权访问您账户的浏览器和 CLI 会话。"
        action={
          <Button variant="outline" size="xs" onClick={() => setRevokingAll(true)}>
            在所有设备上退出登录
          </Button>
        }
      >
        {body}
      </SettingsCard>
      <AlertDialog open={Boolean(revoking)} onOpenChange={(open) => !open && setRevoking(null)}>
        <AlertDialogContent pending={pending}>
          <AlertDialogHeader>
            <AlertDialogTitle>确定要退出当前会话吗？</AlertDialogTitle>
            <AlertDialogDescription>
              该 {revokingBrowser || "未知浏览器"} 会话来自{" "}
              {revoking?.ip || "未知 IP"} 将失去对您账户的访问权限。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault();
                signOutSession();
              }}
            >
              退出登录
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={revokingAll} onOpenChange={setRevokingAll}>
        <AlertDialogContent pending={pending}>
          <AlertDialogHeader>
            <AlertDialogTitle>确定要在所有设备退出登录吗？</AlertDialogTitle>
            <AlertDialogDescription>
              这将使您的账户从所有浏览器和 CLI（包括当前会话）中退出登录。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault();
                signOutEverywhere();
              }}
            >
              在所有设备上退出登录
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

const OrgList = ({ orgs }: { orgs: { id: string; name: string }[] }) => (
  <ul className="list-disc pl-5">
    {orgs.map((org) => (
      <li key={org.id} className="font-medium text-foreground">
        {org.name}
      </li>
    ))}
  </ul>
);

const DeleteAccount = () => {
  const navigate = useNavigate();
  const personal = usePersonalSettings();
  const signedOutHref = useSignedOutHref();
  const deleteMe = personal.useDeleteMe();
  const eligibility = personal.useDeletionEligibility();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);

  const lastMemberOrgs = eligibility.data?.lastMemberOrganizations ?? [];
  const lastAdminOrgs = eligibility.data?.lastAdminOrganizations ?? [];
  const deletesOrgs = lastMemberOrgs.length > 0;
  const isBlocked = eligibility.data ? !eligibility.data.canDelete : false;

  const openDialog = async () => {
    const { isSuccess } = await eligibility.refetch();
    if (isSuccess) {
      setOpen(true);
      return;
    }
    toast.error("无法检查您的账户是否可删除。请重试。");
  };

  const deleteAccount = async () => {
    setPending(true);
    try {
      await deleteMe.mutateAsync({
        lastMemberOrganizationIds: lastMemberOrgs.map((org) => org.id)
      });
      toast.success("账户已删除");
      setOpen(false);
      navigate({ href: signedOutHref });
    } catch (cause) {
      failed("Failed to delete account", cause);
      await eligibility.refetch();
    } finally {
      setPending(false);
    }
  };

  return (
    <>
      <SettingsCard
        tone="danger"
        title="删除账户"
        description="永久删除您的账户并吊销其对 Infisical 的访问权限。您作为最后一名成员所在的组织也将随之删除。"
        hint="This cannot be undone."
        actions={
          <Button
            variant="destructive"
            size="sm"
            icon="trash"
            loading={eligibility.isFetching && !open}
            onClick={openDialog}
          >
            删除账户
          </Button>
        }
      />
      <AlertDialog open={open && isBlocked} onOpenChange={setOpen}>
        <AlertDialogContent icon="alert">
          <AlertDialogHeader>
            <AlertDialogTitle>您暂时无法删除账户</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="flex flex-col gap-2">
                {eligibility.data?.isOnlyServerAdmin && (
                  <p>
                    您是此实例上的唯一服务器管理员。请先将另一名用户提升为服务器管理员。
                  </p>
                )}
                {lastAdminOrgs.length > 0 && (
                  <>
                    <p>
                      您是这些组织的唯一管理员。请先在每个组织中将另一名成员提升为管理员，以确保组织保留可管理人员。
                    </p>
                    <OrgList orgs={lastAdminOrgs} />
                  </>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>关闭</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog
        key={lastMemberOrgs
          .map((org) => org.id)
          .sort()
          .join(",")}
        open={open && !isBlocked}
        onOpenChange={setOpen}
      >
        <AlertDialogContent
          tone="danger"
          confirmText="删除"
          pending={pending || eligibility.isFetching}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>删除您的账户？</AlertDialogTitle>
            {deletesOrgs ? (
              <AlertDialogDescription asChild>
                <div className="flex flex-col gap-2">
                  <p>
                    您是这些组织的最后一名成员，因此删除账户也会永久删除这些组织及其所有数据。其名下所有订阅将立即取消，任何剩余预付额度均将作废且不予退款。
                  </p>
                  <OrgList orgs={lastMemberOrgs} />
                  <p>此操作不可撤销。</p>
                </div>
              </AlertDialogDescription>
            ) : (
              <AlertDialogDescription>
                您的账户将永久失去对 Infisical 的访问权限。此操作无法撤销。
              </AlertDialogDescription>
            )}
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={(event) => {
                event.preventDefault();
                deleteAccount();
              }}
            >
              {deletesOrgs ? "删除账户和组织" : "删除账户"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

const ClassicUi = () => {
  const switchToClassic = useSwitchToClassic();
  return (
    <SettingsCard
      title="经典界面"
      description="仅应用于当前浏览器。您可以随时从“个人设置”中切换回来。"
      action={
        <Button
          variant="outline"
          size="xs"
          onClick={() => switchToClassic("/personal-settings", "settings-card")}
        >
          切换到经典 UI
        </Button>
      }
    />
  );
};

export const GeneralTab = () => {
  const { v4Mode } = useRouteContext({ from: "/v4/personal-settings" });
  return (
    <Stack gap={24}>
      <Profile />
      <Sessions />
      {v4Mode === "live" && <ClassicUi />}
      <DeleteAccount />
    </Stack>
  );
};
