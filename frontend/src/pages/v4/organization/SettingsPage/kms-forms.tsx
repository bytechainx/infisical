import { useId, useImperativeHandle, useRef, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@infisical/cipher/ui/alert";
import { Button } from "@infisical/cipher/ui/button";
import { Code } from "@infisical/cipher/ui/code";
import { Combobox } from "@infisical/cipher/ui/combobox";
import { DocumentationLink } from "@infisical/cipher/ui/documentation-link";
import { Field } from "@infisical/cipher/ui/field";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@infisical/cipher/ui/hover-card";
import { Input } from "@infisical/cipher/ui/input";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { SecretInput } from "@infisical/cipher/ui/secret-input";
import { Select } from "@infisical/cipher/ui/select";
import {
  SheetBody,
  SheetFooter,
  SheetHeader,
  SheetSections,
  SheetTitle
} from "@infisical/cipher/ui/sheet";
import { Snippet } from "@infisical/cipher/ui/snippet";
import { SmallText } from "@infisical/cipher/ui/text";
import type { ZodError } from "zod";

import {
  AddExternalKmsSchema,
  ExternalKmsAwsSchema,
  ExternalKmsGcpCredentialSchema,
  type ExternalKmsGcpCredentialSchemaType,
  ExternalKmsProvider,
  type Kms,
  KmsAwsCredentialType
} from "@app/hooks/api/kms/types";

import { useOrgId } from "../../access/permissions";
import { failed, saved } from "../../access/toast";
import { ProviderLabel } from "../../components/provider-label";
import { useV4Adapter } from "../../data/adapters";
import { AWS_REGIONS, GCP_REGIONS, KMS_PROVIDERS } from "./kms-providers";

export type KmsFormMode = "create" | "details" | "credentials";

export type KmsFormHandle = { dirty: boolean };

export type KmsFormProps = {
  ref?: React.Ref<KmsFormHandle>;
  kms?: Kms;
  mode: KmsFormMode;
  onBack?: () => void;
  onCancel: () => void;
  onDone: () => void;
  onPendingChange: (pending: boolean) => void;
};

type Errors = Record<string, string | undefined>;

const KmsDetailsSchema = AddExternalKmsSchema.pick({ name: true, description: true });

const issuesOf = (error?: ZodError): Errors =>
  Object.fromEntries(
    (error?.issues ?? []).map((issue) => [String(issue.path.at(-1)), issue.message])
  );

const GCP_CREDENTIAL_MAX_BYTES = 8 * 1024;

const AWS_KMS_DOCS_URL =
  "https://infisical.com/docs/documentation/platform/kms-configuration/aws-kms";

const titleOf = (provider: ExternalKmsProvider, mode: KmsFormMode) => {
  const name = KMS_PROVIDERS[provider].title;
  if (mode === "create") return `Add ${name}`;
  if (mode === "details") return `Edit ${name} details`;
  return `Edit ${name} credentials`;
};

const submitLabelOf = (mode: KmsFormMode) => {
  if (mode === "create") return "Add KMS";
  if (mode === "credentials") return "Update credentials";
  return "Save";
};

const FormSheet = ({
  provider,
  mode,
  formId,
  pending,
  dirty,
  onBack,
  onCancel,
  onSubmit,
  children
}: {
  provider: ExternalKmsProvider;
  mode: KmsFormMode;
  formId: string;
  pending: boolean;
  dirty: boolean;
  onBack?: () => void;
  onCancel: () => void;
  onSubmit: () => void;
  children: React.ReactNode;
}) => (
  <SheetSections
    header={
      <SheetHeader>
        <SheetTitle>
          <ProviderLabel
            provider={{ name: KMS_PROVIDERS[provider].title, image: KMS_PROVIDERS[provider].icon }}
          >
            {titleOf(provider, mode)}
          </ProviderLabel>
        </SheetTitle>
      </SheetHeader>
    }
    footer={
      <SheetFooter>
        <Inline gap={8} justify="between" style={{ flex: 1 }}>
          {onBack ? (
            <Button
              variant="ghost"
              icon="chev-left"
              disabledReason={pending ? "Wait for the KMS to save" : undefined}
              onClick={onBack}
            >
              返回
            </Button>
          ) : (
            <span />
          )}
          <Inline gap={8}>
            <Button
              variant="outline"
              disabledReason={pending ? "Wait for the KMS to save" : undefined}
              onClick={onCancel}
            >
              取消
            </Button>
            <Button
              type="submit"
              form={formId}
              loading={pending}
              disabledReason={mode !== "create" && !dirty ? "No changes to save" : undefined}
            >
              {submitLabelOf(mode)}
            </Button>
          </Inline>
        </Inline>
      </SheetFooter>
    }
  >
    <SheetBody>
      <form
        id={formId}
        noValidate
        autoComplete="off"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
      >
        <Stack gap={16}>{children}</Stack>
      </form>
    </SheetBody>
  </SheetSections>
);

const DetailFields = ({
  name,
  description,
  errors,
  onName,
  onDescription
}: {
  name: string;
  description: string;
  errors: Errors;
  onName: (value: string) => void;
  onDescription: (value: string) => void;
}) => (
  <>
    <Field label="别名" error={errors.name}>
      <Input
        value={name}
        invalid={Boolean(errors.name)}
        placeholder="production-kms"
        onChange={(event) => onName(event.target.value)}
      />
    </Field>
    <Field label="描述" optional>
      <Input
        value={description}
        placeholder="用于生产环境组织数据的 KMS"
        onChange={(event) => onDescription(event.target.value)}
      />
    </Field>
  </>
);

type AwsDraft = {
  name: string;
  description: string;
  type: KmsAwsCredentialType;
  accessKey: string;
  secretKey: string;
  assumeRoleArn: string;
  awsRegion: string;
  kmsKeyId: string;
};

const awsDraftOf = (kms?: Kms): AwsDraft => {
  const configuration = kms?.externalKms.configuration ?? {};
  const data = configuration.credential?.data ?? {};
  return {
    name: kms?.name ?? "",
    description: kms?.description ?? "",
    type: configuration.credential?.type ?? KmsAwsCredentialType.AssumeRole,
    accessKey: data.accessKey ?? "",
    secretKey: data.secretKey ?? "",
    assumeRoleArn: data.assumeRoleArn ?? "",
    awsRegion: configuration.awsRegion ?? "",
    kmsKeyId: configuration.kmsKeyId ?? ""
  };
};

const awsInputsOf = (draft: AwsDraft, orgId: string) => ({
  credential:
    draft.type === KmsAwsCredentialType.AccessKey
      ? {
          type: KmsAwsCredentialType.AccessKey as const,
          data: { accessKey: draft.accessKey, secretKey: draft.secretKey }
        }
      : {
          type: KmsAwsCredentialType.AssumeRole as const,
          data: {
            assumeRoleArn: draft.assumeRoleArn,
            externalId: orgId
          }
        },
  awsRegion: draft.awsRegion,
  kmsKeyId: draft.kmsKeyId.trim() || undefined
});

export const AwsKmsForm = ({
  ref,
  kms,
  mode,
  onBack,
  onCancel,
  onDone,
  onPendingChange
}: KmsFormProps) => {
  const adapter = useV4Adapter("orgSettings");
  const add = adapter.useAddExternalKms();
  const update = adapter.useUpdateExternalKms();
  const orgId = useOrgId();
  const formId = useId();
  const [initial] = useState(() => awsDraftOf(kms));
  const [draft, setDraft] = useState(initial);
  const [errors, setErrors] = useState<Errors>({});
  const [pending, setPending] = useState(false);
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial);
  const showDetails = mode !== "credentials";
  const showCredentials = mode !== "details";
  const legacyExternalId = mode === "credentials" && Boolean(kms?.externalKms.hasLegacyExternalId);
  const storedExternalId: string | undefined =
    kms?.externalKms.configuration.credential?.data?.externalId;

  useImperativeHandle(ref, () => ({ dirty }), [dirty]);

  const edit = (patch: Partial<AwsDraft>) => setDraft((current) => ({ ...current, ...patch }));

  const submit = async () => {
    const inputs = awsInputsOf(draft, orgId);
    let parsed;
    if (mode === "create")
      parsed = AddExternalKmsSchema.safeParse({
        name: draft.name,
        description: draft.description,
        configuration: { type: ExternalKmsProvider.Aws, inputs }
      });
    else if (mode === "details")
      parsed = KmsDetailsSchema.safeParse({
        name: draft.name,
        description: draft.description
      });
    else parsed = ExternalKmsAwsSchema.safeParse(inputs);
    if (!parsed.success) {
      setErrors(issuesOf(parsed.error));
      return;
    }
    setErrors({});
    setPending(true);
    onPendingChange(true);
    try {
      if (mode === "create")
        await add.mutateAsync({
          name: draft.name,
          description: draft.description,
          configuration: { type: ExternalKmsProvider.Aws, inputs }
        });
      else if (mode === "details" && kms)
        await update.mutateAsync({
          kmsId: kms.id,
          provider: ExternalKmsProvider.Aws,
          name: draft.name,
          description: draft.description
        });
      else if (kms)
        await update.mutateAsync({
          kmsId: kms.id,
          provider: ExternalKmsProvider.Aws,
          configuration: { type: ExternalKmsProvider.Aws, inputs }
        });
    } catch (error) {
      failed(
        kms ? "Failed to update AWS external KMS" : "Failed to create AWS external KMS",
        error
      );
      return;
    } finally {
      setPending(false);
      onPendingChange(false);
    }
    if (mode === "create") saved("AWS external KMS created");
    else
      saved(
        mode === "credentials"
          ? "AWS external KMS credentials updated"
          : "AWS external KMS details updated"
      );
    onDone();
  };

  return (
    <FormSheet
      provider={ExternalKmsProvider.Aws}
      mode={mode}
      formId={formId}
      pending={pending}
      dirty={dirty || legacyExternalId}
      onBack={onBack}
      onCancel={onCancel}
      onSubmit={submit}
    >
      {showDetails && (
        <DetailFields
          name={draft.name}
          description={draft.description}
          errors={errors}
          onName={(name) => edit({ name })}
          onDescription={(description) => edit({ description })}
        />
      )}
      {showCredentials && (
        <>
          <Field label="认证模式">
            <Select
              label="认证模式"
              value={draft.type}
              options={[
                {
                  value: KmsAwsCredentialType.AssumeRole,
                  label: "AWS 代入角色"
                },
                { value: KmsAwsCredentialType.AccessKey, label: "访问密钥" }
              ]}
              onChange={(type) =>
                edit({
                  type: type as KmsAwsCredentialType,
                  accessKey: "",
                  secretKey: "",
                  assumeRoleArn: ""
                })
              }
            />
          </Field>
          {draft.type === KmsAwsCredentialType.AccessKey ? (
            <>
              <Field label="访问密钥 ID" error={errors.accessKey}>
                <Input
                  mono
                  value={draft.accessKey}
                  invalid={Boolean(errors.accessKey)}
                  onChange={(event) => edit({ accessKey: event.target.value })}
                />
              </Field>
              <Field label="密钥访问密钥" error={errors.secretKey}>
                <SecretInput
                  value={draft.secretKey}
                  invalid={Boolean(errors.secretKey)}
                  autoComplete="new-password"
                  onChange={(secretKey) => edit({ secretKey })}
                />
              </Field>
            </>
          ) : (
            <>
              <Field
                label="IAM 角色 ARN"
                error={errors.assumeRoleArn}
                description={
                  <>
                    Infisical 会发送您的{" "}
                    <HoverCard openDelay={150} closeDelay={150}>
                      <HoverCardTrigger asChild>
                        <Button variant="link" underline="hover">
                          组织 ID
                        </Button>
                      </HoverCardTrigger>
                      <HoverCardContent align="start" className="w-96">
                        <Stack gap={12}>
                          <Field label="外部 ID">
                            <Snippet
                              label="外部 ID"
                              copyLabel="Copy organization ID"
                              value={orgId}
                            />
                          </Field>
                          <SmallText>
                            在角色的信任策略中要求使用{" "}
                            <Code>sts:ExternalId</Code> 条件。
                          </SmallText>
                        </Stack>
                      </HoverCardContent>
                    </HoverCard>{" "}
                    作为担任此角色时的 External ID。
                  </>
                }
              >
                <Input
                  mono
                  value={draft.assumeRoleArn}
                  invalid={Boolean(errors.assumeRoleArn)}
                  placeholder="arn:aws:iam::123456789012:role/InfisicalKms"
                  onChange={(event) => edit({ assumeRoleArn: event.target.value })}
                />
              </Field>
              {legacyExternalId && (
                <Alert tone="warn">
                  <AlertTitle>
                    {storedExternalId
                      ? "外部 ID 未绑定到此组织"
                      : "此密钥上没有外部 ID"}{" "}
                    <DocumentationLink
                      href={`${AWS_KMS_DOCS_URL}#update-the-external-id-of-an-existing-aws-kms-key`}
                      subject="updating the External ID"
                    />
                  </AlertTitle>
                  <AlertDescription>
                    {storedExternalId
                      ? "此密钥仍可使用当前的外部 ID。更新其凭证前，请将您的组织 ID 添加到角色信任策略中的当前值旁。更新完成后再移除旧值。"
                      : "此密钥在没有外部 ID 的情况下仍可正常工作。请先更新其凭证以便 Infisical 发送您的组织 ID，然后在角色的信任策略中要求该值。"}
                  </AlertDescription>
                </Alert>
              )}
            </>
          )}
          <Field label="AWS 区域" error={errors.awsRegion}>
            <Combobox
              label="AWS 区域"
              placeholder="选择 AWS 区域"
              value={draft.awsRegion}
              invalid={Boolean(errors.awsRegion)}
              options={AWS_REGIONS.map((region) => ({
                value: region.slug,
                label: region.name,
                meta: region.slug
              }))}
              onChange={(awsRegion) => edit({ awsRegion })}
            />
          </Field>
          {mode === "create" ? (
            <Field
              label="AWS KMS 密钥 ID"
              optional
              description="留空将自动创建新的 AWS KMS 密钥。"
            >
              <Input
                mono
                value={draft.kmsKeyId}
                onChange={(event) => edit({ kmsKeyId: event.target.value })}
              />
            </Field>
          ) : (
            <Field label="AWS KMS 密钥 ID">
              <Input
                mono
                value={draft.kmsKeyId}
                disabledReason="This organization's data is encrypted with this key, so it can't change here. To use a different key, add a new external KMS."
              />
            </Field>
          )}
        </>
      )}
    </FormSheet>
  );
};

