import { useEffect, useId, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@infisical/cipher/ui/alert";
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
import { Combobox } from "@infisical/cipher/ui/combobox";
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@infisical/cipher/ui/dialog";
import { DropdownMenuItem } from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Field } from "@infisical/cipher/ui/field";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { NoResultsState } from "@infisical/cipher/ui/no-results";
import { PageHeader } from "@infisical/cipher/ui/page-header";
import { SettingsCard } from "@infisical/cipher/ui/settings-card";
import { Tooltip, TooltipProvider } from "@infisical/cipher/ui/tooltip";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams, useSearch } from "@tanstack/react-router";
import { z } from "zod";

import { PageTitle } from "@app/components/PageTitle";
import {
  OrgPermissionActions,
  OrgPermissionSubjects
} from "@app/context/OrgPermissionContext/types";
import { isCustomOrgRole, OrgMembershipRole } from "@app/helpers/roles";
import type { IncidentContact } from "@app/hooks/api/incidentContacts/types";
import type { Organization } from "@app/hooks/api/organization/types";
import type { TOrgRole } from "@app/hooks/api/roles/types";
import { GenericResourceNameSchema, slugSchema } from "@app/lib/schemas";

import { useOrgPermission } from "../../access/permissions";
import { failed, saved as savedToast } from "../../access/toast";
import { AccessRestricted, ListToolbar, orgPermission, RESTRICTED } from "../../access/ui";
import { copyText } from "../../clipboard";
import { useV4Adapter } from "../../data/adapters";
import { useV4Session } from "../../data/session/contract";
import { orgHref } from "../../links";
import { useOrgPageScope } from "../../shell/page-scope";
import { OrgAiModel } from "./ai-model";
import { EncryptionTab } from "./encryption";
import { McpCard } from "./mcp";
import { ProductSettingsTab } from "./product-settings-tab";
import { SecurityTab } from "./security";
import { SubOrgsTab } from "./sub-orgs";

const noop = () => {};

const GENERAL_TAB = "tab-org-general";

const orgDetailsSchema = z.object({
  name: GenericResourceNameSchema,
  slug: z
    .string()
    .regex(/^[a-zA-Z0-9-]+$/, "Slug 只能包含字母、数字或连字符")
});

const subOrgDetailsSchema = z.object({ name: GenericResourceNameSchema, slug: slugSchema() });

type Details = { name: string; slug: string; role: string };

const OrganizationDetails = ({
  organization,
  roles,
  isSubOrganization,
  canEdit
}: {
  organization: Organization;
  roles?: Pick<TOrgRole, "id" | "name" | "slug">[];
  isSubOrganization: boolean;
  canEdit: boolean;
}) => {
  const queryClient = useQueryClient();
  const updateOrganization = useV4Adapter("org").useUpdateOrganization();
  const updateSubOrganization = useV4Adapter("orgSettings").useUpdateSubOrganization();
  const [saved, setSaved] = useState<Details>({
    name: organization.name,
    slug: organization.slug,
    role: isCustomOrgRole(organization.defaultMembershipRole)
      ? (roles?.find((role) => role.id === organization.defaultMembershipRole)?.slug ?? "")
      : organization.defaultMembershipRole
  });
  const [draft, setDraft] = useState(saved);
  const [copied, setCopied] = useState(false);
  const dirty = draft.name !== saved.name || draft.slug !== saved.slug || draft.role !== saved.role;
  const issues = (isSubOrganization ? subOrgDetailsSchema : orgDetailsSchema)
    .safeParse(draft)
    .error?.flatten().fieldErrors;
  return (
    <SettingsCard
      title="组织详情"
      hint={`Changes apply to everyone in ${saved.name}.`}
      dirty={dirty}
      locked={canEdit ? undefined : RESTRICTED}
      onDiscard={() => setDraft(saved)}
      onSave={async () => {
        if (issues) {
          failed("Fix the highlighted fields, then save again.");
          return;
        }
        try {
          if (isSubOrganization) {
            await updateSubOrganization.mutateAsync({
              subOrgId: organization.id,
              name: draft.name,
              slug: draft.slug
            });
            queryClient.invalidateQueries();
          } else {
            await updateOrganization.mutateAsync({
              orgId: organization.id,
              name: draft.name,
              slug: draft.slug,
              defaultMembershipRoleSlug: draft.role || undefined
            });
          }
        } catch (error) {
          failed("Failed to save organization details", error);
          return;
        }
        setSaved(draft);
        savedToast("Organization details saved");
      }}
    >
      <Stack gap={16}>
        <Field label="组织名称" error={issues?.name?.[0]}>
          <Input
            value={draft.name}
            invalid={Boolean(issues?.name)}
            disabledReason={canEdit ? undefined : RESTRICTED}
            autoComplete="off"
            onChange={(event) => setDraft({ ...draft, name: event.target.value })}
          />
        </Field>
        <Field label="组织 ID">
          <Input
            mono
            readOnly
            value={organization.id}
            trailing={
              <Tooltip content={copied ? "已复制" : "复制组织 ID"} side="top">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  icon={copied ? "check" : "copy"}
                  iconOnly
                  onClick={async () => {
                    if (!(await copyText(organization.id))) return;
                    setCopied(true);
                    window.setTimeout(() => setCopied(false), 1200);
                  }}
                >
                  复制组织 ID
                </Button>
              </Tooltip>
            }
          />
        </Field>
        <Field label="组织标识" error={issues?.slug?.[0]}>
          <Input
            mono
            value={draft.slug}
            invalid={Boolean(issues?.slug)}
            disabledReason={canEdit ? undefined : RESTRICTED}
            onChange={(event) => setDraft({ ...draft, slug: event.target.value })}
          />
        </Field>
        {roles && !isSubOrganization && (
          <Field
            label="默认组织成员角色"
            description="除非邀请中另行指定，否则新成员将获得此角色。"
          >
            <Combobox
              label="默认组织成员角色"
              placeholder="选择角色"
              options={roles.map((role) => ({ value: role.slug, label: role.name }))}
              value={draft.role}
              disabledReason={canEdit ? undefined : "Your role doesn't allow editing settings"}
              onChange={(role: string) => setDraft({ ...draft, role })}
            />
          </Field>
        )}
      </Stack>
    </SettingsCard>
  );
};

