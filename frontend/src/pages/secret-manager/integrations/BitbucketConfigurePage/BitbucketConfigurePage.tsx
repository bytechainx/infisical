import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { SiBitbucket } from "react-icons/si";
import { zodResolver } from "@hookform/resolvers/zod";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { z } from "zod";

import { createNotification } from "@app/components/notifications";
import { PageTitle } from "@app/components/PageTitle";
import {
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
  Combobox,
  Field,
  FieldError,
  FieldLabel,
  Input,
  Spinner
} from "@app/components/v3";
import { ROUTE_PATHS } from "@app/const/routes";
import { useOrganization, useProject } from "@app/context";
import {
  useCreateIntegration,
  useGetIntegrationAuthApps,
  useGetIntegrationAuthBitbucketWorkspaces
} from "@app/hooks/api";
import { useGetIntegrationAuthBitbucketEnvironments } from "@app/hooks/api/integrationAuth/queries";
import { IntegrationsListPageTabs } from "@app/types/integrations";

enum BitbucketScope {
  Repo = "repo",
  Env = "environment"
}

const ScopeOptions = [
  {
    label: "仓库",
    value: BitbucketScope.Repo
  },
  {
    label: "部署环境",
    value: BitbucketScope.Env
  }
];

const formSchema = z
  .object({
    secretPath: z.string().default("/"),
    sourceEnvironment: z.object({ name: z.string(), slug: z.string() }),
    targetRepo: z.object({ name: z.string(), appId: z.string().optional() }).nullish(),
    targetWorkspace: z.object({ name: z.string(), slug: z.string() }),
    targetEnvironment: z.object({ name: z.string(), uuid: z.string() }).nullish(),
    scope: z.object({ label: z.string(), value: z.nativeEnum(BitbucketScope) })
  })
  .superRefine((val, ctx) => {
    if (!val.targetWorkspace) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["targetWorkspace"],
        message: "Bitbucket Workspace required"
      });
    }

    if (!val.targetRepo) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["targetRepo"],
        message: "Bitbucket Repo required"
      });
    }

    if (val.scope.value === BitbucketScope.Env && !val.targetEnvironment) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["targetEnvironment"],
        message: "Bitbucket Deployment Environment required"
      });
    }
  });

type TFormData = z.infer<typeof formSchema>;

