import { useState } from "react";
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
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Field } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";
import { SettingsCard } from "@infisical/cipher/ui/settings-card";
import { Switch } from "@infisical/cipher/ui/switch";
import { Textarea } from "@infisical/cipher/ui/textarea";
import { Tooltip } from "@infisical/cipher/ui/tooltip";
import { useQueryClient } from "@tanstack/react-query";
import { addDays, format } from "date-fns";
import { z } from "zod";

import {
  ProjectPermissionActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import { projectTypeToUrlSlug } from "@app/helpers/project";
import { type Project, ProjectType } from "@app/hooks/api/projects/types";
import { secretScanningV2Keys } from "@app/hooks/api/secretScanningV2/queries";

import { useProjectPermission } from "../../access/permissions";
import { useProjectScope } from "../../access/project/scope";
import { failed, saved } from "../../access/toast";
import { copyText } from "../../clipboard";
import { useV4Adapter } from "../../data/adapters";
import { orgHref, useGo } from "../../links";

const noop = () => {};

const RESTRICTED = "Your role doesn't allow this";

const DELETE_CONSEQUENCES: Partial<Record<ProjectType, string>> = {
  [ProjectType.AgentVault]:
    "Running agents and proxies stop working, and its session logs can no longer be viewed."
};

const detailsSchema = z.object({
  name: z.string().min(1, "输入项目名称").max(64, "请使用不超过 64 个字符"),
  slug: z
    .string()
    .min(1, "输入项目 Slug")
    .max(64, "请使用不超过 64 个字符")
    .regex(
      /^[a-z0-9]+(?:[_-][a-z0-9]+)*$/,
      "请使用小写字母和数字，单词之间可使用单个连字符或下划线"
    ),
  description: z.string().trim().max(1024, "最多使用 1024 个字符")
});

type Details = z.infer<typeof detailsSchema>;

const detailsOf = (project: Project): Details => ({
  name: project.name,
  slug: project.slug,
  description: project.description ?? ""
});

const CopyTrailing = ({ value, label, done }: { value: string; label: string; done: string }) => {
  const [copied, setCopied] = useState(false);
  return (
    <Tooltip content={label} side="top">
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        icon={copied ? "check" : "copy"}
        iconOnly
        onClick={async () => {
          if (!(await copyText(value))) return;
          saved(done);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1200);
        }}
      >
        {label}
      </Button>
    </Tooltip>
  );
};

const ProjectDetails = ({ project, canEdit }: { project: Project; canEdit: boolean }) => {
  const updateProject = useV4Adapter("projectSettings").useUpdateProject();
  const [savedDetails, setSavedDetails] = useState(() => detailsOf(project));
  const [draft, setDraft] = useState(savedDetails);
  const dirty =
    draft.name !== savedDetails.name ||
    draft.slug !== savedDetails.slug ||
    draft.description !== savedDetails.description;
  const issues = dirty ? detailsSchema.safeParse(draft).error?.flatten().fieldErrors : undefined;
  return (
    <SettingsCard
      title="项目详情"
      dirty={dirty}
      locked={canEdit ? undefined : RESTRICTED}
      onDiscard={() => setDraft(savedDetails)}
      onSave={async () => {
        if (issues) throw new Error("Fix the highlighted fields, then save again.");
        await updateProject.mutateAsync({
          projectId: project.id,
          newProjectName: draft.name,
          newSlug: draft.slug,
          newProjectDescription: draft.description.trim()
        });
        setSavedDetails(draft);
        saved("Project details saved");
      }}
    >
      <Stack gap={16}>
        <Field label="项目名称" error={issues?.name?.[0]}>
          <Input
            value={draft.name}
            invalid={Boolean(issues?.name)}
            autoComplete="off"
            onChange={(event) => setDraft({ ...draft, name: event.target.value })}
          />
        </Field>
        <Field label="项目 Slug" error={issues?.slug?.[0]}>
          <Input
            mono
            value={draft.slug}
            invalid={Boolean(issues?.slug)}
            autoComplete="off"
            onChange={(event) => setDraft({ ...draft, slug: event.target.value })}
            trailing={
              <CopyTrailing value={draft.slug} label="复制项目 Slug" done="Slug copied" />
            }
          />
        </Field>
        <Field label="项目 ID">
          <Input
            mono
            disabledReason="Project IDs can't be changed"
            value={project.id}
            trailing={
              <CopyTrailing value={project.id} label="复制项目 ID" done="Project ID copied" />
            }
          />
        </Field>
        <Field label="描述" error={issues?.description?.[0]}>
          <Textarea
            rows={3}
            value={draft.description}
            placeholder="此项目的用途"
            aria-invalid={Boolean(issues?.description) || undefined}
            onChange={(event) => setDraft({ ...draft, description: event.target.value })}
          />
        </Field>
      </Stack>
    </SettingsCard>
  );
};

