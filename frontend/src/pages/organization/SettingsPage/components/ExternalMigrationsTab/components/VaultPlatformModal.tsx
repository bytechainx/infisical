import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { CircleHelpIcon } from "lucide-react";
import { twMerge } from "tailwind-merge";
import { z } from "zod";

import { createNotification } from "@app/components/notifications";
import { OrgPermissionCan } from "@app/components/permissions";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  Field,
  FieldContent,
  FieldError,
  FieldLabel,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import {
  OrgGatewayPermissionActions,
  OrgPermissionSubjects
} from "@app/context/OrgPermissionContext/types";
import { useScopeVariant } from "@app/hooks";
import { gatewaysQueryKeys } from "@app/hooks/api";
import { useHasCustomMigrationAvailable } from "@app/hooks/api/migration";
import { useImportVault } from "@app/hooks/api/migration/mutations";
import { ExternalMigrationProviders } from "@app/hooks/api/migration/types";

type Props = {
  id?: string;
  onClose: () => void;
};

enum VaultMappingType {
  KeyVault = "key-vault",
  Namespace = "namespace",
  Custom = "custom"
}

const GATEWAY_NONE = "__gateway_none__";

type VaultGatewaySelectProps = {
  isAllowed: boolean;
  isGatewayLoading: boolean;
  value: string | undefined;
  onChange: (next: string | undefined) => void;
  hasError: boolean;
  gateways?: { id: string; name: string }[];
};

