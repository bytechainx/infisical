import { Controller, FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Info } from "lucide-react";
import { z } from "zod";

import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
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
import { isAzureStorageAccountName } from "@app/helpers/pamRecordingStorage";
import { TAzureBlobStorageConnection } from "@app/hooks/api/appConnections";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import { AzureBlobStorageConnectionMethod } from "@app/hooks/api/appConnections/types/azure-blob-storage-connection";

import { AppConnectionFormFooter } from "./AppConnectionFormFooter";
import {
  genericAppConnectionFieldsSchema,
  GenericAppConnectionsFields
} from "./GenericAppConnectionFields";

type Props = {
  appConnection?: TAzureBlobStorageConnection;
  onSubmit: (formData: FormData) => Promise<void>;
};

const accountNameSchema = z
  .string()
  .trim()
  .min(3, "存储账户名称至少需要 3 个字符")
  .max(24, "存储账户名称不能超过 24 个字符")
  .refine(
    isAzureStorageAccountName,
    "存储账户名称只能包含小写字母和数字"
  );

const rootSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.AzureBlobStorage)
});

const formSchema = z.discriminatedUnion("method", [
  rootSchema.extend({
    method: z.literal(AzureBlobStorageConnectionMethod.ClientSecret),
    credentials: z.object({
      accountName: accountNameSchema,
      tenantId: z.string().trim().uuid("租户 ID 必须是 UUID"),
      clientId: z.string().trim().uuid("客户端 ID 必须是 UUID"),
      clientSecret: z.string().trim().min(1, "客户端密钥为必填项")
    })
  }),
  rootSchema.extend({
    method: z.literal(AzureBlobStorageConnectionMethod.AccessKey),
    credentials: z.object({
      accountName: accountNameSchema,
      accountKey: z.string().trim().min(1, "账户密钥为必填项")
    })
  })
]);

type FormData = z.infer<typeof formSchema>;

export const AzureBlobStorageConnectionForm = ({ appConnection, onSubmit }: Props) => {
  const isUpdate = Boolean(appConnection);

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: appConnection ?? {
      app: AppConnection.AzureBlobStorage,
      method: AzureBlobStorageConnectionMethod.ClientSecret,
      credentials: {
        accountName: "",
        tenantId: "",
        clientId: "",
        clientSecret: ""
      }
    }
  });

  const { handleSubmit, control, watch } = form;
  const method = watch("method");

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
                    {APP_CONNECTION_MAP[AppConnection.AzureBlobStorage].name}。此字段创建后无法更改。
                  </TooltipContent>
                </Tooltip>
              </FieldLabel>
              <Select disabled={isUpdate} value={value} onValueChange={(val) => onChange(val)}>
                <SelectTrigger className="w-full" isError={Boolean(error)}>
                  <SelectValue placeholder="选择连接方式..." />
                </SelectTrigger>
                <SelectContent position="popper">
                  {Object.values(AzureBlobStorageConnectionMethod).map((option) => (
                    <SelectItem value={option} key={option}>
                      {getAppConnectionMethodDetails(option).name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError errors={[error]} />
            </Field>
          )}
        />
        <Controller
          name="credentials.accountName"
          control={control}
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <Field className="mb-4">
              <FieldLabel htmlFor="account-name">存储账户名称</FieldLabel>
              <Input
                id="account-name"
                value={value}
                onChange={(e) => onChange(e.target.value)}
                placeholder="mystorageaccount"
                isError={Boolean(error?.message)}
              />
              <FieldDescription>
                https://&amp;lt;account&amp;gt;.blob.core.windows.net 中的名称。
              </FieldDescription>
              <FieldError errors={[error]} />
            </Field>
          )}
        />
        {method === AzureBlobStorageConnectionMethod.ClientSecret ? (
          <>
            <Controller
              name="credentials.tenantId"
              control={control}
              shouldUnregister
              render={({ field: { value, onChange }, fieldState: { error } }) => (
                <Field className="mb-4">
                  <FieldLabel htmlFor="tenant-id">租户 ID</FieldLabel>
                  <Input
                    id="tenant-id"
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    isError={Boolean(error?.message)}
                  />
                  <FieldError errors={[error]} />
                </Field>
              )}
            />
            <Controller
              name="credentials.clientId"
              control={control}
              shouldUnregister
              render={({ field: { value, onChange }, fieldState: { error } }) => (
                <Field className="mb-4">
                  <FieldLabel htmlFor="client-id">客户端 ID</FieldLabel>
                  <Input
                    id="client-id"
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    isError={Boolean(error?.message)}
                  />
                  <FieldError errors={[error]} />
                </Field>
              )}
            />
            <Controller
              name="credentials.clientSecret"
              control={control}
              shouldUnregister
              render={({ field: { value, onChange }, fieldState: { error } }) => (
                <Field className="mb-4">
                  <FieldLabel htmlFor="client-secret">客户端密钥</FieldLabel>
                  <SecretInput
                    id="client-secret"
                    isError={Boolean(error)}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                  />
                  <FieldDescription>
                    该应用注册需要在存储账户上拥有 Storage Blob Delegator 角色，并在录制容器上拥有 Storage Blob Data Contributor 角色。
                  </FieldDescription>
                  <FieldError errors={[error]} />
                </Field>
              )}
            />
          </>
        ) : (
          <Controller
            name="credentials.accountKey"
            control={control}
            shouldUnregister
            render={({ field: { value, onChange }, fieldState: { error } }) => (
              <Field className="mb-4">
                <FieldLabel htmlFor="account-key">账户密钥</FieldLabel>
                <SecretInput
                  id="account-key"
                  isError={Boolean(error)}
                  value={value}
                  onChange={(e) => onChange(e.target.value)}
                />
                <FieldError errors={[error]} />
              </Field>
            )}
          />
        )}
        <AppConnectionFormFooter
          submitLabel={
            isUpdate
              ? "Update Credentials"
              : `Connect to ${APP_CONNECTION_MAP[AppConnection.AzureBlobStorage].name}`
          }
        />
      </form>
    </FormProvider>
  );
};
