import { useMemo, useState } from "react";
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
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@infisical/cipher/ui/dialog";
import { DropdownMenuItem, DropdownMenuSeparator } from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Field } from "@infisical/cipher/ui/field";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { Inline, InlineItem, Stack } from "@infisical/cipher/ui/layout";
import { NoResultsState } from "@infisical/cipher/ui/no-results";
import { Pagination } from "@infisical/cipher/ui/pagination";
import { RowLink } from "@infisical/cipher/ui/row-link";
import { Select } from "@infisical/cipher/ui/select";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle
} from "@infisical/cipher/ui/sheet";

import { MachineIdentityTemplatesUpgradeIntent } from "@app/components/license/UpgradeGate/capability-upgrade-intents";
import { INFISICAL_SCHEDULE_DEMO_LINK } from "@app/const/links";
import {
  OrgPermissionMachineIdentityAuthTemplateActions,
  OrgPermissionSubjects
} from "@app/context/OrgPermissionContext/types";
import { IdentityKubernetesAuthTokenReviewMode } from "@app/hooks/api/identities/types";
import {
  type IdentityAuthTemplate,
  type MachineAuthTemplateUsage,
  MachineIdentityAuthMethod
} from "@app/hooks/api/identityAuthTemplates/types";

import { usePageSize } from "../../components/use-page-size";
import { useV4Adapter } from "../../data/adapters";
import { useBillingSubscription } from "../../license/product-icon";
import { accessLinks } from "../links";
import { useGo } from "../navigation";
import { useOrgId, useOrgPermission } from "../permissions";
import { usePlanGate } from "../plan-gate";
import { failed, saved } from "../toast";
import { RESTRICTED, type Sort } from "../ui";
import { Section } from "./detail-parts";
import { useDebounced } from "./use-debounced";

const METHODS = [
  { value: MachineIdentityAuthMethod.LDAP, label: "LDAP 认证" },
  { value: MachineIdentityAuthMethod.KUBERNETES, label: "Kubernetes 认证" },
  { value: MachineIdentityAuthMethod.OIDC, label: "OIDC 认证" }
];

const methodLabel = (method: MachineIdentityAuthMethod) =>
  METHODS.find((entry) => entry.value === method)?.label ?? method;

const endpointOf = (template: IdentityAuthTemplate) => {
  if (template.authMethod === MachineIdentityAuthMethod.KUBERNETES)
    return template.templateFields.kubernetesHost || "Gateway";
  if (template.authMethod === MachineIdentityAuthMethod.OIDC)
    return template.templateFields.oidcDiscoveryUrl;
  return template.templateFields.url;
};

type Draft = {
  name: string;
  method: MachineIdentityAuthMethod;
  url: string;
  bindDN: string;
  bindPass: string;
  searchBase: string;
  kubernetesHost: string;
  tokenReviewerJwt: string;
  oidcDiscoveryUrl: string;
  boundIssuer: string;
  boundAudiences: string;
};
type DraftErrors = Partial<Record<keyof Draft, string>>;

const draftOf = (template?: IdentityAuthTemplate): Draft => {
  const draft: Draft = {
    name: template?.name ?? "",
    method: template?.authMethod ?? MachineIdentityAuthMethod.LDAP,
    url: "",
    bindDN: "",
    bindPass: "",
    searchBase: "",
    kubernetesHost: "",
    tokenReviewerJwt: "",
    oidcDiscoveryUrl: "",
    boundIssuer: "",
    boundAudiences: ""
  };
  if (template?.authMethod === MachineIdentityAuthMethod.LDAP)
    return {
      ...draft,
      url: template.templateFields.url,
      bindDN: template.templateFields.bindDN,
      searchBase: template.templateFields.searchBase
    };
  if (template?.authMethod === MachineIdentityAuthMethod.KUBERNETES)
    return { ...draft, kubernetesHost: template.templateFields.kubernetesHost ?? "" };
  if (template?.authMethod === MachineIdentityAuthMethod.OIDC)
    return {
      ...draft,
      oidcDiscoveryUrl: template.templateFields.oidcDiscoveryUrl,
      boundIssuer: template.templateFields.boundIssuer,
      boundAudiences: template.templateFields.boundAudiences ?? ""
    };
  return draft;
};

