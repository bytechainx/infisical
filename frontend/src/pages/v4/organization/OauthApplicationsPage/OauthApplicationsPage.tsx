import { useState } from "react";
import { FilterBar } from "@infisical/cipher/patterns/filter-bar";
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
import {
  DataTable,
  type DataTableColumn,
  type DataTableRowActions
} from "@infisical/cipher/ui/data-table";
import { DropdownMenuItem } from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { NoResultsState } from "@infisical/cipher/ui/no-results";
import { PageHeader } from "@infisical/cipher/ui/page-header";
import { CopyButton } from "@infisical/cipher/ui/sensitive-editor";
import { TooltipProvider } from "@infisical/cipher/ui/tooltip";
import { Navigate, useParams } from "@tanstack/react-router";
import { format } from "date-fns";
import { RefreshCwIcon } from "lucide-react";

import { PageTitle } from "@app/components/PageTitle";
import {
  OrgPermissionActions,
  OrgPermissionSubjects
} from "@app/context/OrgPermissionContext/types";
import { OauthGrantType, type TOauthClient } from "@app/hooks/api/oauthClients/types";

import { useOrgPermission } from "../../access/permissions";
import { failed, saved } from "../../access/toast";
import { AccessRestricted, Muted, labelledPermission, RESTRICTED } from "../../access/ui";
import { useV4Adapter } from "../../data/adapters";
import { useV4Session } from "../../data/session/contract";
import { v4Path } from "../../links";
import { useOrgPageScope } from "../../shell/page-scope";
import { OauthClientSecretDialog, type TOauthClientSecretData } from "./OauthClientSecretDialog";
import { OauthClientSheet } from "./OauthClientSheet";

const flowLabel = (client: TOauthClient) =>
  [
    client.grantTypes.includes(OauthGrantType.AuthorizationCode) && "Authorization code",
    client.grantTypes.includes(OauthGrantType.TokenExchange) && "Token exchange"
  ]
    .filter(Boolean)
    .join(", ");

const OauthClientsList = ({
  orgId,
  onEdit,
  onSecret
}: {
  orgId: string;
  onEdit: (client: TOauthClient) => void;
  onSecret: (data: TOauthClientSecretData) => void;
}) => {
  const sso = useV4Adapter("sso");
  const { permission } = useOrgPermission();
  const { data: oauthClients = [], isPending, error: loadError } = sso.useOauthClients(orgId);
  if (loadError) throw loadError;
  const deleteOauthClient = sso.useDeleteOauthClient();
  const rotateOauthClientSecret = sso.useRotateOauthClientSecret();
  const [search, setSearch] = useState("");
  const [deleting, setDeleting] = useState<TOauthClient>();
  const [rotating, setRotating] = useState<TOauthClient>();
  const [pending, setPending] = useState(false);

  const canEdit = permission.can(OrgPermissionActions.Edit, OrgPermissionSubjects.OauthClients);
  const canDelete = permission.can(OrgPermissionActions.Delete, OrgPermissionSubjects.OauthClients);

  const rows = oauthClients.filter(({ name }) => name.toLowerCase().includes(search.toLowerCase()));

  const onDeleteClient = async () => {
    if (!deleting) return;
    setPending(true);
    try {
      await deleteOauthClient.mutateAsync({ clientDbId: deleting.id });
      saved("Successfully deleted OAuth application");
      setDeleting(undefined);
    } catch (error) {
      failed("Failed to delete OAuth application", error);
    } finally {
      setPending(false);
    }
  };

  const onRotateSecret = async () => {
    if (!rotating) return;
    setPending(true);
    try {
      const { client, clientSecret } = await rotateOauthClientSecret.mutateAsync({
        clientDbId: rotating.id
      });
      setRotating(undefined);
      onSecret({ clientName: client.name, clientId: client.clientId, clientSecret });
      saved("Successfully rotated client secret");
    } catch (error) {
      failed("Failed to rotate client secret", error);
    } finally {
      setPending(false);
    }
  };

  const columns: DataTableColumn<TOauthClient>[] = [
    {
      id: "name",
      header: "名称",
      primary: true,
      grow: true,
      text: (client) => client.name,
      render: (client) => client.name
    },
    {
      id: "clientId",
      header: "客户端 ID",
      mono: true,
      grow: true,
      text: (client) => client.clientId,
      render: (client) => (
        <Inline gap={4} wrap={false}>
          <span>{client.clientId}</span>
          <CopyButton value={client.clientId} label="复制客户端 ID" iconOnly />
        </Inline>
      )
    },
    {
      id: "flow",
      header: "流程",
      render: flowLabel
    },
    {
      id: "pkce",
      header: "PKCE",
      render: (client) => {
        if (!client.grantTypes.includes(OauthGrantType.AuthorizationCode))
          return <Muted>不适用</Muted>;
        return client.requirePkce ? "Required" : "Optional";
      }
    },
    {
      id: "created",
      header: "已创建",
      width: 140,
      render: (client) => format(new Date(client.createdAt), "MMM d, yyyy")
    }
  ];

  const rowActions: DataTableRowActions<TOauthClient> = {
    inline: [
      {
        label: "编辑",
        icon: "pencil",
        disabledReason: () => (canEdit ? undefined : RESTRICTED),
        onSelect: onEdit
      }
    ],
    renderMenu: (client) => (
      <>
        <DropdownMenuItem
          disabledReason={canEdit ? undefined : RESTRICTED}
          onSelect={() => setRotating(client)}
        >
          <Icon icon={RefreshCwIcon} />
          轮换密钥
        </DropdownMenuItem>
        <DropdownMenuItem
          variant="destructive"
          disabledReason={canDelete ? undefined : RESTRICTED}
          onSelect={() => setDeleting(client)}
        >
          <Icon name="trash" />
          删除
        </DropdownMenuItem>
      </>
    )
  };

  return (
    <Stack gap="toolbar">
      <FilterBar
        label="OAuth 应用筛选器"
        editor="batched"
        fields={[]}
        value={[]}
        onChange={() => undefined}
        search={
          <Input
            icon="search"
            aria-label="搜索应用"
            placeholder="搜索应用"
            slashShortcut
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        }
      />
      <DataTable
        label="OAuth 应用"
        rows={rows}
        columns={columns}
        rowActions={rowActions}
        getRowId={(client) => client.id}
        rowLabel={(client) => client.name}
        loading={isPending}
        loadingRows={3}
        empty={
          oauthClients.length ? (
            <NoResultsState onClear={() => setSearch("")} />
          ) : (
            <EmptyState
              size="sm"
              icon="key"
              title="未找到 OAuth 应用"
              description="添加应用，允许外部平台通过 OAuth 2.0 代表用户访问 Infisical。"
            />
          )
        }
      />
      <AlertDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && !pending && setDeleting(undefined)}
      >
        <AlertDialogContent tone="danger" confirmText="删除" pending={pending}>
          <AlertDialogHeader>
            <AlertDialogTitle>{`删除“${deleting?.name ?? ""}”？`}</AlertDialogTitle>
            <AlertDialogDescription>
              使用此应用的外部平台将无法再代表用户访问 Infisical，且现有令牌将被吊销。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={(event) => {
                event.preventDefault();
                onDeleteClient();
              }}
            >
              删除应用
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog
        open={Boolean(rotating)}
        onOpenChange={(open) => !open && !pending && setRotating(undefined)}
      >
        <AlertDialogContent tone="danger" icon="sync" pending={pending}>
          <AlertDialogHeader>
            <AlertDialogTitle>{`确定要为“${rotating?.name ?? ""}”轮换密钥吗？`}</AlertDialogTitle>
            <AlertDialogDescription>
              当前客户端密钥将立即失效。您需要在外部平台中更新为新密钥。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={(event) => {
                event.preventDefault();
                onRotateSecret();
              }}
            >
              轮换密钥
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Stack>
  );
};

