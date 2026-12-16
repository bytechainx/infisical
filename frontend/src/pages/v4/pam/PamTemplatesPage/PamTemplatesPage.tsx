import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useDiscardChangesGuard } from "@infisical/cipher/hooks/use-discard-changes-guard";
import { FilterBar, type FilterBarFilter } from "@infisical/cipher/patterns/filter-bar";
import { Alert } from "@infisical/cipher/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  DiscardChangesAlertDialog
} from "@infisical/cipher/ui/alert-dialog";
import { Button } from "@infisical/cipher/ui/button";
import { Combobox } from "@infisical/cipher/ui/combobox";
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
import { DocumentationLink } from "@infisical/cipher/ui/documentation-link";
import { DropdownMenuItem, DropdownMenuSeparator } from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Field } from "@infisical/cipher/ui/field";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";
import { NoResultsState } from "@infisical/cipher/ui/no-results";
import { PageHeader } from "@infisical/cipher/ui/page-header";
import { RowButton } from "@infisical/cipher/ui/row-link";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle
} from "@infisical/cipher/ui/sheet";
import { Meta } from "@infisical/cipher/ui/text";
import { Textarea } from "@infisical/cipher/ui/textarea";
import { TooltipProvider } from "@infisical/cipher/ui/tooltip";
import { z } from "zod";

import { PageTitle } from "@app/components/PageTitle";
import {
  PamAccountType,
  type TPamAccountTemplateWithCount,
  type TPamAccountTypeMetadata
} from "@app/hooks/api/pam";
import { PamSheetTab, usePamSheetState } from "@app/hooks/usePamSheetState";
import { slugSchema } from "@app/lib/schemas";
import { ProviderIcon } from "@app/pages/v4/components/provider-icon";

import { failed, saved, toast } from "../../access/toast";
import { copyText } from "../../clipboard";
import { useV4Adapter } from "../../data/adapters";
import { TemplateSheet } from "./template-sheet";

const createSchema = z.object({
  name: slugSchema({ field: "Name" }),
  type: z.nativeEnum(PamAccountType, { required_error: "Select an account type" }),
  description: z.string().max(256).optional()
});

type CreateForm = z.infer<typeof createSchema>;

const CreateTemplateSheet = ({
  open,
  onOpenChange,
  accountTypes,
  onCreated
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accountTypes: TPamAccountTypeMetadata[];
  onCreated: (templateId: string) => void;
}) => {
  const createTemplate = useV4Adapter("pam").useCreateTemplate();
  const form = useForm<CreateForm>({
    resolver: zodResolver(createSchema),
    defaultValues: { name: "", description: "" }
  });
  const { errors, isDirty, isSubmitting } = form.formState;
  const close = () => {
    form.reset();
    onOpenChange(false);
  };
  const guard = useDiscardChangesGuard({ isDirty, onDiscard: close });

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const template = await createTemplate.mutateAsync({
        name: values.name,
        type: values.type,
        description: values.description || undefined
      });
      saved(`Template "${values.name}" created`);
      close();
      onCreated(template.id);
    } catch (error) {
      failed("Could not create the template", error);
    }
  });

  return (
    <>
      <Sheet
        open={open}
        onOpenChange={(next) => {
          if (next) onOpenChange(true);
          else guard.requestDiscard();
        }}
      >
        <SheetContent size="sm" pending={isSubmitting}>
          <SheetHeader>
            <SheetTitle>创建模板</SheetTitle>
          </SheetHeader>
          <SheetBody>
            <form id="create-pam-template" onSubmit={onSubmit}>
              <Stack gap={16}>
                <Field label="名称" error={errors.name?.message}>
                  <Input
                    {...form.register("name")}
                    placeholder="production-postgresql"
                    invalid={Boolean(errors.name)}
                    autoComplete="off"
                  />
                </Field>
                <Field label="账户类型" error={errors.type?.message}>
                  <Combobox
                    label="账户类型"
                    placeholder="选择账户类型"
                    value={form.watch("type") ?? ""}
                    invalid={Boolean(errors.type)}
                    options={accountTypes.map((meta) => ({ value: meta.type, label: meta.name }))}
                    onValueChange={(value) =>
                      form.setValue("type", value as PamAccountType, {
                        shouldDirty: true,
                        shouldValidate: true
                      })
                    }
                  />
                </Field>
                <Field label="描述" optional error={errors.description?.message}>
                  <Textarea
                    {...form.register("description")}
                    rows={3}
                    aria-invalid={Boolean(errors.description) || undefined}
                  />
                </Field>
              </Stack>
            </form>
          </SheetBody>
          <SheetFooter>
            <Button variant="outline" onClick={guard.requestDiscard}>
              取消
            </Button>
            <Button
              type="submit"
              form="create-pam-template"
              variant="accent"
              loading={isSubmitting}
            >
              创建模板
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
      <DiscardChangesAlertDialog
        {...guard.discardDialogProps}
        description="您正在创建的模板将会丢失。"
      />
    </>
  );
};

