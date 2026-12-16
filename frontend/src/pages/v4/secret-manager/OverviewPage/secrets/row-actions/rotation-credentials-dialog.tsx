import { Alert } from "@infisical/cipher/ui/alert";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@infisical/cipher/ui/dialog";
import { Field } from "@infisical/cipher/ui/field";
import { Icon } from "@infisical/cipher/ui/icon";
import { SecretValue } from "@infisical/cipher/ui/sensitive-editor";
import { Snippet } from "@infisical/cipher/ui/snippet";
import { SmallText, Text } from "@infisical/cipher/ui/text";
import { format } from "date-fns";

import type { SecretRotation as ApiSecretRotation } from "@app/hooks/api/secretRotationsV2/enums";

import { useV4Adapter } from "../../../../data/adapters";
import {
  appConnectionName,
  rotationConnectionOf,
  type RotationResource,
  rotationTypeOf
} from "../flows/secret-rotation/model";
import {
  IS_ROTATION_DUAL_CREDENTIALS,
  SECRET_ROTATION_MAP
} from "../flows/secret-rotation/schemas";
import { CREDENTIAL_FIELDS, type CredentialField } from "./rotation-credentials";

import styles from "./rotation-actions.module.css";

function CredentialSet({
  title,
  description,
  icon,
  tone,
  fields,
  values
}: {
  title: string;
  description?: string;
  icon: "check" | "history";
  tone: "ok" | "warn";
  fields: CredentialField[];
  values?: Record<string, string>;
}) {
  return (
    <section className={styles.credentialSet}>
      <Text className={styles.credentialHead} data-tone={tone}>
        <Icon name={icon} size="var(--cipher-size-icon-small)" />
        {title}
      </Text>
      {description && <SmallText muted>{description}</SmallText>}
      <div className={styles.credentialFrame}>
        {fields.map(({ field, label, sensitive }) => {
          const value = values?.[field];
          if (!value)
            return (
              <Field key={field} label={label}>
                <SmallText muted>无</SmallText>
              </Field>
            );
          return (
            <Field key={field} label={label}>
              {sensitive ? (
                <SecretValue value={value} label={label} />
              ) : (
                <Snippet value={value} label={label} copyLabel={`Copy ${label}`} />
              )}
            </Field>
          );
        })}
      </div>
    </section>
  );
}

export function RotationCredentialsDialog({
  open,
  rotation,
  onOpenChange,
  block
}: {
  open: boolean;
  rotation: RotationResource;
  onOpenChange: (open: boolean) => void;
  block?: string;
}) {
  const type = rotationTypeOf(rotation);
  const rotationType = SECRET_ROTATION_MAP[type].name;
  const appName = appConnectionName(rotationConnectionOf(rotation).app);
  const fields = CREDENTIAL_FIELDS[type];
  const { data } = useV4Adapter("secrets").useSecretRotationCredentials(
    { rotationId: rotation.id, type: type as unknown as ApiSecretRotation },
    { enabled: open && !block }
  );
  const credentials = (data?.generatedCredentials ?? []) as (Record<string, string> | undefined)[];
  const activeIndex = data?.activeIndex ?? 0;
  const active = credentials[activeIndex] ?? {};
  const retired = credentials[activeIndex === 0 ? 1 : 0];
  const next = rotation.nextRotationAt ? new Date(rotation.nextRotationAt) : undefined;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent onOpenAutoFocus={(event) => event.preventDefault()}>
        <DialogHeader>
          <DialogTitle>已生成的凭据</DialogTitle>
        </DialogHeader>
        {block && (
          <Alert tone="warn" title="访问受限">
            {block}.
          </Alert>
        )}
        <div className={styles.body} hidden={Boolean(block)}>
          <CredentialSet
            title="当前凭据"
            icon="check"
            tone="ok"
            fields={fields}
            values={active}
          />
          <CredentialSet
            title="已停用凭据"
            description="将在下次轮换时吊销。"
            icon="history"
            tone="warn"
            fields={fields}
            values={retired}
          />
          {!IS_ROTATION_DUAL_CREDENTIALS[type] && (
            <Alert tone="info" title={`${appName} 已停用凭据行为`}>
              {rotationType} 轮换使用单组凭据，因此已停用的凭据无法向以下服务进行身份验证： {appName} 在其{" "}
              <a
                target="_blank"
                // v4-check-ignore hand-built-docs-link -- inline link on a defined term inside an explanation
                href="https://infisical.com/docs/documentation/platform/secret-rotation/overview#how-rotation-works"
                rel="noopener noreferrer"
              >
                非活动期
              </a>
              。这是以下服务的限制： {appName}.
            </Alert>
          )}
          {next && (
            <SmallText className={styles.nextRotation}>
              <Icon name="sync" size="var(--cipher-size-icon-small)" />
              <span>
                下次轮换时间： {format(next, "MM/dd/yyyy")} 于 {format(next, "h:mm aa")}{" "}
                <span className={styles.muted}>（本地时间）</span>
              </span>
            </SmallText>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
