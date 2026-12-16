import { useState } from "react";
import { Combobox } from "@infisical/cipher/ui/combobox";
import { Field, FieldGroup } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";
import { Select } from "@infisical/cipher/ui/select";
import { SettingsCard } from "@infisical/cipher/ui/settings-card";
import { Skeleton } from "@infisical/cipher/ui/skeleton";
import { Switch } from "@infisical/cipher/ui/switch";
import { TagsInput } from "@infisical/cipher/ui/tags-input";
import { useSearch } from "@tanstack/react-router";

import { AppConnection } from "@app/hooks/api/appConnections/enums";
import {
  INFRA_TRIGGER_MODE_DISPLAY,
  InfraTriggerMode,
  InfraVcsProvider,
  type TInfraVcsSettings,
  getInfraWorkingDirectoryError
} from "@app/hooks/api/infraManager";

import { useProjectScope } from "../../access/project/scope";
import { useV4Adapter } from "../../data/adapters";
import { ConnectionField } from "../resources/connection-field";
import { InfraLoadError } from "../resources/load-error";

const EMPTY: TInfraVcsSettings = {
  provider: InfraVcsProvider.GitHub,
  connectionId: "",
  connectionName: "",
  repository: "",
  branch: "main",
  triggerMode: InfraTriggerMode.Always,
  triggerPaths: [],
  tagPattern: "",
  speculativePlansEnabled: true,
  postPlanComments: true
};

// A saved value stays selectable while the list loads or after the installation lost access to it.
const withSaved = (names: string[] | undefined, saved: string) =>
  [...new Set([...(saved ? [saved] : []), ...(names ?? [])])].map((name) => ({
    value: name,
    label: name
  }));

const loadErrorText = (error: unknown) =>
  error
    ? "Couldn't load the list from GitHub. Check that the GitHub App is still installed."
    : undefined;

