import { type ReactNode, useId } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useDiscardChangesGuard } from "@infisical/cipher/hooks/use-discard-changes-guard";
import { Alert } from "@infisical/cipher/ui/alert";
import { DiscardChangesAlertDialog } from "@infisical/cipher/ui/alert-dialog";
import { Button } from "@infisical/cipher/ui/button";
import { Combobox } from "@infisical/cipher/ui/combobox";
import { Field } from "@infisical/cipher/ui/field";
import { FileInput } from "@infisical/cipher/ui/file-input";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";
import { RadioGroup, RadioGroupCard } from "@infisical/cipher/ui/radio-group";
import { SecretInput } from "@infisical/cipher/ui/secret-input";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle
} from "@infisical/cipher/ui/sheet";
import { z } from "zod";

import {
  OrgGatewayPermissionActions,
  OrgPermissionSubjects
} from "@app/context/OrgPermissionContext/types";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import { ExternalMigrationProviders } from "@app/hooks/api/migration/types";

import { useOrgPermission } from "../../access/permissions";
import { failed, toast } from "../../access/toast";
import { ProviderLabel, providerOf } from "../../components/provider-label";
import { useV4Adapter } from "../../data/adapters";

const importStarted = () =>
  toast({
    tone: "neutral",
    title: "已开始导入",
    description:
      "导入完成或失败时，您将收到电子邮件通知。此过程最多可能需要 10 分钟。"
  });

const MigrationSheet = ({
  title,
  image,
  formId,
  pending,
  dirty,
  blocked,
  onClose,
  children
}: {
  title: string;
  image?: string;
  formId: string;
  pending: boolean;
  dirty: boolean;
  blocked?: string;
  onClose: () => void;
  children: ReactNode;
}) => {
  const { requestDiscard, discardDialogProps } = useDiscardChangesGuard({
    isDirty: dirty,
    onDiscard: onClose
  });
  return (
    <>
      <Sheet open onOpenChange={(next) => !next && requestDiscard()}>
        <SheetContent pending={pending}>
          <SheetHeader>
            <SheetTitle>
              <ProviderLabel provider={{ name: title, image }} />
            </SheetTitle>
          </SheetHeader>
          <SheetBody>{children}</SheetBody>
          <SheetFooter>
            <Button
              variant="primary"
              type="submit"
              form={formId}
              loading={pending}
              disabledReason={blocked}
            >
              导入数据
            </Button>
            <Button
              variant="outline"
              onClick={requestDiscard}
              disabledReason={pending ? "Wait for the import to finish" : undefined}
            >
              取消
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
      <DiscardChangesAlertDialog
        {...discardDialogProps}
        description="不会导入任何内容，且您输入的详细信息将会丢失。"
      />
    </>
  );
};

const envKeySchema = z.object({
  decryptionKey: z.string().min(1, { message: "加密密钥为必填项" }),
  file: z.instanceof(File, { message: "Choose an EnvKey export file" })
});

type EnvKeyDraft = { decryptionKey: string; file?: File };

export const EnvKeyImportSheet = ({ onClose }: { onClose: () => void }) => {
  const importEnvKey = useV4Adapter("integrations").useImportEnvKey();
  const formId = useId();
  const {
    control,
    handleSubmit,
    formState: { isDirty, isSubmitting }
  } = useForm<EnvKeyDraft>({
    resolver: zodResolver(envKeySchema),
    defaultValues: { decryptionKey: "", file: undefined }
  });
  const file = useWatch({ control, name: "file" });

  const submit = handleSubmit(async ({ decryptionKey, file: exportFile }) => {
    if (!exportFile) return;
    try {
      await importEnvKey.mutateAsync({ file: exportFile, decryptionKey });
      importStarted();
      onClose();
    } catch (error) {
      failed("Failed to start the EnvKey import", error);
    }
  });

  return (
    <MigrationSheet
      title="从 EnvKey 导入"
      image="EnvKey.png"
      formId={formId}
      pending={isSubmitting}
      dirty={isDirty}
      blocked={file ? undefined : "Choose an EnvKey export file"}
      onClose={onClose}
    >
      <form id={formId} noValidate autoComplete="off" onSubmit={submit}>
        <Stack gap={16}>
          <Controller
            control={control}
            name="decryptionKey"
            render={({ field, fieldState: { error } }) => (
              <Field label="加密密钥" error={error?.message}>
                <SecretInput
                  value={field.value}
                  invalid={Boolean(error)}
                  autoComplete="new-password"
                  onChange={field.onChange}
                />
              </Field>
            )}
          />
          <Controller
            control={control}
            name="file"
            render={({ field }) => (
              <Field label="导出文件">
                <FileInput
                  files={field.value ? [field.value] : []}
                  title="拖放 EnvKey 导出文件或点击浏览"
                  onFiles={([next]) => field.onChange(next)}
                  onRemove={() => field.onChange(undefined)}
                />
              </Field>
            )}
          />
        </Stack>
      </form>
    </MigrationSheet>
  );
};

enum VaultMappingType {
  KeyVault = "key-vault",
  Namespace = "namespace",
  Custom = "custom"
}

const INTERNET_GATEWAY = "__internet__";

