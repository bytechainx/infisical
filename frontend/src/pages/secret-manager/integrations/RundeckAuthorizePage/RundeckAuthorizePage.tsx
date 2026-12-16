import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useNavigate } from "@tanstack/react-router";
import z from "zod";

import { PageTitle } from "@app/components/PageTitle";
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
  FieldLabel,
  Input
} from "@app/components/v3";
import { useOrganization, useProject } from "@app/context";
import { useSaveIntegrationAccessToken } from "@app/hooks/api";

const schema = z.object({
  authToken: z.string().trim().min(1, { message: "Rundeck 身份验证令牌为必填项" }),
  rundeckURL: z.string().trim().min(1, {
    message: "Rundeck URL 为必填项"
  })
});

type FormData = z.infer<typeof schema>;

export const RundeckAuthorizePage = () => {
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);
  const { mutateAsync } = useSaveIntegrationAccessToken();

  const { currentOrg } = useOrganization();
  const { currentProject } = useProject();

  const { control, handleSubmit } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      authToken: "",
      rundeckURL: ""
    }
  });

  const onFormSubmit = async ({ authToken, rundeckURL }: FormData) => {
    try {
      setIsLoading(true);

      const integrationAuth = await mutateAsync({
        workspaceId: currentProject.id,
        integration: "rundeck",
        accessToken: authToken,
        url: rundeckURL.trim()
      });

      setIsLoading(false);
      navigate({
        to: "/organizations/$orgId/projects/secret-management/$projectId/integrations/rundeck/create",
        params: {
          orgId: currentOrg.id,
          projectId: currentProject.id
        },
        search: {
          integrationAuthId: integrationAuth.id
        }
      });
    } catch (err) {
      setIsLoading(false);
      console.error(err);
    }
  };
  return (
    <div className="flex h-full w-full items-center justify-center">
      <PageTitle title="授权 Rundeck 集成" />
      <form onSubmit={handleSubmit(onFormSubmit)} className="w-full max-w-lg">
        <Card>
          <CardHeader>
            <CardTitle>
              <img
                src="/images/integrations/Rundeck.svg"
                height={30}
                width={30}
                alt="Rundeck 徽标"
              />
              Rundeck 集成
              <DocumentationLinkBadge href="https://infisical.com/docs/integrations/cicd/rundeck" />
            </CardTitle>
            <CardDescription>
              添加 URL 和认证令牌后，系统将提示您为特定的 Infisical 项目和环境设置集成。
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <Controller
              control={control}
              name="rundeckURL"
              render={({ field, fieldState: { error } }) => (
                <Field data-invalid={Boolean(error)}>
                  <FieldLabel htmlFor="RundeckAuthorizePage-field-1">URL</FieldLabel>
                  <Input
                    id="RundeckAuthorizePage-field-1"
                    aria-describedby="RundeckAuthorizePage-field-1-feedback"
                    isError={Boolean(error)}
                    {...field}
                    placeholder="https://self-hosted-rundeck.com"
                  />
                  {Boolean(error) && (
                    <FieldError id="RundeckAuthorizePage-field-1-feedback">
                      {error?.message}
                    </FieldError>
                  )}
                </Field>
              )}
            />
            <Controller
              control={control}
              name="authToken"
              render={({ field, fieldState: { error } }) => (
                <Field data-invalid={Boolean(error)}>
                  <FieldLabel htmlFor="RundeckAuthorizePage-field-2">Rundeck 身份验证令牌</FieldLabel>
                  <Input
                    id="RundeckAuthorizePage-field-2"
                    aria-describedby="RundeckAuthorizePage-field-2-feedback"
                    isError={Boolean(error)}
                    {...field}
                    placeholder=""
                  />
                  {Boolean(error) && (
                    <FieldError id="RundeckAuthorizePage-field-2-feedback">
                      {error?.message}
                    </FieldError>
                  )}
                </Field>
              )}
            />
          </CardContent>
          <CardFooter className="justify-end border-t pt-4">
            <Button type="submit" isPending={isLoading} variant="project">
              连接到 Rundeck
            </Button>
          </CardFooter>
        </Card>
      </form>
    </div>
  );
};
