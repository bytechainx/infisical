import { useState } from "react";
import { FilterBar } from "@infisical/cipher/patterns/filter-bar";
import { Button } from "@infisical/cipher/ui/button";
import { Combobox } from "@infisical/cipher/ui/combobox";
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
import {
  Dialog,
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
import { Stack } from "@infisical/cipher/ui/layout";
import { NoResultsState } from "@infisical/cipher/ui/no-results";
import { StatusText } from "@infisical/cipher/ui/text";

import type { AdminEmailDomain } from "@app/hooks/api/admin/types";
import { useDebounce } from "@app/hooks/useDebounce";

import { failed, saved } from "../../access/toast";
import { useV4Adapter } from "../../data/adapters";
import { ConfirmDialog, pagination, usePageReset, usePaging } from "./shared";

type OrganizationOption = { id: string; name: string };

const serverMessage = (error: unknown) =>
  (error as { response?: { data?: { message?: string } } })?.response?.data?.message;

const AddEmailDomainForm = ({ onClose }: { onClose: () => void }) => {
  const admin = useV4Adapter("admin");
  const createEmailDomain = admin.useCreateEmailDomain();
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useDebounce(search, 500);
  const { data, isPending } = admin.useOrganizations({ limit: 20, searchTerm: debouncedSearch });
  const [organization, setOrganization] = useState<OrganizationOption>();
  const [domain, setDomain] = useState("");
  const [errors, setErrors] = useState<{ organization?: string; domain?: string }>({});
  const [pending, setPending] = useState(false);
  const found = (data?.organizations ?? []).map(({ id, name }) => ({ id, name }));
  const options = [
    ...(organization && !found.some((entry) => entry.id === organization.id) ? [organization] : []),
    ...found
  ];

  const submit = async () => {
    const normalized = domain.trim().toLowerCase();
    const next = {
      organization: organization ? undefined : "Organization is required",
      domain: normalized ? undefined : "Domain is required"
    };
    setErrors(next);
    if (!organization || !normalized) return;
    setPending(true);
    try {
      await createEmailDomain.mutateAsync({ orgId: organization.id, domain: normalized });
      saved("Email domain added successfully");
      onClose();
    } catch (error) {
      failed(serverMessage(error) || "Failed to add email domain");
    } finally {
      setPending(false);
    }
  };

  return (
    <DialogContent pending={pending}>
      <DialogHeader>
        <DialogTitle>添加已验证的邮箱域名</DialogTitle>
      </DialogHeader>
      <form
        id="add-email-domain"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <Stack gap={16}>
          <Field label="组织" error={errors.organization}>
            <Combobox
              label="组织"
              placeholder="选择组织..."
              emptyText="未找到组织"
              options={options.map((entry) => ({ value: entry.id, label: entry.name }))}
              value={organization?.id ?? ""}
              invalid={Boolean(errors.organization)}
              loading={search !== debouncedSearch || isPending}
              onSearch={(query) => {
                setSearch(query);
                if (!query) setDebouncedSearch("");
              }}
              onChange={(id) => {
                setOrganization(options.find((entry) => entry.id === id));
                setErrors((current) => ({ ...current, organization: undefined }));
              }}
            />
          </Field>
          <Field label="域名" error={errors.domain}>
            <Input
              mono
              autoComplete="off"
              placeholder="company.com"
              value={domain}
              invalid={Boolean(errors.domain)}
              onChange={(event) => setDomain(event.target.value)}
            />
          </Field>
        </Stack>
      </form>
      <DialogFooter>
        <Button variant="ghost" onClick={onClose}>
          取消
        </Button>
        <Button variant="primary" type="submit" form="add-email-domain" loading={pending}>
          添加域名
        </Button>
      </DialogFooter>
    </DialogContent>
  );
};

export const EmailDomainsTab = () => {
  const admin = useV4Adapter("admin");
  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebounce(search, 500);
  const paging = usePaging("ResourceOverviewEmailDomainsTable", 10);
  const { data, isPending, error } = admin.useEmailDomains({
    limit: paging.perPage,
    offset: paging.offset,
    searchTerm: debouncedSearch
  });
  const emailDomains = data?.emailDomains ?? [];
  const totalCount = data?.totalCount ?? 0;
  usePageReset(paging, totalCount);
  const deleteEmailDomain = admin.useDeleteEmailDomain();
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<AdminEmailDomain>();

  if (error) throw error;

  const columns: DataTableColumn<AdminEmailDomain>[] = [
    {
      id: "domain",
      header: "域名",
      primary: true,
      mono: true,
      grow: true,
      text: (entry) => entry.domain,
      render: (entry) => entry.domain
    },
    {
      id: "organization",
      header: "组织",
      grow: true,
      render: (entry) => entry.orgName ?? entry.orgId
    },
    {
      id: "status",
      header: "状态",
      width: 136,
      render: (entry) =>
        entry.status === "verified" ? (
          <StatusText tone="ok" icon="check-c">
            已验证
          </StatusText>
        ) : (
          <StatusText tone="warn" icon="clock">
            {entry.status.charAt(0).toUpperCase() + entry.status.slice(1)}
          </StatusText>
        )
    }
  ];

  return (
    <Stack gap="toolbar">
      <FilterBar
        label="邮箱域名过滤器"
        editor="batched"
        fields={[]}
        value={[]}
        onChange={() => undefined}
        search={
          <Input
            icon="search"
            aria-label="搜索邮箱域名"
            placeholder="按域名或组织名称搜索..."
            slashShortcut
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              paging.setPage(1);
            }}
          />
        }
        actions={
          <Button variant="accent" icon="plus" onClick={() => setAdding(true)}>
            添加域名
          </Button>
        }
      />
      <DataTable
        label="邮箱域名"
        rows={emailDomains}
        columns={columns}
        loading={isPending}
        loadingRows={10}
        getRowId={(entry) => entry.id}
        rowLabel={(entry) => entry.domain}
        rowActions={{
          menuLabel: "Email domain options",
          renderMenu: (entry) => (
            <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(entry)}>
              <Icon name="trash" />
              删除域名
            </DropdownMenuItem>
          )
        }}
        empty={
          debouncedSearch ? (
            <NoResultsState
              onClear={() => {
                setSearch("");
                paging.setPage(1);
              }}
            />
          ) : (
            <EmptyState size="sm" icon="globe" title="未找到邮箱域名" />
          )
        }
        pagination={pagination(paging, totalCount, "Email domain pages")}
      />
      <Dialog open={adding} onOpenChange={setAdding}>
        {adding && <AddEmailDomainForm onClose={() => setAdding(false)} />}
      </Dialog>
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(undefined)}
        title={`删除域名 ${deleting?.domain ?? ""}？`}
        confirmText="删除"
        onConfirm={async () => {
          if (!deleting) return;
          await deleteEmailDomain.mutateAsync(deleting.id);
          saved("Email domain deleted");
        }}
      />
    </Stack>
  );
};
