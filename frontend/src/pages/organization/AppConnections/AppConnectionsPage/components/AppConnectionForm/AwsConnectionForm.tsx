import { Controller, FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Info } from "lucide-react";
import { z } from "zod";

import {
  Code,
  CopyButton,
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
  Input,
  SecretInput,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { APP_CONNECTION_MAP, getAppConnectionMethodDetails } from "@app/helpers/appConnections";
import { AwsConnectionMethod, TAwsConnection } from "@app/hooks/api/appConnections";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import { ProjectType } from "@app/hooks/api/projects/types";
import { awsConnectionFormSchema as formSchema } from "@app/lib/schemas/app-connections";

import { AppConnectionFormFooter } from "./AppConnectionFormFooter";
import { GenericAppConnectionsFields } from "./GenericAppConnectionFields";

type Props = {
  appConnection?: TAwsConnection;
  onSubmit: (formData: FormData) => Promise<void>;
  projectType?: ProjectType;
  projectId?: string | null;
};

type FormData = z.infer<typeof formSchema>;

const ProjectExternalIdHint = ({ projectId }: { projectId: string }) => {
  return (
    <FieldDescription>
      Infisical 会发送您的{" "}
      <HoverCard openDelay={150} closeDelay={150}>
        <HoverCardTrigger asChild>
          <span className="cursor-help text-foreground underline decoration-muted decoration-dotted underline-offset-4">
            项目 ID
          </span>
        </HoverCardTrigger>
        <HoverCardContent align="start" className="w-auto max-w-sm">
          <p className="text-xs font-medium text-foreground">外部 ID</p>
          <div className="mt-1 flex items-center gap-1">
            <span className="font-mono text-xs">{projectId}</span>
            <CopyButton value={projectId} ariaLabel="Copy project ID" />
          </div>
          <p className="mt-2 text-xs text-muted">
            在角色的信任策略中要求使用 <Code>sts:ExternalId</Code>{" "}
            条件。
          </p>
        </HoverCardContent>
      </HoverCard>{" "}
      作为担任此角色时的 External ID。
    </FieldDescription>
  );
};

export const AwsConnectionForm = ({ appConnection, onSubmit, projectType, projectId }: Props) => {
  const isUpdate = Boolean(appConnection);

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: appConnection ?? {
      app: AppConnection.AWS,
      method: AwsConnectionMethod.AssumeRole
    }
  });

  const { handleSubmit, control, watch } = form;

  const selectedMethod = watch("method");

  return (
    <FormProvider {...form}>
      <form onSubmit={handleSubmit(onSubmit)}>
        {!isUpdate && <GenericAppConnectionsFields />}
        <Controller
          name="method"
          control={control}
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <Field className="mb-4">
              <FieldLabel>
                方式
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Info />
                  </TooltipTrigger>
                  <TooltipContent className="max-w-sm">
                    你想要使用的连接方式{" "}
                    {APP_CONNECTION_MAP[AppConnection.AWS].name}。此字段创建后无法更改。
                  </TooltipContent>
                </Tooltip>
              </FieldLabel>
              <Select disabled={isUpdate} value={value} onValueChange={(val) => onChange(val)}>
                <SelectTrigger className="w-full" isError={Boolean(error)}>
                  <SelectValue placeholder="选择连接方式..." />
                </SelectTrigger>
                <SelectContent position="popper">
                  {Object.values(AwsConnectionMethod).map((method) => (
                    <SelectItem value={method} key={method}>
                      {getAppConnectionMethodDetails(method).name}
                      {method === AwsConnectionMethod.AssumeRole ? "（推荐）" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError errors={[error]} />
            </Field>
          )}
        />
        {selectedMethod === AwsConnectionMethod.AssumeRole ? (
          <>
            <Controller
              name="credentials.roleArn"
              control={control}
              shouldUnregister
              render={({ field: { value, onChange }, fieldState: { error } }) => (
                <Field className="mb-4">
                  <FieldLabel htmlFor="app-connection-aws-role-arn">角色 ARN</FieldLabel>
                  <SecretInput
                    aria-describedby={error ? "app-connection-aws-role-arn-error" : undefined}
                    id="app-connection-aws-role-arn"
                    isError={Boolean(error)}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                  />
                  {projectType === ProjectType.AgentVault && projectId && (
                    <ProjectExternalIdHint projectId={projectId} />
                  )}
                  <FieldError id="app-connection-aws-role-arn-error" errors={[error]} />
                </Field>
              )}
            />
            <Controller
              name="credentials.stsEndpoint"
              control={control}
              shouldUnregister
              render={({ field: { value, onChange }, fieldState: { error } }) => (
                <Field className="mb-4">
                  <FieldLabel>
                    STS 端点 URL <span className="text-muted">（可选）</span>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Info />
                      </TooltipTrigger>
                      <TooltipContent className="max-w-md">
                        覆盖 Infisical 在代入角色时调用的默认 AWS STS 端点。适用于 VPC (PrivateLink)、GovCloud、中国区、FIPS 或固定区域端点。留空则使用默认 AWS STS 端点。
                      </TooltipContent>
                    </Tooltip>
                  </FieldLabel>
                  <Input
                    placeholder="https://sts.amazonaws.com"
                    value={value || ""}
                    onChange={(e) => onChange(e.target.value)}
                    isError={Boolean(error)}
                  />
                  <FieldError errors={[error]} />
                </Field>
              )}
            />
          </>
        ) : (
          <>
            <Controller
              name="credentials.accessKeyId"
              control={control}
              shouldUnregister
              render={({ field: { value, onChange }, fieldState: { error } }) => (
                <Field className="mb-4">
                  <FieldLabel>访问密钥 ID</FieldLabel>
                  <Input
                    placeholder={"*".repeat(20)}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    isError={Boolean(error)}
                  />
                  <FieldError errors={[error]} />
                </Field>
              )}
            />
            <Controller
              name="credentials.secretAccessKey"
              control={control}
              shouldUnregister
              render={({ field: { value, onChange }, fieldState: { error } }) => (
                <Field className="mb-4">
                  <FieldLabel htmlFor="app-connection-aws-secret-access-key">
                    密钥访问密钥
                  </FieldLabel>
                  <SecretInput
                    aria-describedby={
                      error ? "app-connection-aws-secret-access-key-error" : undefined
                    }
                    id="app-connection-aws-secret-access-key"
                    isError={Boolean(error)}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                  />
                  <FieldError id="app-connection-aws-secret-access-key-error" errors={[error]} />
                </Field>
              )}
            />
          </>
        )}
        <AppConnectionFormFooter submitLabel={isUpdate ? "Update Credentials" : "Connect to AWS"} />
      </form>
    </FormProvider>
  );
};
