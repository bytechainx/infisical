import { useFieldArray, useFormContext } from "react-hook-form";
import { PlusIcon, TrashIcon } from "lucide-react";
import { twMerge } from "tailwind-merge";

import {
  Button,
  Field,
  FieldContent,
  FieldError,
  FieldLabel,
  IconButton,
  Input,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger
} from "@app/components/v3";

import { CredentialSourceFields, TCredentialSource } from "./CredentialSourceFields";
import { HeaderRewritingMode, TProxiedServiceForm } from "./schema";

type Props = {
  projectId: string;
  environment: string;
  secretPath: string;
};

export const ProxiedServiceHeaderFields = ({ projectId, environment, secretPath }: Props) => {
  const {
    control,
    register,
    watch,
    setValue,
    clearErrors,
    formState: { errors }
  } = useFormContext<TProxiedServiceForm>();

  const headerMode = watch("headerMode");
  const watchedHeaders = watch("headers");
  const watchedBasicAuth = watch("basicAuth");
  const headerFields = useFieldArray({ control, name: "headers" });

  const setHeaderSource = (i: number, v: TCredentialSource) => {
    setValue(`headers.${i}.secretKey`, v.secretKey ?? "");
    setValue(`headers.${i}.dynamicSecretName`, v.dynamicSecretName ?? "");
    setValue(`headers.${i}.dynamicSecretField`, v.dynamicSecretField ?? "");
  };

  const setBasicAuthSource = (which: "username" | "password", v: TCredentialSource) => {
    setValue(`basicAuth.${which}.secretKey`, v.secretKey ?? "");
    setValue(`basicAuth.${which}.dynamicSecretName`, v.dynamicSecretName ?? "");
    setValue(`basicAuth.${which}.dynamicSecretField`, v.dynamicSecretField ?? "");
  };

  const handleModeChange = (value: string) => {
    setValue("headerMode", value as HeaderRewritingMode);
    // Drop any validation errors from the mode we just left so they neither block
    // navigation nor show up on the now-hidden tab.
    clearErrors(["headers", "basicAuth"]);
  };

  return (
    <div className="flex flex-col gap-3">
      <Tabs value={headerMode} onValueChange={handleModeChange}>
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-sm font-medium">请求头重写</p>
            <p className="mt-1 text-xs text-muted">在每次请求中设置这些请求头。</p>
          </div>
          <TabsList aria-label="请求头重写模式">
            <TabsTrigger value={HeaderRewritingMode.Headers}>自定义请求头</TabsTrigger>
            <TabsTrigger value={HeaderRewritingMode.BasicAuth}>Basic 认证</TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value={HeaderRewritingMode.Headers} className="flex flex-col gap-3">
          <div className="flex flex-col gap-3 rounded-md border border-border bg-container/50 p-4">
            {headerFields.fields.length === 0 && (
              <p className="text-center text-sm text-muted">
                尚未添加请求头。点击下方以添加。
              </p>
            )}
            {headerFields.fields.map((row, i) => (
              <div key={row.id} className="flex items-start gap-3">
                <Field className="flex-1">
                  {i === 0 && <FieldLabel className="text-xs">名称</FieldLabel>}
                  <FieldContent>
                    <Input
                      placeholder="授权"
                      isError={Boolean(errors.headers?.[i]?.headerName)}
                      {...register(`headers.${i}.headerName`)}
                    />
                    <FieldError errors={[errors.headers?.[i]?.headerName]} />
                  </FieldContent>
                </Field>
                <Field className="w-28">
                  {i === 0 && <FieldLabel className="text-xs">前缀</FieldLabel>}
                  <FieldContent>
                    <Input placeholder="Bearer" {...register(`headers.${i}.headerPrefix`)} />
                  </FieldContent>
                </Field>
                <Field className="flex-1">
                  {i === 0 && <FieldLabel className="text-xs">值</FieldLabel>}
                  <FieldContent>
                    <CredentialSourceFields
                      projectId={projectId}
                      environment={environment}
                      secretPath={secretPath}
                      value={{
                        secretKey: watchedHeaders?.[i]?.secretKey,
                        dynamicSecretName: watchedHeaders?.[i]?.dynamicSecretName,
                        dynamicSecretField: watchedHeaders?.[i]?.dynamicSecretField
                      }}
                      onChange={(v) => setHeaderSource(i, v)}
                      isSecretError={Boolean(errors.headers?.[i]?.secretKey)}
                      isFieldError={Boolean(errors.headers?.[i]?.dynamicSecretField)}
                    />
                    <FieldError
                      errors={[
                        errors.headers?.[i]?.secretKey,
                        errors.headers?.[i]?.dynamicSecretField
                      ]}
                    />
                  </FieldContent>
                </Field>
                <IconButton
                  variant="ghost"
                  size="xs"
                  type="button"
                  aria-label="移除请求头"
                  className={twMerge(
                    i === 0 ? "mt-6.5" : "mt-0.5",
                    "transition-transform hover:text-danger"
                  )}
                  onClick={() => headerFields.remove(i)}
                >
                  <TrashIcon className="size-4" />
                </IconButton>
              </div>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="xs"
              type="button"
              onClick={() =>
                headerFields.append({
                  secretKey: "",
                  dynamicSecretName: "",
                  dynamicSecretField: "",
                  headerName: "",
                  headerPrefix: ""
                })
              }
            >
              <PlusIcon className="mr-1 size-4" />
              添加请求头
            </Button>
          </div>
        </TabsContent>

        <TabsContent value={HeaderRewritingMode.BasicAuth}>
          <div className="flex gap-3 rounded-md border border-border bg-container/50 p-4">
            <Field className="flex-1">
              <FieldLabel>用户名</FieldLabel>
              <FieldContent>
                <CredentialSourceFields
                  projectId={projectId}
                  environment={environment}
                  secretPath={secretPath}
                  value={{
                    secretKey: watchedBasicAuth?.username?.secretKey,
                    dynamicSecretName: watchedBasicAuth?.username?.dynamicSecretName,
                    dynamicSecretField: watchedBasicAuth?.username?.dynamicSecretField
                  }}
                  onChange={(v) => setBasicAuthSource("username", v)}
                  isSecretError={Boolean(errors.basicAuth?.username?.secretKey)}
                  isFieldError={Boolean(errors.basicAuth?.username?.dynamicSecretField)}
                />
                <FieldError
                  errors={[
                    errors.basicAuth?.username?.secretKey,
                    errors.basicAuth?.username?.dynamicSecretField
                  ]}
                />
              </FieldContent>
            </Field>
            <Field className="flex-1">
              <FieldLabel>
                密码
                <span className="ml-1 font-normal text-muted">（可选）</span>
              </FieldLabel>
              <FieldContent>
                <CredentialSourceFields
                  projectId={projectId}
                  environment={environment}
                  secretPath={secretPath}
                  value={{
                    secretKey: watchedBasicAuth?.password?.secretKey,
                    dynamicSecretName: watchedBasicAuth?.password?.dynamicSecretName,
                    dynamicSecretField: watchedBasicAuth?.password?.dynamicSecretField
                  }}
                  onChange={(v) => setBasicAuthSource("password", v)}
                  isSecretError={Boolean(errors.basicAuth?.password?.secretKey)}
                  isFieldError={Boolean(errors.basicAuth?.password?.dynamicSecretField)}
                />
                <FieldError
                  errors={[
                    errors.basicAuth?.password?.secretKey,
                    errors.basicAuth?.password?.dynamicSecretField
                  ]}
                />
              </FieldContent>
            </Field>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
};
