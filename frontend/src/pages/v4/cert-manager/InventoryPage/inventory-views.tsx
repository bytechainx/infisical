import { useState } from "react";
import { useDiscardChangesGuard } from "@infisical/cipher/hooks/use-discard-changes-guard";
import type { FilterBarFilter } from "@infisical/cipher/patterns/filter-bar";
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
import { ButtonGroup } from "@infisical/cipher/ui/button-group";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@infisical/cipher/ui/dropdown-menu";
import { Field } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";
import { MultiStep } from "@infisical/cipher/ui/multi-step";
import { Switch } from "@infisical/cipher/ui/switch";

import {
  ProjectPermissionActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import type {
  TCertificateInventoryView,
  TInventoryViewFilters,
  TListInventoryViewsResponse,
  TSystemView,
  TSystemViewFilters
} from "@app/hooks/api/certificateInventoryViews/types";
import {
  PkiApplicationResourceActions,
  PkiApplicationResourceSub
} from "@app/hooks/api/pkiApplications/types";

import { useProjectPermission } from "../../access/permissions";
import { failed, readableFailure, saved } from "../../access/toast";
import { RESTRICTED } from "../../access/ui";
import { useV4Adapter } from "../../data/adapters";
import type { PkiApplicationPermission } from "../../data/pki-applications/contract";
import { useV4Session } from "../../data/session/contract";
import { filterValueToMetadata, metadataToFilterValue } from "./inventory-filters";
import { VIEW_ALGORITHM_FILTERS } from "./view-key-algorithms";

export type InventoryView = {
  filters: FilterBarFilter[];
  includeDeleted: boolean;
};

type ViewFilters = TInventoryViewFilters & Omit<TSystemViewFilters, "status">;

const listOf = (value?: string | string[]) => {
  if (!value) return [];
  return Array.isArray(value) ? value : value.split(",");
};

const dateValue = (value: string | Date) => {
  if (value instanceof Date) return value.toISOString().split("T")[0];
  const relative = value.match(/^\+(\d+)d$/);
  if (!relative) return value.split("T")[0];
  const date = new Date();
  date.setDate(date.getDate() + Number(relative[1]));
  return date.toISOString().split("T")[0];
};

const viewToFilters = (viewId: string, view: ViewFilters): InventoryView => {
  const filters: FilterBarFilter[] = [];
  const add = (field: string, values: string[]) => {
    if (values.length) filters.push({ field, values });
  };
  const addDate = (field: string, operator: "before" | "after", value?: string | Date) => {
    if (value) filters.push({ field, operator, values: [dateValue(value)] });
  };
  add("status", listOf(view.status));
  addDate("notAfter", "before", view.notAfterTo);
  addDate("notAfter", "after", view.notAfterFrom);
  addDate("notBefore", "before", view.notBeforeTo);
  addDate("notBefore", "after", view.notBeforeFrom);
  add("enrollmentType", view.enrollmentTypes ?? []);
  const algorithmFilter = VIEW_ALGORITHM_FILTERS[viewId];
  if (algorithmFilter) filters.push(algorithmFilter);
  else {
    add("keyAlgorithm", listOf(view.keyAlgorithm));
    add("excludeKeyAlgorithm", view.excludeKeyAlgorithm ?? []);
  }
  add("keySize", (view.keySizes ?? []).map(String));
  add("caId", view.caIds ?? []);
  add("profileId", view.profileIds ?? []);
  add("source", listOf(view.source));
  add("applicationId", view.applicationIds ?? []);
  if (view.metadata?.length) add("metadata", [metadataToFilterValue(view.metadata)]);
  return { filters, includeDeleted: Boolean(view.includeDeleted) };
};

const filtersToView = ({ filters, includeDeleted }: InventoryView): TInventoryViewFilters => {
  const view: TInventoryViewFilters = includeDeleted ? { includeDeleted } : {};
  filters.forEach(({ field, operator, values }) => {
    if (!values.length) return;
    if (field === "notAfter" || field === "notBefore") {
      const [date] = values;
      view[`${field}${operator === "after" ? "From" : "To"}`] = date;
      return;
    }
    if (field === "status") view.status = values.join(",");
    if (field === "enrollmentType") view.enrollmentTypes = values;
    if (field === "keyAlgorithm") view.keyAlgorithm = values;
    if (field === "excludeKeyAlgorithm") view.excludeKeyAlgorithm = values;
    if (field === "keySize") view.keySizes = values.map(Number);
    if (field === "source") view.source = values;
    if (field === "caId") view.caIds = values;
    if (field === "profileId") view.profileIds = values;
    if (field === "applicationId") view.applicationIds = values;
    if (field === "metadata") view.metadata = filterValueToMetadata(values[0]);
  });
  return view;
};

const SaveViewDialog = ({
  applicationId,
  current,
  onClose,
  onSaved
}: {
  applicationId?: string;
  current: InventoryView;
  onClose: () => void;
  onSaved: (viewId: string) => void;
}) => {
  const create = useV4Adapter("certificates").useCreateInventoryView();
  const [name, setName] = useState("");
  const [isShared, setIsShared] = useState(false);
  const { requestDiscard, discardDialogProps } = useDiscardChangesGuard({
    isDirty: name.trim() !== "" || isShared,
    onDiscard: onClose
  });

  const submit = async () => {
    const trimmed = name.trim();
    const view = await create
      .mutateAsync({ name: trimmed, filters: filtersToView(current), isShared, applicationId })
      .catch(readableFailure("Couldn't save the view"));
    saved(`View ${trimmed} saved`);
    onSaved(view.id);
    onClose();
  };

  return (
    <>
      <MultiStep
        variant="dialog"
        completeVariant="accent"
        title="另存为视图"
        open
        onOpenChange={(next) => {
          if (next || create.isPending) return;
          requestDiscard();
        }}
        completeLabel="Save view"
        onComplete={submit}
        steps={[
          {
            title: "查看",
            disabledReason: name.trim() ? undefined : "Enter a name",
            content: (
              <Stack gap={16}>
                <Field label="名称">
                  <Input
                    value={name}
                    maxLength={255}
                    onChange={(event) => setName(event.target.value)}
                  />
                </Field>
                <Switch
                  layout="row"
                  label="与团队共享"
                  checked={isShared}
                  onCheckedChange={setIsShared}
                />
              </Stack>
            )
          }
        ]}
      />
      <DiscardChangesAlertDialog
        {...discardDialogProps}
        description="视图名称将会丢失。"
      />
    </>
  );
};

const DeleteViewDialog = ({
  view,
  onClose,
  onDeleted
}: {
  view?: TCertificateInventoryView;
  onClose: () => void;
  onDeleted: () => void;
}) => {
  const remove = useV4Adapter("certificates").useDeleteInventoryView();
  return (
    <AlertDialog open={Boolean(view)} onOpenChange={(next) => !next && onClose()}>
      <AlertDialogContent tone="danger" pending={remove.isPending}>
        <AlertDialogHeader>
          <AlertDialogTitle>{`删除 ${view?.name ?? "view"}？`}</AlertDialogTitle>
          <AlertDialogDescription>
            {view?.isShared
              ? "它将为团队中的所有人移除。此操作无法撤销。"
              : "此操作无法撤销。"}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={async (event) => {
              event.preventDefault();
              if (!view) return;
              try {
                await remove.mutateAsync({ viewId: view.id });
              } catch (failure) {
                failed(`Couldn't delete ${view.name}`, failure);
                return;
              }
              saved(`View ${view.name} deleted`);
              onDeleted();
              onClose();
            }}
          >
            删除视图
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

const groupViews = (data?: TListInventoryViewsResponse) => {
  const systemViews = data?.systemViews ?? [];
  const sharedViews = data?.sharedViews ?? [];
  const customViews = data?.customViews ?? [];
  return {
    systemViews,
    sharedViews,
    customViews,
    all: [...systemViews, ...sharedViews, ...customViews] as (
      | TSystemView
      | TCertificateInventoryView
    )[]
  };
};

const saveBlock = (canCreate: boolean, current: InventoryView) => {
  if (!canCreate) return RESTRICTED;
  if (!current.filters.length && !current.includeDeleted) return "Apply a filter first";
  return undefined;
};

const APPLICATION_VIEW_ACTIONS: Record<ProjectPermissionActions, PkiApplicationResourceActions> = {
  [ProjectPermissionActions.Read]: PkiApplicationResourceActions.Read,
  [ProjectPermissionActions.Create]: PkiApplicationResourceActions.Create,
  [ProjectPermissionActions.Edit]: PkiApplicationResourceActions.Edit,
  [ProjectPermissionActions.Delete]: PkiApplicationResourceActions.Delete
};

export const useInventoryViewBand = ({
  projectId,
  applicationId,
  applicationPermission,
  activeViewId,
  current,
  onSelect
}: {
  projectId: string;
  applicationId?: string;
  applicationPermission?: PkiApplicationPermission["permission"];
  activeViewId: string | null;
  current: InventoryView;
  onSelect: (viewId: string | null, view: InventoryView) => void;
}) => {
  const certificates = useV4Adapter("certificates");
  const { data } = certificates.useInventoryViews(applicationId);
  const update = certificates.useUpdateInventoryView();
  const { user } = useV4Session();
  const { permission } = useProjectPermission(projectId);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<TCertificateInventoryView>();
  const can = (action: ProjectPermissionActions) =>
    applicationPermission
      ? applicationPermission.can(
          APPLICATION_VIEW_ACTIONS[action],
          PkiApplicationResourceSub.CertificateInventoryViews
        )
      : permission.can(action, ProjectPermissionSub.CertificateInventoryViews);

  if (!can(ProjectPermissionActions.Read)) return { bar: {}, dialogs: null };

  const { systemViews, sharedViews, customViews, all } = groupViews(data);
  const active = all.find((view) => view.id === activeViewId);
  const isOwned = (entry: TSystemView | TCertificateInventoryView) =>
    !("isSystem" in entry && entry.isSystem) && entry.createdByUserId === user.id;
  const owned = active && isOwned(active) ? (active as TCertificateInventoryView) : undefined;
  const savedView = active ? viewToFilters(active.id, active.filters as ViewFilters) : undefined;
  const saveReason = saveBlock(can(ProjectPermissionActions.Create), current);
  const edited =
    Boolean(savedView) &&
    (savedView?.includeDeleted !== current.includeDeleted ||
      savedView?.filters.length !== current.filters.length ||
      current.filters.some(
        (filter) =>
          !savedView?.filters.some((entry) => JSON.stringify(entry) === JSON.stringify(filter))
      ));

  const select = (viewId: string) => {
    const view = all.find((entry) => entry.id === viewId);
    if (view) onSelect(view.id, viewToFilters(view.id, view.filters as ViewFilters));
  };

  const toggleShare = async (view: TCertificateInventoryView) => {
    try {
      await update.mutateAsync({ viewId: view.id, isShared: !view.isShared });
      saved(
        view.isShared ? `${view.name} is now personal` : `${view.name} is shared with the team`
      );
    } catch (failure) {
      failed("Couldn't change who can see the view", failure);
    }
  };

  const saveOwned = async (view: TCertificateInventoryView) => {
    try {
      await update.mutateAsync({ viewId: view.id, filters: filtersToView(current) });
      saved(`View ${view.name} saved`);
    } catch (failure) {
      failed(`Couldn't save ${view.name}`, failure);
    }
  };

  const viewActions = (entry: TCertificateInventoryView) => [
    ...(can(ProjectPermissionActions.Edit)
      ? [
          {
            label: entry.isShared ? `将 ${entry.name} 设为个人` : `与团队共享 ${entry.name}`,
            icon: entry.isShared ? ("lock" as const) : ("users" as const),
            onSelect: () => toggleShare(entry)
          }
        ]
      : []),
    ...(can(ProjectPermissionActions.Delete)
      ? [
          {
            label: `删除 ${entry.name}`,
            icon: "trash" as const,
            variant: "destructive" as const,
            onSelect: () => setDeleting(entry)
          }
        ]
      : [])
  ];

  const group = (label: string, views: (TSystemView | TCertificateInventoryView)[]) =>
    views.length ? (
      <>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>{label}</DropdownMenuLabel>
        {views.map((entry) => (
          <DropdownMenuRadioItem
            key={entry.id}
            value={entry.id}
            actions={isOwned(entry) ? viewActions(entry as TCertificateInventoryView) : undefined}
          >
            {entry.name}
          </DropdownMenuRadioItem>
        ))}
      </>
    ) : null;

  const view = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          layout="trigger"
          icon="layers"
          edited={edited}
          style={{ maxWidth: 320 }}
        >
          {active?.name ?? "查看次数"}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" style={{ maxWidth: 360 }}>
        <DropdownMenuRadioGroup value={activeViewId ?? ""} onValueChange={select}>
          <DropdownMenuLabel>系统视图</DropdownMenuLabel>
          {systemViews.map((entry) => (
            <DropdownMenuRadioItem key={entry.id} value={entry.id}>
              {entry.name}
            </DropdownMenuRadioItem>
          ))}
          {group("Shared views", sharedViews)}
          {group("My views", customViews)}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const saveAction = owned ? (
    <ButtonGroup label="保存视图">
      <Button
        variant="outline"

        loading={update.isPending}
        disabledReason={can(ProjectPermissionActions.Edit) ? undefined : RESTRICTED}
        onClick={() => saveOwned(owned)}
      >
        保存视图
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" icon="chev-down" iconOnly>
            更多保存选项
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem disabledReason={saveReason} onSelect={() => setSaving(true)}>
            另存为新视图
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </ButtonGroup>
  ) : (
    <Button variant="outline" disabledReason={saveReason} onClick={() => setSaving(true)}>
      另存为视图
    </Button>
  );

  return {
    bar: {
      view,
      baseline: savedView?.filters,
      onRevert: savedView ? () => onSelect(activeViewId, savedView) : undefined,
      saveAction
    },
    dialogs: (
      <>
        {saving && (
          <SaveViewDialog
            applicationId={applicationId}
            current={current}
            onClose={() => setSaving(false)}
            onSaved={(viewId) => onSelect(viewId, current)}
          />
        )}
        <DeleteViewDialog
          view={deleting}
          onClose={() => setDeleting(undefined)}
          onDeleted={() => {
            if (deleting?.id === activeViewId)
              onSelect("system-default", { filters: [], includeDeleted: false });
          }}
        />
      </>
    )
  };
};
