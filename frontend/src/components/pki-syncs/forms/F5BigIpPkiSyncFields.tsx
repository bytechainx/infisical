import { useEffect } from "react";
import { Controller, useFormContext } from "react-hook-form";
import { Info } from "lucide-react";

import {
  Field,
  FieldContent,
  FieldError,
  FieldLabel,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Toggle,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { PkiSync } from "@app/hooks/api/pkiSyncs";
import { F5BigIpProfileType } from "@app/hooks/api/pkiSyncs/types/f5-big-ip-sync";

import { PkiSyncConnectionField } from "./PkiSyncConnectionField";
import { TPkiSyncForm } from "./schemas/pki-sync-schema";

const PROFILE_TYPE_OPTIONS: { value: F5BigIpProfileType; label: string }[] = [
  { value: F5BigIpProfileType.None, label: "无" },
  { value: F5BigIpProfileType.ClientSsl, label: "客户端 SSL 配置文件" },
  { value: F5BigIpProfileType.ServerSsl, label: "服务器 SSL 配置文件" }
];

export const F5BigIpPkiSyncFields = () => {
  const { control, watch, setValue } = useFormContext<
    TPkiSyncForm & { destination: PkiSync.F5BigIp }
  >();
  const profileType = watch("destinationConfig.profileType");
  const createProfileIfMissing = watch("destinationConfig.createProfileIfMissing");
  const requiresProfile = profileType !== undefined && profileType !== F5BigIpProfileType.None;

  useEffect(() => {
    if (!requiresProfile) {
      setValue("destinationConfig.profileName", undefined, { shouldValidate: false });
      setValue("destinationConfig.createProfileIfMissing", false, { shouldValidate: false });
      setValue("destinationConfig.parentProfile", undefined, { shouldValidate: false });
    }
  }, [requiresProfile, setValue]);

  useEffect(() => {
    if (!createProfileIfMissing) {
      setValue("destinationConfig.parentProfile", undefined, { shouldValidate: false });
    }
  }, [createProfileIfMissing, setValue]);

  return (
    <>
      <PkiSyncConnectionField />
      <Controller
        name="destinationConfig.partition"
        control={control}
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field className="mb-4">
            <FieldLabel>
              分区 <span className="text-muted">（可选）</span>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Info />
                </TooltipTrigger>
                <TooltipContent className="max-w-sm">
                  用于存储证书的 F5 分区。默认为 Common。
                </TooltipContent>
              </Tooltip>
            </FieldLabel>
            <Input
              value={value ?? ""}
              onChange={onChange}
              placeholder="通用"
              isError={Boolean(error)}
            />
            <FieldError errors={[error]} />
          </Field>
        )}
      />
      <Controller
        name="destinationConfig.profileType"
        control={control}
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field className="mb-4">
            <FieldLabel>
              配置文件绑定
              <Tooltip>
                <TooltipTrigger asChild>
                  <Info />
                </TooltipTrigger>
                <TooltipContent className="max-w-sm">
                  将每张已同步的证书附加到 Client SSL 或 Server SSL 配置文件，以便 BIG-IP 立即开始使用。F5 每个配置文件仅允许每种算法类型（RSA、ECDSA、DSA）对应一张证书；如果您有多个同类型证书，请使用单独的配置文件。选择“无”可仅上传证书而不附加。
                </TooltipContent>
              </Tooltip>
            </FieldLabel>
            <Select
              value={value ?? F5BigIpProfileType.None}
              onValueChange={(v) => onChange(v as F5BigIpProfileType)}
            >
              <SelectTrigger className="w-full" isError={Boolean(error)}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper">
                {PROFILE_TYPE_OPTIONS.map((option) => (
                  <SelectItem value={option.value} key={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldError errors={[error]} />
          </Field>
        )}
      />
      {requiresProfile && (
        <>
          <Controller
            name="destinationConfig.profileName"
            control={control}
            render={({ field: { value, onChange }, fieldState: { error } }) => (
              <Field className="mb-4">
                <FieldLabel>
                  {profileType === F5BigIpProfileType.ServerSsl
                    ? "服务器 SSL 配置文件名称"
                    : "客户端 SSL 配置文件名称"}
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Info />
                    </TooltipTrigger>
                    <TooltipContent className="max-w-sm">
                      分区内 SSL 配置文件的名称。Infisical 会将每个同步的证书添加到其中。
                    </TooltipContent>
                  </Tooltip>
                </FieldLabel>
                <Input
                  value={value ?? ""}
                  onChange={onChange}
                  placeholder={
                    profileType === F5BigIpProfileType.ServerSsl
                      ? "例如 backend-ssl"
                      : "例如 clientssl-prod"
                  }
                  isError={Boolean(error)}
                />
                <FieldError errors={[error]} />
              </Field>
            )}
          />
          <Controller
            name="destinationConfig.createProfileIfMissing"
            control={control}
            render={({ field: { value, onChange } }) => (
              <Field className="mb-4">
                <Field orientation="horizontal">
                  <FieldContent>
                    <Label
                      htmlFor="f5-create-profile-if-missing"
                      className="flex items-center gap-1.5"
                    >
                      如果不存在则创建配置文件
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Info className="size-3.5 text-muted" />
                        </TooltipTrigger>
                        <TooltipContent className="max-w-md">
                          如果 BIG-IP 上尚不存在该 SSL 配置文件，则自动创建。默认关闭，因为生产环境配置文件通常由 F5 管理员管理。
                        </TooltipContent>
                      </Tooltip>
                    </Label>
                  </FieldContent>
                  <Toggle
                    id="f5-create-profile-if-missing"
                    variant="project"
                    checked={value ?? false}
                    onCheckedChange={onChange}
                  />
                </Field>
              </Field>
            )}
          />
          {createProfileIfMissing && (
            <Controller
              name="destinationConfig.parentProfile"
              control={control}
              render={({ field: { value, onChange }, fieldState: { error } }) => (
                <Field className="mb-4">
                  <FieldLabel>
                    父级配置文件 <span className="text-muted">（可选）</span>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Info />
                      </TooltipTrigger>
                      <TooltipContent className="max-w-sm">
                        {`创建新 F5 配置文件时将从该现有配置文件复制设置。默认为 /Common/${profileType === F5BigIpProfileType.ServerSsl ? "serverssl" : "clientssl"}。仅输入名称（将在 /Common 中查找）或输入完整路径（如 /MyPartition/my-parent）。`}
                      </TooltipContent>
                    </Tooltip>
                  </FieldLabel>
                  <Input
                    value={value ?? ""}
                    onChange={onChange}
                    placeholder={
                      profileType === F5BigIpProfileType.ServerSsl
                        ? "/Common/serverssl"
                        : "/Common/clientssl"
                    }
                    isError={Boolean(error)}
                  />
                  <FieldError errors={[error]} />
                </Field>
              )}
            />
          )}
        </>
      )}
    </>
  );
};
