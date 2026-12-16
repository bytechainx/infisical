import { useMemo, useRef, useState } from "react";
import { useDiscardChangesGuard } from "@infisical/cipher/hooks/use-discard-changes-guard";
import { DiscardChangesAlertDialog } from "@infisical/cipher/ui/alert-dialog";
import { Combobox } from "@infisical/cipher/ui/combobox";
import { Field } from "@infisical/cipher/ui/field";
import { Stack } from "@infisical/cipher/ui/layout";
import { MultiStep } from "@infisical/cipher/ui/multi-step";

import { AppConnection } from "@app/hooks/api/appConnections/enums";
import type { TAvailableAppConnection } from "@app/hooks/api/appConnections/types";
import { ExternalMigrationImportStatus, type TDopplerConfig } from "@app/hooks/api/migration/types";
import { ProviderLabel } from "@app/pages/v4/components/provider-label";

import { readableFailure, toast } from "../../../../access/toast";
import { useV4Adapter } from "../../../../data/adapters";

const configLabel = (config: TDopplerConfig) => {
  const prefix = `${config.environment}_`;
  return !config.root && config.name.startsWith(prefix)
    ? config.name.slice(prefix.length)
    : config.name;
};

export function DopplerImportDialog({
  connections,
  projectId,
  environment,
  path,
  onClose
}: {
  connections: TAvailableAppConnection[];
  projectId: string;
  environment: { value: string; label: string };
  path: string;
  onClose: () => void;
}) {
  const adapter = useV4Adapter("secrets");
  const importDoppler = adapter.useImportDopplerSecrets();
  const initialConnection = connections.length === 1 ? connections[0].id : "";
  const [draft, setDraft] = useState({ connectionId: initialConnection, project: "", config: "" });
  const completed = useRef(false);
  const { requestDiscard, discardDialogProps } = useDiscardChangesGuard({
    isDirty: draft.connectionId !== initialConnection || Boolean(draft.project || draft.config),
    onDiscard: onClose
  });
  const projects = adapter.useDopplerProjects(draft.connectionId || undefined);
  const configs = adapter.useDopplerConfigs(
    draft.connectionId || undefined,
    draft.project || undefined
  );
  const configOptions = useMemo(
    () =>
      [...(configs.data ?? [])]
        .sort(
          (a, b) =>
            a.environment.localeCompare(b.environment) ||
            Number(b.root) - Number(a.root) ||
            a.name.localeCompare(b.name)
        )
        .map((config) => ({
          value: config.name,
          label: configLabel(config),
          group: config.environment,
          meta: config.root ? "Root" : undefined
        })),
    [configs.data]
  );

  const submit = async () => {
    completed.current = true;
    try {
      const response = await importDoppler
        .mutateAsync({
          connectionId: draft.connectionId,
          dopplerProject: draft.project,
          dopplerEnvironment: draft.config,
          targetProjectId: projectId,
          targetEnvironment: environment.value,
          targetSecretPath: path
        })
        .catch(readableFailure("Couldn't import secrets from Doppler."));
      toast(
        response.status === ExternalMigrationImportStatus.ApprovalRequired
          ? { title: "密钥变更请求已成功创建，正在等待审批。" }
          : { tone: "ok", title: "成功从 Doppler 导入密钥" }
      );
      onClose();
    } catch (error) {
      completed.current = false;
      throw error;
    }
  };

  return (
    <>
      <MultiStep
        variant="dialog"
        completeVariant="accent"
        open
        title={
          <ProviderLabel kind="app-connection" value={AppConnection.Doppler}>
            从 Doppler 导入
          </ProviderLabel>
        }
        description={`密钥将写入 ${environment.label} 的 ${path}。`}
        onOpenChange={(next) => {
          if (next || completed.current) return;
          requestDiscard();
        }}
        completeLabel="Import secrets"
        onComplete={submit}
        steps={[
          {
            title: "来源",
            validate: () => {
              const fields: Record<string, string> = {};
              if (!draft.connectionId) fields.connection = "Select a Doppler connection";
              if (!draft.project) fields.project = "Select a source project";
              if (!draft.config) fields.config = "Select a source config";
              return Object.keys(fields).length ? { fields } : true;
            },
            content: (
              <Stack gap={16}>
                {connections.length > 1 && (
                  <Field label="Doppler 连接" name="connection">
                    <Combobox
                      label="Doppler 连接"
                      placeholder="选择 Doppler 连接"
                      emptyText="未找到 Doppler 连接"
                      options={connections.map((connection) => ({
                        value: connection.id,
                        label: connection.name
                      }))}
                      value={draft.connectionId}
                      onValueChange={(connectionId) =>
                        setDraft({ connectionId, project: "", config: "" })
                      }
                    />
                  </Field>
                )}
                <Field
                  label="源项目"
                  name="project"
                  error={projects.error ? "Failed to load Doppler projects." : undefined}
                >
                  <Combobox
                    label="源项目"
                    disabled={!draft.connectionId}
                    loading={Boolean(draft.connectionId) && projects.isPending}
                    invalid={Boolean(projects.error)}
                    placeholder={
                      draft.connectionId ? "选择源项目" : "请先选择一个连接"
                    }
                    emptyText="未找到 Doppler 项目"
                    options={(projects.data ?? []).map((project) => ({
                      value: project.slug,
                      label: project.name,
                      description: project.description ?? undefined
                    }))}
                    value={draft.project}
                    onValueChange={(project) =>
                      setDraft((current) => ({ ...current, project, config: "" }))
                    }
                  />
                </Field>
                <Field
                  label="源配置"
                  name="config"
                  error={configs.error ? "Failed to load Doppler configs." : undefined}
                >
                  <Combobox
                    label="源配置"
                    disabled={!draft.project}
                    loading={Boolean(draft.project) && configs.isPending}
                    invalid={Boolean(configs.error)}
                    placeholder={draft.project ? "选择源配置" : "请先选择一个项目"}
                    emptyText="未找到 Doppler 配置"
                    options={configOptions}
                    value={draft.config}
                    onValueChange={(config) => setDraft((current) => ({ ...current, config }))}
                  />
                </Field>
              </Stack>
            )
          }
        ]}
      />
      <DiscardChangesAlertDialog
        {...discardDialogProps}
        title="确定要放弃 Doppler 导入吗？"
        description="您选择的 Doppler 项目和配置将会丢失。"
      />
    </>
  );
}
