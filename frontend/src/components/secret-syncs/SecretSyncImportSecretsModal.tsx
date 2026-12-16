import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import { createNotification } from "@app/components/notifications";
import {
  Button,
  Detail,
  DetailLabel,
  DetailValue,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldContent,
  FieldError,
  FieldLabel,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@app/components/v3";
import { SECRET_SYNC_IMPORT_BEHAVIOR_MAP, SECRET_SYNC_MAP } from "@app/helpers/secretSyncs";
import {
  SecretSync,
  SecretSyncImportBehavior,
  TSecretSync,
  useTriggerSecretSyncImportSecrets
} from "@app/hooks/api/secretSyncs";
import { AwsSecretsManagerSyncMappingBehavior } from "@app/hooks/api/secretSyncs/types/aws-secrets-manager-sync";
import { getSecretSyncDestinationColValues } from "@app/pages/secret-manager/IntegrationsListPage/components/SecretSyncsTab/SecretSyncTable/helpers";

type Props = {
  secretSync?: TSecretSync;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

type ContentProps = {
  secretSync: TSecretSync;
  onComplete: () => void;
};

const FormSchema = z.object({
  importBehavior: z.nativeEnum(SecretSyncImportBehavior)
});

type TFormData = z.infer<typeof FormSchema>;

const getImportSourceValues = (secretSync: TSecretSync) => {
  if (
    secretSync.destination !== SecretSync.AWSSecretsManager ||
    secretSync.destinationConfig.mappingBehavior !== AwsSecretsManagerSyncMappingBehavior.ManyToOne
  )
    return getSecretSyncDestinationColValues(secretSync);

  const { secretName, region } = secretSync.destinationConfig;
  const { keySchema } = secretSync.syncOptions;

  return {
    primaryText: keySchema
      ? keySchema
          .replace("{{secretKey}}", secretName)
          .replaceAll("{{environment}}", secretSync.environment?.slug ?? "")
      : secretName,
    secondaryText: region
  };
};

const Content = ({ secretSync, onComplete }: ContentProps) => {
  const { id: syncId, destination, projectId, environment, folder } = secretSync;
  const destinationName = SECRET_SYNC_MAP[destination].name;
  const { primaryText: destinationPrimaryText, secondaryText: destinationSecondaryText } =
    getImportSourceValues(secretSync);

  const {
    handleSubmit,
    control,
    formState: { isSubmitting, isDirty }
  } = useForm<TFormData>({
    resolver: zodResolver(FormSchema)
  });

  const triggerImportSecrets = useTriggerSecretSyncImportSecrets();

  const handleTriggerImportSecrets = async ({ importBehavior }: TFormData) => {
    await triggerImportSecrets.mutateAsync({
      syncId,
      destination,
      importBehavior,
      projectId
    });

    createNotification({
      text: `已成功触发 ${destinationName} 同步的密钥导入`,
      type: "success"
    });

    onComplete();
  };

  return (
    <form onSubmit={handleSubmit(handleTriggerImportSecrets)}>
      <div className="mb-6 grid grid-cols-2 gap-4 rounded-md border border-border p-4">
        <Detail>
          <DetailLabel>来自 {destinationName}</DetailLabel>
          <DetailValue>
            {destinationPrimaryText}
            {destinationSecondaryText && (
              <p className="text-xs text-accent">{destinationSecondaryText}</p>
            )}
          </DetailValue>
        </Detail>
        <Detail>
          <DetailLabel>至 Infisical</DetailLabel>
          <DetailValue>
            {folder?.path ?? "源文件夹已删除"}
            {environment && <p className="text-xs text-accent">{environment.name}</p>}
          </DetailValue>
        </Detail>
      </div>
      <Controller
        name="importBehavior"
        control={control}
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field>
            <FieldLabel>导入行为</FieldLabel>
            <FieldContent>
              <Select value={value} onValueChange={onChange}>
                <SelectTrigger className="w-full" isError={Boolean(error)}>
                  <SelectValue placeholder="选择一个选项..." />
                </SelectTrigger>
                <SelectContent position="popper" className="max-w-(--radix-select-trigger-width)">
                  {Object.entries(SECRET_SYNC_IMPORT_BEHAVIOR_MAP).map(([key, details]) => {
                    const { name, description } = details(destinationName);
                    return (
                      <SelectItem value={key} key={key} description={description}>
                        {name}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
              <FieldError>{error?.message}</FieldError>
            </FieldContent>
          </Field>
        )}
      />
      <DialogFooter className="mt-6">
        <DialogClose asChild>
          <Button variant="outline">取消</Button>
        </DialogClose>
        <Button
          type="submit"
          variant="project"
          isDisabled={isSubmitting || !isDirty}
          isPending={isSubmitting}
        >
          导入密钥
        </Button>
      </DialogFooter>
    </form>
  );
};

export const SecretSyncImportSecretsModal = ({ isOpen, onOpenChange, secretSync }: Props) => {
  if (!secretSync) return null;

  const destinationName = SECRET_SYNC_MAP[secretSync.destination].name;

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>导入密钥</DialogTitle>
          <DialogDescription>
            从此来源导入密钥 {destinationName} 目标位置导入 Infisical。
          </DialogDescription>
        </DialogHeader>
        <Content secretSync={secretSync} onComplete={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
};
