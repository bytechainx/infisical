import { useId, useState } from "react";
import { Field, FieldSet } from "@infisical/cipher/ui/field";
import { Stack } from "@infisical/cipher/ui/layout";
import { SecretInput } from "@infisical/cipher/ui/secret-input";
import { SheetSections } from "@infisical/cipher/ui/sheet";
import { Snippet } from "@infisical/cipher/ui/snippet";
import { Switch } from "@infisical/cipher/ui/switch";
import { Textarea } from "@infisical/cipher/ui/textarea";

import { failed, saved } from "../../access/toast";
import { useV4Adapter } from "../../data/adapters";
import { type EnrollmentPanelProps, type EstDraft, withDraft } from "./enrollment-model";
import { EnrollmentBody, EnrollmentFooter } from "./enrollment-shared";

const CA_CHAIN_PLACEHOLDER = [
  "-----BEGIN CERTIFICATE-----",
  "MIIDdzCCAl+gAwIBAgIUJrK4...",
  "-----END CERTIFICATE-----"
].join("\n");

export const EstEnrollmentPanel = ({
  applicationId,
  profileId,
  state,
  header,
  body,
  draft,
  onDraft,
  onSaved,
  onCancel,
  busy,
  run
}: EnrollmentPanelProps<"est">) => {
  const adapter = useV4Adapter("pkiApplications");
  const set = adapter.useSetEstEnrollment();
  const clear = adapter.useClearEstEnrollment();
  const formId = useId();
  const configured = state.estConfigured;
  const [error, setError] = useState<string>();
  const { value, change } = withDraft<EstDraft>(
    {
      passphrase: "",
      caChain: "",
      disableBootstrapCaValidation: Boolean(state.est?.disableBootstrapCaValidation)
    },
    draft,
    onDraft
  );

  const submit = async () => {
    const passphraseIssue = value.passphrase.length < 8 ? "Use at least 8 characters" : undefined;
    setError(passphraseIssue);
    if (passphraseIssue) return;
    try {
      await run(() =>
        set.mutateAsync({
          applicationId,
          profileId,
          passphrase: value.passphrase,
          disableBootstrapCaValidation: value.disableBootstrapCaValidation,
          caChain: value.caChain || undefined
        })
      );
      saved(configured ? "EST enrollment saved" : "EST enrollment enabled");
      onSaved();
    } catch (cause) {
      failed(configured ? "Couldn't save EST enrollment" : "Couldn't enable EST enrollment", cause);
    }
  };

  return (
    <SheetSections
      header={header}
      footer={
        <EnrollmentFooter
          method="est"
          configured={configured}
          formId={formId}
          dirty={Boolean(draft)}
          pending={busy}
          busy={busy}
          onCancel={onCancel}
          applicationId={applicationId}
          profileId={profileId}
          clear={clear}
        />
      }
    >
      <EnrollmentBody {...body}>
        <form
          id={formId}
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <Stack gap={24}>
            {configured && state.est?.estEndpointUrl && (
              <FieldSet legend="端点">
                <Field
                  label="EST 端点基础 URL"
                  description="为每个操作追加 /simpleenroll、/simplereenroll 或 /cacerts。"
                >
                  <Snippet
                    label="EST 端点基础 URL"
                    copyLabel="Copy EST endpoint base URL"
                    value={state.est.estEndpointUrl}
                  />
                </Field>
              </FieldSet>
            )}
            <FieldSet legend="认证">
              <Field
                label="密码短语"
                description={
                  configured
                    ? "输入当前密码短语或设置新密码短语以保存更改。至少需要 8 个字符。"
                    : "至少 8 个字符。EST 客户端将使用它进行身份验证。"
                }
                error={error}
              >
                <SecretInput
                  value={value.passphrase}
                  invalid={Boolean(error)}
                  autoComplete="new-password"
                  onChange={(passphrase) => {
                    setError(undefined);
                    change({ passphrase });
                  }}
                />
              </Field>
              <Field
                label="CA 证书链"
                optional
                description="EST 端点返回的 PEM 编码证书链。"
              >
                <Textarea
                  rows={4}
                  mono
                  value={value.caChain}
                  placeholder={CA_CHAIN_PLACEHOLDER}
                  onChange={(event) => change({ caChain: event.target.value })}
                />
              </Field>
            </FieldSet>
            <FieldSet legend="高级选项">
              <Switch
                layout="row"
                label="禁用引导 CA 验证"
                description="允许 EST 客户端在注册期间跳过服务器证书验证。"
                checked={value.disableBootstrapCaValidation}
                onCheckedChange={(checked) => change({ disableBootstrapCaValidation: checked })}
              />
            </FieldSet>
          </Stack>
        </form>
      </EnrollmentBody>
    </SheetSections>
  );
};