const keyLabel = (key: string) => {
  const parts = key.split("/");
  return `${parts[5]}/${parts[7]}`;
};

const readCredential = async (
  file: File
): Promise<{
  credential?: ExternalKmsGcpCredentialSchemaType;
  error?: string;
}> => {
  if (file.size > GCP_CREDENTIAL_MAX_BYTES) return { error: "Max file size is 8 KB." };
  if (file.type && file.type !== "application/json")
    return { error: "Only .json files are accepted." };
  try {
    const parsed = ExternalKmsGcpCredentialSchema.safeParse(JSON.parse(await file.text()));
    return parsed.success
      ? { credential: parsed.data }
      : { error: "Invalid service account credential JSON." };
  } catch {
    return { error: "Invalid service account credential JSON." };
  }
};

const keyPlaceholderOf = ({
  loading,
  loaded,
  editing,
  count
}: {
  loading: boolean;
  loaded: boolean;
  editing: boolean;
  count: number;
}) => {
  if (loading) return "Loading keys in this region...";
  if (!loaded) return editing ? "Select a region to load keys" : "Upload a valid credential file";
  return count ? "Select a key" : "No keys found in this region";
};

const gcpErrorsOf = ({
  mode,
  name,
  description,
  region,
  file,
  credential,
  credentialError,
  keys,
  keyName
}: {
  mode: KmsFormMode;
  name: string;
  description: string;
  region: string;
  file?: File;
  credential?: ExternalKmsGcpCredentialSchemaType;
  credentialError?: string;
  keys: string[];
  keyName: string;
}): Errors => {
  const next: Errors = {};
  if (mode !== "credentials") {
    Object.assign(next, issuesOf(KmsDetailsSchema.safeParse({ name, description }).error));
    if (!name.trim()) next.name = "Alias is required.";
  }
  if (mode === "details") return next;
  if (!region) next.region = "Select a GCP region.";
  if (mode === "create" && !credential)
    next.credential = credentialError ?? "Service account credential JSON is required.";
  if (file && !credential) next.credential = credentialError;
  if (!keys.includes(keyName)) next.keyName = "Select a valid key for the selected region.";
  return next;
};

