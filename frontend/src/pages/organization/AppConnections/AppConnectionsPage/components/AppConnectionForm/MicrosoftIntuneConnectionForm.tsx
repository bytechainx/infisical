import { Controller, FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Info } from "lucide-react";
import { z } from "zod";

import {
  Button,
  Field,
  FieldError,
  FieldLabel,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SheetFooter,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { APP_CONNECTION_MAP, getAppConnectionMethodDetails } from "@app/helpers/appConnections";
import { useScopeVariant } from "@app/hooks";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import {
  MicrosoftIntuneConnectionMethod,
  TMicrosoftIntuneConnection
} from "@app/hooks/api/appConnections/types/microsoft-intune-connection";
import { microsoftIntuneConnectionFormSchema as formSchema } from "@app/lib/schemas/app-connections";

import { useAppConnectionForm, useAppConnectionFormDirtyState } from "./AppConnectionFormContext";
import { GenericAppConnectionsFields } from "./GenericAppConnectionFields";

type FormData = z.infer<typeof formSchema>;

type Props = {
  appConnection?: TMicrosoftIntuneConnection;
  onSubmit: (formData: FormData) => Promise<void>;
};

export const MicrosoftIntuneConnectionForm = ({ appConnection, onSubmit }: Props) => {
  const isUpdate = Boolean(appConnection);
  const { onCancel } = useAppConnectionForm();

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: appConnection
      ? {
          name: appConnection.name,
          description: appConnection.description,
          app: AppConnection.MicrosoftIntune,
          method: MicrosoftIntuneConnectionMethod.ClientSecret,
          credentials: {
            tenantId: appConnection.credentials.tenantId,
            clientId: appConnection.credentials.clientId,
            clientSecret: ""
          }
        }
      : {
          app: AppConnection.MicrosoftIntune,
          method: MicrosoftIntuneConnectionMethod.ClientSecret,
          credentials: {
            tenantId: "",
            clientId: "",
            clientSecret: ""
          }
        }
  });

  const {
    handleSubmit,
    control,
    formState: { isSubmitting, isDirty }
  } = form;

  useAppConnectionFormDirtyState(isDirty);

  const scopeVariant = useScopeVariant();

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
                    {APP_CONNECTION_MAP[AppConnection.MicrosoftIntune].name}。此字段创建后无法更改。
                  </TooltipContent>
                </Tooltip>
              </FieldLabel>
              <Select disabled={isUpdate} value={value} onValueChange={(val) => onChange(val)}>
                <SelectTrigger id="method" className="w-full" isError={Boolean(error)}>
                  <SelectValue placeholder="选择连接方式..." />
                </SelectTrigger>
                <SelectContent position="popper">
                  {Object.values(MicrosoftIntuneConnectionMethod).map((method) => {
                    return (
                      <SelectItem value={method} key={method}>
                        {getAppConnectionMethodDetails(method).name}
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
          name="credentials.tenantId"
          control={control}
          render={({ field, fieldState: { error } }) => (
            <Field className="mb-4">
              <FieldLabel htmlFor="credentials.tenantId">
                租户 ID
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Info />
                  </TooltipTrigger>
                  <TooltipContent className="max-w-sm">
                    该应用程序的 Microsoft Entra (Azure AD) 租户 ID。
                  </TooltipContent>
                </Tooltip>
              </FieldLabel>
              <Input
                {...field}
                id="credentials.tenantId"
                placeholder="00000000-0000-0000-0000-000000000000"
                isError={Boolean(error)}
              />
              <FieldError errors={[error]} />
            </Field>
          )}
        />

        <Controller
          name="credentials.clientId"
          control={control}
          render={({ field, fieldState: { error } }) => (
            <Field className="mb-4">
              <FieldLabel htmlFor="credentials.clientId">
                客户端 ID
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Info />
                  </TooltipTrigger>
                  <TooltipContent className="max-w-sm">
                    已授予 Intune SCEP 质询验证权限的 Entra 应用注册的应用程序（客户端）ID。
                  </TooltipContent>
                </Tooltip>
              </FieldLabel>
              <Input
                {...field}
                id="credentials.clientId"
                placeholder="00000000-0000-0000-0000-000000000000"
                isError={Boolean(error)}
              />
              <FieldError errors={[error]} />
            </Field>
          )}
        />

        <Controller
          name="credentials.clientSecret"
          control={control}
          render={({ field, fieldState: { error } }) => (
            <Field className="mb-4">
              <FieldLabel htmlFor="credentials.clientSecret">
                客户端密钥
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Info />
                  </TooltipTrigger>
                  <TooltipContent className="max-w-sm">
                    Entra 应用注册的客户端密钥。
                  </TooltipContent>
                </Tooltip>
              </FieldLabel>
              <Input
                {...field}
                id="credentials.clientSecret"
                type="password"
                placeholder="~JzD8e6S.tH~w8XRaNnKcb7W1fM4rCns7FY"
                isError={Boolean(error)}
              />
              <FieldError errors={[error]} />
            </Field>
          )}
        />

        <SheetFooter className="sticky bottom-0 -mx-4 items-center border-t bg-popover">
          <Button
            type="submit"
            variant={scopeVariant}
            isPending={isSubmitting}
            isDisabled={isSubmitting || (!isUpdate && !isDirty)}
          >
            {isUpdate ? "重新连接到 Microsoft Intune" : "连接到 Microsoft Intune"}
          </Button>
          <Button type="button" variant="outline" onClick={onCancel} isDisabled={isSubmitting}>
            取消
          </Button>
        </SheetFooter>
      </form>
    </FormProvider>
  );
};
