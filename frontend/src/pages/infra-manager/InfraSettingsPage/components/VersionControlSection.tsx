import { Controller, useForm, useWatch } from "react-hook-form";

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
  Combobox,
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  TagsInput
} from "@app/components/v3";
import { useProject } from "@app/context";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import {
  INFRA_TRIGGER_MODE_DISPLAY,
  infraManagerActions,
  InfraTriggerMode,
  InfraVcsProvider,
  TInfraVcsSettings,
  useInfraBranches,
  useInfraRepositories,
  useInfraProject,
  getInfraWorkingDirectoryError
} from "@app/hooks/api/infraManager";

import { InfraConnectionPicker } from "../../components/InfraConnectionPicker";
import { runInfraAction } from "../../components/runInfraAction";
import { ToggleRow } from "./SettingRow";

const EMPTY: TInfraVcsSettings = {
  provider: InfraVcsProvider.GitHub,
  connectionId: "",
  connectionName: "",
  repository: "",
  branch: "main",
  triggerMode: InfraTriggerMode.Always,
  triggerPaths: [],
  tagPattern: "",
  speculativePlansEnabled: true,
  postPlanComments: true
};

// A saved value stays selectable while the list loads or after the installation lost access to it.
const withSaved = (names: string[] | undefined, saved: string) =>
  [...new Set([...(saved ? [saved] : []), ...(names ?? [])])].map((name) => ({ name }));

const loadErrorText = (error: unknown) =>
  error
    ? "Couldn't load the list from GitHub. Check that the GitHub App is still installed."
    : undefined;

type TForm = TInfraVcsSettings & { workingDirectory: string };

type Props = {
  // The connection the GitHub authorization flow just created, selected when the page reopens.
  createdConnection: { id: string; name: string } | null;
};

