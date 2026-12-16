import { useId, useRef, useState } from "react";
import { useDiscardChangesGuard } from "@infisical/cipher/hooks/use-discard-changes-guard";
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
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@infisical/cipher/ui/dialog";
import { DropdownMenuItem, DropdownMenuSeparator } from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Field } from "@infisical/cipher/ui/field";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";
import { RowLink } from "@infisical/cipher/ui/row-link";
import { SettingsCard } from "@infisical/cipher/ui/settings-card";
import slugify from "@sindresorhus/slugify";
import { WrenchIcon } from "lucide-react";

import { isCustomProjectRole } from "@app/helpers/roles";
import type { TProjectTemplate } from "@app/hooks/api/projectTemplates";
import { slugSchema } from "@app/lib/schemas";

import { failed, saved } from "../../../access/toast";
import { RESTRICTED } from "../../../access/ui";
import { useV4Adapter } from "../../../data/adapters";
import { useGo } from "../../../links";
import { customRoles, roleUsage } from "./template-role-usage";

import styles from "./product-settings.module.css";

type TemplateRole = TProjectTemplate["roles"][number];

const AddRoleDialog = ({
  template,
  onOpenChange,
  onCreated
}: {
  template: TProjectTemplate;
  onOpenChange: (open: boolean) => void;
  onCreated: (slug: string) => void;
}) => {
  const update = useV4Adapter("productSettings").useUpdateProjectTemplate();
  const formId = useId();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const slugTouched = useRef(false);
  const [submitted, setSubmitted] = useState(false);
  const [pending, setPending] = useState(false);
  const guard = useDiscardChangesGuard({
    isDirty: Boolean(name || slug),
    onDiscard: () => onOpenChange(false)
  });
  const parsedSlug = slugSchema({ min: 1 }).safeParse(slug);
  const taken = template.roles.some((role) => role.slug === slug.trim());
  const nameError = submitted && !name.trim() ? "Name required" : undefined;
  let slugError: string | undefined;
  if (submitted && !parsedSlug.success) slugError = parsedSlug.error.issues[0]?.message;
  else if (submitted && taken) slugError = "A role with this slug already exists";

  const submit = async () => {
    setSubmitted(true);
    if (!name.trim() || !parsedSlug.success || taken) return;
    setPending(true);
    try {
      await update.mutateAsync({
        templateId: template.id,
        roles: [
          ...customRoles(template),
          { name: name.trim(), slug: parsedSlug.data, permissions: [] }
        ]
      });
      saved(`Role "${name.trim()}" added to template`);
      onOpenChange(false);
      onCreated(parsedSlug.data);
    } catch (error) {
      failed("Failed to add role to template", error);
    } finally {
      setPending(false);
    }
  };

  return (
    <>
      <Dialog open onOpenChange={(open) => (open ? undefined : guard.requestDiscard())}>
        <DialogContent pending={pending}>
          <DialogHeader>
            <DialogTitle>添加角色</DialogTitle>
          </DialogHeader>
          <form
            id={formId}
            noValidate
            autoComplete="off"
            onSubmit={(event) => {
              event.preventDefault();
              submit();
            }}
          >
            <Stack gap={16}>
              <Field label="名称" error={nameError}>
                <Input
                  placeholder="deployer"
                  data-1p-ignore
                  invalid={Boolean(nameError)}
                  value={name}
                  onChange={(event) => {
                    setName(event.target.value);
                    if (!slugTouched.current)
                      setSlug(slugify(event.target.value, { lowercase: true }));
                  }}
                />
              </Field>
              <Field label="标识" error={slugError}>
                <Input
                  mono
                  placeholder="deployer"
                  data-1p-ignore
                  invalid={Boolean(slugError)}
                  value={slug}
                  onChange={(event) => {
                    setSlug(event.target.value);
                    slugTouched.current = true;
                  }}
                />
              </Field>
            </Stack>
          </form>
          <DialogFooter>
            <Button
              variant="ghost"
              disabledReason={pending ? "Wait for the role to be added" : undefined}
              onClick={guard.requestDiscard}
            >
              取消
            </Button>
            <Button type="submit" form={formId} variant="primary" loading={pending}>
              添加角色
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <DiscardChangesAlertDialog {...guard.discardDialogProps} />
    </>
  );
};

