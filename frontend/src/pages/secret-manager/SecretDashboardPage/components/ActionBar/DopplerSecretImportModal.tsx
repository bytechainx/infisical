import { useEffect, useMemo } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { InfoIcon } from "lucide-react";
import { z } from "zod";

import {
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Button,
  Combobox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldError,
  FieldLabel
} from "@app/components/v3";
import { TAvailableAppConnection } from "@app/hooks/api/appConnections/types";
import { useGetDopplerConfigs, useGetDopplerProjects } from "@app/hooks/api/migration/queries";
import { TDopplerConfig } from "@app/hooks/api/migration/types";

const schema = z.object({
  connectionId: z.string().min(1, "Doppler 连接为必填项"),
  dopplerProject: z.string().min(1, "Doppler 项目为必填项"),
  dopplerEnvironment: z.string().min(1, "Doppler 配置为必填项")
});

type FormData = z.infer<typeof schema>;

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  connections: TAvailableAppConnection[];
  environment: string;
  secretPath: string;
  onImport: (
    dopplerProject: string,
    dopplerEnvironment: string,
    connectionId: string
  ) => Promise<void>;
};

const QueryOrFormError = ({
  formError,
  isQueryError,
  queryMessage,
  onRetry
}: {
  formError?: string;
  isQueryError: boolean;
  queryMessage: string;
  onRetry: () => void;
}) => {
  if (formError) {
    return <FieldError>{formError}</FieldError>;
  }

  if (!isQueryError) {
    return <FieldError />;
  }

  return (
    <FieldError>
      {queryMessage}{" "}
      <button
        type="button"
        className="underline underline-offset-4 hover:text-foreground"
        onClick={onRetry}
      >
        重试
      </button>
    </FieldError>
  );
};

const formatConfigLabel = (config: TDopplerConfig) => {
  if (config.root) {
    return config.name;
  }
  // Branch configs are named like "env_branch" — show only the branch suffix
  const prefix = `${config.environment}_`;
  const branchName = config.name.startsWith(prefix)
    ? config.name.slice(prefix.length)
    : config.name;
  return branchName;
};

