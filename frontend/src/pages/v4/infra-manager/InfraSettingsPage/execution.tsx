import { useState } from "react";
import { Combobox } from "@infisical/cipher/ui/combobox";
import { Field, FieldGroup } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Select } from "@infisical/cipher/ui/select";
import { SettingsCard } from "@infisical/cipher/ui/settings-card";
import { Skeleton } from "@infisical/cipher/ui/skeleton";

import { GatewayCapability, type TGatewayV2 } from "@app/hooks/api/gateways-v2/types";
import {
  INFRA_ENGINE_DISPLAY,
  INFRA_ENGINES_COMING_SOON,
  InfraEngine
} from "@app/hooks/api/infraManager";

import { useProjectScope } from "../../access/project/scope";
import { useV4Adapter } from "../../data/adapters";
import { GatewayPicker } from "../../networking/gateway-picker";
import { InfraLoadError } from "../resources/load-error";

const canRunIac = (gateway: TGatewayV2) =>
  gateway.capabilities?.[GatewayCapability.IacRuns] === true;

const ExecutionSettingsForm = () => {
  const { projectId } = useProjectScope();
  const { useInfraProject, actions } = useV4Adapter("infraManager");
  const networking = useV4Adapter("networking");
  const { settings } = useInfraProject(projectId);
  const { data: gateways } = networking.useGateways();
  const { data: pools } = networking.usePools();
  const initial = {
    engine: settings.engine,
    engineVersion: settings.engineVersion,
    customImage: settings.customImage,
    customCommand: settings.customCommand,
    gatewayId: settings.executor?.gatewayId ?? null,
    gatewayPoolId: settings.executor?.gatewayPoolId ?? null
  };
  const [draft, setDraft] = useState(initial);
  const [submitted, setSubmitted] = useState(false);
  const set = (patch: Partial<typeof draft>) => setDraft((current) => ({ ...current, ...patch }));
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial);
  const isCustom = draft.engine === InfraEngine.Custom;
  // The seeded demo gateway isn't one the gateway API returns, so the picker can't list it.
  const isSavedExecutorUnlisted =
    Boolean(settings.executor?.gatewayId) &&
    draft.gatewayId === settings.executor?.gatewayId &&
    !gateways?.some((gateway) => gateway.id === draft.gatewayId);
  const errors = {
    executor: !draft.gatewayId && !draft.gatewayPoolId ? "Select a gateway to run on" : undefined,
    customImage: isCustom && !draft.customImage.trim() ? "Required" : undefined,
    customCommand: isCustom && !draft.customCommand.trim() ? "Required" : undefined
  };
  const shown: Partial<typeof errors> = submitted ? errors : {};

  return (
    <SettingsCard
      title="执行"
      description="运行执行的地点以及规划和应用配置的引擎。"
      dirty={dirty}
      onDiscard={() => {
        setDraft(initial);
        setSubmitted(false);
      }}
      onSave={async () => {
        setSubmitted(true);
        if (Object.values(errors).some(Boolean))
          throw new Error("Fix the highlighted fields, then save again.");
        const { gatewayId, gatewayPoolId, ...rest } = draft;
        const name =
          pools?.find((pool) => pool.id === gatewayPoolId)?.name ??
          gateways?.find((gateway) => gateway.id === gatewayId)?.name ??
          settings.executor?.name ??
          "";
        await actions.updateSettings(projectId, {
          ...rest,
          customImage: rest.customImage.trim(),
          customCommand: rest.customCommand.trim(),
          executor: { gatewayId, gatewayPoolId, name }
        });
        setSubmitted(false);
      }}
    >
      <FieldGroup>
        <Field
          label="执行器网关"
          description={
            isSavedExecutorUnlisted
              ? `运行将在 ${settings.executor?.name ?? "the saved gateway"} 上执行。选择其他网关或资源池以进行更改。`
              : "运行将在您网络内部的此网关或网关池上执行。仅列出使用 --iac-runtime 启动的网关。"
          }
          error={shown.executor}
        >
          <GatewayPicker
            label="执行器网关"
            required
            allowIndividualGateways
            filterGateway={canRunIac}
            invalid={Boolean(shown.executor)}
            value={{
              gatewayId: isSavedExecutorUnlisted ? null : draft.gatewayId,
              gatewayPoolId: draft.gatewayPoolId
            }}
            onChange={(value) => set(value)}
          />
        </Field>
        <Field label="引擎">
          {/* v4-check-ignore select-option-count -- one entry per InfraEngine, which has three */}
          <Select
            aria-label="引擎"
            value={draft.engine}
            onChange={(value) => {
              const engine = value as InfraEngine;
              set({ engine, engineVersion: INFRA_ENGINE_DISPLAY[engine].versions[0] ?? "" });
            }}
            options={Object.values(InfraEngine).map((engine) => ({
              value: engine,
              label: INFRA_ENGINE_DISPLAY[engine].label,
              description: INFRA_ENGINE_DISPLAY[engine].description,
              ...(INFRA_ENGINES_COMING_SOON.includes(engine) && engine !== draft.engine
                ? { meta: "Coming soon", disabledReason: "Coming soon" }
                : {})
            }))}
          />
        </Field>
        {isCustom ? (
          <>
            <Field
              label="容器镜像"
              description="网关在每次运行时都会拉取此镜像。"
              error={shown.customImage}
            >
              <Input
                mono
                value={draft.customImage}
                placeholder="ghcr.io/acme/terragrunt:0.67.4"
                invalid={Boolean(shown.customImage)}
                onChange={(event) => set({ customImage: event.target.value })}
              />
            </Field>
            <Field
              label="命令"
              description="以 plan 和 apply 作为首个参数运行。"
              error={shown.customCommand}
            >
              <Input
                mono
                value={draft.customCommand}
                placeholder="terragrunt"
                invalid={Boolean(shown.customCommand)}
                onChange={(event) => set({ customCommand: event.target.value })}
              />
            </Field>
          </>
        ) : (
          <Field label="版本">
            <Combobox
              label="版本"
              value={draft.engineVersion}
              onChange={(engineVersion) => set({ engineVersion })}
              options={INFRA_ENGINE_DISPLAY[draft.engine].versions.map((version) => ({
                value: version,
                label: version
              }))}
            />
          </Field>
        )}
      </FieldGroup>
    </SettingsCard>
  );
};

// The form reads its initial values once, so it mounts only after the settings have loaded.
export const ExecutionSettings = () => {
  const { projectId } = useProjectScope();
  const { isPending, settingsLoadError: loadError } =
    useV4Adapter("infraManager").useInfraProject(projectId);
  if (isPending) return <Skeleton height={240} />;
  // A form built from settings that failed to load would save defaults over the real ones.
  return loadError ? <InfraLoadError message={loadError} /> : <ExecutionSettingsForm />;
};