const isUrl = (value: string) => {
  try {
    return Boolean(new URL(value));
  } catch {
    return false;
  }
};

const validate = (draft: Draft, isEdit: boolean, gatewayMode: boolean): DraftErrors => {
  const errors: DraftErrors = {};
  if (!draft.name.trim()) errors.name = "Template name is required";
  if (draft.method === MachineIdentityAuthMethod.LDAP) {
    if (!draft.url.trim()) errors.url = "LDAP URL is required";
    if (!draft.bindDN.trim()) errors.bindDN = "Bind DN is required";
    if (!draft.bindPass && !isEdit) errors.bindPass = "Bind password is required";
    if (!draft.searchBase.trim()) errors.searchBase = "Search base / DN is required";
  }
  if (draft.method === MachineIdentityAuthMethod.KUBERNETES && !gatewayMode) {
    if (!draft.kubernetesHost.trim()) errors.kubernetesHost = "Kubernetes host is required";
    else if (!isUrl(draft.kubernetesHost.trim()))
      errors.kubernetesHost = "Kubernetes host must be a valid URL";
  }
  if (draft.method === MachineIdentityAuthMethod.OIDC) {
    const url = draft.oidcDiscoveryUrl.trim();
    if (!url) errors.oidcDiscoveryUrl = "OIDC discovery URL is required";
    else if (!isUrl(url)) errors.oidcDiscoveryUrl = "OIDC discovery URL must be a valid URL";
    else if (new URL(url).search || new URL(url).hash)
      errors.oidcDiscoveryUrl = "Please remove the query string or fragment.";
    else if (url.replace(/\/+$/, "").endsWith("/.well-known/openid-configuration"))
      errors.oidcDiscoveryUrl = "Please remove /.well-known/openid-configuration.";
    if (!draft.boundIssuer.trim()) errors.boundIssuer = "Issuer is required";
  }
  return errors;
};