export const DopplerSecretImportModal = ({
  isOpen,
  onOpenChange,
  connections,
  environment,
  secretPath,
  onImport
}: Props) => {
  const {
    control,
    handleSubmit,
    watch,
    reset,
    setValue,
    formState: { isSubmitting }
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      connectionId: "",
      dopplerProject: "",
      dopplerEnvironment: ""
    }
  });

  const connectionId = watch("connectionId");
  const selectedDopplerProject = watch("dopplerProject");

  const showConnectionSelector = connections.length > 1;

  useEffect(() => {
    if (isOpen) {
      const onlyConnection = connections.length === 1 ? connections[0] : null;
      reset({
        connectionId: onlyConnection?.id ?? "",
        dopplerProject: "",
        dopplerEnvironment: ""
      });
    }
  }, [isOpen, reset, connections]);

  const {
    data: dopplerProjects = [],
    isPending: isLoadingProjects,
    isError: isProjectsError,
    refetch: refetchProjects
  } = useGetDopplerProjects(connectionId);
  const {
    data: dopplerConfigs = [],
    isPending: isLoadingConfigs,
    isError: isConfigsError,
    refetch: refetchConfigs
  } = useGetDopplerConfigs(connectionId, selectedDopplerProject || undefined);

  const sortedDopplerConfigs = useMemo(() => {
    return [...dopplerConfigs].sort((a, b) => {
      if (a.environment !== b.environment) {
        return a.environment.localeCompare(b.environment);
      }
      if (a.root !== b.root) {
        return a.root ? -1 : 1;
      }
      return a.name.localeCompare(b.name);
    });
  }, [dopplerConfigs]);

  const handleClose = () => {
    reset();
    onOpenChange(false);
  };

  const onFormSubmit = async (data: FormData) => {
    await onImport(data.dopplerProject, data.dopplerEnvironment, data.connectionId);
    handleClose();
  };

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) reset();
        onOpenChange(open);
      }}
    >
      <DialogContent className="max-w-lg" showCloseButton>
        <DialogHeader>
          <DialogTitle>从 Doppler 导入</DialogTitle>
          <DialogDescription>
            选择一个 Doppler 项目和配置，以将密钥导入当前 Infisical 文件夹。
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <Alert variant="project">
            <InfoIcon />
            <AlertTitle>导入目标</AlertTitle>
            <AlertDescription>
              <p>
                密钥将导入到环境{" "}
                <code className="text-xs">{environment}</code> 位于路径{" "}
                <code className="text-xs">{secretPath}</code>.
              </p>
            </AlertDescription>
          </Alert>

          <form onSubmit={handleSubmit(onFormSubmit)} className="space-y-4">
            {showConnectionSelector && (
              <Controller
                control={control}
                name="connectionId"
                render={({ field, fieldState: { error } }) => (
                  <Field>
                    <FieldLabel htmlFor="doppler-import-connection">Doppler 连接</FieldLabel>
                    <Combobox
                      id="doppler-import-connection"
                      value={
                        connections.find((connection) => connection.id === field.value) ?? null
                      }
                      onValueChange={(connection) => {
                        field.onChange(connection.id);
                        setValue("dopplerProject", "");
                        setValue("dopplerEnvironment", "");
                      }}
                      onClear={() => {
                        field.onChange("");
                        setValue("dopplerProject", "");
                        setValue("dopplerEnvironment", "");
                      }}
                      options={connections}
                      getOptionValue={(option) => option.id}
                      getOptionLabel={(option) => option.name}
                      placeholder="选择 Doppler 连接..."
                      searchPlaceholder="搜索 Doppler 连接..."
                      searchAriaLabel="Search Doppler connections"
                      clearAriaLabel="Clear Doppler connection"
                      emptyMessage="未找到 Doppler 连接。"
                      isError={Boolean(error)}
                      modal
                    />
                    <FieldError>{error?.message}</FieldError>
                  </Field>
                )}
              />
            )}

            <Controller
              control={control}
              name="dopplerProject"
              render={({ field, fieldState: { error } }) => (
                <Field>
                  <FieldLabel htmlFor="doppler-import-project">源项目</FieldLabel>
                  <Combobox
                    id="doppler-import-project"
                    value={dopplerProjects.find((project) => project.slug === field.value) ?? null}
                    onValueChange={(project) => {
                      field.onChange(project.slug);
                      setValue("dopplerEnvironment", "");
                    }}
                    onClear={() => {
                      field.onChange("");
                      setValue("dopplerEnvironment", "");
                    }}
                    options={dopplerProjects}
                    getOptionValue={(option) => option.slug}
                    getOptionLabel={(option) => option.name}
                    getOptionKeywords={(option) => (option.description ? [option.description] : [])}
                    isDisabled={!connectionId}
                    isLoading={Boolean(connectionId) && isLoadingProjects}
                    isError={Boolean(error) || isProjectsError}
                    placeholder={
                      connectionId ? "选择源项目..." : "请先选择连接..."
                    }
                    searchPlaceholder="搜索 Doppler 项目..."
                    searchAriaLabel="Search Doppler projects"
                    clearAriaLabel="Clear source project"
                    emptyMessage={
                      isProjectsError
                        ? "加载 Doppler 项目失败。"
                        : "未找到 Doppler 项目。"
                    }
                    modal
                  />
                  <QueryOrFormError
                    formError={error?.message}
                    isQueryError={isProjectsError}
                    queryMessage="Failed to load Doppler projects."
                    onRetry={() => {
                      refetchProjects();
                    }}
                  />
                </Field>
              )}
            />

            <Controller
              control={control}
              name="dopplerEnvironment"
              render={({ field, fieldState: { error } }) => (
                <Field>
                  <FieldLabel htmlFor="doppler-import-config">源配置</FieldLabel>
                  <Combobox
                    id="doppler-import-config"
                    value={
                      sortedDopplerConfigs.find((config) => config.name === field.value) ?? null
                    }
                    onValueChange={(config) => field.onChange(config.name)}
                    onClear={() => field.onChange("")}
                    options={sortedDopplerConfigs}
                    getOptionValue={(option) => option.name}
                    getOptionLabel={formatConfigLabel}
                    getOptionKeywords={(option) => [option.environment, option.name]}
                    isDisabled={!selectedDopplerProject}
                    isLoading={Boolean(selectedDopplerProject) && isLoadingConfigs}
                    isError={Boolean(error) || isConfigsError}
                    placeholder={
                      selectedDopplerProject
                        ? "选择源配置..."
                        : "请先选择源项目..."
                    }
                    searchPlaceholder="搜索 Doppler 配置..."
                    searchAriaLabel="Search Doppler configs"
                    clearAriaLabel="Clear source config"
                    emptyMessage={
                      isConfigsError
                        ? "加载 Doppler 配置失败。"
                        : "未找到 Doppler 配置。"
                    }
                    modal
                    renderOption={(option) => (
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate">{formatConfigLabel(option)}</span>
                          {option.root && <Badge variant="project">根目录</Badge>}
                        </div>
                        <p className="text-xs leading-4 text-muted">{option.environment}</p>
                      </div>
                    )}
                    renderValue={(option) => (
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="truncate">{formatConfigLabel(option)}</span>
                        {option.root && <Badge variant="project">根目录</Badge>}
                      </span>
                    )}
                  />
                  <QueryOrFormError
                    formError={error?.message}
                    isQueryError={isConfigsError}
                    queryMessage="Failed to load Doppler configs."
                    onRetry={() => {
                      refetchConfigs();
                    }}
                  />
                </Field>
              )}
            />

            <DialogFooter className="gap-2 sm:gap-2">
              <Button type="button" variant="ghost" onClick={handleClose}>
                取消
              </Button>
              <Button
                type="submit"
                variant="project"
                isPending={isSubmitting}
                isDisabled={isSubmitting}
              >
                导入密钥
              </Button>
            </DialogFooter>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
};
