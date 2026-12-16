import { useId, useMemo, useState } from "react";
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
import { Card } from "@infisical/cipher/ui/card";
import {
  DataTable,
  type DataTableColumn,
  type DataTableRowActions
} from "@infisical/cipher/ui/data-table";
import {
  Dialog,
  DialogClose,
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
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { NoResultsState } from "@infisical/cipher/ui/no-results";
import { RowButton } from "@infisical/cipher/ui/row-link";
import { Meta } from "@infisical/cipher/ui/text";
import slugify from "@sindresorhus/slugify";
import { z } from "zod";

import {
  ProjectPermissionActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import type { WsTag } from "@app/hooks/api/tags/types";

import { useProjectPermission } from "../../access/permissions";
import { useProjectScope } from "../../access/project/scope";
import { saved } from "../../access/toast";
import {
  AccessRestricted,
  ListToolbar,
  Muted,
  projectPermission,
  RESTRICTED,
  usePagedList
} from "../../access/ui";
import { useV4Adapter } from "../../data/adapters";

import styles from "./tags.module.css";

const HEX_COLOR = /^#[0-9A-Fa-f]{6}$/;

const slugField = z
  .string()
  .trim()
  .min(1, "输入 Slug")
  .max(64, "请使用不超过 64 个字符")
  .refine((value) => slugify(value, { lowercase: true }) === value, {
    message: "请使用小写字母、数字和连字符"
  });

const tagSchema = z.object({
  slug: slugField,
  color: z
    .string()
    .trim()
    .refine((value) => value === "" || HEX_COLOR.test(value), {
      message: "请使用六位十六进制颜色值，或留空"
    })
});

type TagDraft = z.infer<typeof tagSchema>;

const Swatch = ({ color }: { color: string }) => (
  <span
    className={styles.swatch}
    style={HEX_COLOR.test(color) ? { background: color } : undefined}
    aria-hidden
  />
);

const TagDialog = ({
  projectId,
  tag,
  open,
  onOpenChange
}: {
  projectId: string;
  tag?: WsTag;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const adapter = useV4Adapter("projectTags");
  const create = adapter.useCreateTag();
  const update = adapter.useUpdateTag();
  const formId = useId();
  const [draft, setDraft] = useState<TagDraft>({ slug: tag?.slug ?? "", color: tag?.color ?? "" });
  const [submitted, setSubmitted] = useState(false);
  const [pending, setPending] = useState(false);
  const issues = submitted ? tagSchema.safeParse(draft).error?.flatten().fieldErrors : undefined;
  const color = draft.color.trim();

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <DialogContent pending={pending}>
        <DialogHeader>
          <DialogTitle>{tag ? "编辑标签" : "创建标签"}</DialogTitle>
        </DialogHeader>
        <form
          id={formId}
          noValidate
          onSubmit={async (event) => {
            event.preventDefault();
            setSubmitted(true);
            const parsed = tagSchema.safeParse(draft);
            if (!parsed.success) return;
            setPending(true);
            try {
              if (tag) {
                await update.mutateAsync({
                  projectId,
                  tagID: tag.id,
                  tagSlug: parsed.data.slug,
                  tagColor: parsed.data.color
                });
                saved("Tag updated");
              } else {
                await create.mutateAsync({ projectId, tagSlug: parsed.data.slug, tagColor: "" });
                saved("Tag created");
              }
              onOpenChange(false);
            } finally {
              setPending(false);
            }
          }}
        >
          <Stack gap={16}>
            <Field
              label="标识"
              description={tag ? undefined : "小写字母、数字和连字符。"}
              error={issues?.slug?.[0]}
            >
              <Input
                mono
                autoComplete="off"
                placeholder="pci"
                value={draft.slug}
                invalid={Boolean(issues?.slug)}
                onChange={(event) => setDraft({ ...draft, slug: event.target.value })}
              />
            </Field>
            {tag && (
              <Field label="颜色" optional error={issues?.color?.[0]}>
                <Input
                  mono
                  autoComplete="off"
                  // v4-check-ignore raw-color -- shows the hex format the API stores
                  placeholder="#000000"
                  value={draft.color}
                  invalid={Boolean(issues?.color)}
                  onChange={(event) => setDraft({ ...draft, color: event.target.value })}
                  trailing={<Swatch color={color} />}
                />
              </Field>
            )}
          </Stack>
        </form>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">取消</Button>
          </DialogClose>
          <Button type="submit" form={formId} loading={pending}>
            {tag ? "保存" : "创建标签"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export const TagsSettings = () => {
  const { projectId } = useProjectScope();
  const adapter = useV4Adapter("projectTags");
  const { permission, isPending: permissionPending } = useProjectPermission(projectId);
  const can = (action: ProjectPermissionActions) =>
    permission.can(action, ProjectPermissionSub.Tags);
  const canRead = can(ProjectPermissionActions.Read);
  const canEdit = can(ProjectPermissionActions.Edit);
  const canDelete = can(ProjectPermissionActions.Delete);
  const tags = adapter.useTags(canRead ? projectId : "");
  const deleteTag = adapter.useDeleteTag();
  const [dialog, setDialog] = useState<{ open: boolean; key: number; tag?: WsTag }>({
    open: false,
    key: 0
  });
  const [deleting, setDeleting] = useState<WsTag>();
  const [deletePending, setDeletePending] = useState(false);

  const rows = useMemo(() => tags.data ?? [], [tags.data]);
  const list = usePagedList({
    table: "secretTagsTable",
    rows,
    initialSort: { columnId: "slug", direction: "asc" },
    matches: (tag, needle) => tag.slug.toLowerCase().includes(needle),
    compare: (a, b) => a.slug.toLowerCase().localeCompare(b.slug.toLowerCase())
  });

  const openEdit = (tag: WsTag) => {
    if (canEdit) setDialog({ open: true, key: Date.now(), tag });
  };

  const columns: DataTableColumn<WsTag>[] = [
    {
      id: "slug",
      header: "标签",
      primary: true,
      grow: true,
      sortable: true,
      render: (tag) =>
        canEdit ? (
          <RowButton onClick={() => openEdit(tag)}>{tag.slug}</RowButton>
        ) : (
          <Button variant="link" underline="hover" disabledReason={RESTRICTED}>
            {tag.slug}
          </Button>
        )
    },
    {
      id: "color",
      header: "颜色",
      width: 160,
      render: (tag) =>
        tag.color && HEX_COLOR.test(tag.color) ? (
          <Inline gap={8} wrap={false}>
            <Swatch color={tag.color} />
            <Meta>{tag.color.toLowerCase()}</Meta>
          </Inline>
        ) : (
          <Muted>无</Muted>
        )
    }
  ];

  const rowActions: DataTableRowActions<WsTag> = {
    renderMenu: (tag) => (
      <>
        <DropdownMenuItem
          disabledReason={canEdit ? undefined : RESTRICTED}

          onSelect={() => openEdit(tag)}
        >
          <Icon name="pencil" />
          编辑标签
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          disabledReason={canDelete ? undefined : RESTRICTED}

          onSelect={() => setDeleting(tag)}
        >
          <Icon name="trash" />
          删除标签
        </DropdownMenuItem>
      </>
    )
  };

  const loading = permissionPending || (canRead && tags.isPending);
  const searching = Boolean(list.search.trim());
  const hasRows = loading || list.filtered.length > 0;
  const canCreate = can(ProjectPermissionActions.Create);

  return (
    <>
      <Card
        variant="framed"
        title="标签"
        action={
          <Inline gap={8} wrap={false}>
            {canRead && rows.length > 0 && (
              <ListToolbar
                search={list.search}
                onSearch={list.setSearch}
                placeholder="搜索标签"
              />
            )}
            <Button
              variant="accent"
              icon="plus"
              disabledReason={canCreate ? undefined : RESTRICTED}
              onClick={() => setDialog({ open: true, key: Date.now() })}
            >
              创建标签
            </Button>
          </Inline>
        }
      >
        {!loading && !canRead && (
          <AccessRestricted
            missing={[projectPermission(ProjectPermissionActions.Read, ProjectPermissionSub.Tags)]}
          />
        )}
        {(loading || canRead) &&
          (hasRows ? (
            <DataTable
              label="标签"
              rows={list.pageRows}
              columns={columns}
              loading={loading}
              loadingRows={4}
              getRowId={(tag) => tag.id}
              rowLabel={(tag) => tag.slug}
              sort={list.sort}
              onSortChange={list.setSort}
              rowActions={rowActions}
              pagination={loading ? undefined : list.pagination}
            />
          ) : (
            (searching && <NoResultsState onClear={() => list.setSearch("")} />) || (
              <EmptyState
                size="sm"
                icon="tag"
                title="无标签"
                description="标签用于跨环境对密钥进行分组。"
              />
            )
          ))}
      </Card>
      <TagDialog
        key={dialog.key}
        projectId={projectId}
        tag={dialog.tag}
        open={dialog.open}
        onOpenChange={(open) => setDialog((current) => ({ ...current, open }))}
      />
      <AlertDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && !deletePending && setDeleting(undefined)}
      >
        <AlertDialogContent tone="danger" confirmText="删除" pending={deletePending}>
          <AlertDialogHeader>
            <AlertDialogTitle>删除 {deleting?.slug}?</AlertDialogTitle>
            <AlertDialogDescription>
              该标签将从所有包含它的密钥中移除。此操作无法撤销。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={async (event) => {
                event.preventDefault();
                if (!deleting) return;
                setDeletePending(true);
                const done = await deleteTag.mutateAsync({ projectId, tagID: deleting.id }).then(
                  () => true,
                  () => false
                );
                setDeletePending(false);
                if (!done) return;
                saved("Tag deleted");
                setDeleting(undefined);
              }}
            >
              删除标签
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
