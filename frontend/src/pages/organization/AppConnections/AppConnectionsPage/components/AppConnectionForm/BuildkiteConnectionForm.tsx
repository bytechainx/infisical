import { Controller, FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Info } from "lucide-react";
import { z } from "zod";

import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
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
import { BuildkiteConnectionMethod, TBuildkiteConnection } from "@app/hooks/api/appConnections";
import { AppConnection } from "@app/hooks/api/appConnections/enums";

import { AppConnectionFormFooter } from "./AppConnectionFormFooter";
import {
  genericAppConnectionFieldsSchema,
  GenericAppConnectionsFields
} from "./GenericAppConnectionFields";

type Props = {
  appConnection?: TBuildkiteConnection;
  onSubmit: (formData: FormData) => void;
};

const rootSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.Buildkite)
});

const formSchema = z.discriminatedUnion("method", [
  rootSchema.extend({
    method: z.literal(BuildkiteConnectionMethod.ApiToken),
    credentials: z.object({
      apiToken: z.string().trim().min(1, "API 访问令牌为必填项").max(255)
    })
  })
]);

type FormData = z.infer<typeof formSchema>;

export const BuildkiteConnectionForm = ({ appConnection, onSubmit }: Props) => {
  const isUpdate = Boolean(appConnection);

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: appConnection ?? {
      app: AppConnection.Buildkite,
      method: BuildkiteConnectionMethod.ApiToken
    }
  });

  const { handleSubmit, control } = form;

  return (
    <FormProvider {...form}>
      <form onSubmit={handleSubmit(onSubmit)}>
        {!isUpdate && <GenericAppConnectionsFields />}
        <Controller
          name="method"
          control={control}
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <Field className="mb-4">
              <FieldLabel htmlFor="method">
                方式
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Info />
                  </TooltipTrigger>
                  <TooltipContent className="max-w-sm">
                    你想要使用的连接方式{" "}
                    {APP_CONNECTION_MAP[AppConnection.Buildkite].name}。此字段创建后无法更改。
                  </TooltipContent>
                </Tooltip>
              </FieldLabel>
              <Select disabled={isUpdate} value={value} onValueChange={(val) => onChange(val)}>
                <SelectTrigger className="w-full" isError={Boolean(error)} id="method">
                  <SelectValue placeholder="选择连接方式..." />
                </SelectTrigger>
                <SelectContent position="popper">
                  {Object.values(BuildkiteConnectionMethod).map((method) => {
                    return (
                      <SelectItem value={method} key={method}>
                        {getAppConnectionMethodDetails(method).name}{" "}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
              <FieldError errors={[error]} />
            </Field>
          )}
        />
        <Controller
          name="credentials.apiToken"
          control={control}
          shouldUnregister
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <Field className="mb-4">
              <FieldLabel htmlFor="api-token">Buildkite API 访问令牌</FieldLabel>
              <SecretInput
                aria-describedby={error ? "api-token-error" : "api-token-description"}
                isError={Boolean(error)}
                id="api-token"
                value={value}
                onChange={(e) => onChange(e.target.value)}
              />
              <FieldDescription id="api-token-description">
                在 Buildkite 的 Personal settings &amp;gt; API Access Tokens 下创建一个令牌，授予 Organizations、Clusters 和 Pipelines 的 READ 权限，以及 Secrets 的 READ 和 WRITE 权限。
              </FieldDescription>
              <FieldError id="api-token-error" errors={[error]} />
            </Field>
          )}
        />
        <AppConnectionFormFooter
          submitLabel={isUpdate ? "Update Credentials" : "Connect to Buildkite"}
        />
      </form>
    </FormProvider>
  );
};