const TemplateSheet = ({
  template,
  open,
  onOpenChange
}: {
  template?: IdentityAuthTemplate;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const access = useV4Adapter("access");
  const orgId = useOrgId();
  const create = access.useCreateIdentityAuthTemplate();
  const update = access.useUpdateIdentityAuthTemplate();
  const [draft, setDraft] = useState(() => draftOf(template));
  const [errors, setErrors] = useState<DraftErrors>({});
  const [pending, setPending] = useState(false);
  const isEdit = Boolean(template);
  const gatewayMode =
    template?.authMethod === MachineIdentityAuthMethod.KUBERNETES &&
    template.templateFields.tokenReviewMode === IdentityKubernetesAuthTokenReviewMode.Gateway;
  const set = (key: keyof Draft, value: string) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };
  const text = (key: keyof Draft, label: string, placeholder: string, type = "text") => (
    <Field label={label} error={errors[key]}>
      <Input
        type={type}
        autoComplete="off"
        placeholder={placeholder}
        value={draft[key]}
        invalid={Boolean(errors[key])}
        onChange={(event) => set(key, event.target.value)}
      />
    </Field>
  );

  const templateFields = () => {
    if (draft.method === MachineIdentityAuthMethod.LDAP)
      return {
        url: draft.url.trim(),
        bindDN: draft.bindDN.trim(),
        searchBase: draft.searchBase.trim(),
        ...(draft.bindPass || !isEdit ? { bindPass: draft.bindPass } : {})
      };
    if (draft.method === MachineIdentityAuthMethod.OIDC)
      return {
        oidcDiscoveryUrl: draft.oidcDiscoveryUrl.trim(),
        boundIssuer: draft.boundIssuer.trim(),
        boundAudiences: draft.boundAudiences.trim()
      };
    if (gatewayMode) return {};
    return {
      tokenReviewMode: IdentityKubernetesAuthTokenReviewMode.Api,
      kubernetesHost: draft.kubernetesHost.trim(),
      ...(draft.tokenReviewerJwt || !isEdit ? { tokenReviewerJwt: draft.tokenReviewerJwt } : {})
    };
  };

  const submit = async () => {
    const next = validate(draft, isEdit, gatewayMode);
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    setPending(true);
    try {
      if (template)
        await update.mutateAsync({
          templateId: template.id,
          organizationId: orgId,
          name: draft.name.trim(),
          templateFields: templateFields()
        });
      else
        await create.mutateAsync({
          organizationId: orgId,
          name: draft.name.trim(),
          authMethod: draft.method,
          templateFields: templateFields() as Parameters<
            typeof create.mutateAsync
          >[0]["templateFields"]
        });
      saved(`Successfully ${isEdit ? "updated" : "created"} auth template`);
      onOpenChange(false);
    } catch (error) {
      failed(`Failed to ${isEdit ? "update" : "create"} auth template`, error);
    } finally {
      setPending(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent size="md" pending={pending}>
        <SheetHeader>
          <SheetTitle>
            {isEdit
              ? "编辑机器身份认证模板"
              : "创建机器身份认证模板"}
          </SheetTitle>
          <SheetDescription>
            可供多个机器身份共享的单一身份验证配置。
          </SheetDescription>
        </SheetHeader>
        <SheetBody>
          <form
            id="identity-auth-template"
            onSubmit={(event) => {
              event.preventDefault();
              submit();
            }}
          >
            <Stack gap={16}>
              {text("name", "Template name", "My Template")}
              <Field label="认证方式">
                <Select
                  label="认证方式"
                  value={draft.method}
                  disabled={isEdit}
                  options={METHODS}
                  onChange={(value) => set("method", value)}
                />
              </Field>
              {draft.method === MachineIdentityAuthMethod.LDAP && (
                <>
                  {text("url", "LDAP URL", "ldaps://domain-or-ip:636")}
                  {text("bindDN", "Bind DN", "cn=infisical,ou=Users,dc=example,dc=com")}
                  {text(
                    "bindPass",
                    isEdit
                      ? "Bind password (leave empty to keep the current one)"
                      : "Bind password",
                    "********",
                    "password"
                  )}
                  {text("searchBase", "Search base / DN", "ou=machines,dc=acme,dc=com")}
                </>
              )}
              {draft.method === MachineIdentityAuthMethod.KUBERNETES &&
                (gatewayMode ? (
                  <EmptyState
                    size="sm"
                    icon="lock"
                    title="此模板通过网关审核令牌"
                    description="此处无法更改网关设置。您仍可重命名该模板。"
                  />
                ) : (
                  <>
                    {text(
                      "kubernetesHost",
                      "Kubernetes host / base Kubernetes API URL",
                      "https://my-example-k8s-api-host.com"
                    )}
                    {text(
                      "tokenReviewerJwt",
                      isEdit
                        ? "Token reviewer JWT (leave empty to keep the current one)"
                        : "Token reviewer JWT (optional)",
                      "",
                      "password"
                    )}
                  </>
                ))}
              {draft.method === MachineIdentityAuthMethod.OIDC && (
                <>
                  {text(
                    "oidcDiscoveryUrl",
                    "OIDC discovery URL",
                    "https://token.actions.githubusercontent.com"
                  )}
                  {text("boundIssuer", "Issuer", "https://token.actions.githubusercontent.com")}
                  {text("boundAudiences", "Audiences (optional)", "sts.amazonaws.com")}
                </>
              )}
            </Stack>
          </form>
        </SheetBody>
        <SheetFooter>
          <Inline gap={8} justify="end">
            <Button variant="ghost" onClick={() => onOpenChange(false)}>
              取消
            </Button>
            <Button variant="primary" type="submit" form="identity-auth-template" loading={pending}>
              {isEdit ? "更新模板" : "创建模板"}
            </Button>
          </Inline>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
};

const UsagesDialog = ({
  template,
  onClose
}: {
  template: IdentityAuthTemplate;
  onClose: () => void;
}) => {
  const go = useGo();
  const orgId = useOrgId();
  const { data: usages = [], isPending } = useV4Adapter("access").useIdentityAuthTemplateUsages({
    templateId: template.id,
    organizationId: orgId
  });
  const columns: DataTableColumn<MachineAuthTemplateUsage>[] = [
    {
      id: "name",
      header: "身份名称",
      grow: true,
      render: (usage) => (
        <RowLink link={go.link(accessLinks.orgIdentity(orgId, usage.identityId))}>
          {usage.identityName}
        </RowLink>
      )
    },
    { id: "id", header: "身份 ID", render: (usage) => <code>{usage.identityId}</code> }
  ];
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{`身份认证模板的使用情况：${template.name}`}</DialogTitle>
        </DialogHeader>
        <DataTable
          ghost={false}
          label={`使用 ${template.name} 的机器身份`}
          rows={usages}
          columns={columns}
          getRowId={(usage) => usage.identityId}
          rowLabel={(usage) => usage.identityName}
          loading={isPending}
          loadingRows={3}
          empty={
            <EmptyState
              size="sm"
              icon="machine"
              title="当前没有任何身份在使用此模板"
            />
          }
        />
      </DialogContent>
    </Dialog>
  );
};

export const AuthTemplatesSection = () => {
  const access = useV4Adapter("access");
  const orgId = useOrgId();
  const { permission } = useOrgPermission();
  const can = (action: OrgPermissionMachineIdentityAuthTemplateActions) =>
    permission.can(action, OrgPermissionSubjects.MachineIdentityAuthTemplate);
  const canList = can(OrgPermissionMachineIdentityAuthTemplateActions.ListTemplates);
  const canCreate = can(OrgPermissionMachineIdentityAuthTemplateActions.CreateTemplates);
  const canEdit = can(OrgPermissionMachineIdentityAuthTemplateActions.EditTemplates);
  const canDelete = can(OrgPermissionMachineIdentityAuthTemplateActions.DeleteTemplates);
  const subscription = useBillingSubscription();
  const licensed = !subscription || subscription.machineIdentityAuthTemplates;
  const templatesGate = usePlanGate(
    "machineIdentityAuthTemplates",
    MachineIdentityTemplatesUpgradeIntent,
    "organization.identity"
  );
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = usePageSize("templatesTable", 20);
  const [sort, setSort] = useState<Sort>({ columnId: "name", direction: "asc" });
  const debouncedSearch = useDebounced(search.trim());
  const { data, isPending } = access.useIdentityAuthTemplates({
    organizationId: orgId,
    limit: perPage,
    offset: (page - 1) * perPage,
    search: debouncedSearch,
    isDisabled: !canList || !licensed
  });
  const remove = access.useDeleteIdentityAuthTemplate();
  const [editing, setEditing] = useState<{ template?: IdentityAuthTemplate }>();
  const [usages, setUsages] = useState<IdentityAuthTemplate>();
  const [deleting, setDeleting] = useState<IdentityAuthTemplate>();
  const totalCount = data?.totalCount ?? 0;
  const searching = Boolean(debouncedSearch);
  const loading = canList && licensed && isPending;
  const rows = useMemo(
    () =>
      [...(data?.templates ?? [])].sort(
        (a, b) =>
          (sort.columnId === "method"
            ? methodLabel(a.authMethod).localeCompare(methodLabel(b.authMethod))
            : a.name.localeCompare(b.name)) * (sort.direction === "asc" ? 1 : -1)
      ),
    [data, sort]
  );

  const columns: DataTableColumn<IdentityAuthTemplate>[] = [
    {
      id: "name",
      header: "名称",
      sortable: true,
      primary: true,
      grow: true,
      minWidth: 160,
      render: (template) => <span>{template.name}</span>
    },
    {
      id: "method",
      header: "方式",
      sortable: true,
      render: (template) => (
        <Inline gap={8} wrap={false}>
          <Icon
            name={template.authMethod === MachineIdentityAuthMethod.KUBERNETES ? "apps" : "key"}
          />
          <InlineItem truncate>{methodLabel(template.authMethod)}</InlineItem>
        </Inline>
      )
    },
    {
      id: "endpoint",
      header: "主机 / URL",
      render: (template) => <span>{endpointOf(template)}</span>
    }
  ];

  const rowActions: DataTableRowActions<IdentityAuthTemplate> = {
    inline: [
      {
        label: "编辑模板",
        icon: "settings",
        disabledReason: () => (canEdit ? undefined : RESTRICTED),
        onSelect: (template) => setEditing({ template })
      }
    ],
    renderMenu: (template) => (
      <>
        <DropdownMenuItem onSelect={() => setUsages(template)}>
          <Icon name="eye" />
          查看使用情况
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          disabledReason={canDelete ? undefined : RESTRICTED}
          onSelect={() => setDeleting(template)}
        >
          <Icon name="trash" />
          删除模板
        </DropdownMenuItem>
      </>
    )
  };

  return (
    <Section
      title="机器身份认证模板"
      action={
        <Button
          variant="outline"
          icon="plus"
          disabledReason={canCreate ? undefined : RESTRICTED}
          onClick={() => !templatesGate.blocked() && setEditing({})}
        >
          创建
        </Button>
      }
    >
      {canList && !licensed && (
        <EmptyState
          size="sm"
          icon="lock"
          title="您的许可证尚未激活此功能。"
          description="联系我们了解更多详情。"
          actions={
            <Button variant="outline" asChild>
              <a href={INFISICAL_SCHEDULE_DEMO_LINK} target="_blank" rel="noopener noreferrer">
                联系我们
              </a>
            </Button>
          }
        />
      )}
      {templatesGate.upgradeGate}
      {canList && licensed && (loading || searching || totalCount > 0) && (
        <>
          <Input
            icon="search"
            placeholder="按名称搜索模板..."
            aria-label="按名称搜索模板"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
          />
          <DataTable
            label="机器身份认证模板"
            rows={rows}
            columns={columns}
            rowActions={rowActions}
            getRowId={(template) => template.id}
            rowLabel={(template) => template.name}
            loading={loading}
            loadingRows={3}
            sort={sort}
            onSortChange={setSort}
            empty={
              <NoResultsState
                onClear={() => {
                  setSearch("");
                  setPage(1);
                }}
              />
            }
            pagination={
              !loading && totalCount > 0 ? (
                <Pagination
                  label="身份验证模板页面"
                  variant="compact"
                  page={page}
                  total={totalCount}
                  pageSize={perPage}
                  pageSizeOptions={[10, 20, 50, 100]}
                  onPageChange={setPage}
                  onPageSizeChange={(size) => {
                    setPerPage(size);
                    setPage(1);
                  }}
                />
              ) : undefined
            }
          />
        </>
      )}
      {editing && (
        <TemplateSheet
          key={editing.template?.id ?? "new"}
          template={editing.template}
          open
          onOpenChange={(open) => !open && setEditing(undefined)}
        />
      )}
      {usages && <UsagesDialog template={usages} onClose={() => setUsages(undefined)} />}
      <AlertDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(undefined)}
      >
        <AlertDialogContent tone="danger" confirmText="删除">
          <AlertDialogHeader>
            <AlertDialogTitle>{`删除 ${deleting?.name ?? "template"}？`}</AlertDialogTitle>
            <AlertDialogDescription>此操作无法撤销。</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={async () => {
                if (!deleting) return;
                setDeleting(undefined);
                try {
                  await remove.mutateAsync({ templateId: deleting.id, organizationId: orgId });
                  saved("Successfully deleted template");
                } catch (error) {
                  failed("Failed to delete template", error);
                }
              }}
            >
              删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Section>
  );
};
