import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import { createNotification } from "@app/components/notifications";
import { ProjectPermissionCan } from "@app/components/permissions";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  DocumentationLinkBadge,
  Field,
  FieldError,
  TextArea
} from "@app/components/v3";
import { ProjectPermissionSub } from "@app/context";
import { ProjectPermissionSecretScanningConfigActions } from "@app/context/ProjectPermissionContext/types";
import {
  TSecretScanningConfig,
  useUpdateSecretScanningConfig
} from "@app/hooks/api/secretScanningV2";

type Props = {
  config: TSecretScanningConfig;
};

const FormSchema = z.object({
  content: z.string().max(5000, "配置不能超过 5000 个字符").optional()
});

type FormType = z.infer<typeof FormSchema>;

export const SecretScanningConfigForm = ({ config }: Props) => {
  const updateConfig = useUpdateSecretScanningConfig();

  const {
    handleSubmit,
    control,
    formState: { isDirty }
  } = useForm<FormType>({
    resolver: zodResolver(FormSchema),
    defaultValues: {
      content: config.content ?? ""
    }
  });

  const onSubmit = async ({ content }: FormType) => {
    await updateConfig.mutateAsync({
      projectId: config.projectId,
      content: content || null
    });

    createNotification({
      type: "success",
      text: "配置已成功更新"
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <Card>
        <CardHeader>
          <CardTitle>
            扫描配置
            <DocumentationLinkBadge href="https://infisical.com/docs/documentation/platform/secret-scanning/configuration" />
          </CardTitle>
          <CardDescription>配置规则和例外以自定义扫描</CardDescription>
        </CardHeader>
        <CardContent>
          <ProjectPermissionCan
            I={ProjectPermissionSecretScanningConfigActions.Update}
            a={ProjectPermissionSub.SecretScanningConfigs}
          >
            {(isAllowed) => (
              <Controller
                defaultValue=""
                render={({ field, fieldState: { error } }) => (
                  <Field data-invalid={Boolean(error)}>
                    <TextArea
                      aria-label="扫描配置"
                      placeholder={
                        "[extend]\n\nuseDefault = true\n\n# See docs for configuration guide"
                      }
                      {...field}
                      rows={3}
                      className="min-h-144 resize-y"
                      isError={Boolean(error)}
                      disabled={!isAllowed}
                    />
                    <FieldError errors={[error]} />
                  </Field>
                )}
                control={control}
                name="content"
              />
            )}
          </ProjectPermissionCan>
        </CardContent>
        <CardFooter className="justify-end">
          <ProjectPermissionCan
            I={ProjectPermissionSecretScanningConfigActions.Update}
            a={ProjectPermissionSub.SecretScanningConfigs}
          >
            {(isAllowed) => (
              <Button
                variant="ss"
                type="submit"
                isPending={updateConfig.isPending}
                isDisabled={updateConfig.isPending || !isAllowed || !isDirty}
              >
                保存
              </Button>
            )}
          </ProjectPermissionCan>
        </CardFooter>
      </Card>
    </form>
  );
};
