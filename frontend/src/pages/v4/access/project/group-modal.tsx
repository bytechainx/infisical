import { type ReactNode, useState } from "react";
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
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@infisical/cipher/ui/dialog";
import { Field } from "@infisical/cipher/ui/field";
import { Icon } from "@infisical/cipher/ui/icon";
import { Stack } from "@infisical/cipher/ui/layout";
import { Skeleton } from "@infisical/cipher/ui/skeleton";
import { ArrowRightIcon } from "lucide-react";

import { OrgAccessControlTabSections } from "@app/types/org";

import { useV4Adapter } from "../../data/adapters";
import { accessLinks } from "../links";
import { useGo } from "../navigation";
import { useDebounced } from "../org/use-debounced";
import { useOrgId } from "../permissions";
import { roleOptions } from "../roles";
import { failed, saved } from "../toast";
import { accessNoun } from "./product";
import { useProjectScope } from "./scope";

import styles from "./group.module.css";

const REQUIRED = "Required";
const FORM_ID = "add-project-group";
const GROUP_PAGE_SIZE = 100;

const Content = ({ projectId, onClose }: { projectId: string; onClose: () => void }) => {
  const orgId = useOrgId();
  const scope = useProjectScope();
  const go = useGo();
  const access = useV4Adapter("access");
  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebounced(searchInput.trim());
  const orgGroups = access.useOrgGroups({
    organizationId: orgId,
    search: debouncedSearch,
    limit: GROUP_PAGE_SIZE
  });
  const projectGroups = access.useProjectGroups(projectId, scope.projectType);
  const roles = access.useProjectRoles(projectId, scope.projectType);
  const addGroup = access.useAddProjectGroup();
  const [groupId, setGroupId] = useState<string>();
  const [role, setRole] = useState<string>();
  const [submitted, setSubmitted] = useState(false);
  const [pending, setPending] = useState(false);

  const hasSearchTerm = Boolean(searchInput.trim() || debouncedSearch);
  const loading =
    (orgGroups.isPending && !hasSearchTerm) || projectGroups.isPending || roles.isPending;
  const assigned = new Set((projectGroups.data ?? []).map((membership) => membership.group.id));
  const totalOrgGroups = orgGroups.data?.totalCount ?? 0;
  const available = (orgGroups.data?.groups ?? []).filter((group) => !assigned.has(group.id));
  const searching =
    orgGroups.isPending || Boolean(orgGroups.isFetching) || searchInput.trim() !== debouncedSearch;

  const submit = async () => {
    setSubmitted(true);
    if (!groupId || !role) return;
    setPending(true);
    try {
      await addGroup.mutateAsync({ projectId, projectType: scope.projectType, groupId, role });
      saved(`Successfully added group to ${accessNoun(scope.projectType)}`);
      onClose();
    } catch (error) {
      failed(`Failed to add group to ${accessNoun(scope.projectType)}`, error);
    } finally {
      setPending(false);
    }
  };

  const cancel = (
    <Button variant="ghost" onClick={onClose}>
      取消
    </Button>
  );
  let body: ReactNode;
  let footer: ReactNode;
  if (loading) {
    body = (
      <Stack gap={16} role="status" aria-label="正在加载用户组和角色">
        <Stack gap={8}>
          <span>组</span>
          <Skeleton width="100%" height={32} />
        </Stack>
        <Stack gap={8}>
          <span>角色</span>
          <Skeleton width="100%" height={32} />
        </Stack>
      </Stack>
    );
    footer = (
      <>
        {cancel}
        <Button variant="accent" loading>
          添加
        </Button>
      </>
    );
  } else if (!orgGroups.error && !hasSearchTerm && assigned.size >= totalOrgGroups) {
    body = (
      <p className={styles.notice}>
        {totalOrgGroups === 0
          ? "您的组织尚未创建任何用户组。请先在组织级别创建一个用户组。"
          : "所有组织用户组均已添加。请先在组织级别创建其他用户组。"}
      </p>
    );
    footer = (
      <Button
        variant="outline"
        onClick={() => {
          onClose();
          go(accessLinks.org(orgId, OrgAccessControlTabSections.Groups));
        }}
      >
        前往组织用户组
        <Icon icon={ArrowRightIcon} />
      </Button>
    );
  } else {
    const groupError = submitted && !groupId ? REQUIRED : undefined;
    let groupsEmptyText = `The first ${GROUP_PAGE_SIZE} groups are already added. Search by name to find others.`;
    if (hasSearchTerm) groupsEmptyText = "No groups match your search";
    if (orgGroups.error) groupsEmptyText = "Couldn't load groups. Change the search to try again.";
    const roleError = submitted && !role ? REQUIRED : undefined;
    body = (
      <form
        id={FORM_ID}
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <Stack gap={16}>
          <Field
            label="组"
            error={groupError}
            description={
              totalOrgGroups > GROUP_PAGE_SIZE
                ? "按名称搜索未列出的用户组。"
                : undefined
            }
          >
            <Combobox
              label="组"
              placeholder="选择用户组..."
              emptyText={groupsEmptyText}
              loading={searching}
              options={
                searching ? [] : available.map((group) => ({ value: group.id, label: group.name }))
              }
              value={groupId ?? ""}
              invalid={Boolean(groupError)}
              onSearch={setSearchInput}
              onChange={setGroupId}
            />
          </Field>
          <Field label="角色" error={roleError}>
            <Combobox
              label="角色"
              placeholder="选择角色..."
              emptyText="未找到角色"
              options={roleOptions(roles.data ?? [])}
              value={role ?? ""}
              invalid={Boolean(roleError)}
              onChange={setRole}
            />
          </Field>
        </Stack>
      </form>
    );
    footer = (
      <>
        {cancel}
        <Button variant="accent" type="submit" form={FORM_ID} loading={pending}>
          添加
        </Button>
      </>
    );
  }

  return (
    <DialogContent pending={pending}>
      <DialogHeader>
        <DialogTitle>{`将用户组添加到 ${accessNoun(scope.projectType)}`}</DialogTitle>
      </DialogHeader>
      {body}
      <DialogFooter>{footer}</DialogFooter>
    </DialogContent>
  );
};