const AddContactDialog = ({
  orgId,
  open,
  onOpenChange
}: {
  orgId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const addContact = useV4Adapter("org").useAddIncidentContact();
  const formId = useId();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) {
          setEmail("");
          setError(undefined);
        }
      }}
    >
      <DialogContent pending={pending}>
        <DialogHeader>
          <DialogTitle>添加事件联系人</DialogTitle>
        </DialogHeader>
        <form
          id={formId}
          noValidate
          onSubmit={async (event) => {
            event.preventDefault();
            if (!z.string().email().safeParse(email.trim()).success) {
              setError("Enter a valid email address.");
              return;
            }
            setPending(true);
            try {
              await addContact.mutateAsync({ orgId, email: email.trim() });
              setEmail("");
              setError(undefined);
              onOpenChange(false);
            } catch {
              setError("The contact was not added. Try again.");
            } finally {
              setPending(false);
            }
          }}
        >
          <Field label="邮箱" error={error}>
            <Input
              type="email"
              autoComplete="off"
              placeholder="security@example.com"
              value={email}
              invalid={Boolean(error)}
              onChange={(event) => setEmail(event.target.value)}
            />
          </Field>
        </form>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">取消</Button>
          </DialogClose>
          <Button type="submit" form={formId} loading={pending}>
            添加联系人
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

const IncidentContactsTable = ({
  orgId,
  search,
  canDelete,
  onRemove
}: {
  orgId: string;
  search: string;
  canDelete: boolean;
  onRemove: (contact: IncidentContact) => void;
}) => {
  const { data: contacts = [], isPending } = useV4Adapter("org").useIncidentContacts(orgId);
  const needle = search.trim().toLowerCase();
  const rows = contacts.filter((entry) => entry.email.toLowerCase().includes(needle));
  const columns: DataTableColumn<IncidentContact>[] = [
    {
      id: "email",
      header: "邮箱",
      primary: true,
      grow: true,
      text: (row) => row.email,
      render: (row) => row.email
    },
    {
      id: "added",
      header: "已添加",
      width: 120,
      render: (row) => new Date(row.createdAt).toISOString().slice(0, 10)
    }
  ];
  if (!isPending && !rows.length)
    return contacts.length ? (
      <NoResultsState />
    ) : (
      <EmptyState size="sm" icon="search" title="无事件联系人" />
    );
  return (
    <DataTable
      label="事件联系人"
      rows={rows}
      columns={columns}
      loading={isPending}
      getRowId={(row) => row.id}
      rowLabel={(row) => row.email}
      rowActions={{
        renderMenu: (row) => (
          <DropdownMenuItem
            variant="destructive"
            disabledReason={canDelete ? undefined : RESTRICTED}
            onSelect={() => onRemove(row)}
          >
            <Icon name="trash" />
            移除联系人
          </DropdownMenuItem>
        )
      }}
    />
  );
};

