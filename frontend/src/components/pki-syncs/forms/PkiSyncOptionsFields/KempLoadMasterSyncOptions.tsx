import { Controller, useFormContext } from "react-hook-form";

import { Field, FieldDescription, FieldError, FieldLabel, Input } from "@app/components/v3";

import { KEMP_DEFAULT_CA_NAME_SCHEMA } from "../schemas/kemp-loadmaster-pki-sync-destination-schema";
import { TPkiSyncForm } from "../schemas/pki-sync-schema";
import { NameSchemaHoverCard } from "./NameSchemaHoverCard";
import { PreserveItemOnRenewalField } from "./PreserveItemOnRenewalField";

export const KempLoadMasterSyncOptions = () => {
  const { control } = useFormContext<TPkiSyncForm>();

  return (
    <>
      <PreserveItemOnRenewalField
        label="续订时保留证书"
        description="仅适用于证书续订。启用后，续订的证书将保留原证书的标识符并就地替换该条目，所有 Virtual Service 绑定均可继续正常使用。禁用后，续订的证书将以新生成的标识符导入，原证书将保留在 LoadMaster 上。"
      />
      <Controller
        control={control}
        name="syncOptions.caCertificateNameSchema"
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field className="mb-4">
            <FieldLabel>
              CA 证书命名模式
              <NameSchemaHoverCard>
                <span>
                  此命名规范用于为 Infisical 推送至 LoadMaster Intermediate Certs 存储中的每个 CA（中级）证书命名。
                </span>
                <div className="flex flex-col">
                  <span>可用占位符：</span>
                  <ul className="list-disc pl-4 text-sm">
                    <li>
                      <code>{"{{fingerprint}}"}</code> - CA 证书的哈希值。包含该值可确保每个不同的 CA 拥有唯一名称且绝不重复。
                    </li>
                    <li>
                      <code>{"{{commonName}}"}</code> - CA 证书的通用名称（Common Name）
                    </li>
                  </ul>
                  <span className="mt-1 text-xs text-muted">
                    占位符为可选项。不含占位符的模式将解析为固定名称，且仅可保存一个 CA 证书。解析占位符时，目标不支持的任何字符都将被替换为连字符。
                  </span>
                </div>
              </NameSchemaHoverCard>
            </FieldLabel>
            <Input
              value={value ?? ""}
              onChange={(e) => onChange(e.target.value)}
              placeholder={KEMP_DEFAULT_CA_NAME_SCHEMA}
              isError={Boolean(error)}
            />
            <FieldDescription>
              控制 CA（中级）证书在 LoadMaster 的 Intermediate Certs 存储中的命名方式。
            </FieldDescription>
            <FieldError errors={[error]} />
          </Field>
        )}
      />
    </>
  );
};