export const TemplateRolesCard = ({
  template,
  canEdit,
  readOnly,
  roleHref
}: {
  template: TProjectTemplate;
  canEdit: boolean;
  readOnly: boolean;
  roleHref: (slug: string) => string;
}) => {
  const go = useGo();
  const update = useV4Adapter("productSettings").useUpdateProjectTemplate();
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<TemplateRole>();

  const remove = async (role: TemplateRole) => {
    const usage = roleUsage(template, role.slug);
    if (usage.length) {
      failed(`Cannot remove role "${role.slug}" because it is assigned to ${usage.join(", ")}`);
      return;
    }
    try {
      await update.mutateAsync({
        templateId: template.id,
        roles: customRoles(template).filter((item) => item.slug !== role.slug)
      });
      saved(`Role "${role.name}" removed from template`);
    } catch (error) {
      failed("Failed to remove role from template", error);
    }
  };

  const columns: DataTableColumn<TemplateRole>[] = [
    {
      id: "name",
      header: "名称",
      primary: true,
      grow: true,
      text: (role) => role.name,
      render: (role) => <RowLink link={go.link(roleHref(role.slug))}>{role.name}</RowLink>
    },
    { id: "slug", header: "标识", mono: true, grow: true, render: (role) => role.slug },
    {
      id: "source",
      header: "来源",
      width: 120,
      render: (role) => (
        <span className={styles.source}>
          <Icon
            icon={isCustomProjectRole(role.slug) ? WrenchIcon : "server"}
            size="var(--cipher-size-icon-caption)"
          />
          {isCustomProjectRole(role.slug) ? "自定义" : "平台"}
        </span>
      )
    }
  ];

  return (
    <>
      <SettingsCard
        flush
        title="角色"
        action={
          !readOnly && (
            <Button
              variant="outline"
              icon="plus"
              disabledReason={canEdit ? undefined : RESTRICTED}
              onClick={() => setAdding(true)}
            >
              添加角色
            </Button>
          )
        }
      >
        {template.roles.length ? (
          <DataTable
            label="模板角色"
            rows={template.roles}
            columns={columns}
            getRowId={(role) => role.slug}
            rowLabel={(role) => role.name}
            rowActions={
              readOnly
                ? undefined
                : {
                    renderMenu: (role) => {
                      const reason =
                        (!isCustomProjectRole(role.slug) && "Built-in roles cannot be removed") ||
                        (canEdit ? undefined : RESTRICTED);
                      return (
                        <>
                          <DropdownMenuItem onSelect={() => go(roleHref(role.slug))}>
                            <Icon name={isCustomProjectRole(role.slug) ? "pencil" : "eye"} />
                            {isCustomProjectRole(role.slug) ? "编辑角色" : "查看角色"}
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            variant="destructive"
                            disabledReason={reason}
                            onSelect={() => setRemoving(role)}
                          >
                            <Icon name="trash" />
                            移除角色
                          </DropdownMenuItem>
                        </>
                      );
                    }
                  }
            }
          />
        ) : (
          <EmptyState size="sm" icon="id-badge" title="此模板中暂无角色" />
        )}
      </SettingsCard>
      {adding && (
        <AddRoleDialog
          template={template}
          onOpenChange={setAdding}
          onCreated={(slug) => go(roleHref(slug))}
        />
      )}
      <AlertDialog
        open={Boolean(removing)}
        onOpenChange={(open) => !open && setRemoving(undefined)}
      >
        <AlertDialogContent tone="danger" confirmText="移除">
          <AlertDialogHeader>
            <AlertDialogTitle>{`确定要移除“${removing?.name ?? "role"}”吗？`}</AlertDialogTitle>
            <AlertDialogDescription>
              从此模板中移除该角色及其策略。此操作无法撤销。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (removing) remove(removing);
                setRemoving(undefined);
              }}
            >
              移除角色
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