const IncidentContacts = ({ orgId }: { orgId: string }) => {
  const deleteContact = useV4Adapter("org").useDeleteIncidentContact();
  const { permission } = useOrgPermission();
  const canRead = permission.can(OrgPermissionActions.Read, OrgPermissionSubjects.IncidentAccount);
  const canCreate = permission.can(
    OrgPermissionActions.Create,
    OrgPermissionSubjects.IncidentAccount
  );
  const canDelete = permission.can(
    OrgPermissionActions.Delete,
    OrgPermissionSubjects.IncidentAccount
  );
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<IncidentContact | null>(null);
  return (
    <>
      <SettingsCard
        flush
        title="事件联系人"
        description="当严重事件影响您的组织时发送邮件通知。"
        action={
          <Inline gap={8} wrap={false}>
            <ListToolbar
              search={search}
              onSearch={setSearch}
              placeholder="按邮箱搜索事件联系人"
            />
            <Button
              variant="accent"
              icon="plus"
              disabledReason={canCreate ? undefined : RESTRICTED}
              onClick={() => setAdding(true)}
            >
              添加联系人
            </Button>
          </Inline>
        }
      >
        {canRead ? (
          <IncidentContactsTable
            orgId={orgId}
            search={search}
            canDelete={canDelete}
            onRemove={setRemoving}
          />
        ) : (
          <AccessRestricted
            missing={[
              orgPermission(OrgPermissionActions.Read, OrgPermissionSubjects.IncidentAccount)
            ]}
          />
        )}
      </SettingsCard>
      <AddContactDialog orgId={orgId} open={adding} onOpenChange={setAdding} />
      <AlertDialog open={Boolean(removing)} onOpenChange={(open) => !open && setRemoving(null)}>
        <AlertDialogContent tone="danger">
          <AlertDialogHeader>
            <AlertDialogTitle>移除 {removing?.email}?</AlertDialogTitle>
            <AlertDialogDescription>
              此地址将停止接收您组织的事件通知。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (removing)
                  deleteContact
                    .mutateAsync({ orgId, incidentContactId: removing.id })
                    .catch((error) => failed("Failed to remove incident contact", error));
                setRemoving(null);
              }}
            >
              移除联系人
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

