import { ReactNode } from "react";
import { Controller, useFormContext } from "react-hook-form";
import { Info, KeyRoundIcon } from "lucide-react";

import {
  Button,
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  Input,
  TextArea,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { useScopeVariant } from "@app/hooks";
import { TAzureFederatedCredential } from "@app/hooks/api/appConnections/types/azure-federated-credential";

import { useAppConnectionForm } from "../AppConnectionFormContext";
import { FederatedCredentialValue, GENERATED_VALUE_BORDER } from "./FederatedCredentialValue";

export const AzureManagedIdentityConnectionDetails = ({
  appConnection
}: {
  appConnection: { name: string; description?: string | null };
}) => (
  <>
    <Field className="mb-4">
      <FieldLabel htmlFor="app-connection-name">名称</FieldLabel>
      <Input id="app-connection-name" value={appConnection.name} readOnly disabled />
    </Field>
    <Field className="mb-4">
      <FieldLabel htmlFor="app-connection-description">
        描述 <span className="text-muted">（可选）</span>
      </FieldLabel>
      <TextArea
        id="app-connection-description"
        className="resize-none"
        rows={2}
        placeholder="连接描述..."
        value={appConnection.description ?? ""}
        readOnly
        disabled
      />
    </Field>
  </>
);

type Props = {
  isUpdate: boolean;
  federatedCredential?: TAzureFederatedCredential;
  onCredentialsChange: () => void;
  children?: ReactNode;
};

export const AzureManagedIdentityFields = ({
  isUpdate,
  federatedCredential,
  onCredentialsChange,
  children
}: Props) => {
  const {
    control,
    formState: { isSubmitting }
  } = useFormContext<{ credentials: { tenantId: string; clientId: string } }>();
  const { isNewConnection } = useAppConnectionForm();
  const scopeVariant = useScopeVariant();

  return (
    <>
      <Controller
        name="credentials.tenantId"
        control={control}
        render={({ field, fieldState: { error } }) => (
          <Field className="mb-4">
            <FieldLabel htmlFor="credentials.tenantId">
              租户 ID
              <Tooltip>
                <TooltipTrigger asChild>
                  <Info />
                </TooltipTrigger>
                <TooltipContent className="max-w-sm">
                  Azure Active Directory (Entra ID) 租户 ID。
                </TooltipContent>
              </Tooltip>
            </FieldLabel>
            <Input
              {...field}
              onChange={(e) => {
                field.onChange(e);
                onCredentialsChange();
              }}
              id="credentials.tenantId"
              disabled={isNewConnection}
              placeholder="00000000-0000-0000-0000-000000000000"
              isError={Boolean(error)}
            />
            <FieldError errors={[error]} />
          </Field>
        )}
      />
      <Controller
        name="credentials.clientId"
        control={control}
        render={({ field, fieldState: { error } }) => (
          <Field className="mb-4">
            <FieldLabel htmlFor="credentials.clientId">客户端 ID</FieldLabel>
            <Input
              {...field}
              onChange={(e) => {
                field.onChange(e);
                onCredentialsChange();
              }}
              id="credentials.clientId"
              disabled={isNewConnection}
              placeholder="00000000-0000-0000-0000-000000000000"
              isError={Boolean(error)}
            />
            <FieldDescription>
              用户分配的托管身份的客户端 ID。
            </FieldDescription>
            <FieldError errors={[error]} />
          </Field>
        )}
      />
      {children}
      <div className="mb-4 flex flex-col gap-3 rounded-lg border border-border bg-card p-4">
        <span className="text-sm font-medium">联合凭据</span>
        {isUpdate ? (
          <>
            <p className="text-xs leading-normal text-accent">
              将这些值添加到 Azure 中的托管身份，然后验证连接。
            </p>
            {federatedCredential && (
              <>
                {federatedCredential.issuerUrl ? (
                  <FederatedCredentialValue label="颁发者" value={federatedCredential.issuerUrl} />
                ) : (
                  <div className="flex flex-col gap-1.5">
                    <span className="text-xs text-accent">颁发者</span>
                    <p className="text-xs leading-normal text-danger">
                      由于未设置 SITE_URL，颁发者不可用。请将其设置为此实例的公共 URL。
                    </p>
                  </div>
                )}
                <FederatedCredentialValue
                  label="主题标识符"
                  value={federatedCredential.subjectIdentifier}
                  className={GENERATED_VALUE_BORDER[scopeVariant]}
                />
                <FederatedCredentialValue label="受众" value={federatedCredential.audience} />
              </>
            )}
          </>
        ) : (
          <>
            <p className="text-xs leading-normal text-accent">
              主题标识符包含连接 ID，因此 Infisical 会先创建连接。请配置联合凭据以生成该连接。
            </p>
            <Button
              type="submit"
              size="sm"
              variant={scopeVariant}
              isPending={isSubmitting}
              isDisabled={isSubmitting}
            >
              <KeyRoundIcon />
              {isSubmitting ? "正在创建连接" : "配置联合凭据"}
            </Button>
          </>
        )}
      </div>
    </>
  );
};