export const VersionControlSection = ({ createdConnection }: Props) => {
  const { projectId } = useProject();
  const { settings } = useInfraProject(projectId);
  const saved: TForm = {
    ...(settings.vcs ?? EMPTY),
    workingDirectory: settings.workingDirectory
  };
  const isPreselected = Boolean(createdConnection && createdConnection.id !== saved.connectionId);
  const {
    control,
    handleSubmit,
    setValue,
    reset,
    formState: { isDirty }
  } = useForm<TForm>({
    defaultValues:
      isPreselected && createdConnection
        ? {
            ...saved,
            connectionId: createdConnection.id,
            connectionName: createdConnection.name,
            repository: "",
            branch: ""
          }
        : saved
  });
  const triggerMode = useWatch({ control, name: "triggerMode" });
  const connectionId = useWatch({ control, name: "connectionId" });
  const connectionName = useWatch({ control, name: "connectionName" });
  const repository = useWatch({ control, name: "repository" });
  const repositories = useInfraRepositories(connectionId);
  const branches = useInfraBranches(connectionId, repository);
  const speculativePlansEnabled = useWatch({ control, name: "speculativePlansEnabled" });

  const onSubmit = async ({ workingDirectory, ...vcs }: TForm) => {
    const data = { ...vcs, workingDirectory: workingDirectory.trim() };
    const isSaved = await runInfraAction(
      infraManagerActions.updateSettings(projectId, {
        vcs,
        workingDirectory: data.workingDirectory
      }),
      "Version control settings saved",
      "Couldn't save version control settings"
    );
    if (isSaved) reset(data);
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <Card>
        <CardHeader>
          <CardTitle>
            版本控制
            <Badge variant={settings.vcs ? "success" : "neutral"}>
              {settings.vcs ? "已连接" : "未连接"}
            </Badge>
          </CardTitle>
          <CardDescription>
            连接包含您配置的代码仓库，以便推送时触发运行并为 Pull Request 生成计划。
          </CardDescription>
          {settings.vcs && (
            <CardAction>
              <Button
                type="button"
                variant="outline"
                onClick={async () => {
                  const isDisconnected = await runInfraAction(
                    infraManagerActions.updateSettings(projectId, { vcs: null }),
                    "Repository disconnected",
                    "Couldn't disconnect the repository"
                  );
                  if (isDisconnected)
                    reset({ ...EMPTY, workingDirectory: settings.workingDirectory });
                }}
              >
                断开连接
              </Button>
            </CardAction>
          )}
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Controller
                control={control}
                name="connectionId"
                rules={{ required: "Select a connection" }}
                render={({ fieldState }) => (
                  <Field>
                    <FieldLabel>GitHub 连接</FieldLabel>
                    <FieldContent>
                      <InfraConnectionPicker
                        app={AppConnection.GitHubIac}
                        value={connectionId ? { id: connectionId, name: connectionName } : null}
                        onChange={(connection) => {
                          if (connection.id !== connectionId) {
                            setValue("repository", "", { shouldDirty: true });
                            setValue("branch", "", { shouldDirty: true });
                          }
                          setValue("connectionId", connection.id, {
                            shouldDirty: true,
                            shouldValidate: true
                          });
                          setValue("connectionName", connection.name, { shouldDirty: true });
                        }}
                        isError={Boolean(fieldState.error)}
                      />
                      <FieldError>{fieldState.error?.message}</FieldError>
                    </FieldContent>
                  </Field>
                )}
              />
              <Controller
                control={control}
                name="repository"
                rules={{ required: "Select a repository" }}
                render={({ field, fieldState }) => (
                  <Field>
                    <FieldLabel>仓库</FieldLabel>
                    <FieldContent>
                      <Combobox
                        value={field.value ? { name: field.value } : null}
                        isClearable={false}
                        isDisabled={!connectionId}
                        onValueChange={(option) => {
                          if (option.name === field.value) return;
                          field.onChange(option.name);
                          setValue("branch", "", { shouldDirty: true });
                        }}
                        options={withSaved(repositories.data, field.value)}
                        isLoading={repositories.isPending}
                        isError={Boolean(fieldState.error)}
                        placeholder={
                          connectionId ? "选择仓库..." : "请先选择一个连接"
                        }
                        getOptionLabel={(option) => option.name}
                        getOptionValue={(option) => option.name}
                        modal
                      />
                      <FieldDescription>
                        GitHub App 安装可访问的仓库。
                      </FieldDescription>
                      <FieldError>
                        {fieldState.error?.message ?? loadErrorText(repositories.error)}
                      </FieldError>
                    </FieldContent>
                  </Field>
                )}
              />
              <Controller
                control={control}
                name="branch"
                rules={{ required: "Select a branch" }}
                render={({ field, fieldState }) => (
                  <Field>
                    <FieldLabel>分支</FieldLabel>
                    <FieldContent>
                      <Combobox
                        value={field.value ? { name: field.value } : null}
                        isClearable={false}
                        isDisabled={!repository}
                        onValueChange={(option) => field.onChange(option.name)}
                        options={withSaved(branches.data, field.value)}
                        isLoading={branches.isPending}
                        isError={Boolean(fieldState.error)}
                        placeholder={
                          repository ? "选择分支..." : "请先选择仓库"
                        }
                        getOptionLabel={(option) => option.name}
                        getOptionValue={(option) => option.name}
                        modal
                      />
                      <FieldError>
                        {fieldState.error?.message ?? loadErrorText(branches.error)}
                      </FieldError>
                    </FieldContent>
                  </Field>
                )}
              />
            </div>

            <Controller
              control={control}
              name="workingDirectory"
              rules={{ validate: (value) => getInfraWorkingDirectoryError(value) ?? true }}
              render={({ field, fieldState }) => (
                <Field>
                  <FieldLabel htmlFor="infra-working-directory">
                    工作目录（可选）
                  </FieldLabel>
                  <FieldContent>
                    <Input
                      {...field}
                      id="infra-working-directory"
                      placeholder="infra/environments/prod"
                      autoComplete="off"
                      spellCheck={false}
                    />
                    <FieldDescription>
                      仓库中存放此项目配置的文件夹。留空则使用仓库根目录。
                    </FieldDescription>
                    <FieldError>{fieldState.error?.message}</FieldError>
                  </FieldContent>
                </Field>
              )}
            />

            <Controller
              control={control}
              name="triggerMode"
              render={({ field }) => (
                <Field>
                  <FieldLabel htmlFor="infra-vcs-trigger">开始运行于</FieldLabel>
                  <FieldContent>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger id="infra-vcs-trigger" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent position="popper">
                        {Object.values(InfraTriggerMode).map((value) => (
                          <SelectItem
                            key={value}
                            value={value}
                            description={INFRA_TRIGGER_MODE_DISPLAY[value].description}
                          >
                            {INFRA_TRIGGER_MODE_DISPLAY[value].label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FieldContent>
                </Field>
              )}
            />
            {triggerMode === InfraTriggerMode.Paths && (
              <Controller
                control={control}
                name="triggerPaths"
                rules={{ validate: (paths) => paths.length > 0 || "Add at least one path" }}
                render={({ field, fieldState }) => (
                  <Field>
                    <FieldLabel>监控路径</FieldLabel>
                    <FieldContent>
                      <TagsInput
                        value={field.value}
                        onValueChange={field.onChange}
                        placeholder="infra/modules"
                        isError={Boolean(fieldState.error)}
                      />
                      <FieldDescription>
                        相对于仓库根目录的文件或目录。目录将匹配其下的所有内容。每输入一项后按 Enter 键。除非手动添加，否则不会监听工作目录。
                      </FieldDescription>
                      <FieldError>{fieldState.error?.message}</FieldError>
                    </FieldContent>
                  </Field>
                )}
              />
            )}

            <Controller
              control={control}
              name="speculativePlansEnabled"
              render={({ field }) => (
                <ToggleRow
                  id="infra-vcs-speculative"
                  label="在 Pull Request 上运行推测计划"
                  description="为每个以该分支为目标的 Pull Request 生成计划。这些计划无法应用，也不会锁定状态。"
                  isChecked={field.value}
                  onChange={field.onChange}
                />
              )}
            />
            {speculativePlansEnabled && (
              <Controller
                control={control}
                name="postPlanComments"
                render={({ field }) => (
                  <ToggleRow
                    id="infra-vcs-comments"
                    label="在 Pull Request 中评论该计划"
                    description="发布变更摘要，并附带完整计划的链接。"
                    isChecked={field.value}
                    onChange={field.onChange}
                  />
                )}
              />
            )}
          </FieldGroup>
        </CardContent>
        <CardFooter className="justify-end">
          <Button type="submit" variant="project" isDisabled={!isDirty && !isPreselected}>
            {settings.vcs ? "保存" : "连接仓库"}
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
};