const DeleteProtection = ({ project, canEdit }: { project: Project; canEdit: boolean }) => {
  const updateProject = useV4Adapter("projectSettings").useUpdateProject();
  const [pending, setPending] = useState(false);
  return (
    <Card
      title="删除保护"
      description={
        project.hasDeleteProtection
          ? "已开启。删除此项目前请先关闭。"
          : "已关闭。拥有权限的成员可以删除此项目。"
      }
      action={
        <Switch
          aria-label="删除保护"
          checked={project.hasDeleteProtection}
          disabled={!canEdit || pending}
          onCheckedChange={async (state) => {
            setPending(true);
            try {
              await updateProject.mutateAsync({
                projectId: project.id,
                hasDeleteProtection: state
              });
              saved(`Delete protection turned ${state ? "on" : "off"}`);
            } catch (error) {
              failed("Delete protection was not changed", error);
            } finally {
              setPending(false);
            }
          }}
        />
      }
    />
  );
};

const LeaveProject = ({
  project,
  isDirectMember
}: {
  project: Project;
  isDirectMember: boolean;
}) => {
  const go = useGo();
  const { orgId } = useProjectScope();
  const leaveProject = useV4Adapter("projects").useLeaveProject();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  return (
    <>
      <Card
        title="退出项目"
        description="移除您对此项目及其内容的访问权限。"
        action={
          <Button
            variant="outline"
            size="sm"
            disabledReason={
              isDirectMember
                ? undefined
                : "You're a member through a group. Leave the group to remove access."
            }
            onClick={() => setOpen(true)}
          >
            退出项目
          </Button>
        }
      />
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent confirmText="离开" pending={pending}>
          <AlertDialogHeader>
            <AlertDialogTitle>离开 {project.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              在有人将您重新添加之前，您将失去对此项目及其内容的访问权限。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={async (event) => {
                event.preventDefault();
                setPending(true);
                try {
                  await leaveProject.mutateAsync({ projectId: project.id });
                  setOpen(false);
                  saved(`You left ${project.name}`);
                  go(orgHref(orgId, "/projects"));
                } finally {
                  setPending(false);
                }
              }}
            >
              退出项目
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

const DeleteProject = ({ project, canDelete }: { project: Project; canDelete: boolean }) => {
  const go = useGo();
  const queryClient = useQueryClient();
  const { orgId } = useProjectScope();
  const deleteProject = useV4Adapter("projectSettings").useDeleteProject();
  const [dialog, setDialog] = useState<"schedule" | "delete">();
  const [pending, setPending] = useState(false);
  const isRestorable = project.type === ProjectType.SecretManager;
  const consequence = DELETE_CONSEQUENCES[project.type];
  let blocked: string | undefined;
  if (!canDelete) blocked = RESTRICTED;
  else if (project.hasDeleteProtection)
    blocked = "Turn off delete protection before deleting this project.";

  const run = async (hardDelete: boolean) => {
    setPending(true);
    try {
      await deleteProject.mutateAsync({ projectID: project.id, hardDelete });
      saved(isRestorable && !hardDelete ? "Project scheduled for deletion" : "Project deleted");
      queryClient.removeQueries({ queryKey: secretScanningV2Keys.all });
      setDialog(undefined);
      go(orgHref(orgId, `/projects/${projectTypeToUrlSlug(project.type)}`));
    } finally {
      setPending(false);
    }
  };

  return (
    <>
      <SettingsCard
        tone="danger"
        title="删除项目"
        description={
          isRestorable
            ? "组织管理员可在 14 天内恢复已删除的项目。超过该期限后，项目数据将被永久清除。"
            : "永久删除此项目及其所有数据。"
        }
        actions={
          <Button
            variant="destructive"
            size="sm"
            icon="trash"
            disabledReason={blocked}
            onClick={() => setDialog(isRestorable ? "schedule" : "delete")}
          >
            删除项目
          </Button>
        }
      />
      <AlertDialog
        open={dialog === "schedule"}
        onOpenChange={(open) => !open && setDialog(undefined)}
      >
        <AlertDialogContent tone="danger" pending={pending}>
          <AlertDialogHeader>
            <AlertDialogTitle>计划删除 {project.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              它现在将无法访问，并将于以下日期永久删除{" "}
              {format(addDays(new Date(), 14), "MMM d, yyyy")}。在此之前，组织管理员可以恢复该项目及其密钥、环境和历史记录。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button
              variant="danger-ghost"
              size="sm"
              disabledReason={pending ? "Wait for the deletion to be scheduled" : undefined}
              onClick={() => setDialog("delete")}
            >
              立即删除
            </Button>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={(event) => {
                event.preventDefault();
                run(false);
              }}
            >
              计划删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog
        open={dialog === "delete"}
        onOpenChange={(open) => !open && setDialog(undefined)}
      >
        <AlertDialogContent tone="danger" confirmText="删除" pending={pending}>
          <AlertDialogHeader>
            <AlertDialogTitle>永久删除 {project.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              其所有数据将被删除且无法恢复。
              {consequence ? ` ${consequence}` : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={(event) => {
                event.preventDefault();
                run(isRestorable);
              }}
            >
              删除项目
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

export const ProjectGeneralSettings = ({
  dangerNeedsDeletePermission = false
}: {
  dangerNeedsDeletePermission?: boolean;
}) => {
  const { projectId } = useProjectScope();
  const { data: project, error } = useV4Adapter("projectSettings").useProject(projectId);
  const { permission, isPending } = useProjectPermission(projectId);
  const { data: facts } = useV4Adapter("projectSettings").useMembershipFacts(projectId);
  if (error && !project)
    return (
      <SettingsCard title="项目详情">
        <EmptyState
          size="sm"
          media="bare"
          icon="alert"
          title="无法加载项目设置"
          description="刷新页面后重试。"
        />
      </SettingsCard>
    );
  if (!project || isPending) return <SettingsCard title="项目详情" loading onSave={noop} />;
  const canDeleteProject = permission.can(
    ProjectPermissionActions.Delete,
    ProjectPermissionSub.Project
  );
  const showDanger = !dangerNeedsDeletePermission || canDeleteProject;
  return (
    <Stack gap={24}>
      <ProjectDetails
        key={project.id}
        project={project}
        canEdit={permission.can(ProjectPermissionActions.Edit, ProjectPermissionSub.Project)}
      />
      {showDanger && (
        <>
          <DeleteProtection
            project={project}
            canEdit={permission.can(ProjectPermissionActions.Edit, ProjectPermissionSub.Settings)}
          />
          <LeaveProject project={project} isDirectMember={Boolean(facts?.isDirectMember)} />
          <DeleteProject project={project} canDelete={canDeleteProject} />
        </>
      )}
    </Stack>
  );
};