export const BitbucketConfigurePage = () => {
  const navigate = useNavigate();
  const createIntegration = useCreateIntegration();
  const { currentOrg } = useOrganization();
  const { watch, control, handleSubmit, setValue, reset } = useForm<TFormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      secretPath: "/"
    }
  });

  const bitbucketWorkspace = watch("targetWorkspace");
  const bitbucketRepo = watch("targetRepo");

  const integrationAuthId = useSearch({
    from: ROUTE_PATHS.SecretManager.Integratons.BitbucketConfigurePage.id,
    select: (el) => el.integrationAuthId
  });
  const { currentProject } = useProject();

  const { data: bitbucketWorkspaces, isPending: isBitbucketWorkspacesLoading } =
    useGetIntegrationAuthBitbucketWorkspaces((integrationAuthId as string) ?? "");

  const { data: bitbucketRepos, isPending: isBitbucketReposLoading } = useGetIntegrationAuthApps({
    integrationAuthId: (integrationAuthId as string) ?? "",
    workspaceSlug: bitbucketWorkspace?.slug
  });

  const { data: bitbucketEnvironments, isPending: isBitbucketEnvironmentsLoading } =
    useGetIntegrationAuthBitbucketEnvironments(
      {
        integrationAuthId: (integrationAuthId as string) ?? "",
        workspaceSlug: bitbucketWorkspace?.slug ?? "",
        repoSlug: bitbucketRepo?.appId ?? ""
      },
      { enabled: Boolean(bitbucketWorkspace?.slug && bitbucketRepo?.appId) }
    );

  const onSubmit = async ({
    targetRepo,
    sourceEnvironment,
    targetWorkspace,
    secretPath,
    targetEnvironment,
    scope
  }: TFormData) => {
    if (!targetRepo || !targetWorkspace) return;

    await createIntegration.mutateAsync({
      integrationAuthId,
      isActive: true,
      app: targetRepo.name,
      appId: targetRepo.appId,
      sourceEnvironment: sourceEnvironment.slug,
      targetEnvironment: targetWorkspace.name,
      targetEnvironmentId: targetWorkspace.slug,
      ...(scope.value === BitbucketScope.Env &&
        targetEnvironment && {
          targetService: targetEnvironment.name,
          targetServiceId: targetEnvironment.uuid
        }),
      secretPath
    });

    createNotification({
      type: "success",
      text: "集成创建成功"
    });
    navigate({
      to: "/organizations/$orgId/projects/secret-management/$projectId/integrations",
      params: {
        orgId: currentOrg.id,
        projectId: currentProject.id
      },
      search: {
        selectedTab: IntegrationsListPageTabs.NativeIntegrations
      }
    });
  };

  useEffect(() => {
    if (
      bitbucketWorkspace ||
      bitbucketRepo ||
      !bitbucketRepos ||
      !bitbucketWorkspaces ||
      !currentProject
    )
      return;

    reset({
      targetRepo: bitbucketRepos[0],
      targetWorkspace: bitbucketWorkspaces[0],
      sourceEnvironment: currentProject.environments[0],
      secretPath: "/",
      scope: ScopeOptions[0]
    });
  }, [bitbucketWorkspaces, bitbucketRepos, currentProject]);

  if (isBitbucketWorkspacesLoading || isBitbucketReposLoading)
    return (
      <div className="flex h-full w-full items-center justify-center p-24">
        <PageTitle title="配置 Bitbucket 集成" />
        <Spinner />
      </div>
    );

  const scope = watch("scope");

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="flex h-full w-full items-center justify-center"
    >
      <PageTitle title="配置 Bitbucket 集成" />
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>
            <SiBitbucket size="1.2rem" className="mr-2 mb-1 inline-block" />
            Bitbucket 集成
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <Controller
            control={control}
            name="sourceEnvironment"
            render={({ field: { value, onChange }, fieldState: { error } }) => (
              <Field data-invalid={Boolean(error)}>
                <FieldLabel htmlFor="bitbucket-sourceenvironment">项目环境</FieldLabel>
                <Combobox
                  includeMissingSelectedOptions={false}
                  isClearable={false}
                  getOptionValue={(option) => option.slug}
                  value={value}
                  getOptionLabel={(option) => option.name}
                  onValueChange={onChange}
                  options={currentProject?.environments}
                  placeholder="选择项目环境"
                  isDisabled={!currentProject?.environments.length}
                  id="bitbucket-sourceenvironment"
                  isError={Boolean(error)}
                  aria-describedby={error ? "bitbucket-sourceenvironment-error" : undefined}
                />
                {Boolean(error) && (
                  <FieldError id="bitbucket-sourceenvironment-error">{error?.message}</FieldError>
                )}
              </Field>
            )}
          />
          <Controller
            control={control}
            name="secretPath"
            render={({ field: { value, onChange }, fieldState: { error } }) => (
              <Field data-invalid={Boolean(error)}>
                <FieldLabel htmlFor="bitbucket-secretpath">密钥路径</FieldLabel>
                <Input
                  value={value}
                  onChange={onChange}
                  placeholder={"提供路径（默认为 \"/\"）"}
                  id="bitbucket-secretpath"
                  isError={Boolean(error)}
                  aria-describedby={error ? "bitbucket-secretpath-error" : undefined}
                />
              </Field>
            )}
          />
          <Controller
            control={control}
            name="targetWorkspace"
            render={({ field: { value, onChange }, fieldState: { error } }) => (
              <Field data-invalid={Boolean(error)}>
                <FieldLabel htmlFor="bitbucket-targetworkspace">Bitbucket 工作空间</FieldLabel>
                <Combobox
                  includeMissingSelectedOptions={false}
                  isClearable={false}
                  getOptionValue={(option) => option.slug}
                  value={value}
                  getOptionLabel={(option) => option.name}
                  onValueChange={(option) => {
                    onChange(option);
                    setValue("targetRepo", null);
                    setValue("targetEnvironment", null);
                  }}
                  options={bitbucketWorkspaces}
                  placeholder={
                    bitbucketWorkspaces?.length ? "选择工作区..." : "未找到工作空间..."
                  }
                  isLoading={isBitbucketWorkspacesLoading}
                  isDisabled={!bitbucketWorkspaces?.length || isBitbucketWorkspacesLoading}
                  id="bitbucket-targetworkspace"
                  isError={Boolean(error)}
                  aria-describedby={error ? "bitbucket-targetworkspace-error" : undefined}
                />
                {Boolean(error) && (
                  <FieldError id="bitbucket-targetworkspace-error">{error?.message}</FieldError>
                )}
              </Field>
            )}
          />
          <Controller
            control={control}
            name="targetRepo"
            render={({ field: { value, onChange }, fieldState: { error } }) => (
              <Field data-invalid={Boolean(error)}>
                <FieldLabel htmlFor="bitbucket-targetrepo">Bitbucket 仓库</FieldLabel>
                <Combobox
                  includeMissingSelectedOptions={false}
                  isClearable={false}
                  getOptionValue={(option) => option.appId!}
                  value={value}
                  getOptionLabel={(option) => option.name}
                  onValueChange={(option) => {
                    onChange(option);
                    setValue("targetEnvironment", null);
                  }}
                  options={bitbucketRepos}
                  placeholder={
                    bitbucketRepos?.length ? "选择仓库..." : "未找到任何仓库..."
                  }
                  isLoading={isBitbucketReposLoading}
                  isDisabled={!bitbucketRepos?.length || isBitbucketReposLoading}
                  id="bitbucket-targetrepo"
                  isError={Boolean(error)}
                  aria-describedby={error ? "bitbucket-targetrepo-error" : undefined}
                />
                {Boolean(error) && (
                  <FieldError id="bitbucket-targetrepo-error">{error?.message}</FieldError>
                )}
              </Field>
            )}
          />
          <Controller
            control={control}
            name="scope"
            render={({ field: { value, onChange }, fieldState: { error } }) => (
              <Field data-invalid={Boolean(error)}>
                <FieldLabel htmlFor="bitbucket-scope">范围</FieldLabel>
                <Combobox
                  includeMissingSelectedOptions={false}
                  isClearable={false}
                  value={value}
                  getOptionValue={(option) => option.value}
                  getOptionLabel={(option) => option.label}
                  onValueChange={onChange}
                  options={ScopeOptions}
                  id="bitbucket-scope"
                  isError={Boolean(error)}
                  aria-describedby={error ? "bitbucket-scope-error" : undefined}
                />
                {Boolean(error) && (
                  <FieldError id="bitbucket-scope-error">{error?.message}</FieldError>
                )}
              </Field>
            )}
          />
          {scope?.value === BitbucketScope.Env && (
            <Controller
              control={control}
              name="targetEnvironment"
              render={({ field: { value, onChange }, fieldState: { error } }) => (
                <Field data-invalid={Boolean(error)}>
                  <FieldLabel htmlFor="bitbucket-targetenvironment">
                    Bitbucket 部署环境
                  </FieldLabel>
                  <Combobox
                    includeMissingSelectedOptions={false}
                    isClearable={false}
                    getOptionValue={(option) => option.uuid}
                    value={value}
                    getOptionLabel={(option) => option.name}
                    onValueChange={onChange}
                    options={bitbucketEnvironments}
                    placeholder={
                      bitbucketEnvironments?.length
                        ? "选择环境..."
                        : "未找到环境..."
                    }
                    isLoading={isBitbucketEnvironmentsLoading && Boolean(bitbucketRepo)}
                    isDisabled={!bitbucketEnvironments?.length || isBitbucketEnvironmentsLoading}
                    id="bitbucket-targetenvironment"
                    isError={Boolean(error)}
                    aria-describedby={error ? "bitbucket-targetenvironment-error" : undefined}
                  />
                  {Boolean(error) && (
                    <FieldError id="bitbucket-targetenvironment-error">{error?.message}</FieldError>
                  )}
                </Field>
              )}
            />
          )}
        </CardContent>
        <CardFooter className="justify-end">
          <Button
            type="submit"
            isPending={createIntegration.isPending}
            isDisabled={createIntegration.isPending || !bitbucketRepos?.length}
            variant="project"
          >
            创建集成
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
};