const vaultSchema = z.object({
  gatewayId: z.string(),
  vaultUrl: z.string().trim().min(1, { message: "需要 Vault URL" }),
  vaultNamespace: z.string().trim(),
  vaultAccessToken: z.string().min(1, { message: "访问令牌为必填项" }),
  mappingType: z.nativeEnum(VaultMappingType)
});

type VaultDraft = z.infer<typeof vaultSchema>;

const EMPTY_VAULT: VaultDraft = {
  gatewayId: INTERNET_GATEWAY,
  vaultUrl: "",
  vaultNamespace: "",
  vaultAccessToken: "",
  mappingType: VaultMappingType.KeyVault
};

export const VaultImportSheet = ({ onClose }: { onClose: () => void }) => {
  const integrations = useV4Adapter("integrations");
  const importVault = integrations.useImportVault();
  const { data: gateways = [], isPending: gatewaysPending } = integrations.useMigrationGateways();
  const { data: custom } = integrations.useCustomMigrationAvailable(
    ExternalMigrationProviders.Vault
  );
  const { permission } = useOrgPermission();
  const canAttachGateway = permission.can(
    OrgGatewayPermissionActions.AttachGateways,
    OrgPermissionSubjects.Gateway
  );
  const customEnabled = Boolean(custom?.data?.enabled);
  const formId = useId();
  const {
    control,
    handleSubmit,
    formState: { isDirty, isSubmitting }
  } = useForm<VaultDraft>({ resolver: zodResolver(vaultSchema), defaultValues: EMPTY_VAULT });

  const submit = handleSubmit(async (draft) => {
    try {
      await importVault.mutateAsync({
        vaultUrl: draft.vaultUrl,
        vaultNamespace: draft.vaultNamespace || undefined,
        vaultAccessToken: draft.vaultAccessToken,
        mappingType: draft.mappingType,
        ...(draft.gatewayId !== INTERNET_GATEWAY && { gatewayId: draft.gatewayId })
      });
      importStarted();
      onClose();
    } catch (error) {
      failed("Failed to start the Vault import", error);
    }
  });

  return (
    <MigrationSheet
      title="从 HCP Vault 导入"
      image={providerOf("app-connection", AppConnection.HCVault)?.image}
      formId={formId}
      pending={isSubmitting}
      dirty={isDirty}
      onClose={onClose}
    >
      <form id={formId} noValidate autoComplete="off" onSubmit={submit}>
        <Stack gap={16}>
          <Alert tone="info">
            从 Vault Dedicated 或自托管 Vault 的 KV 密钥引擎导入静态密钥。
          </Alert>
          <Controller
            control={control}
            name="gatewayId"
            render={({ field }) => (
              <Field label="网关" optional>
                <Combobox
                  label="网关"
                  value={field.value}
                  disabledReason={
                    canAttachGateway
                      ? undefined
                      : "You don't have permission to attach gateways to resources"
                  }
                  loading={gatewaysPending}
                  onValueChange={field.onChange}
                  placeholder={gatewaysPending ? "正在加载网关" : undefined}
                  options={[
                    { value: INTERNET_GATEWAY, label: "互联网网关" },
                    ...gateways.map((gateway) => ({ value: gateway.id, label: gateway.name }))
                  ]}
                />
              </Field>
            )}
          />
          <Controller
            control={control}
            name="vaultUrl"
            render={({ field, fieldState: { error } }) => (
              <Field label="Vault 地址" error={error?.message}>
                <Input
                  {...field}
                  mono
                  invalid={Boolean(error)}
                  placeholder="https://vault.example.com"
                />
              </Field>
            )}
          />
          <Controller
            control={control}
            name="vaultNamespace"
            render={({ field }) => (
              <Field label="Vault 命名空间" optional>
                <Input {...field} mono placeholder="管理员" />
              </Field>
            )}
          />
          <Controller
            control={control}
            name="vaultAccessToken"
            render={({ field, fieldState: { error } }) => (
              <Field label="Vault 访问令牌" error={error?.message}>
                <SecretInput
                  value={field.value}
                  invalid={Boolean(error)}
                  autoComplete="new-password"
                  onChange={field.onChange}
                />
              </Field>
            )}
          />
          <Controller
            control={control}
            name="mappingType"
            render={({ field }) => (
              <Field label="项目映射" group>
                <RadioGroup
                  value={field.value}
                  onValueChange={(value) => field.onChange(value as VaultMappingType)}
                >
                  <RadioGroupCard
                    value={VaultMappingType.KeyVault}
                    title="密钥保管库"
                    description="每个 KV 引擎都会转换为一个包含 Production 环境的项目。密钥路径将转换为文件夹。"
                  />
                  <RadioGroupCard
                    value={VaultMappingType.Namespace}
                    title="命名空间"
                    description="每个命名空间都会转换为一个项目，每个 KV 引擎都会转换为一个环境。密钥路径将转换为文件夹。"
                  />
                  <RadioGroupCard
                    value={VaultMappingType.Custom}
                    disabled={!customEnabled}
                    title="自定义迁移"
                    description={
                      customEnabled
                        ? "根据您的 Vault 配置定制的映射。"
                        : "请联系销售团队为您的 Vault 设置配置自定义映射。"
                    }
                  />
                </RadioGroup>
              </Field>
            )}
          />
        </Stack>
      </form>
    </MigrationSheet>
  );
};
