import { type ReactNode, useState } from "react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger
} from "@infisical/cipher/ui/accordion";
import { Button } from "@infisical/cipher/ui/button";
import { Field, FieldLabel } from "@infisical/cipher/ui/field";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { SecretInput } from "@infisical/cipher/ui/secret-input";
import { Select } from "@infisical/cipher/ui/select";
import { Switch } from "@infisical/cipher/ui/switch";
import { SmallText } from "@infisical/cipher/ui/text";
import { Tooltip } from "@infisical/cipher/ui/tooltip";
import { format } from "date-fns";
import ms from "ms";

import { EMAIL_LIST_DELIMITER, isValidEmail } from "@app/helpers/email";
import type {
  TCreatedSharedSecret,
  TCreateSharedSecretRequest
} from "@app/hooks/api/secretSharing/types";
import { SecretSharingAccessType } from "@app/hooks/api/secretSharing/types";

import { toast } from "../access/toast";
import { LinkResult, sharedSecretLink, writeLink } from "./links";

import styles from "./secret-sharing.module.css";

export const EXPIRES_IN_OPTIONS = [
  { label: "5 分钟", value: "5m" },
  { label: "30 分钟", value: "30m" },
  { label: "1 小时", value: "1h" },
  { label: "1 天", value: "1d" },
  { label: "7 天", value: "7d" },
  { label: "14 天", value: "14d" },
  { label: "30 天", value: "30d" }
];
const ABSOLUTE_VIEW_CEILING = 1000;
const MAX_RECIPIENTS = 100;

export const formatExpiry = (expiresIn: string) =>
  format(new Date(Date.now() + ms(expiresIn)), "MMM d, yyyy 'at' h:mm a");

type Result =
  | { kind: "link"; url: string; expiresAt: string; views: string }
  | { kind: "email"; recipients: number; requiresAccount: boolean };

export type ShareSecretFormProps = {
  isPublic: boolean;
  create: { mutateAsync: (dto: TCreateSharedSecretRequest) => Promise<TCreatedSharedSecret> };
  allowSecretSharingOutsideOrganization?: boolean;
  maxSharedSecretLifetime?: number;
  maxSharedSecretViewLimit?: number | null;
  subOrganization?: string;
  formId: string;
};