function VaultGatewaySelect({
  isAllowed,
  isGatewayLoading,
  value,
  onChange,
  hasError,
  gateways
}: VaultGatewaySelectProps) {
  const select = (
    <Select
      value={value || GATEWAY_NONE}
      onValueChange={(v) => {
        onChange(v === GATEWAY_NONE ? undefined : v);
      }}
      disabled={!isAllowed || isGatewayLoading}
    >
      <SelectTrigger size="default" className="w-full max-w-none min-w-0" aria-invalid={hasError}>
        <SelectValue placeholder={isGatewayLoading ? "正在加载网关…" : "互联网网关"} />
      </SelectTrigger>
      <SelectContent position="popper" className="min-w-(--radix-select-trigger-width)">
        <SelectItem value={GATEWAY_NONE}>互联网网关</SelectItem>
        {gateways?.map((el) => (
          <SelectItem value={el.id} key={el.id}>
            {el.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  if (isAllowed) {
    return select;
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="block w-full cursor-not-allowed">{select}</span>
      </TooltipTrigger>
      <TooltipContent>
        访问受限。你没有权限将网关附加到资源。
      </TooltipContent>
    </Tooltip>
  );
}

const MAPPING_TYPE_MENU_ITEMS = [
  {
    isCustom: false,
    value: VaultMappingType.KeyVault,
    label: "密钥保管库",
    tooltip: (
      <div>
        使用密钥库进行映射时，Vault 中的每个密钥库都将在 Infisical 中创建为一个项目。密钥库内的每个密钥路径都将在对应项目中创建为一个环境。当使用密钥库作为项目映射类型时，系统会为每个项目创建一个名为 "Production" 的默认环境，用于存放来自该密钥库的密钥。
        <div className="mt-4 flex flex-col gap-1 text-sm">
          <div>Key Vault → 项目</div>
          <div>默认环境（生产环境）</div>
          <div>密钥路径 → 密钥文件夹</div>
          <div>密钥数据 → 密钥</div>
        </div>
      </div>
    )
  },
  {
    isCustom: false,
    value: VaultMappingType.Namespace,
    label: "命名空间",
    tooltip: (
      <div>
        使用命名空间进行映射时，Vault 中的每个命名空间都将在 Infisical 中创建为一个项目。命名空间内的每个键值存储（KV）都将在对应项目中创建为一个环境。
        <div className="mt-4 flex flex-col gap-1 text-sm">
          <div>命名空间 → 项目</div>
          <div>Key Vault → 项目环境</div>
          <div>密钥路径 → 密钥文件夹</div>
          <div>密钥数据 → 密钥</div>
        </div>
      </div>
    )
  },
  {
    isCustom: true,
    value: VaultMappingType.Custom,
    label: "自定义迁移",
    tooltip: (
      <div>
        自定义迁移允许您根据特定需求定制 Vault 迁移方案。请联系我们的销售团队以开始自定义迁移。
      </div>
    )
  }
];

export const VaultPlatformModal = ({ onClose }: Props) => {
  const scopeVariant = useScopeVariant();
  const { data: isCustomMigrationAvailable } = useHasCustomMigrationAvailable(
    ExternalMigrationProviders.Vault
  );

  const formSchema = z.object({
    vaultUrl: z.string().min(1),
    gatewayId: z.string().optional(),
    vaultNamespace: z.string().trim().optional(),
    vaultAccessToken: z.string().min(1),
    mappingType: z.nativeEnum(VaultMappingType).default(VaultMappingType.KeyVault)
  });
  type TFormData = z.infer<typeof formSchema>;

  const { data: gateways, isPending: isGatewayLoading } = useQuery(gatewaysQueryKeys.list());
  const { mutateAsync: importVault } = useImportVault();

  const {
    control,
    handleSubmit,
    reset,
    formState: { isLoading, isDirty, isSubmitting, isValid }
  } = useForm<TFormData>({
    resolver: zodResolver(formSchema)
  });

  const onSubmit = async (data: TFormData) => {
    await importVault({
      vaultAccessToken: data.vaultAccessToken,
      vaultNamespace: data.vaultNamespace,
      vaultUrl: data.vaultUrl,
      mappingType: data.mappingType,
      ...(data.gatewayId && { gatewayId: data.gatewayId })
    });
    createNotification({
      title: "已开始导入",
      text: "正在导入您的数据。导入完成或失败时您将收到邮件通知。最多可能需要 10 分钟。",
      type: "info"
    });

    onClose();
    reset();
  };

  return (
    <div>
      <Alert variant="info" className="mb-4">
        <AlertTitle>Vault KV 密钥引擎导入</AlertTitle>
        <AlertDescription>
          <p>
            Vault 迁移目前支持从 Vault Dedicated/Self-Hosted 导入静态密钥。
          </p>
          <p className="mt-2 text-xs opacity-80">
            目前 Vault 迁移仅支持 KV 密钥引擎。
          </p>
        </AlertDescription>
      </Alert>
      <form onSubmit={handleSubmit(onSubmit)} autoComplete="off" className="space-y-4">
        <div className="w-full flex-1">
          <OrgPermissionCan
            I={OrgGatewayPermissionActions.AttachGateways}
            a={OrgPermissionSubjects.Gateway}
          >
            {(isAllowed) => (
              <Controller
                control={control}
                name="gatewayId"
                defaultValue=""
                render={({ field: { value, onChange }, fieldState: { error } }) => (
                  <Field>
                    <FieldLabel className="inline-flex flex-wrap items-baseline gap-1.5">
                      网关
                      <span className="text-xs font-normal text-muted">（可选）</span>
                    </FieldLabel>
                    <FieldContent>
                      <VaultGatewaySelect
                        isAllowed={isAllowed}
                        isGatewayLoading={isGatewayLoading}
                        value={value}
                        onChange={onChange}
                        hasError={Boolean(error)}
                        gateways={gateways}
                      />
                    </FieldContent>
                    <FieldError>{error?.message}</FieldError>
                  </Field>
                )}
              />
            )}
          </OrgPermissionCan>
        </div>

        <Controller
          control={control}
          name="vaultUrl"
          render={({ field, fieldState: { error } }) => (
            <Field>
              <FieldLabel>Vault 地址</FieldLabel>
              <FieldContent>
                <Input placeholder="" {...field} isError={Boolean(error)} />
              </FieldContent>
              <FieldError>{error?.message}</FieldError>
            </Field>
          )}
        />
        <Controller
          control={control}
          name="vaultNamespace"
          render={({ field, fieldState: { error } }) => (
            <Field>
              <FieldLabel>Vault 命名空间</FieldLabel>
              <FieldContent>
                <Input
                  type="text"
                  placeholder="管理员"
                  autoComplete="off"
                  {...field}
                  isError={Boolean(error)}
                />
              </FieldContent>
              <FieldError>{error?.message}</FieldError>
            </Field>
          )}
        />
        <Controller
          control={control}
          name="vaultAccessToken"
          render={({ field, fieldState: { error } }) => (
            <Field>
              <FieldLabel>Vault 访问令牌</FieldLabel>
              <FieldContent>
                <Input
                  type="password"
                  placeholder="hvs.XXXXXXXXXXXXXXXX"
                  autoComplete="new-password"
                  {...field}
                  isError={Boolean(error)}
                />
              </FieldContent>
              <FieldError>{error?.message}</FieldError>
            </Field>
          )}
        />
        <Controller
          control={control}
          name="mappingType"
          defaultValue={VaultMappingType.KeyVault}
          render={({ field, fieldState: { error } }) => (
            <Field>
              <FieldLabel>项目映射</FieldLabel>
              <FieldContent>
                <div className="mt-2 grid grid-cols-2 gap-4">
                  {MAPPING_TYPE_MENU_ITEMS.map((el) => (
                    <div
                      key={el.value}
                      className={twMerge(
                        "flex w-full cursor-pointer flex-col items-center gap-2 rounded-sm border border-border bg-container/50 p-4 opacity-75 transition-all",
                        field.value === el.value
                          ? "border-org/50 bg-container opacity-100"
                          : "hover:border-accent/30 hover:bg-foreground/5",
                        el.isCustom && "col-span-2",
                        el.isCustom &&
                          !isCustomMigrationAvailable?.data?.enabled &&
                          "pointer-events-none cursor-not-allowed border-border bg-muted/30 opacity-40"
                      )}
                      onClick={() => {
                        if (el.isCustom && !isCustomMigrationAvailable?.data?.enabled) return;

                        field.onChange(el.value);
                      }}
                      onKeyDown={(e) => {
                        if (e.key !== "Enter") return;
                        if (el.isCustom && !isCustomMigrationAvailable?.data?.enabled) return;

                        field.onChange(el.value);
                      }}
                      role="button"
                      tabIndex={0}
                    >
                      <div className="flex items-center gap-1">
                        <div className="text-center text-sm text-foreground">{el.label}</div>
                        {el.tooltip && (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <button
                                type="button"
                                className="inline-flex text-muted hover:text-foreground"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <CircleHelpIcon className="size-4" aria-label="更多信息" />
                              </button>
                            </TooltipTrigger>
                            <TooltipContent className="max-w-96">{el.tooltip}</TooltipContent>
                          </Tooltip>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </FieldContent>
              <FieldError>{error?.message}</FieldError>
            </Field>
          )}
        />

        <div className="flex items-center gap-2 pt-2">
          <Button
            type="submit"
            variant={scopeVariant}
            isPending={isLoading || isSubmitting}
            isDisabled={!isDirty || isSubmitting || isLoading || !isValid}
          >
            导入数据
          </Button>
          <Button type="button" variant="outline" onClick={onClose}>
            取消
          </Button>
        </div>
      </form>
    </div>
  );
};
