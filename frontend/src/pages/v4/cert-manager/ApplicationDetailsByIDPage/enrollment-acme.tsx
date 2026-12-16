import { useId, useMemo, useState } from "react";
import { Button } from "@infisical/cipher/ui/button";
import { Field, FieldSet } from "@infisical/cipher/ui/field";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { useAutosave } from "@infisical/cipher/ui/settings-card";
import { SheetSections } from "@infisical/cipher/ui/sheet";
import { Snippet } from "@infisical/cipher/ui/snippet";
import { Switch } from "@infisical/cipher/ui/switch";
import { SmallText } from "@infisical/cipher/ui/text";

import type { TRevealAcmeEabSecretResponse } from "@app/hooks/api/pkiApplications/types";

import { failed, saved } from "../../access/toast";
import { useV4Adapter } from "../../data/adapters";
import { type AcmeDraft, type EnrollmentPanelProps, withDraft } from "./enrollment-model";
import { EnrollmentBody, EnrollmentFooter } from "./enrollment-shared";

const AcmeOptions = ({
  value,
  onChange
}: {
  value: AcmeDraft;
  onChange: (next: AcmeDraft) => void;
}) => (
  <FieldSet legend="高级选项">
    <Switch
      layout="row"
      label="跳过 DNS 所有权验证"
      description="在注册期间跳过 DNS-01 和 HTTP-01 质询校验。"
      checked={value.skipDnsOwnershipVerification}
      disabledReason={
        value.skipEabBinding ? "Turn off Skip EAB binding first. Only one can be on." : undefined
      }
      onCheckedChange={(checked) =>
        onChange({ skipDnsOwnershipVerification: checked, skipEabBinding: false })
      }
    />
    <Switch
      layout="row"
      label="跳过 EAB 绑定"
      description="允许 ACME 账户在没有 EAB 密钥的情况下注册。"
      checked={value.skipEabBinding}
      disabledReason={
        value.skipDnsOwnershipVerification
          ? "Turn off Skip DNS ownership verification first. Only one can be on."
          : undefined
      }
      onCheckedChange={(checked) =>
        onChange({ skipDnsOwnershipVerification: false, skipEabBinding: checked })
      }
    />
  </FieldSet>
);

const EabCredentials = ({
  applicationId,
  profileId
}: {
  applicationId: string;
  profileId: string;
}) => {
  const adapter = useV4Adapter("pkiApplications");
  const reveal = adapter.useRevealAcmeEabSecret();
  const rotate = adapter.useRotateAcmeEabSecret();
  const [credentials, setCredentials] = useState<TRevealAcmeEabSecretResponse | null>(null);
  const [action, setAction] = useState<"reveal" | "rotate" | null>(null);
  const onReveal = async () => {
    if (credentials) {
      setCredentials(null);
      return;
    }
    setAction("reveal");
    try {
      setCredentials(await reveal.mutateAsync({ applicationId, profileId }));
    } catch (error) {
      failed("Couldn't reveal the EAB credentials", error);
    } finally {
      setAction(null);
    }
  };
  const onRotate = async () => {
    setAction("rotate");
    try {
      await rotate.mutateAsync({ applicationId, profileId });
      setCredentials(await reveal.mutateAsync({ applicationId, profileId }));
      saved("EAB secret rotated");
    } catch (error) {
      failed("Couldn't rotate the EAB secret", error);
    } finally {
      setAction(null);
    }
  };
  return (
    <FieldSet
      legend="EAB 凭据"
      actions={
        <Inline gap={8}>
          <Button
            variant="outline"
            size="sm"
            icon={credentials ? "eye-off" : "eye"}
            loading={action === "reveal"}
            disabledReason={action === "rotate" ? "Wait for the rotation to finish" : undefined}
            onClick={onReveal}
          >
            {credentials ? "隐藏" : "显示"}
          </Button>
          <Button
            variant="outline"
            size="sm"
            icon="sync"
            loading={action === "rotate"}
            disabledReason={action === "reveal" ? "Wait for the credentials to load" : undefined}
            onClick={onRotate}
          >
            轮换
          </Button>
        </Inline>
      }
    >
      {credentials ? (
        <>
          <Field label="EAB 密钥 ID">
            <Snippet label="EAB 密钥 ID" copyLabel="Copy EAB key ID" value={credentials.eabKid} />
          </Field>
          <Field label="EAB 密钥">
            <Snippet label="EAB 密钥" copyLabel="Copy EAB secret" value={credentials.eabSecret} />
          </Field>
        </>
      ) : (
        <SmallText muted>
          显示密钥 ID 和密钥，以便将其复制到您的 ACME 客户端。
        </SmallText>
      )}
    </FieldSet>
  );
};