export const useShareSecretForm = ({
  isPublic,
  create,
  allowSecretSharingOutsideOrganization = true,
  maxSharedSecretLifetime,
  maxSharedSecretViewLimit,
  subOrganization,
  formId
}: ShareSecretFormProps) => {
  const available = maxSharedSecretLifetime
    ? EXPIRES_IN_OPTIONS.filter((option) => ms(option.value) / 1000 <= maxSharedSecretLifetime)
    : EXPIRES_IN_OPTIONS;
  const isLifetimeCapped = available.length !== EXPIRES_IN_OPTIONS.length;
  const isViewLimitEnforced = Boolean(maxSharedSecretViewLimit);
  const viewCeiling = maxSharedSecretViewLimit ?? ABSOLUTE_VIEW_CEILING;
  const blank = {
    name: "",
    secret: "",
    expiresIn: available[Math.min(available.length - 1, 2)]?.value ?? "1h",
    shouldLimitView: isViewLimitEnforced,
    viewLimit: maxSharedSecretViewLimit?.toString() ?? "1",
    password: "",
    orgOnly: !isPublic,
    allowExternalEmails: false,
    emails: ""
  };
  const [form, setForm] = useState(blank);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showPassword, setShowPassword] = useState(false);
  const [result, setResult] = useState<Result>();
  const [pending, setPending] = useState(false);
  const dirty = JSON.stringify(form) !== JSON.stringify(blank);
  const patch = (next: Partial<typeof form>) => {
    setForm((current) => ({ ...current, ...next }));
    setErrors({});
  };
  const isOrgAccess = !isPublic && (form.orgOnly || !allowSecretSharingOutsideOrganization);
  const recipients = isPublic
    ? []
    : form.emails
        .split(EMAIL_LIST_DELIMITER)
        .map((email) => email.trim())
        .filter(Boolean);
  const constraints = [
    form.shouldLimitView,
    Boolean(form.password),
    isOrgAccess,
    !form.allowExternalEmails && recipients.length > 0
  ].filter(Boolean).length;

  const reset = () => {
    setForm(blank);
    setErrors({});
    setResult(undefined);
  };

  const submit = async () => {
    const issues: Record<string, string> = {};
    if (form.name.length > 50) issues.name = "Name must be 50 characters or fewer.";
    if (!form.secret) issues.secret = "Enter the value you want to share.";
    if (form.shouldLimitView) {
      const views = Number(form.viewLimit);
      if (!Number.isInteger(views) || views < 1)
        issues.viewLimit = "Enter a whole number of views, 1 or greater.";
      else if (views > viewCeiling)
        issues.viewLimit = `Enter at most ${viewCeiling} view${viewCeiling === 1 ? "" : "s"}.`;
    }
    const invalid = recipients.filter((email) => !isValidEmail(email));
    if (invalid.length) issues.emails = `Enter valid email addresses: ${invalid.join(", ")}`;
    else if (recipients.length > MAX_RECIPIENTS)
      issues.emails = `Enter at most ${MAX_RECIPIENTS} email addresses.`;
    const allowExternalEmails = !isOrgAccess && form.allowExternalEmails;
    const accessType = isOrgAccess
      ? SecretSharingAccessType.Organization
      : SecretSharingAccessType.Anyone;
    if (allowExternalEmails && recipients.length && !form.password)
      issues.password = "External recipients need a password to open the secret.";
    setErrors(issues);
    if (Object.keys(issues).length) return;
    setPending(true);
    try {
      const { id } = await create.mutateAsync({
        name: isPublic ? undefined : form.name || undefined,
        password: form.password || undefined,
        secretValue: form.secret,
        expiresIn: form.expiresIn,
        maxViews: form.shouldLimitView ? Number(form.viewLimit) : undefined,
        accessType: isPublic ? undefined : accessType,
        authorizedEmails: recipients.length ? recipients : undefined,
        allowExternalEmails: isPublic ? undefined : allowExternalEmails
      });
      if (recipients.length) {
        const requiresAccount = !allowExternalEmails && !isOrgAccess;
        const plural = recipients.length > 1;
        setResult({ kind: "email", recipients: recipients.length, requiresAccount });
        toast({
          tone: "ok",
          title: requiresAccount
            ? `如果提供的 ${plural ? "emails are" : "email is"} 关联了 Infisical 账户，他们将收到一个链接`
            : `密钥链接已发送至提供的 ${plural ? "emails" : "email"}`
        });
      } else {
        const url = sharedSecretLink(id, subOrganization);
        setResult({
          kind: "link",
          url,
          expiresAt: formatExpiry(form.expiresIn),
          views: form.shouldLimitView ? form.viewLimit : "Unlimited"
        });
        await writeLink(url, {
          copied: "Secret link copied to clipboard",
          blocked: "Secret link created. Copy it below, your browser blocked clipboard access."
        });
      }
      setForm(blank);
    } catch (error) {
      toast({
        tone: "bad",
        title: "无法创建密钥链接",
        description: error instanceof Error ? error.message : undefined
      });
    } finally {
      setPending(false);
    }
  };

  const body: ReactNode = result ? (
    <LinkResult
      title={result.kind === "link" ? "密钥链接已创建" : "密钥链接已发送"}
      description={
        result.kind === "link"
          ? "离开此页面前请保存该链接。"
          : `已发送给 ${result.recipients} 位收件人${result.recipients === 1 ? "" : "s"}。${result.requiresAccount
                ? "Only those with an Infisical account will receive a link."
                : "Each one receives a unique link."}`
      }
      url={result.kind === "link" ? result.url : undefined}
      meta={
        result.kind === "link"
          ? [
              { icon: "calendar", label: `过期时间：${result.expiresAt}` },
              {
                icon: "eye",
                label:
                  result.views === "Unlimited"
                    ? "无限次查看"
                    : `${result.views} 个视图${result.views === "1" ? "" : "s"}`
              }
            ]
          : []
      }
    />
  ) : (
    <form
      id={formId}
      noValidate
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      {!isPublic && (
        <Field
          label="名称"
          optional
          description="仅对您的组织可见，接收者不可见。"
          error={errors.name}
        >
          <Input
            value={form.name}
            placeholder="API 密钥"
            autoComplete="off"
            spellCheck={false}
            invalid={Boolean(errors.name)}
            onChange={(event) => patch({ name: event.target.value })}
          />
        </Field>
      )}
      <Field label="密钥值" error={errors.secret}>
        <SecretInput
          multiline
          value={form.secret}
          placeholder="输入要通过加密链接共享的敏感数据"
          invalid={Boolean(errors.secret)}
          onChange={(secret) => patch({ secret })}
        />
      </Field>
      <Field
        label="有效期"
        description={`此链接将于 ${formatExpiry(form.expiresIn)} 失效。${isLifetimeCapped
            ? ` Your organization caps links at ${available[available.length - 1]?.label}.`
            : ""}`}
      >
        <Select
          value={form.expiresIn}
          options={EXPIRES_IN_OPTIONS.map((option) => ({
            ...option,
            disabled: !available.includes(option)
          }))}
          onChange={(expiresIn) => patch({ expiresIn })}
        />
      </Field>
      <Accordion type="single" collapsible>
        <AccordionItem value="options">
          <AccordionTrigger>
            <span className={styles.accordionTitle}>
              更多选项
              <SmallText muted>
                {constraints === 0
                  ? "无约束"
                  : `${constraints} 项约束${constraints === 1 ? "" : "s"}`}
              </SmallText>
            </span>
          </AccordionTrigger>
          <AccordionContent className={styles.accordionBody}>
            <div className={styles.form}>
              {!isViewLimitEnforced && (
                <span className={styles.toggle}>
                  <Switch
                    id={`${formId}-limit-views`}
                    checked={form.shouldLimitView}
                    onCheckedChange={(shouldLimitView) => patch({ shouldLimitView })}
                  />
                  <FieldLabel htmlFor={`${formId}-limit-views`}>
                    限制可查看次数
                  </FieldLabel>
                </span>
              )}
              {form.shouldLimitView && (
                <Field
                  label="最大查看次数"
                  error={errors.viewLimit}
                  description={
                    isViewLimitEnforced
                      ? `您的组织将链接的查看次数上限设为 ${maxSharedSecretViewLimit} 次${maxSharedSecretViewLimit === 1 ? "" : "s"}。`
                      : undefined
                  }
                >
                  <Input
                    type="number"
                    min={1}
                    max={viewCeiling}
                    value={form.viewLimit}
                    invalid={Boolean(errors.viewLimit)}
                    onChange={(event) => patch({ viewLimit: event.target.value })}
                  />
                </Field>
              )}
              <Field label="密码" optional error={errors.password}>
                <Input
                  type={showPassword ? "text" : "password"}
                  value={form.password}
                  autoComplete="off"
                  spellCheck={false}
                  data-1p-ignore
                  data-lpignore="true"
                  invalid={Boolean(errors.password)}
                  onChange={(event) => patch({ password: event.target.value })}
                  trailing={
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      iconOnly
                      icon={showPassword ? "eye-off" : "eye"}
                      aria-pressed={showPassword}
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? "隐藏密码" : "显示密码"}
                    </Button>
                  }
                />
              </Field>
              {!isPublic && (
                <>
                  <div className={styles.groupLabel}>投递</div>
                  <span className={styles.toggle}>
                    <Switch
                      id={`${formId}-org-only`}
                      checked={isOrgAccess}
                      disabled={!allowSecretSharingOutsideOrganization}
                      onCheckedChange={(orgOnly) =>
                        patch(orgOnly ? { orgOnly, allowExternalEmails: false } : { orgOnly })
                      }
                    />
                    <FieldLabel htmlFor={`${formId}-org-only`}>
                      仅限组织内人员访问
                    </FieldLabel>
                    {!allowSecretSharingOutsideOrganization && (
                      <Tooltip content="由您的组织强制执行">
                        <span className={styles.hint}>
                          <Icon
                            name="lock"
                            size="var(--cipher-size-icon-small)"
                            label="由您的组织强制执行"
                          />
                        </span>
                      </Tooltip>
                    )}
                  </span>
                  <span className={styles.toggle}>
                    <Switch
                      id={`${formId}-allow-external`}
                      checked={!isOrgAccess && form.allowExternalEmails}
                      disabled={isOrgAccess}
                      onCheckedChange={(allowExternalEmails) => patch({ allowExternalEmails })}
                    />
                    <FieldLabel htmlFor={`${formId}-allow-external`}>
                      允许没有 Infisical 账户的接收者
                    </FieldLabel>
                    {!allowSecretSharingOutsideOrganization && (
                      <Tooltip content="您的组织已禁用外部共享">
                        <span className={styles.hint}>
                          <Icon
                            name="lock"
                            size="var(--cipher-size-icon-small)"
                            label="已禁用外部共享"
                          />
                        </span>
                      </Tooltip>
                    )}
                  </span>
                  <Field
                    label="邮件收件人"
                    optional
                    error={errors.emails}
                    description={
                      !isOrgAccess && form.allowExternalEmails
                        ? "收件人需要上方密码，无需 Infisical 账户。"
                        : "收件人必须登录 Infisical 以验证其身份。"
                    }
                  >
                    <Input
                      value={form.emails}
                      placeholder="user1@example.com, user2@example.com"
                      invalid={Boolean(errors.emails)}
                      onChange={(event) => patch({ emails: event.target.value })}
                      trailing={
                        <Tooltip content="每位接收者都会获得独立链接。留空则生成一个由您自行分享的链接。">
                          <span className={styles.hint}>
                            <Icon
                              name="info"
                              size="var(--cipher-size-icon-small)"
                              label="关于邮件收件人"
                            />
                          </span>
                        </Tooltip>
                      }
                    />
                  </Field>
                </>
              )}
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </form>
  );

  const pageAction = isPublic
    ? ({ variant: "accent", size: "lg", className: "w-full" } as const)
    : undefined;
  const submitButton = result ? (
    <Button {...pageAction} onClick={reset}>
      共享另一个密钥
    </Button>
  ) : (
    <Button {...pageAction} type="submit" form={formId} loading={pending}>
      创建密钥链接
    </Button>
  );

  return {
    body,
    submitButton,
    dirty: dirty && !result,
    pending,
    reset,
    hasResult: Boolean(result)
  };
};
