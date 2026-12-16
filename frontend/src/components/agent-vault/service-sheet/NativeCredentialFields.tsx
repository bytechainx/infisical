import { useId } from "react";
import { Controller, ControllerRenderProps, useFormContext } from "react-hook-form";

import {
  Button,
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel
} from "@app/components/v3";
import { SecretInput as SecretTextArea } from "@app/components/v3/platform/SecretInput/SecretInput";
import {
  AgentVaultCredentialType,
  TAgentVaultMemberProvidedField,
  TAgentVaultNativeServiceType
} from "@app/hooks/api/agentVault";

import { CredentialFields, SecretInput } from "./CredentialFields";
import {
  NATIVE_CREDENTIAL_TYPES,
  nativeCredentialLabels,
  TServiceForm,
  UNCHANGED_SECRET
} from "./serviceSchema";

// A stored key is never returned, so the box stays empty while it is kept and the sentinel never shows as text.
const KeyTextArea = ({
  field,
  id,
  label,
  placeholder,
  storedPlaceholder,
  hasStoredValue,
  isError
}: {
  field: ControllerRenderProps<TServiceForm, "sshPrivateKey" | "sshCertificate">;
  id: string;
  label: string;
  placeholder: string;
  storedPlaceholder: string;
  hasStoredValue: boolean;
  isError: boolean;
}) => {
  const isUntouched = field.value === UNCHANGED_SECRET;
  return (
    <SecretTextArea
      id={id}
      aria-label={label}
      ref={field.ref}
      isMultiline
      maskEachCharacter
      value={isUntouched ? "" : field.value}
      placeholder={isUntouched ? storedPlaceholder : placeholder}
      onChange={(event) => field.onChange(event.target.value)}
      onBlur={() => {
        if (hasStoredValue && !field.value) field.onChange(UNCHANGED_SECRET);
        field.onBlur();
      }}
      isError={isError}
      autoComplete="off"
      data-1p-ignore
      data-lpignore="true"
      data-bwignore
    />
  );
};

type Props = {
  serviceType: TAgentVaultNativeServiceType;
  storedType?: AgentVaultCredentialType;
  storedMemberFields?: TAgentVaultMemberProvidedField[];
  /** Whether the stored SSH key credential has a certificate. */
  hasStoredCertificate?: boolean;
};

export const NativeCredentialFields = ({
  serviceType,
  storedType,
  storedMemberFields,
  hasStoredCertificate = false
}: Props) => {
  const { control, watch, setValue } = useFormContext<TServiceForm>();
  const baseId = useId();
  const credentialType = watch("credentialType");
  const username = watch("username");
  const sshCertificateRemoved = watch("sshCertificateRemoved");

  const isSshKey = credentialType === AgentVaultCredentialType.SshKey;
  const hasStoredKey = storedType === AgentVaultCredentialType.SshKey && isSshKey;
  const hasCertificateToKeep = hasStoredKey && hasStoredCertificate;
  const isCertificateRemoved = hasCertificateToKeep && sshCertificateRemoved;

  const setCertificateRemoved = (isRemoved: boolean) => {
    setValue("sshCertificateRemoved", isRemoved, { shouldDirty: true });
    setValue("sshCertificate", UNCHANGED_SECRET, { shouldDirty: true, shouldValidate: true });
  };

  return (
    <div className="flex flex-col gap-5">
      <CredentialFields
        storedType={storedType}
        storedMemberFields={storedMemberFields}
        credentialTypes={NATIVE_CREDENTIAL_TYPES[serviceType]}
        typeLabels={nativeCredentialLabels(serviceType)}
        showsSendsPreview={false}
        stacksLogin
      />

      {isSshKey && (
        <>
          <Controller
            control={control}
            name="username"
            render={({ field, fieldState }) => (
              <Field>
                <FieldLabel>用户名</FieldLabel>
                <FieldContent>
                  <SecretInput
                    field={field}
                    label="用户名"
                    placeholder="用于登录的用户"
                    isError={Boolean(fieldState.error)}
                    isUntouched={username === UNCHANGED_SECRET}
                    hasStoredSecret={hasStoredKey}
                    canBeCleared={false}
                    allowsVariables={false}
                  />
                  <FieldError>{fieldState.error?.message}</FieldError>
                </FieldContent>
              </Field>
            )}
          />

          <Controller
            control={control}
            name="sshPrivateKey"
            render={({ field, fieldState }) => (
              <Field>
                <FieldLabel htmlFor={`${baseId}-private-key`}>私钥</FieldLabel>
                <FieldContent>
                  <KeyTextArea
                    field={field}
                    id={`${baseId}-private-key`}
                    label="私钥"
                    placeholder="-----BEGIN OPENSSH PRIVATE KEY-----"
                    storedPlaceholder="Stored. Paste a new key to replace it."
                    hasStoredValue={hasStoredKey}
                    isError={Boolean(fieldState.error)}
                  />
                  <FieldError>{fieldState.error?.message}</FieldError>
                </FieldContent>
              </Field>
            )}
          />

          <Controller
            control={control}
            name="sshCertificate"
            render={({ field, fieldState }) => (
              <Field>
                <div className="flex items-center justify-between gap-2">
                  <FieldLabel htmlFor={`${baseId}-certificate`}>证书（可选）</FieldLabel>
                  {hasCertificateToKeep && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      onClick={() => setCertificateRemoved(!isCertificateRemoved)}
                    >
                      {isCertificateRemoved ? "保留证书" : "移除证书"}
                    </Button>
                  )}
                </div>
                <FieldContent>
                  {isCertificateRemoved ? (
                    <FieldDescription>
                      保存后，已存储的证书将被移除。
                    </FieldDescription>
                  ) : (
                    <KeyTextArea
                      field={field}
                      id={`${baseId}-certificate`}
                      label="证书"
                      placeholder="ssh-ed25519-cert-v01@openssh.com AAAA..."
                      storedPlaceholder="Stored. Paste a new certificate to replace it."
                      hasStoredValue={hasCertificateToKeep}
                      isError={Boolean(fieldState.error)}
                    />
                  )}
                  {!isCertificateRemoved && (
                    <FieldDescription>
                      适用于信任由您的颁发机构签发的 SSH 证书的服务器。
                    </FieldDescription>
                  )}
                  <FieldError>{fieldState.error?.message}</FieldError>
                </FieldContent>
              </Field>
            )}
          />
        </>
      )}
    </div>
  );
};