const DeleteTemplateDialog = ({
  template,
  onClose
}: {
  template?: TPamAccountTemplateWithCount;
  onClose: () => void;
}) => {
  const deleteTemplate = useV4Adapter("pam").useDeleteTemplate();
  const [deleting, setDeleting] = useState(false);
  const count = template?.accountCount ?? 0;
  const plural = count === 1 ? "it" : "them";

  return (
    <AlertDialog open={Boolean(template)} onOpenChange={(open) => !open && onClose()}>
      {count > 0 ? (
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogTitle>{`删除“${template?.name}”`}</AlertDialogTitle>
            <AlertDialogDescription>
              {`此模板正被 ${count} 个账户${count === 1 ? "" : "s"}使用。请先将 ${plural} 移至其他模板或删除 ${plural}。`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>关闭</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      ) : (
        <AlertDialogContent size="sm" tone="danger" confirmText="删除" pending={deleting}>
          <AlertDialogHeader>
            <AlertDialogTitle>{`删除“${template?.name}”`}</AlertDialogTitle>
            <AlertDialogDescription>
              这将永久删除该模板。此操作无法撤销。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              loading={deleting}
              onClick={async () => {
                if (!template) return;
                setDeleting(true);
                try {
                  await deleteTemplate.mutateAsync({ templateId: template.id });
                  saved(`Template "${template.name}" deleted`);
                  onClose();
                } catch (error) {
                  failed("Could not delete the template", error);
                } finally {
                  setDeleting(false);
                }
              }}
            >
              删除模板
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      )}
    </AlertDialog>
  );
};

const dismissedKey = (actionKey: string) => `infisical:dismissed-alert:${actionKey}`;

const MissingTemplatesAlert = ({
  templates,
  accountTypes
}: {
  templates: TPamAccountTemplateWithCount[];
  accountTypes: TPamAccountTypeMetadata[];
}) => {
  const createTemplate = useV4Adapter("pam").useCreateTemplate();
  const [adding, setAdding] = useState(false);
  const missing = useMemo(() => {
    const covered = new Set(templates.map((template) => template.type));
    return accountTypes.filter((meta) => !covered.has(meta.type));
  }, [templates, accountTypes]);
  const actionKey = `pam_missing_templates_${missing.map((meta) => meta.type).join("_")}`;
  const [dismissed, setDismissed] = useState<string[]>([]);

  if (
    missing.length === 0 ||
    dismissed.includes(actionKey) ||
    localStorage.getItem(dismissedKey(actionKey)) === "true"
  )
    return null;

  const handleAdd = async () => {
    setAdding(true);
    const results = await Promise.allSettled(
      missing.map((meta) => createTemplate.mutateAsync({ name: meta.type, type: meta.type }))
    );
    setAdding(false);
    const failures = results.filter(
      (result): result is PromiseRejectedResult => result.status === "rejected"
    );
    if (failures.length === results.length) {
      failed("Could not add the default templates", failures[0]?.reason);
      return;
    }
    toast({
      tone: failures.length ? "neutral" : "ok",
      title: failures.length
        ? `已添加 ${results.length - failures.length}/${results.length} 个默认模板`
        : `已添加 ${results.length} 个默认模板${results.length === 1 ? "" : "s"}`
    });
  };

  return (
    <Alert
      tone="info"
      title={`${missing.length} 个无模板的账户类型${missing.length === 1 ? "" : "s"}`}
      onDismiss={() => {
        localStorage.setItem(dismissedKey(actionKey), "true");
        setDismissed((current) => [...current, actionKey]);
      }}
      actions={
        <Button variant="outline" size="sm" loading={adding} onClick={handleAdd}>
          {`添加默认模板${missing.length === 1 ? "" : "s"}`}
        </Button>
      }
    >
      {`在创建模板之前，无法为 ${missing.map((meta) => meta.name).join(", ")} 创建账户。`}
    </Alert>
  );
};

const typeMedia =
  (typeMap: Map<string, { icon: string; name: string }>) => (row: TPamAccountTemplateWithCount) => {
    const meta = typeMap.get(row.type);
    return meta ? <ProviderIcon icon={meta.icon} alt={meta.name} size="sm" /> : null;
  };

export const PamTemplatesPage = () => {
  const pam = useV4Adapter("pam");
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<FilterBarFilter[]>([]);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<TPamAccountTemplateWithCount>();
  const sheet = usePamSheetState("templateId");

  const { data: templates, isPending } = pam.useTemplates();
  const { data: accountTypes = [] } = pam.useAccountTypes();
  const typeMap = useMemo(
    () => new Map(accountTypes.map((meta) => [meta.type, meta])),
    [accountTypes]
  );

  const selectedType = filters.find((filter) => filter.field === "type")?.values[0];
  const query = search.trim().toLowerCase();
  const rows = useMemo(
    () =>
      (templates ?? []).filter(
        (template) =>
          (!selectedType || template.type === selectedType) &&
          (!query || `${template.name} ${template.description ?? ""}`.toLowerCase().includes(query))
      ),
    [templates, selectedType, query]
  );
  const isFiltered = Boolean(query || selectedType);

  const columns: DataTableColumn<TPamAccountTemplateWithCount>[] = [
    {
      id: "name",
      header: "模板",
      primary: true,
      grow: true,
      text: (row) => row.name,
      media: typeMedia(typeMap),
      render: (row) => (
        <RowButton title={row.name} onClick={() => sheet.openSheet(row.id)}>
          {row.name}
        </RowButton>
      ),
      secondary: (row) => row.description ?? typeMap.get(row.type)?.name ?? row.type
    },
    {
      id: "accounts",
      header: "账户",
      width: 128,
      render: (row) => (
        <Meta
          mono={false}
        >{`${row.accountCount} 个账户${row.accountCount === 1 ? "" : "s"}`}</Meta>
      )
    }
  ];

  return (
    <TooltipProvider>
      <PageTitle title="账户模板" />
      <Stack gap={24}>
        <PageHeader
          title="账户模板"
          badges={
            <DocumentationLink
              href="https://infisical.com/docs/documentation/platform/pam/templates/overview"
              subject="account templates"
            />
          }
          actions={
            <Button variant="accent" icon="plus" onClick={() => setCreating(true)}>
              创建模板
            </Button>
          }
        />
        {templates && <MissingTemplatesAlert templates={templates} accountTypes={accountTypes} />}
        <FilterBar
          label="模板筛选条件"
          editor="batched"
          fields={[
            {
              key: "type",
              label: "类型",
              type: "select",
              searchable: true,
              options: accountTypes.map((meta) => ({ value: meta.type, label: meta.name }))
            }
          ]}
          value={filters}
          onChange={setFilters}
          search={
            <Input
              icon="search"
              aria-label="搜索模板"
              placeholder="按名称或描述搜索..."
              slashShortcut
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          }
        />
        <DataTable
          label="账户模板"
          rows={rows}
          columns={columns}
          loading={isPending}
          getRowId={(row) => row.id}
          rowLabel={(row) => row.name}
          rowActions={{
            menuLabel: "Template options",
            renderMenu: (row) => (
              <>
                <DropdownMenuItem
                  onSelect={async () => {
                    if (await copyText(row.id))
                      toast({ tone: "ok", title: "模板 ID 已复制到剪贴板" });
                  }}
                >
                  <Icon name="copy" />
                  复制模板 ID
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => sheet.openSheet(row.id, PamSheetTab.General)}>
                  <Icon name="settings" />
                  常规
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => sheet.openSheet(row.id, PamSheetTab.Configuration)}
                >
                  <Icon name="pencil" />
                  配置
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(row)}>
                  <Icon name="trash" />
                  删除模板
                </DropdownMenuItem>
              </>
            )
          }}
          empty={
            isFiltered ? (
              <NoResultsState
                filters={filters.length > 0}
                onClear={() => {
                  setSearch("");
                  setFilters([]);
                }}
              />
            ) : (
              <EmptyState
                size="sm"
                media="bare"
                icon="clipboard-list"
                title="暂无模板"
                actions={
                  <Button variant="outline" icon="plus" onClick={() => setCreating(true)}>
                    创建模板
                  </Button>
                }
              />
            )
          }
        />
      </Stack>
      <CreateTemplateSheet
        open={creating}
        onOpenChange={setCreating}
        accountTypes={accountTypes}
        onCreated={(templateId) => sheet.openSheet(templateId)}
      />
      <TemplateSheet
        templateId={sheet.selectedId}
        tab={
          sheet.tab === PamSheetTab.Configuration ? PamSheetTab.Configuration : PamSheetTab.General
        }
        onTabChange={sheet.setTab}
        onClose={sheet.closeSheet}
      />
      <DeleteTemplateDialog template={deleting} onClose={() => setDeleting(undefined)} />
    </TooltipProvider>
  );
};