const OauthApplicationsPageContent = () => {
  const scope = useOrgPageScope();
  const { orgId } = useParams({ from: "/v4/organizations/$orgId/oauth-applications" });
  const { organization } = useV4Session();
  const { permission, isPending: isPermissionPending } = useOrgPermission();
  const [sheet, setSheet] = useState<{ open: boolean; client?: TOauthClient }>({ open: false });
  const [secret, setSecret] = useState<TOauthClientSecretData>();

  if (organization.isSubOrganization) {
    return <Navigate to={v4Path("/organizations/$orgId/settings")} params={{ orgId }} replace />;
  }

  const canRead = permission.can(OrgPermissionActions.Read, OrgPermissionSubjects.OauthClients);
  const canCreate = permission.can(OrgPermissionActions.Create, OrgPermissionSubjects.OauthClients);

  return (
    <TooltipProvider>
      <Stack gap={24}>
        <PageHeader
          scope={scope}
          title="OAuth 应用"
          description="允许外部平台代表您的成员访问 Infisical。"
          actions={
            <Button
              variant="accent"
              icon="plus"
              disabledReason={canCreate ? undefined : RESTRICTED}
              onClick={() => setSheet({ open: true })}
            >
              添加应用
            </Button>
          }
        />
        {isPermissionPending || canRead ? (
          <OauthClientsList
            orgId={orgId}
            onEdit={(client) => setSheet({ open: true, client })}
            onSecret={setSecret}
          />
        ) : (
          <AccessRestricted missing={[labelledPermission("Read", "OAuth applications")]} />
        )}
      </Stack>
      <OauthClientSheet
        open={sheet.open}
        client={sheet.client}
        onOpenChange={(open) => setSheet((current) => ({ ...current, open }))}
        onCreated={(client, clientSecret) =>
          setSecret({ clientName: client.name, clientId: client.clientId, clientSecret })
        }
      />
      <OauthClientSecretDialog data={secret} onClose={() => setSecret(undefined)} />
    </TooltipProvider>
  );
};

export const OauthApplicationsPage = () => (
  <>
    <PageTitle title="OAuth 应用" />
    <OauthApplicationsPageContent />
  </>
);