const GCP_SAVED: Record<KmsFormMode, string> = {
  create: "GCP external KMS created",
  details: "GCP external KMS details updated",
  credentials: "GCP external KMS configuration updated"
};

const GCP_FAILED: Record<KmsFormMode, string> = {
  create: "Failed to create GCP external KMS",
  details: "Failed to update GCP external KMS",
  credentials: "Failed to update GCP external KMS"
};

type KeyLookup = { id: number; keys?: string[] };

const useGcpKeyLookup = ({
  kmsId,
  region,
  credential
}: {
  kmsId?: string;
  region: string;
  credential?: ExternalKmsGcpCredentialSchemaType;
}) => {
  const adapter = useV4Adapter("orgSettings");
  const fetchKeys = adapter.useFetchGcpKeys();
  const lookups = useRef(0);
  const [lookup, setLookup] = useState<KeyLookup>();
  const fromSaved = Boolean(kmsId && region && !credential);
  const savedKeys = adapter.useSavedGcpKeys(
    fromSaved && kmsId ? { kmsId, gcpRegion: region } : undefined
  );

  const load = async (nextRegion: string, nextCredential?: ExternalKmsGcpCredentialSchemaType) => {
    lookups.current += 1;
    const id = lookups.current;
    if (!nextRegion || !nextCredential) {
      setLookup(undefined);
      return;
    }
    setLookup({ id });
    const settle = (found: string[]) =>
      setLookup((current) => (current?.id === id ? { id, keys: found } : current));
    try {
      const result = await fetchKeys.mutateAsync({
        gcpRegion: nextRegion,
        credential: nextCredential
      });
      settle(result.keys);
    } catch (error) {
      if (id === lookups.current) failed("Failed to load GCP KMS keys", error);
      settle([]);
    }
  };

  if (fromSaved)
    return {
      keys: savedKeys.data?.keys ?? [],
      loading: savedKeys.isPending,
      loaded: Boolean(savedKeys.data),
      failed: Boolean(savedKeys.error),
      load
    };
  return {
    keys: lookup?.keys ?? [],
    loading: Boolean(lookup && !lookup.keys),
    loaded: Boolean(lookup?.keys),
    failed: false,
    load
  };
};