const ConfiguredAcme = ({
  applicationId,
  profileId,
  state,
  header,
  body,
  busy,
  run,
  onCancel
}: EnrollmentPanelProps<"acme">) => {
  const adapter = useV4Adapter("pkiApplications");
  const set = adapter.useSetAcmeEnrollment();
  const clear = adapter.useClearAcmeEnrollment();
  const skipDns = Boolean(state.acme?.skipDnsOwnershipVerification);
  const skipEab = Boolean(state.acme?.skipEabBinding);
  const stored = useMemo(
    () => ({ skipDnsOwnershipVerification: skipDns, skipEabBinding: skipEab }),
    [skipDns, skipEab]
  );
  const { value, save, pending } = useAutosave({
    value: stored,
    errorMessage: "无法更新 ACME 注册。请重试。",
    onSave: async (next) => {
      await run(() => set.mutateAsync({ applicationId, profileId, ...next }));
      saved("ACME enrollment updated");
    }
  });
  return (
    <SheetSections
      header={header}
      footer={
        <EnrollmentFooter
          method="acme"
          configured
          consequence="They can't answer challenges or finalize orders already in progress either. An order that was already finalized can still finish, and issued certificates can still be downloaded. Enabling ACME again creates new EAB credentials, so new clients need the new EAB KID and EAB Secret unless Skip EAB binding is on."
          dirty={false}
          pending={pending}
          busy={busy || pending}
          onCancel={onCancel}
          applicationId={applicationId}
          profileId={profileId}
          clear={clear}
        />
      }
    >
      <EnrollmentBody {...body}>
        <Stack gap={24}>
          {state.acme?.directoryUrl && (
            <FieldSet legend="端点">
              <Field
                label="ACME 目录 URL"
                description="将您的 ACME 客户端指向此 URL 以注册账户。"
              >
                <Snippet
                  label="ACME 目录 URL"
                  copyLabel="Copy ACME directory URL"
                  value={state.acme.directoryUrl}
                />
              </Field>
            </FieldSet>
          )}
          <EabCredentials applicationId={applicationId} profileId={profileId} />
          <AcmeOptions value={value} onChange={(next) => save(next)} />
        </Stack>
      </EnrollmentBody>
    </SheetSections>
  );
};

const NewAcme = ({
  applicationId,
  profileId,
  header,
  body,
  draft,
  onDraft,
  onSaved,
  onCancel,
  busy,
  run
}: EnrollmentPanelProps<"acme">) => {
  const adapter = useV4Adapter("pkiApplications");
  const set = adapter.useSetAcmeEnrollment();
  const clear = adapter.useClearAcmeEnrollment();
  const formId = useId();
  const { value, change } = withDraft<AcmeDraft>(
    { skipDnsOwnershipVerification: false, skipEabBinding: false },
    draft,
    onDraft
  );
  const submit = async () => {
    try {
      await run(() => set.mutateAsync({ applicationId, profileId, ...value }));
      saved("ACME enrollment enabled");
      onSaved();
    } catch (error) {
      failed("Couldn't enable ACME enrollment", error);
    }
  };
  return (
    <SheetSections
      header={header}
      footer={
        <EnrollmentFooter
          method="acme"
          configured={false}
          formId={formId}
          dirty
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
          <AcmeOptions value={value} onChange={change} />
        </form>
      </EnrollmentBody>
    </SheetSections>
  );
};

export const AcmeEnrollmentPanel = (props: EnrollmentPanelProps<"acme">) =>
  props.state.acmeConfigured ? <ConfiguredAcme {...props} /> : <NewAcme {...props} />;
