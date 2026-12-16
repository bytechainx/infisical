import { useEffect, useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import {
  faAngleDown,
  faArrowUpRightFromSquare,
  faBookOpen,
  faBugs,
  faCheckCircle,
  faCircleInfo
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { zodResolver } from "@hookform/resolvers/zod";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { motion } from "motion/react";
import { z, ZodIssueCode } from "zod";

import { PageTitle } from "@app/components/PageTitle";
import {
  Badge,
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Field,
  FieldError,
  FieldLabel,
  Input,
  ProviderIcon,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Toggle,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { ROUTE_PATHS } from "@app/const/routes";
import { useOrganization, useProject } from "@app/context";
import {
  useCreateIntegration,
  useGetIntegrationAuthApps,
  useGetIntegrationAuthById,
  useGetIntegrationAuthGithubEnvs,
  useGetIntegrationAuthGithubOrgs
} from "@app/hooks/api";
import { IntegrationsListPageTabs } from "@app/types/integrations";

enum TabSections {
  Connection = "connection",
  Options = "options"
}

const secretsVisibility = [
  {
    value: "selected",
    label: "选择仓库"
  },
  {
    value: "all",
    label: "所有公开仓库"
  },
  {
    value: "private",
    label: "所有私有仓库"
  }
] as const;

const targetEnv = ["github-repo", "github-org", "github-env"] as const;

const schema = z
  .object({
    selectedSourceEnvironment: z.string().trim(),
    secretPath: z.string().trim(),
    secretSuffix: z.string().trim().optional(),
    shouldEnableDelete: z.boolean().optional(),
    scope: z.enum(targetEnv),

    // Explanation: If scope is (github-repo) OR (github-org AND visibility is set to selected), then repoIds is required
    repoId: z.string().optional(),
    repoIds: z.string().array().optional(),
    repoName: z.string().optional(),
    repoOwner: z.string().optional(),
    envId: z.string().optional(),
    orgId: z.string().optional(),
    visibility: z.string().optional()
  })
  .superRefine((data, ctx) => {
    if (data.scope === "github-env") {
      if (!data.repoId) {
        ctx.addIssue({
          code: ZodIssueCode.custom,
          path: ["repoId"],
          message: "Repository is required"
        });
      }
      if (!data.repoName) {
        ctx.addIssue({
          code: ZodIssueCode.custom,
          path: ["repoName"],
          message: "Repository is required"
        });
      }
      if (!data.repoOwner) {
        ctx.addIssue({
          code: ZodIssueCode.custom,
          path: ["repoOwner"],
          message: "Repository is required"
        });
      }
      if (!data.envId) {
        ctx.addIssue({
          code: ZodIssueCode.custom,
          path: ["envId"],
          message: "Environment is required"
        });
      }
    }

    if (data.scope === "github-org") {
      if (!data.orgId) {
        ctx.addIssue({
          code: ZodIssueCode.custom,
          path: ["orgId"],
          message: "Organization is required"
        });
      }
      if (!data.visibility) {
        ctx.addIssue({
          code: ZodIssueCode.custom,
          path: ["visibility"],
          message: "Visibility is required"
        });
      }
    }
  });

type FormData = z.infer<typeof schema>;

export const GithubConfigurePage = () => {
  const navigate = useNavigate();
  const { mutateAsync } = useCreateIntegration();
  const { currentOrg } = useOrganization();
  const { currentProject } = useProject();
  const integrationAuthId = useSearch({
    from: ROUTE_PATHS.SecretManager.Integratons.GithubConfigurePage.id,
    select: (el) => el.integrationAuthId
  });
  const { data: integrationAuth } = useGetIntegrationAuthById(integrationAuthId);

  const { data: integrationAuthApps, isPending: isIntegrationAuthAppsLoading } =
    useGetIntegrationAuthApps({
      integrationAuthId
    });

  const { data: integrationAuthOrgs } = useGetIntegrationAuthGithubOrgs(
    integrationAuthId as string
  );

  const { control, handleSubmit, watch, setValue } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      secretPath: "/",
      scope: "github-repo",
      repoIds: [],
      visibility: "all",
      shouldEnableDelete: false,
      selectedSourceEnvironment: currentProject.environments[0].slug
    }
  });

  const scope = watch("scope");
  const repoId = watch("repoId");
  const repoIds = watch("repoIds") || [];
  const repoName = watch("repoName");
  const repoOwner = watch("repoOwner");
  const selectedOrgId = watch("orgId");

  const { data: integrationAuthGithubEnvs } = useGetIntegrationAuthGithubEnvs(
    integrationAuthId as string,
    repoName || "",
    repoOwner || ""
  );

  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (integrationAuthGithubEnvs && integrationAuthGithubEnvs?.length > 0) {
      setValue("envId", integrationAuthGithubEnvs[0].envId);
    } else {
      setValue("envId", undefined);
    }
  }, [integrationAuthGithubEnvs]);

  const onFormSubmit = async (data: FormData) => {
    try {
      setIsLoading(true);

      if (!integrationAuth?.id) return;

      switch (data.scope) {
        case "github-repo": {
          const targetApps = integrationAuthApps?.filter((integrationAuthApp) =>
            data.repoIds?.includes(String(integrationAuthApp.appId))
          );

          if (!targetApps) return;

          await Promise.all(
            targetApps.map(async (targetApp) => {
              await mutateAsync({
                integrationAuthId: integrationAuth?.id,
                isActive: true,
                scope: data.scope,
                secretPath: data.secretPath,
                sourceEnvironment: data.selectedSourceEnvironment,
                app: targetApp.name, // repo name
                owner: targetApp.owner, // repo owner
                metadata: {
                  secretSuffix: data.secretSuffix,
                  shouldEnableDelete: data.shouldEnableDelete
                }
              });
            })
          );

          break;
        }
        case "github-org":
          await mutateAsync({
            integrationAuthId: integrationAuth?.id,
            isActive: true,
            secretPath: data.secretPath,
            sourceEnvironment: data.selectedSourceEnvironment,
            scope: data.scope,
            owner: integrationAuthOrgs?.find((e) => e.orgId === data.orgId)?.name,
            metadata: {
              githubVisibility: data.visibility,
              githubVisibilityRepoIds: data.repoIds,
              secretSuffix: data.secretSuffix,
              shouldEnableDelete: data.shouldEnableDelete
            }
          });
          break;

        case "github-env":
          await mutateAsync({
            integrationAuthId: integrationAuth?.id,
            isActive: true,
            secretPath: data.secretPath,
            sourceEnvironment: data.selectedSourceEnvironment,
            scope: data.scope,
            app: repoName,
            appId: data.repoId,
            owner: repoOwner,
            targetEnvironmentId: data.envId,
            metadata: {
              secretSuffix: data.secretSuffix,
              shouldEnableDelete: data.shouldEnableDelete
            }
          });
          break;
        default:
          throw new Error("Invalid scope");
      }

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
    } catch {
      // oxlint-disable-next-line no-useless-return
      return;
    } finally {
      setIsLoading(false);
    }
  };

  const selectedOrganization = useMemo(() => {
    if (!integrationAuthApps) return null;

    return integrationAuthApps.filter(
      (authApp) =>
        integrationAuthOrgs?.find((e) => e.orgId === selectedOrgId)?.name === authApp.owner
    );
  }, [selectedOrgId, integrationAuthApps]);

  return integrationAuth && integrationAuthApps ? (
    <div className="flex h-full w-full flex-col items-center justify-center py-4">
      <PageTitle title="配置 GitHub 集成" />
      <Card className="w-full max-w-lg">
        <CardHeader>
          <CardTitle>
            <ProviderIcon icon="GitHub.png" height={30} width={30} alt="GitHub 徽标" />
            <span>GitHub 集成</span>
          </CardTitle>
          <CardDescription>
            选择要将 Infisical 中的哪个环境同步到 GitHub 的环境变量。
          </CardDescription>
          <CardAction>
            <Badge variant="info" asChild>
              <a
                target="_blank"
                rel="noopener noreferrer"
                href="https://infisical.com/docs/integrations/cicd/githubactions"
              >
                <FontAwesomeIcon icon={faBookOpen} />
                文档
                <FontAwesomeIcon icon={faArrowUpRightFromSquare} />
              </a>
            </Badge>
          </CardAction>
        </CardHeader>
        <form className="flex flex-col gap-5" onSubmit={handleSubmit(onFormSubmit)}>
          <CardContent className="flex flex-col gap-5">
            <Tabs defaultValue={TabSections.Connection}>
              <TabsList variant="project">
                <TabsTrigger value={TabSections.Connection}>连接</TabsTrigger>
                <TabsTrigger value={TabSections.Options}>选项</TabsTrigger>
              </TabsList>
              <TabsContent value={TabSections.Connection}>
                <motion.div
                  key="panel-1"
                  transition={{ duration: 0.15 }}
                  initial={{ opacity: 0, translateX: 30 }}
                  animate={{ opacity: 1, translateX: 0 }}
                  exit={{ opacity: 0, translateX: 30 }}
                >
                  <Controller
                    control={control}
                    name="selectedSourceEnvironment"
                    render={({ field: { onChange, ...field }, fieldState: { error } }) => (
                      <Field className="mb-4" data-invalid={Boolean(error)}>
                        <FieldLabel htmlFor="github-selectedsourceenvironment">
                          项目环境
                        </FieldLabel>
                        <Select defaultValue={field.value} onValueChange={onChange}>
                          <SelectTrigger
                            className="w-full"
                            id="github-selectedsourceenvironment"
                            isError={Boolean(error)}
                            aria-describedby={
                              error ? "github-selectedsourceenvironment-error" : undefined
                            }
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {currentProject?.environments.map((sourceEnvironment) => (
                              <SelectItem
                                value={sourceEnvironment.slug}
                                key={`source-environment-${sourceEnvironment.slug}`}
                              >
                                {sourceEnvironment.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {Boolean(error) && (
                          <FieldError id="github-selectedsourceenvironment-error">
                            {error?.message}
                          </FieldError>
                        )}
                      </Field>
                    )}
                  />
                  <Controller
                    control={control}
                    name="secretPath"
                    render={({ field, fieldState: { error } }) => (
                      <Field className="mb-4" data-invalid={Boolean(error)}>
                        <FieldLabel htmlFor="github-secretpath">密钥路径</FieldLabel>
                        <Input
                          {...field}
                          placeholder="请提供路径，默认为 /"
                          id="github-secretpath"
                          isError={Boolean(error)}
                          aria-describedby={error ? "github-secretpath-error" : undefined}
                        />
                        {Boolean(error) && (
                          <FieldError id="github-secretpath-error">{error?.message}</FieldError>
                        )}
                      </Field>
                    )}
                  />
                  <Controller
                    control={control}
                    name="scope"
                    render={({ field: { onChange, ...field }, fieldState: { error } }) => (
                      <Field className="mb-4" data-invalid={Boolean(error)}>
                        <FieldLabel htmlFor="github-scope">范围</FieldLabel>
                        <Select
                          defaultValue={field.value}
                          onValueChange={(e) => {
                            setValue("repoIds", []);
                            onChange(e);
                          }}
                        >
                          <SelectTrigger
                            className="w-full"
                            id="github-scope"
                            isError={Boolean(error)}
                            aria-describedby={error ? "github-scope-error" : undefined}
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="github-org">组织</SelectItem>
                            <SelectItem value="github-repo">仓库</SelectItem>
                            <SelectItem value="github-env">仓库环境</SelectItem>
                          </SelectContent>
                        </Select>
                        {Boolean(error) && (
                          <FieldError id="github-scope-error">{error?.message}</FieldError>
                        )}
                      </Field>
                    )}
                  />
                  {scope === "github-repo" && (
                    <Controller
                      control={control}
                      name="repoIds"
                      render={({ field: { onChange }, fieldState: { error } }) => (
                        <Field className="mb-4" data-invalid={Boolean(error?.message)}>
                          <FieldLabel htmlFor="github-repoids">代码仓库</FieldLabel>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              {integrationAuthApps.length > 0 ? (
                                <Button
                                  variant="outline"
                                  className="w-full justify-between"
                                  id="github-repoids"
                                  aria-invalid={Boolean(error?.message)}
                                  aria-describedby={
                                    error?.message ? "github-repoids-error" : undefined
                                  }
                                >
                                  {repoIds?.length === 1
                                    ? integrationAuthApps?.reduce(
                                        (acc, { appId, name, owner }) =>
                                          repoIds?.[0] === appId ? `${owner}/${name}` : acc,
                                        ""
                                      )
                                    : `已选择 ${repoIds?.length} 个仓库`}
                                  <FontAwesomeIcon icon={faAngleDown} className="text-xs" />
                                </Button>
                              ) : (
                                <Button
                                  variant="outline"
                                  className="w-full justify-between"
                                  id="github-repoids"
                                  aria-invalid={Boolean(error?.message)}
                                  aria-describedby={
                                    error?.message ? "github-repoids-error" : undefined
                                  }
                                >
                                  未找到代码仓库
                                </Button>
                              )}
                            </DropdownMenuTrigger>
                            <DropdownMenuContent
                              align="start"
                              className="min-w-(--radix-dropdown-menu-trigger-width)"
                            >
                              {integrationAuthApps.length > 0 ? (
                                integrationAuthApps.map((integrationAuthApp) => {
                                  const isSelected = repoIds?.includes(
                                    String(integrationAuthApp.appId)
                                  );

                                  return (
                                    <DropdownMenuItem
                                      onClick={() => {
                                        if (repoIds?.includes(String(integrationAuthApp.appId))) {
                                          onChange(
                                            repoIds.filter(
                                              (appId: string) =>
                                                appId !== String(integrationAuthApp.appId)
                                            )
                                          );
                                        } else {
                                          onChange([
                                            ...(repoIds || []),
                                            String(integrationAuthApp.appId)
                                          ]);
                                        }
                                      }}
                                      key={`repos-id-${integrationAuthApp.appId}`}
                                    >
                                      {isSelected ? (
                                        <FontAwesomeIcon
                                          icon={faCheckCircle}
                                          className="pr-0.5 text-project"
                                        />
                                      ) : (
                                        <div className="pl-[1.01rem]" />
                                      )}
                                      {integrationAuthApp.owner}/{integrationAuthApp.name}
                                    </DropdownMenuItem>
                                  );
                                })
                              ) : (
                                <div />
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                          {Boolean(error?.message) && (
                            <FieldError id="github-repoids-error">{error?.message}</FieldError>
                          )}
                        </Field>
                      )}
                    />
                  )}
                  {scope === "github-org" && (
                    <>
                      <Controller
                        control={control}
                        name="orgId"
                        render={({ field: { onChange, ...field }, fieldState: { error } }) => (
                          <Field className="mb-4" data-invalid={Boolean(error?.message)}>
                            <FieldLabel htmlFor="github-orgid">组织</FieldLabel>
                            <Select value={field.value} onValueChange={onChange}>
                              <SelectTrigger
                                className="w-full"
                                id="github-orgid"
                                isError={Boolean(error?.message)}
                                aria-describedby={error?.message ? "github-orgid-error" : undefined}
                              >
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {integrationAuthOrgs &&
                                  integrationAuthOrgs.map(({ name, orgId }) => (
                                    <SelectItem key={`github-organization-${orgId}`} value={orgId}>
                                      {name}
                                    </SelectItem>
                                  ))}
                              </SelectContent>
                            </Select>
                            {Boolean(error?.message) && (
                              <FieldError id="github-orgid-error">
                                {integrationAuthOrgs?.length
                                  ? error?.message
                                  : "未找到组织"}
                              </FieldError>
                            )}
                          </Field>
                        )}
                      />

                      <Controller
                        control={control}
                        name="visibility"
                        render={({ field: { onChange, ...field }, fieldState: { error } }) => (
                          <Field className="mb-4" data-invalid={Boolean(error?.message)}>
                            <FieldLabel htmlFor="github-visibility">
                              可见性
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <button type="button" aria-label="更多信息">
                                    ?
                                  </button>
                                </TooltipTrigger>
                                <TooltipContent>
                                  选择应将密钥同步到的仓库类型。
                                </TooltipContent>
                              </Tooltip>
                            </FieldLabel>
                            <Select value={field.value} onValueChange={onChange}>
                              <SelectTrigger
                                className="w-full"
                                id="github-visibility"
                                isError={Boolean(error?.message)}
                                aria-describedby={
                                  error?.message ? "github-visibility-error" : undefined
                                }
                              >
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {secretsVisibility.map(({ label, value }) => (
                                  <SelectItem key={`github-visibility-${value}`} value={value}>
                                    {label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            {Boolean(error?.message) && (
                              <FieldError id="github-visibility-error">{error?.message}</FieldError>
                            )}
                          </Field>
                        )}
                      />

                      {watch("visibility") === "selected" && (
                        <Controller
                          control={control}
                          name="repoIds"
                          render={({ field: { onChange }, fieldState: { error } }) => (
                            <Field className="mb-4" data-invalid={Boolean(error?.message)}>
                              <FieldLabel htmlFor="github-repoids">
                                已选仓库
                              </FieldLabel>
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  {integrationAuthApps.length > 0 ? (
                                    <Button
                                      variant="outline"
                                      className="w-full justify-between"
                                      id="github-repoids"
                                      aria-invalid={Boolean(error?.message)}
                                      aria-describedby={
                                        error?.message ? "github-repoids-error" : undefined
                                      }
                                    >
                                      {repoIds?.length === 1
                                        ? integrationAuthApps?.reduce(
                                            (acc, { appId, name, owner }) =>
                                              repoIds?.[0] === appId ? `${owner}/${name}` : acc,
                                            ""
                                          )
                                        : `已选择 ${repoIds?.length} 个仓库`}
                                      <FontAwesomeIcon icon={faAngleDown} className="text-xs" />
                                    </Button>
                                  ) : (
                                    <Button
                                      variant="outline"
                                      className="w-full justify-between"
                                      id="github-repoids"
                                      aria-invalid={Boolean(error?.message)}
                                      aria-describedby={
                                        error?.message ? "github-repoids-error" : undefined
                                      }
                                    >
                                      未找到代码仓库
                                    </Button>
                                  )}
                                </DropdownMenuTrigger>
                                <DropdownMenuContent
                                  align="start"
                                  className="min-w-(--radix-dropdown-menu-trigger-width)"
                                >
                                  {selectedOrganization ? (
                                    selectedOrganization.map((integrationAuthApp) => {
                                      const isSelected = repoIds?.includes(
                                        String(integrationAuthApp.appId)
                                      );

                                      return (
                                        <DropdownMenuItem
                                          onClick={() => {
                                            if (
                                              repoIds?.includes(String(integrationAuthApp.appId))
                                            ) {
                                              onChange(
                                                repoIds?.filter(
                                                  (appId: string) =>
                                                    appId !== String(integrationAuthApp.appId)
                                                )
                                              );
                                            } else {
                                              onChange([
                                                ...repoIds,
                                                String(integrationAuthApp.appId)
                                              ]);
                                            }
                                          }}
                                          key={`repos-id-${integrationAuthApp.appId}`}
                                        >
                                          {isSelected ? (
                                            <FontAwesomeIcon
                                              icon={faCheckCircle}
                                              className="pr-0.5 text-project"
                                            />
                                          ) : (
                                            <div className="pl-[1.01rem]" />
                                          )}
                                          {integrationAuthApp.owner}/{integrationAuthApp.name}
                                        </DropdownMenuItem>
                                      );
                                    })
                                  ) : (
                                    <div />
                                  )}
                                </DropdownMenuContent>
                              </DropdownMenu>
                              {Boolean(error?.message) && (
                                <FieldError id="github-repoids-error">{error?.message}</FieldError>
                              )}
                            </Field>
                          )}
                        />
                      )}
                    </>
                  )}
                  {scope === "github-env" && (
                    <Controller
                      control={control}
                      name="repoId"
                      render={({ field: { onChange, ...field }, fieldState: { error } }) => (
                        <Field className="mb-4" data-invalid={Boolean(error)}>
                          <FieldLabel htmlFor="github-repoid">仓库</FieldLabel>
                          <Select
                            value={field.value}
                            onValueChange={(e) => {
                              const selectedRepo = integrationAuthApps.find(
                                (app) => app.appId === e
                              );
                              setValue("repoName", selectedRepo?.name);
                              setValue("repoOwner", selectedRepo?.owner);
                              onChange(e);
                            }}
                          >
                            <SelectTrigger
                              className="w-full"
                              id="github-repoid"
                              isError={Boolean(error)}
                              aria-describedby={error ? "github-repoid-error" : undefined}
                            >
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {integrationAuthApps?.length ? (
                                integrationAuthApps.map((app) => {
                                  return (
                                    <SelectItem
                                      value={app.appId as string}
                                      key={`repo-id-${app.appId}`}
                                    >
                                      {app.owner}/{app.name}
                                    </SelectItem>
                                  );
                                })
                              ) : (
                                <div />
                              )}
                            </SelectContent>
                          </Select>
                          {Boolean(error) && (
                            <FieldError id="github-repoid-error">{error?.message}</FieldError>
                          )}
                        </Field>
                      )}
                    />
                  )}
                  {scope === "github-env" && (
                    <Controller
                      control={control}
                      name="envId"
                      render={({ field: { onChange, ...field }, fieldState: { error } }) => (
                        <Field className="mb-4" data-invalid={Boolean(error?.message)}>
                          <FieldLabel htmlFor="github-envid">环境</FieldLabel>
                          <Select value={field.value} onValueChange={onChange} disabled={!repoId}>
                            <SelectTrigger
                              className="w-full"
                              id="github-envid"
                              isError={Boolean(error?.message)}
                              aria-describedby={error?.message ? "github-envid-error" : undefined}
                            >
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {integrationAuthGithubEnvs?.length ? (
                                integrationAuthGithubEnvs.map((githubEnv) => {
                                  return (
                                    <SelectItem
                                      value={githubEnv.name as string}
                                      key={`env-id-${githubEnv.envId}`}
                                    >
                                      {githubEnv.name}
                                    </SelectItem>
                                  );
                                })
                              ) : (
                                <div />
                              )}
                            </SelectContent>
                          </Select>
                          {Boolean(error?.message) && (
                            <FieldError id="github-envid-error">
                              {integrationAuthGithubEnvs?.length
                                ? error?.message
                                : "未找到环境"}
                            </FieldError>
                          )}
                        </Field>
                      )}
                    />
                  )}
                </motion.div>
              </TabsContent>
              <TabsContent value={TabSections.Options}>
                <motion.div
                  key="panel-1"
                  transition={{ duration: 0.15 }}
                  initial={{ opacity: 0, translateX: -30 }}
                  animate={{ opacity: 1, translateX: 0 }}
                  exit={{ opacity: 0, translateX: 30 }}
                >
                  <div className="mb-5 ml-1">
                    <Controller
                      control={control}
                      name="shouldEnableDelete"
                      render={({ field: { onChange, value } }) => (
                        <Field orientation="horizontal">
                          <FieldLabel htmlFor="delete-github-option">
                            删除 GitHub 中不存在于 Infisical 的密钥
                          </FieldLabel>
                          <Toggle
                            id="delete-github-option"
                            onCheckedChange={(isChecked) => onChange(isChecked)}
                            checked={value}
                            variant="project"
                          />
                        </Field>
                      )}
                    />
                  </div>
                  <Controller
                    control={control}
                    name="secretSuffix"
                    render={({ field, fieldState: { error } }) => (
                      <Field className="mb-4" data-invalid={Boolean(error)}>
                        <FieldLabel htmlFor="github-secretsuffix">
                          在密钥名称后追加...
                        </FieldLabel>
                        <Input
                          {...field}
                          placeholder="为密钥名称提供后缀，默认无后缀"
                          id="github-secretsuffix"
                          isError={Boolean(error)}
                          aria-describedby={error ? "github-secretsuffix-error" : undefined}
                        />
                        {Boolean(error) && (
                          <FieldError id="github-secretsuffix-error">{error?.message}</FieldError>
                        )}
                      </Field>
                    )}
                  />
                </motion.div>
              </TabsContent>
            </Tabs>
          </CardContent>
          <CardFooter className="justify-end">
            <Button type="submit" isPending={isLoading} variant="project">
              创建集成
            </Button>
          </CardFooter>
        </form>
      </Card>
      <div className="mt-6 w-full max-w-md border-t border-border-faint" />
      <div className="mt-6 flex w-full max-w-lg flex-col rounded-md border border-border-control bg-surface-raised p-4">
        <div className="flex flex-row items-center">
          <FontAwesomeIcon icon={faCircleInfo} className="text-xl text-foreground-secondary" />{" "}
          <span className="text-md ml-3 text-foreground">实用提示</span>
        </div>
        <span className="mt-4 text-sm text-label">
          创建集成后，您的密钥将立即开始同步。这可能会导致 Infisical 中的密钥意外覆盖 GitHub 中的现有密钥。
        </span>
      </div>
    </div>
  ) : (
    <div className="flex h-full w-full items-center justify-center">
      <PageTitle title="配置 GitHub 集成" />
      {isIntegrationAuthAppsLoading ? (
        <img
          src="/images/loading/loading.gif"
          height={70}
          width={120}
          alt="infisical loading indicator"
        />
      ) : (
        <div className="flex h-max max-w-md flex-col rounded-md border border-border-control bg-surface-raised p-6 text-center text-foreground-secondary">
          <FontAwesomeIcon icon={faBugs} className="li my-2 inline text-6xl" />
          <p>
            出现问题，请联系{" "}
            <a
              className="inline cursor-pointer text-foreground underline decoration-project underline-offset-4 opacity-80 duration-200 hover:opacity-100"
              target="_blank"
              rel="noopener noreferrer"
              href="mailto:support@infisical.com"
            >
              support@infisical.com
            </a>{" "}
            如果问题仍然存在。
          </p>
        </div>
      )}
    </div>
  );
};