const DeleteOrganization = ({
  orgId,
  orgName,
  isSubOrganization
}: {
  orgId: string;
  orgName: string;
  isSubOrganization: boolean;
}) => {
  const billing = useV4Adapter("billing");
  const deleteOrganization = useV4Adapter("org").useDeleteOrganization();
  const [open, setOpen] = useState(false);
  const overview = billing.useOverview(orgId, { enabled: !isSubOrganization });
  const isCloud = billing.useIsCloud();
  const cancelsSubscription = !isSubOrganization && (overview.data?.isCloud ?? isCloud);
  return (
    <>
      <SettingsCard
        tone="danger"
        title="删除组织"
        actions={
          <Button variant="destructive" size="sm" icon="trash" onClick={() => setOpen(true)}>
            删除组织
          </Button>
        }
      />
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent
          tone="danger"
          confirmText="删除"
          pending={deleteOrganization.isPending}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>删除 {orgName}?</AlertDialogTitle>
            <AlertDialogDescription>
              其所有数据将被删除且无法恢复。
              {cancelsSubscription &&
                "其订阅将立即取消，且任何剩余的预付额度将被作废，不予退款。"}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={async (event) => {
                event.preventDefault();
                try {
                  await deleteOrganization.mutateAsync({ organizationId: orgId });
                } catch (error) {
                  failed("Failed to delete organization", error);
                  return;
                }
                setOpen(false);
                savedToast("Organization deleted");
              }}
            >
              删除组织
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

const GeneralTab = () => {
  const scope = useOrgPageScope();
  const { organization: current } = useV4Session();
  const org = useV4Adapter("org");
  const { data: organization } = org.useOrganization(current.id);
  const { permission, isPending: isPermissionPending, hasOrgRole } = useOrgPermission();
  const needsRoles =
    !current.isSubOrganization &&
    permission.can(OrgPermissionActions.Read, OrgPermissionSubjects.Role);
  const canEdit = permission.can(OrgPermissionActions.Edit, OrgPermissionSubjects.Settings);
  const { data: roles } = org.useRoles(current.id, needsRoles);
  return (
    <Stack gap={24}>
      <PageHeader
        scope={scope}
        title="常规"
        description={
          current.isSubOrganization
            ? "管理此子组织的名称、Slug 和默认角色。"
            : "管理此组织的名称、Slug、默认角色、事件联系人及 MCP 访问权限。"
        }
      />
      <Alert tone="info">
        <AlertTitle>部分设置已移动</AlertTitle>
        <AlertDescription>
          审计日志流现已移至“审计日志”，工作流集成、OAuth 应用和外部迁移已移至“集成”。
        </AlertDescription>
      </Alert>
      {organization && !isPermissionPending && (roles || !needsRoles) ? (
        <OrganizationDetails
          key={organization.id}
          organization={organization}
          roles={needsRoles ? roles : undefined}
          isSubOrganization={current.isSubOrganization}
          canEdit={canEdit}
        />
      ) : (
        <SettingsCard title="组织详情" loading onSave={noop} />
      )}
      {!current.isSubOrganization && <IncidentContacts orgId={current.id} />}
      {!current.isSubOrganization && organization && (
        <McpCard organization={organization} canEdit={canEdit} />
      )}
      <OrgAiModel />
      {hasOrgRole(OrgMembershipRole.Admin) && (
        <DeleteOrganization
          orgId={current.id}
          orgName={current.name}
          isSubOrganization={current.isSubOrganization}
        />
      )}
    </Stack>
  );
};

const SubOrgsUpgrade = () => {
  const { orgId } = useParams({ from: "/v4/organizations/$orgId/settings" });
  return (
    <Stack gap={24}>
      <PageHeader title="子组织" />
      <EmptyState
        icon="lock"
        title="升级您的套餐以使用子组织"
        actions={
          <Button variant="outline" asChild>
            <a href={orgHref(orgId, "/billing")}>查看方案</a>
          </Button>
        }
      />
    </Stack>
  );
};

const MOVED_SETTINGS_TABS: Record<string, string> = {
  "workflow-integrations": "/integrations?selectedTab=workflow-integrations",
  "tag-audit-log-streams": "/audit-logs?selectedTab=streams",
  "oauth-applications": "/oauth-applications",
  "tab-external-migrations": "/integrations?selectedTab=external-migrations",
  "sso-settings": "/sso?selectedTab=sso",
  "provisioning-settings": "/sso?selectedTab=provisioning",
  "project-templates": "/projects/secret-management/product-settings"
};

export const SettingsPage = () => {
  const { selectedTab } = useSearch({ from: "/v4/organizations/$orgId/settings" });
  const moved = MOVED_SETTINGS_TABS[selectedTab];
  const { orgId } = useParams({ from: "/v4/organizations/$orgId/settings" });
  const navigate = useNavigate();
  useEffect(() => {
    if (moved) navigate({ href: orgHref(orgId, moved), replace: true });
  }, [moved, orgId]);
  const { organization } = useV4Session();
  const { data: entitlements } = useV4Adapter("orgSettings").useEntitlements(orgId);
  const isSubOrg = organization.isSubOrganization;
  const tabs = [
    { key: GENERAL_TAB, name: "General", component: GeneralTab },
    { key: "tab-org-security", name: "Security", component: SecurityTab, hidden: isSubOrg },
    { key: "tab-org-encryption", name: "Encryption", component: EncryptionTab },
    { key: "product-settings", name: "Products", component: ProductSettingsTab },
    {
      key: "tab-sub-organizations",
      name: "Sub-organizations",
      component: entitlements && !entitlements.subOrganization ? SubOrgsUpgrade : SubOrgsTab,
      hidden: isSubOrg
    }
  ].filter((tab) => !tab.hidden);
  if (moved) return null;
  const active = tabs.find((tab) => tab.key === selectedTab) ?? tabs[0];
  const Active = active.component;
  return (
    <TooltipProvider>
      <PageTitle
        title={`${active.name} - ${isSubOrg ? "Sub-organization" : "Organization"} 设置`}
      />
      <Active />
    </TooltipProvider>
  );
};
