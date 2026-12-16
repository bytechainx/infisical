import { Controller, useForm, useWatch } from "react-hook-form";
import { useQuery } from "@tanstack/react-query";
import { ServerIcon } from "lucide-react";

import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  GatewayPicker,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@app/components/v3";
import { useProject } from "@app/context";
import { gatewayPoolsQueryKeys } from "@app/hooks/api/gateway-pools/queries";
import { GatewayCapability, TGatewayV2 } from "@app/hooks/api/gateways-v2/types";
import { gatewaysQueryKeys } from "@app/hooks/api/gateways/queries";
import {
  INFRA_ENGINE_DISPLAY,
  INFRA_ENGINES_COMING_SOON,
  InfraEngine,
  infraManagerActions,
  TInfraSettings,
  useInfraProject
} from "@app/hooks/api/infraManager";

import { runInfraAction } from "../../components/runInfraAction";

type TForm = Pick<TInfraSettings, "engine" | "engineVersion" | "customImage" | "customCommand"> & {
  gatewayId: string | null;
  gatewayPoolId: string | null;
};

const canRunIac = (gateway: TGatewayV2) =>
  gateway.capabilities?.[GatewayCapability.IacRuns] === true;

export const ExecutionSection = () => {
  const { projectId } = useProject();
  const { settings } = useInfraProject(projectId);
  const { data: gateways } = useQuery(gatewaysQueryKeys.listAll());
  const { data: pools } = useQuery(gatewayPoolsQueryKeys.list());

  const {
    control,
    handleSubmit,
    setValue,
    reset,
    formState: { isDirty }
  } = useForm<TForm>({
    defaultValues: {
      engine: settings.engine,
      engineVersion: settings.engineVersion,
      customImage: settings.customImage,
      customCommand: settings.customCommand,
      gatewayId: settings.executor?.gatewayId ?? null,
      gatewayPoolId: settings.executor?.gatewayPoolId ?? null
    }
  });
  const engine = useWatch({ control, name: "engine" });
  const gatewayId = useWatch({ control, name: "gatewayId" });
  const gatewayPoolId = useWatch({ control, name: "gatewayPoolId" });

  const onSubmit = async (data: TForm) => {
    const { gatewayId: nextGatewayId, gatewayPoolId: nextPoolId, ...rest } = data;
    let executorName = settings.executor?.name ?? "";
    if (nextPoolId)
      executorName = pools?.find((pool) => pool.id === nextPoolId)?.name ?? executorName;
    else if (nextGatewayId && nextGatewayId !== settings.executor?.gatewayId) {
      executorName =
        gateways?.find((gateway) => gateway.id === nextGatewayId)?.name ?? executorName;
    }
    const isSaved = await runInfraAction(
      infraManagerActions.updateSettings(projectId, {
        ...rest,
        executor:
          nextGatewayId || nextPoolId
            ? { gatewayId: nextGatewayId, gatewayPoolId: nextPoolId, name: executorName }
            : null
      }),
      "Execution settings saved",
      "Couldn't save execution settings"
    );
    if (isSaved) reset(data);
  };

  // The seeded demo gateway is not a real gateway, so the picker can't list it.
  const isSavedExecutorUnlisted =
    Boolean(settings.executor?.gatewayId) &&
    gatewayId === settings.executor?.gatewayId &&
    !gateways?.some((gateway) => gateway.id === gatewayId);

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <Card>
        <CardHeader>
          <CardTitle>执行</CardTitle>
          <CardDescription>
            规划和应用配置的引擎，以及其运行的网关。
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <Field>
              <FieldLabel>网关</FieldLabel>
              <FieldContent>
                {isSavedExecutorUnlisted && (
                  <div className="flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm">
                    <ServerIcon className="size-4 text-muted" />
                    {settings.executor?.name}
                    <span className="text-muted">（当前）</span>
                  </div>
                )}
                <GatewayPicker
                  isRequired
                  allowIndividualGateways
                  filterGateway={canRunIac}
                  placeholder={
                    isSavedExecutorUnlisted ? "切换到其他网关..." : "选择网关..."
                  }
                  value={{
                    gatewayId: isSavedExecutorUnlisted ? null : gatewayId,
                    gatewayPoolId
                  }}
                  onChange={(value) => {
                    setValue("gatewayId", value.gatewayId, { shouldDirty: true });
                    setValue("gatewayPoolId", value.gatewayPoolId, { shouldDirty: true });
                  }}
                />
                <FieldDescription>
                  运行将在您网络内部的此网关上执行，因此您的云账户和私有模块无需从 Infisical 访问。选择一个网关池可将运行任务分布到多个网关。仅使用{" "}
                  <code>--iac-runtime</code> 已列出。
                </FieldDescription>
              </FieldContent>
            </Field>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Controller
                control={control}
                name="engine"
                render={({ field }) => (
                  <Field>
                    <FieldLabel htmlFor="infra-engine">引擎</FieldLabel>
                    <Select
                      value={field.value}
                      onValueChange={(value) => {
                        const next = value as InfraEngine;
                        field.onChange(next);
                        setValue("engineVersion", INFRA_ENGINE_DISPLAY[next].versions[0] ?? "", {
                          shouldDirty: true
                        });
                      }}
                    >
                      <SelectTrigger id="infra-engine" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent position="popper">
                        {Object.values(InfraEngine).map((value) => (
                          <SelectItem
                            key={value}
                            value={value}
                            disabled={
                              INFRA_ENGINES_COMING_SOON.includes(value) && value !== field.value
                            }
                            description={INFRA_ENGINE_DISPLAY[value].description}
                          >
                            {INFRA_ENGINE_DISPLAY[value].label}
                            {INFRA_ENGINES_COMING_SOON.includes(value) && "（即将推出）"}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                )}
              />
              {engine !== InfraEngine.Custom && (
                <Controller
                  control={control}
                  name="engineVersion"
                  render={({ field }) => (
                    <Field>
                      <FieldLabel htmlFor="infra-engine-version">版本</FieldLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger id="infra-engine-version" className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent position="popper">
                          {INFRA_ENGINE_DISPLAY[engine].versions.map((version, index) => (
                            <SelectItem key={version} value={version}>
                              {version}
                              {index === 0 ? "（最新）" : ""}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>
                  )}
                />
              )}
            </div>

            {engine === InfraEngine.Custom && (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <Controller
                  control={control}
                  name="customImage"
                  rules={{ required: "Enter a container image" }}
                  render={({ field, fieldState }) => (
                    <Field>
                      <FieldLabel htmlFor="infra-custom-image">容器镜像</FieldLabel>
                      <FieldContent>
                        <Input
                          {...field}
                          id="infra-custom-image"
                          placeholder="ghcr.io/acme/terragrunt:0.67.4"
                          autoComplete="off"
                          spellCheck={false}
                          isError={Boolean(fieldState.error)}
                        />
                        <FieldDescription>
                          网关在每次运行时都会拉取此镜像。
                        </FieldDescription>
                        <FieldError>{fieldState.error?.message}</FieldError>
                      </FieldContent>
                    </Field>
                  )}
                />
                <Controller
                  control={control}
                  name="customCommand"
                  rules={{ required: "Enter the command to run" }}
                  render={({ field, fieldState }) => (
                    <Field>
                      <FieldLabel htmlFor="infra-custom-command">命令</FieldLabel>
                      <FieldContent>
                        <Input
                          {...field}
                          id="infra-custom-command"
                          placeholder="terragrunt"
                          autoComplete="off"
                          spellCheck={false}
                          isError={Boolean(fieldState.error)}
                        />
                        <FieldDescription>
                          使用与 Terraform 相同的参数进行调用，例如 plan 和 apply。
                        </FieldDescription>
                        <FieldError>{fieldState.error?.message}</FieldError>
                      </FieldContent>
                    </Field>
                  )}
                />
              </div>
            )}
          </FieldGroup>
        </CardContent>
        <CardFooter className="justify-end">
          <Button type="submit" variant="project" isDisabled={!isDirty}>
            保存
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
};
