import { useEffect } from "react";
import { Controller, useFormContext, useWatch } from "react-hook-form";
import { subject } from "@casl/ability";
import { Info } from "lucide-react";

import {
  Alert,
  AlertDescription,
  AlertTitle,
  Code,
  Combobox,
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  Label,
  SecretPathInput,
  Spinner,
  Toggle
} from "@app/components/v3";
import { useProject, useProjectPermission } from "@app/context";
import {
  ProjectPermissionSecretSyncActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import {
  SecretSync,
  SecretSyncInitialSyncBehavior,
  useRecursiveConflictsCheck,
  useSecretSyncOption
} from "@app/hooks/api/secretSyncs";

import { AzureEntraIdScimSyncSourceFields } from "./AzureEntraIdScimSyncSourceFields";
import { TSecretSyncForm } from "./schemas";
import { SecretSyncRecursiveConflictsAlert } from "./SecretSyncRecursiveConflictsAlert";
import { SecretSyncSourceFolderTree } from "./SecretSyncSourceFolderTree";

const DefaultSecretSyncSourceFields = () => {
  const { control, watch, setValue, setError, clearErrors } = useFormContext<TSecretSyncForm>();

  const { permission } = useProjectPermission();
  const { currentProject } = useProject();

  const destination = watch("destination");
  const selectedEnvironment = watch("environment");
  const selectedSecretPath = watch("secretPath");
  const includeAllSubFolders = watch("includeAllSubFolders");
  const keySchema = watch("syncOptions.keySchema");

  const { syncOption } = useSecretSyncOption(destination);

  // Only these destinations choose how folders map in the Destination step, so only they preview
  // the folder tree here and leave duplicate names to that step.
  const supportsFolderStructure = Boolean(syncOption?.supportsPreserveFolderStructure);

  const { conflicts, folders, isChecking } = useRecursiveConflictsCheck({
    destination,
    projectId: currentProject.id,
    environment: selectedEnvironment?.slug,
    secretPath: selectedSecretPath,
    keySchema,
    includeAllSubFolders: Boolean(includeAllSubFolders)
  });

  useEffect(() => {
    if (!selectedEnvironment) {
      clearErrors("secretPath");
      return;
    }

    const hasAccessToSource = permission.can(
      ProjectPermissionSecretSyncActions.Create,
      subject(ProjectPermissionSub.SecretSyncs, {
        environment: selectedEnvironment.slug,
        secretPath: selectedSecretPath
      })
    );

    if (!hasAccessToSource) {
      setError("secretPath", {
        message: "You do not have permission to create secret syncs in this environment or path."
      });
    } else {
      clearErrors("secretPath");
    }
  }, [selectedEnvironment, selectedSecretPath]);

  return (
    <FieldGroup>
      <Controller
        defaultValue={currentProject.environments[0]}
        control={control}
        name="environment"
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field>
            <FieldLabel>环境</FieldLabel>
            <FieldContent>
              <Combobox
                value={value}
                onValueChange={onChange}
                options={currentProject.environments}
                placeholder="选择环境..."
                getOptionLabel={(option) => option?.name}
                getOptionValue={(option) => option?.id}
                isError={Boolean(error)}
                modal
              />
              <FieldError errors={[error]} />
            </FieldContent>
          </Field>
        )}
      />
      <Controller
        defaultValue="/"
        control={control}
        name="secretPath"
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field>
            <FieldLabel>密钥路径</FieldLabel>
            <FieldContent>
              <SecretPathInput
                environment={selectedEnvironment?.slug}
                value={value}
                onChange={onChange}
                isError={Boolean(error)}
              />
              <FieldError errors={[error]} />
            </FieldContent>
          </Field>
        )}
      />
      <Controller
        control={control}
        name="includeAllSubFolders"
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field>
            <Field orientation="horizontal">
              {supportsFolderStructure ? (
                <FieldContent>
                  <Label htmlFor="includeAllSubFolders">包含嵌套文件夹</Label>
                  <FieldDescription>
                    启用后，以下路径下的每个文件夹： <Code>{selectedSecretPath || "/"}</Code> 都会被包含，无论层级有多深。文件夹如何映射到目标将在下一步中选择。关闭此选项则仅同步直接位于此路径下的密钥。
                  </FieldDescription>
                </FieldContent>
              ) : (
                <FieldContent>
                  <Label htmlFor="includeAllSubFolders">包含所有子文件夹中的密钥</Label>
                  <FieldDescription>
                    同时同步此路径下所有深度的每个文件夹中的密钥。所有文件夹中的密钥名称必须唯一。
                  </FieldDescription>
                </FieldContent>
              )}
              <Toggle
                id="includeAllSubFolders"
                variant="project"
                checked={Boolean(value)}
                onCheckedChange={(checked) => {
                  onChange(checked);

                  // Without subfolders there are no folders to keep, and the API refuses the option.
                  if (!checked && supportsFolderStructure) {
                    setValue("syncOptions.preserveFolderStructure", false);
                  }

                  // There is no single folder to import a subtree back into, so the backend rejects
                  // the combination. Move the user off it here rather than failing them on save.
                  if (checked) {
                    setValue(
                      "syncOptions.initialSyncBehavior",
                      SecretSyncInitialSyncBehavior.OverwriteDestination
                    );
                  }
                }}
              />
            </Field>
            <FieldError errors={[error]} />
            {Boolean(value) && syncOption?.canImportSecrets && (
              <Alert variant="warning">
                <Info />
                <AlertTitle>初始同步已设置为覆盖目标</AlertTitle>
                <AlertDescription>
                  包含子文件夹的同步无法将密钥从目标导入 Infisical，因为没有单一的目标文件夹可供导入。
                </AlertDescription>
              </Alert>
            )}
            {Boolean(value) && supportsFolderStructure && (
              <SecretSyncSourceFolderTree
                secretPath={selectedSecretPath}
                folders={folders}
                conflicts={conflicts}
                isLoading={isChecking}
              />
            )}
            {isChecking && !supportsFolderStructure && (
              <div className="flex items-center gap-2">
                <Spinner size="xs" />
                <p className="text-xs text-label">
                  正在检查跨文件夹的命名冲突...
                </p>
              </div>
            )}
            {!isChecking && conflicts.length > 0 && !supportsFolderStructure && (
              <SecretSyncRecursiveConflictsAlert
                conflicts={conflicts}
                description="此目标以单一扁平列表存储密钥，因此每个名称只能使用一次。请重命名或移动每对重复项中的一个密钥，或将同步指向更具体的密钥路径。"
              />
            )}
          </Field>
        )}
      />
    </FieldGroup>
  );
};

export const SecretSyncSourceFields = () => {
  const { control } = useFormContext<TSecretSyncForm>();
  const destination = useWatch({ control, name: "destination" });

  switch (destination) {
    case SecretSync.AzureEntraIdScim:
      return <AzureEntraIdScimSyncSourceFields />;
    default:
      return <DefaultSecretSyncSourceFields />;
  }
};
