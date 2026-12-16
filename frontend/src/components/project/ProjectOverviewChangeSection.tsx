import { useEffect } from "react";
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
  CopyButton,
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  Input,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  TextArea
} from "@app/components/v3";
import { ProjectPermissionActions, ProjectPermissionSub, useProject } from "@app/context";
import { useScopeVariant } from "@app/hooks";
import { useUpdateProject } from "@app/hooks/api";

const baseFormSchema = z.object({
  name: z.string().min(1, "必填").max(64, "过长，最大长度为 64 个字符"),
  slug: z
    .string()
    .min(1, "必填")
    .max(64, "过长，最大长度为 64 个字符")
    .regex(
      /^[a-z0-9]+(?:[_-][a-z0-9]+)*$/,
      "项目 Slug 只能包含小写字母和数字，单词之间可使用单个连字符 (-) 或下划线 (_)。不能以连字符或下划线开头或结尾。"
    ),
  description: z
    .string()
    .trim()
    .max(1024, "描述过长，最大长度为 1024 个字符")
    .optional()
});

type BaseFormData = z.infer<typeof baseFormSchema>;

export const ProjectOverviewChangeSection = () => {
  const { currentProject } = useProject();
  const { mutateAsync, isPending } = useUpdateProject();
  const scopeVariant = useScopeVariant();
  const {
    handleSubmit,
    control,
    reset,
    formState: { isDirty }
  } = useForm<BaseFormData>({ resolver: zodResolver(baseFormSchema) });

  useEffect(() => {
    if (currentProject) {
      reset({
        name: currentProject.name,
        slug: currentProject.slug,
        description: currentProject.description ?? ""
      });
    }
  }, [currentProject, reset]);

  const onFormSubmit = async (data: BaseFormData) => {
    if (!currentProject?.id) return;

    await mutateAsync({
      projectId: currentProject.id,
      newProjectName: data.name,
      newProjectDescription: data.description,
      newSlug: data.slug
    });

    createNotification({
      text: "项目概览更新成功",
      type: "success"
    });
    reset(data);
  };

  return (
    <form onSubmit={handleSubmit(onFormSubmit)} className="mb-6">
      <Card className="gap-0 overflow-hidden p-0">
        <CardHeader className="p-6">
          <CardTitle className="font-alliance">项目概览</CardTitle>
          <CardDescription>更新您的项目名称和描述。</CardDescription>
        </CardHeader>
        <CardContent className="max-w-md px-6 pb-6">
          <FieldGroup>
            <ProjectPermissionCan
              I={ProjectPermissionActions.Edit}
              a={ProjectPermissionSub.Project}
            >
              {(isAllowed) => (
                <Controller
                  defaultValue=""
                  render={({ field, fieldState: { error } }) => (
                    <Field data-invalid={Boolean(error)}>
                      <FieldLabel htmlFor="project-name">项目名称</FieldLabel>
                      <Input
                        id="project-name"
                        placeholder="项目名称"
                        {...field}
                        disabled={!isAllowed || isPending}
                        isError={Boolean(error)}
                        autoComplete="off"
                        name="project-name"
                      />
                      <FieldError>{error?.message}</FieldError>
                    </Field>
                  )}
                  control={control}
                  name="name"
                />
              )}
            </ProjectPermissionCan>

            <ProjectPermissionCan
              I={ProjectPermissionActions.Edit}
              a={ProjectPermissionSub.Project}
            >
              {(isAllowed) => (
                <Controller
                  defaultValue=""
                  render={({ field, fieldState: { error } }) => (
                    <Field data-invalid={Boolean(error)}>
                      <FieldLabel htmlFor="project-slug">项目 Slug</FieldLabel>
                      <InputGroup>
                        <InputGroupInput
                          id="project-slug"
                          placeholder="project-slug"
                          {...field}
                          disabled={!isAllowed || isPending}
                          isError={Boolean(error)}
                          autoComplete="off"
                          name="project-slug"
                        />
                        <InputGroupAddon align="inline-end">
                          <CopyButton value={field.value} ariaLabel="Copy project slug" />
                        </InputGroupAddon>
                      </InputGroup>
                      <FieldError>{error?.message}</FieldError>
                    </Field>
                  )}
                  control={control}
                  name="slug"
                />
              )}
            </ProjectPermissionCan>

            <Field>
              <FieldLabel htmlFor="project-id">项目 ID</FieldLabel>
              <InputGroup>
                <InputGroupInput
                  id="project-id"
                  value={currentProject?.id ?? ""}
                  readOnly
                  className="font-mono text-muted"
                />
                <InputGroupAddon align="inline-end">
                  <CopyButton value={currentProject?.id ?? ""} ariaLabel="Copy project ID" />
                </InputGroupAddon>
              </InputGroup>
            </Field>

            <ProjectPermissionCan
              I={ProjectPermissionActions.Edit}
              a={ProjectPermissionSub.Project}
            >
              {(isAllowed) => (
                <Controller
                  defaultValue=""
                  render={({ field, fieldState: { error } }) => (
                    <Field data-invalid={Boolean(error)}>
                      <FieldLabel htmlFor="project-description">项目描述</FieldLabel>
                      <TextArea
                        id="project-description"
                        placeholder="项目描述"
                        {...field}
                        rows={3}
                        className="resize-none"
                        disabled={!isAllowed || isPending}
                        isError={Boolean(error)}
                      />
                      <FieldError>{error?.message}</FieldError>
                    </Field>
                  )}
                  control={control}
                  name="description"
                />
              )}
            </ProjectPermissionCan>
          </FieldGroup>
        </CardContent>
        <CardFooter className="min-h-8 justify-end border-t border-neutral/15 bg-neutral/5 p-4">
          <ProjectPermissionCan I={ProjectPermissionActions.Edit} a={ProjectPermissionSub.Project}>
            {(isAllowed) => (
              <Button
                variant={scopeVariant}
                size="sm"
                type="submit"
                isPending={isPending}
                isDisabled={!isAllowed || !isDirty}
              >
                保存更改
              </Button>
            )}
          </ProjectPermissionCan>
        </CardFooter>
      </Card>
    </form>
  );
};