export const GcpKmsForm = ({
  ref,
  kms,
  mode,
  onBack,
  onCancel,
  onDone,
  onPendingChange
}: KmsFormProps) => {
  const adapter = useV4Adapter("orgSettings");
  const add = adapter.useAddExternalKms();
  const update = adapter.useUpdateExternalKms();
  const formId = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const savedRegion: string = kms?.externalKms.configuration.gcpRegion ?? "";
  const savedKey: string = kms?.externalKms.configuration.keyName ?? "";
  const [name, setName] = useState(kms?.name ?? "");
  const [description, setDescription] = useState(kms?.description ?? "");
  const [region, setRegion] = useState(savedRegion);
  const [file, setFile] = useState<File>();
  const [credential, setCredential] = useState<ExternalKmsGcpCredentialSchemaType>();
  const [keyName, setKeyName] = useState(savedKey);
  const [errors, setErrors] = useState<Errors>({});
  const [pending, setPending] = useState(false);
  const showDetails = mode !== "credentials";
  const showCredentials = mode !== "details";
  const keyLookup = useGcpKeyLookup({
    kmsId: showCredentials ? kms?.id : undefined,
    region,
    credential
  });
  const { keys } = keyLookup;
  const dirty =
    name !== (kms?.name ?? "") ||
    description !== (kms?.description ?? "") ||
    region !== savedRegion ||
    keyName !== savedKey ||
    Boolean(file);

  useImperativeHandle(ref, () => ({ dirty }), [dirty]);

  const chooseRegion = (next: string) => {
    setRegion(next);
    setKeyName(next === savedRegion && !credential ? savedKey : "");
    keyLookup.load(next, credential);
  };

  const chooseFile = async (selected?: File) => {
    if (!selected) return;
    const result = await readCredential(selected);
    setFile(selected);
    setCredential(result.credential);
    setKeyName("");
    setErrors((current) => ({ ...current, credential: result.error }));
    keyLookup.load(region, result.credential);
  };

  const removeFile = () => {
    setFile(undefined);
    setCredential(undefined);
    setKeyName(region === savedRegion ? savedKey : "");
    setErrors((current) => ({ ...current, credential: undefined }));
    keyLookup.load(region);
  };

  const submit = async () => {
    const next = gcpErrorsOf({
      mode,
      name,
      description,
      region,
      file,
      credential,
      credentialError: errors.credential,
      keys,
      keyName
    });
    if (Object.values(next).some(Boolean)) {
      setErrors(next);
      return;
    }
    setErrors({});
    setPending(true);
    onPendingChange(true);
    try {
      if (mode === "create" && credential)
        await add.mutateAsync({
          name,
          description,
          configuration: {
            type: ExternalKmsProvider.Gcp,
            inputs: { gcpRegion: region, keyName, credential }
          }
        });
      else if (mode === "details" && kms)
        await update.mutateAsync({
          kmsId: kms.id,
          provider: ExternalKmsProvider.Gcp,
          name,
          description
        });
      else if (kms)
        await update.mutateAsync({
          kmsId: kms.id,
          provider: ExternalKmsProvider.Gcp,
          configuration: {
            type: ExternalKmsProvider.Gcp,
            inputs: {
              gcpRegion: region,
              keyName,
              ...(credential ? { credential } : {})
            }
          }
        });
    } catch (error) {
      failed(GCP_FAILED[mode], error);
      return;
    } finally {
      setPending(false);
      onPendingChange(false);
    }
    saved(GCP_SAVED[mode]);
    onDone();
  };

  return (
    <FormSheet
      provider={ExternalKmsProvider.Gcp}
      mode={mode}
      formId={formId}
      pending={pending}
      dirty={dirty}
      onBack={onBack}
      onCancel={onCancel}
      onSubmit={submit}
    >
      {showDetails && (
        <DetailFields
          name={name}
          description={description}
          errors={errors}
          onName={setName}
          onDescription={setDescription}
        />
      )}
      {showCredentials && (
        <>
          <Field label="GCP 区域" error={errors.region}>
            <Combobox
              label="GCP 区域"
              placeholder="选择 GCP 区域"
              value={region}
              invalid={Boolean(errors.region)}
              options={GCP_REGIONS.map((entry) => ({
                value: entry.value,
                label: entry.label,
                meta: entry.value
              }))}
              onChange={chooseRegion}
            />
          </Field>
          <Field
            label="服务账户凭据 JSON"
            optional={mode === "credentials"}
            error={errors.credential}
          >
            <Inline gap={8} align="center">
              <Button
                variant="outline"
                size="sm"
                icon="upload"
                onClick={() => fileInput.current?.click()}
              >
                {file ? "选择其他文件" : "选择文件"}
              </Button>
              {file && <SmallText>{file.name}</SmallText>}
              {file && (
                <Button variant="ghost" size="sm" onClick={removeFile}>
                  移除
                </Button>
              )}
              <input
                ref={fileInput}
                hidden
                type="file"
                accept=".json,application/json"
                aria-label="服务账户凭据 JSON"
                onChange={(event) => {
                  const { currentTarget } = event;
                  chooseFile(currentTarget.files?.[0]);
                  currentTarget.value = "";
                }}
              />
            </Inline>
          </Field>
          <Field
            label="GCP 密钥"
            error={
              errors.keyName ?? (keyLookup.failed ? "Failed to load GCP KMS keys." : undefined)
            }
          >
            <Combobox
              label="GCP 密钥"
              placeholder={keyPlaceholderOf({
                loading: keyLookup.loading,
                loaded: keyLookup.loaded,
                editing: Boolean(kms),
                count: keys.length
              })}
              value={keyName}
              loading={keyLookup.loading}
              disabled={!keyLookup.loaded || !keys.length}
              invalid={Boolean(errors.keyName)}
              options={keys.map((key) => ({
                value: key,
                label: keyLabel(key)
              }))}
              onChange={setKeyName}
            />
          </Field>
        </>
      )}
    </FormSheet>
  );
};