export const GroupModal = ({
  projectId,
  open,
  onOpenChange
}: {
  projectId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => (
  <Dialog open={open} onOpenChange={onOpenChange}>
    <Content key={String(open)} projectId={projectId} onClose={() => onOpenChange(false)} />
  </Dialog>
);

export const RemoveGroupDialog = ({
  projectId,
  group,
  onOpenChange,
  onRemoved
}: {
  projectId: string;
  group?: { id: string; name: string };
  onOpenChange: (open: boolean) => void;
  onRemoved?: () => void;
}) => {
  const scope = useProjectScope();
  const removeGroup = useV4Adapter("access").useRemoveProjectGroup();
  return (
    <AlertDialog open={Boolean(group)} onOpenChange={onOpenChange}>
      <AlertDialogContent tone="danger" confirmText="移除">
        <AlertDialogHeader>
          <AlertDialogTitle>{`从 ${accessNoun(scope.projectType)} 中移除“${group?.name ?? ""}”？`}</AlertDialogTitle>
          <AlertDialogDescription>
            成员将失去通过此用户组授予的访问权限。您稍后可以重新添加。
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={async () => {
              if (!group) return;
              onOpenChange(false);
              try {
                await removeGroup.mutateAsync({
                  groupId: group.id,
                  projectId,
                  projectType: scope.projectType
                });
                saved(`Successfully removed group from ${accessNoun(scope.projectType)}`);
                onRemoved?.();
              } catch (error) {
                failed(`Failed to remove group from ${accessNoun(scope.projectType)}`, error);
              }
            }}
          >
            移除用户组
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
