import { Controller, useFormContext, useWatch } from "react-hook-form";
import { Info } from "lucide-react";

import { SecretSyncConnectionField } from "@app/components/secret-syncs/forms/SecretSyncConnectionField";
import {
  Combobox,
  Field,
  FieldContent,
  FieldError,
  FieldGroup,
  FieldLabel,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { useKeeperConnectionListSharedFolders } from "@app/hooks/api/appConnections/keeper";
import { SecretSync } from "@app/hooks/api/secretSyncs";

import { TSecretSyncForm } from "../schemas";

export const KeeperSyncFields = () => {
  const { control, setValue } = useFormContext<
    TSecretSyncForm & { destination: SecretSync.Keeper }
  >();

  const connectionId = useWatch({ name: "connection.id", control });

  const { data: sharedFolders, isLoading: isSharedFoldersLoading } =
    useKeeperConnectionListSharedFolders(connectionId, {
      enabled: Boolean(connectionId)
    });

  return (
    <FieldGroup>
      <SecretSyncConnectionField
        onChange={() => {
          setValue("destinationConfig.folderUid", "");
          setValue("destinationConfig.folderName", "");
        }}
      />

      <Controller
        name="destinationConfig.folderUid"
        control={control}
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field>
            <FieldLabel
              id="secret-sync-keeper-folder-uid-label"
              htmlFor="secret-sync-keeper-folder-uid"
            >
              共享文件夹
              <Tooltip>
                <TooltipTrigger asChild>
                  <Info />
                </TooltipTrigger>
                <TooltipContent className="max-w-md">
                  密钥将作为登录记录同步到此共享文件夹中。记录标题保存密钥，密码字段保存密钥值。
                </TooltipContent>
              </Tooltip>
            </FieldLabel>
            <FieldContent>
              <Combobox
                aria-labelledby="secret-sync-keeper-folder-uid-label"
                aria-describedby={error ? "secret-sync-keeper-folder-uid-error" : undefined}
                id="secret-sync-keeper-folder-uid"
                isError={Boolean(error)}
                isLoading={isSharedFoldersLoading && Boolean(connectionId)}
                isDisabled={!connectionId}
                value={sharedFolders?.find((folder) => folder.uid === value) || null}
                onValueChange={(option) => {
                  onChange(option?.uid ?? "");
                  setValue("destinationConfig.folderName", option?.name ?? "");
                }}
                options={sharedFolders}
                placeholder="选择共享文件夹..."
                getOptionLabel={(option) => option.name}
                getOptionValue={(option) => option.uid}
                getOptionKeywords={(option) => [option.uid]}
                modal
              />
              <FieldError id="secret-sync-keeper-folder-uid-error" errors={[error]} />
            </FieldContent>
          </Field>
        )}
      />
    </FieldGroup>
  );
};