const VersionControlSettingsForm = () => {
  const { projectId } = useProjectScope();
  const { useInfraProject, useRepositories, useBranches, actions } = useV4Adapter("infraManager");
  const { settings } = useInfraProject(projectId);
  const initial = {
    connected: Boolean(settings.vcs),
    ...(settings.vcs ?? EMPTY),
    workingDirectory: settings.workingDirectory
  };
  const created = useSearch({
    from: "/v4/organizations/$orgId/projects/infra-management/$projectId/settings"
  });
  // Returning from the GitHub authorization flow selects the connection it just created.
  const [draft, setDraft] = useState(
    created.connectionId && created.connectionId !== initial.connectionId
      ? {
          ...initial,
          connected: true,
          connectionId: created.connectionId,
          connectionName: created.connectionName ?? "",
          repository: "",
          branch: ""
        }
      : initial
  );
  const [submitted, setSubmitted] = useState(false);
  const set = (patch: Partial<typeof draft>) => setDraft((current) => ({ ...current, ...patch }));
  const repositories = useRepositories(draft.connected ? draft.connectionId : "");
  const branches = useBranches(
    draft.connected ? draft.connectionId : "",
    draft.connected ? draft.repository : ""
  );
  // A connection's name is a label looked up from its id, so it loading or changing is not an edit.
  // Paths are stored only for the paths trigger.
  const comparable = ({ connectionName: _name, ...rest }: typeof draft) =>
    JSON.stringify({
      ...rest,
      workingDirectory: rest.connected ? rest.workingDirectory : "",
      triggerPaths: rest.triggerMode === InfraTriggerMode.Paths ? rest.triggerPaths : []
    });
  const dirty = comparable(draft) !== comparable(initial);
  const errors = draft.connected
    ? {
        connection: draft.connectionId ? undefined : "Select a connection",
        repository: draft.repository ? undefined : "Select a repository",
        branch: draft.branch ? undefined : "Select a branch",
        workingDirectory: getInfraWorkingDirectoryError(draft.workingDirectory),
        triggerPaths:
          draft.triggerMode === InfraTriggerMode.Paths && draft.triggerPaths.length === 0
            ? "Add at least one path."
            : undefined
      }
    : {};
  const shown: Partial<
    Record<"connection" | "repository" | "branch" | "workingDirectory" | "triggerPaths", string>
  > = submitted ? errors : {};

  return (
    <SettingsCard
      title="版本控制"
      description="连接代码仓库，以便从推送触发运行并为 Pull Request 生成计划。"
      dirty={dirty}
      onDiscard={() => {
        setDraft(initial);
        setSubmitted(false);
      }}
      onSave={async () => {
        setSubmitted(true);
        if (Object.values(errors).some(Boolean))
          throw new Error("Fix the highlighted fields, then save again.");
        const { connected, workingDirectory, ...vcs } = draft;
        await actions.updateSettings(
          projectId,
          connected
            ? {
                workingDirectory: workingDirectory.trim(),
                vcs: { ...vcs, tagPattern: vcs.tagPattern.trim() }
              }
            : { vcs: null }
        );
        setSubmitted(false);
      }}
    >
      <FieldGroup>
        <Switch
          layout="row"
          label="连接仓库"
          description="运行任务从此仓库读取代码。若未指定仓库，则无法启动任何运行。"
          checked={draft.connected}
          onCheckedChange={(connected) => set({ connected })}
        />
        {draft.connected && (
          <>
            <ConnectionField
              app={AppConnection.GitHubIac}
              value={{ id: draft.connectionId, name: draft.connectionName }}
              error={shown.connection}
              onChange={({ id, name }) =>
                set(
                  id === draft.connectionId
                    ? { connectionName: name }
                    : { connectionId: id, connectionName: name, repository: "", branch: "" }
                )
              }
            />
            <Field
              label="仓库"
              description="GitHub App 安装可访问的仓库。"
              error={shown.repository ?? loadErrorText(repositories.error)}
            >
              <Combobox
                label="仓库"
                mono
                placeholder="选择仓库"
                searchPlaceholder="搜索仓库"
                emptyText="此安装无权访问任何仓库。"
                options={withSaved(repositories.data, draft.repository)}
                value={draft.repository}
                loading={repositories.isPending}
                invalid={Boolean(shown.repository)}
                disabledReason={draft.connectionId ? undefined : "Select a connection first"}
                onChange={(repository) => {
                  if (repository !== draft.repository) set({ repository, branch: "" });
                }}
              />
            </Field>
            <Field
              label="分支"
              description="推送到此分支将触发 plan 和 apply 运行。"
              error={shown.branch ?? loadErrorText(branches.error)}
            >
              <Combobox
                label="分支"
                mono
                placeholder="选择分支"
                searchPlaceholder="搜索分支"
                options={withSaved(branches.data, draft.branch)}
                value={draft.branch}
                loading={branches.isPending}
                invalid={Boolean(shown.branch)}
                disabledReason={draft.repository ? undefined : "Select a repository first"}
                onChange={(branch) => set({ branch })}
              />
            </Field>
            <Field
              label="工作目录"
              optional
              description="仓库中存放此项目配置的目录。留空则使用仓库根目录。"
              error={shown.workingDirectory}
            >
              <Input
                mono
                invalid={Boolean(shown.workingDirectory)}
                value={draft.workingDirectory}
                placeholder="infra/environments/prod"
                onChange={(event) => set({ workingDirectory: event.target.value })}
              />
            </Field>
            <Field label="开始运行于">
              {/* v4-check-ignore select-option-count -- one entry per InfraTriggerMode, which has two */}
              <Select
                aria-label="开始运行于"
                value={draft.triggerMode}
                onChange={(value) => set({ triggerMode: value as InfraTriggerMode })}
                options={Object.values(InfraTriggerMode).map((mode) => ({
                  value: mode,
                  label: INFRA_TRIGGER_MODE_DISPLAY[mode].label,
                  description: INFRA_TRIGGER_MODE_DISPLAY[mode].description
                }))}
              />
            </Field>
            {draft.triggerMode === InfraTriggerMode.Paths && (
              <Field
                label="监控路径"
                description="相对于仓库根目录的文件或目录。目录将匹配其下的所有内容。按 Enter 键添加一项。"
                error={shown.triggerPaths}
              >
                <TagsInput
                  label="监控路径"
                  mono
                  placeholder="infra/modules"
                  invalid={Boolean(shown.triggerPaths)}
                  value={draft.triggerPaths}
                  onChange={(triggerPaths) => set({ triggerPaths })}
                />
              </Field>
            )}
            <Switch
              layout="row"
              label="在 Pull Request 上运行推测计划"
              description="为每个以该分支为目标的 Pull Request 生成计划。这些计划无法应用，也不会锁定状态。"
              checked={draft.speculativePlansEnabled}
              onCheckedChange={(speculativePlansEnabled) => set({ speculativePlansEnabled })}
            />
            {draft.speculativePlansEnabled && (
              <Switch
                layout="row"
                label="在 Pull Request 中评论该计划"
                description="发布变更摘要，并附带完整计划的链接。"
                checked={draft.postPlanComments}
                onCheckedChange={(postPlanComments) => set({ postPlanComments })}
              />
            )}
          </>
        )}
      </FieldGroup>
    </SettingsCard>
  );
};

const RunBehaviorSettingsForm = () => {
  const { projectId } = useProjectScope();
  const { useInfraProject, actions } = useV4Adapter("infraManager");
  const { settings } = useInfraProject(projectId);
  const [autoApply, setAutoApply] = useState(settings.autoApply);

  return (
    <SettingsCard
      title="运行行为"
      description="无论运行是如何触发的，其执行计划完成后的后续操作。"
      dirty={autoApply !== settings.autoApply}
      onDiscard={() => setAutoApply(settings.autoApply)}
      onSave={() => actions.updateSettings(projectId, { autoApply })}
    >
      <Switch
        layout="row"
        label="自动应用"
        description="计划成功后立即应用，无需等待人工确认。Pull Request 计划永远不会自动应用，销毁运行也始终会等待确认。"
        checked={autoApply}
        onCheckedChange={setAutoApply}
      />
    </SettingsCard>
  );
};

// The form reads its initial values once, so it mounts only after the settings have loaded.
export const VersionControlSettings = () => {
  const { projectId } = useProjectScope();
  const { isPending, settingsLoadError: loadError } =
    useV4Adapter("infraManager").useInfraProject(projectId);
  if (isPending) return <Skeleton height={240} />;
  // A form built from settings that failed to load would save defaults over the real ones.
  if (loadError) return <InfraLoadError message={loadError} />;
  return (
    <Stack gap={24}>
      <VersionControlSettingsForm />
      <RunBehaviorSettingsForm />
    </Stack>
  );
};
