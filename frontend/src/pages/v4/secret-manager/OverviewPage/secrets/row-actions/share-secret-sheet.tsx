import { useState } from "react";
import { useDiscardChangesGuard } from "@infisical/cipher/hooks/use-discard-changes-guard";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger
} from "@infisical/cipher/ui/accordion";
import { DiscardChangesAlertDialog } from "@infisical/cipher/ui/alert-dialog";
import { Button } from "@infisical/cipher/ui/button";
import { Field, FieldLabel } from "@infisical/cipher/ui/field";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { Inline } from "@infisical/cipher/ui/layout";
import { Select } from "@infisical/cipher/ui/select";
import { SecretValue } from "@infisical/cipher/ui/sensitive-editor";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle
} from "@infisical/cipher/ui/sheet";
import { Switch } from "@infisical/cipher/ui/switch";
import { SmallText } from "@infisical/cipher/ui/text";
import { Tooltip } from "@infisical/cipher/ui/tooltip";
import { format } from "date-fns";
import ms from "ms";

import { EMAIL_LIST_DELIMITER, isValidEmail } from "@app/helpers/email";
import { SecretSharingAccessType } from "@app/hooks/api/secretSharing/types";

import { errorMessage } from "../../../../access/toast";
import { copyText } from "../../../../clipboard";
import { useV4Adapter } from "../../../../data/adapters";

import styles from "./row-actions.module.css";

const expiresInOptions = [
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
const formatExpiry = (expiresIn: string) =>
  format(new Date(Date.now() + ms(expiresIn)), "MMM d, yyyy 'at' h:mm a");
const blank = {
  name: "",
  expiresIn: "1h",
  shouldLimitView: false,
  viewLimit: "1",
  password: "",
  orgOnly: true,
  allowExternalEmails: false,
  emails: ""
};
type Result = { expiresAt: string; views: string; recipients: number; url?: string };

export function ShareSecretSheet({
  open,
  value,
  onOpenChange
}: {
  open: boolean;
  value: string;
  onOpenChange: (open: boolean) => void;
}) {
  const [form, setForm] = useState(blank);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showPassword, setShowPassword] = useState(false);
  const [result, setResult] = useState<Result>();
  const [failure, setFailure] = useState("");
  const createSharedSecret = useV4Adapter("secrets").useCreateSharedSecret();
  const dirty = JSON.stringify(form) !== JSON.stringify(blank);
  const patch = (next: Partial<typeof form>) => {
    setForm((current) => ({ ...current, ...next }));
    setErrors({});
  };
  const close = () => {
    setForm(blank);
    setResult(undefined);
    onOpenChange(false);
  };
  const { requestDiscard, discardDialogProps } = useDiscardChangesGuard({
    isDirty: dirty && !result,
    onDiscard: close
  });
  const recipients = form.emails.split(EMAIL_LIST_DELIMITER).filter(Boolean);
  const constraints = [
    form.shouldLimitView,
    Boolean(form.password),
    form.orgOnly,
    !form.allowExternalEmails && recipients.length > 0
  ].filter(Boolean).length;
  const submit = async () => {
    const issues: Record<string, string> = {};
    if (form.name.length > 50) issues.name = "Name must be 50 characters or fewer.";
    if (!value) issues.secret = "Enter the value you want to share.";
    if (form.shouldLimitView) {
      const views = Number(form.viewLimit);
      if (!Number.isInteger(views) || views < 1)
        issues.viewLimit = "Enter a whole number of views, 1 or greater.";
      else if (views > ABSOLUTE_VIEW_CEILING)
        issues.viewLimit = `Enter at most ${ABSOLUTE_VIEW_CEILING} views.`;
    }
    const invalid = recipients.filter((email) => !isValidEmail(email));
    if (invalid.length) issues.emails = `Enter valid email addresses: ${invalid.join(", ")}`;
    else if (recipients.length > MAX_RECIPIENTS)
      issues.emails = `Enter at most ${MAX_RECIPIENTS} email addresses.`;
    if (form.allowExternalEmails && recipients.length && !form.password)
      issues.password = "External recipients need a password to open the secret.";
    setErrors(issues);
    if (Object.keys(issues).length) return;
    setFailure("");
    try {
      const { id } = await createSharedSecret.mutateAsync({
        name: form.name || undefined,
        password: form.password || undefined,
        secretValue: value,
        expiresIn: form.expiresIn,
        maxViews: form.shouldLimitView ? Number(form.viewLimit) : undefined,
        accessType: form.orgOnly
          ? SecretSharingAccessType.Organization
          : SecretSharingAccessType.Anyone,
        authorizedEmails: recipients.length ? recipients : undefined,
        allowExternalEmails: form.allowExternalEmails
      });
      setResult({
        expiresAt: formatExpiry(form.expiresIn),
        views: form.shouldLimitView ? form.viewLimit : "Unlimited",
        recipients: recipients.length,
        url: recipients.length ? undefined : `${window.location.origin}/shared/secret/${id}`
      });
      setForm(blank);
    } catch (error) {
      setFailure(errorMessage(error) ?? "Could not create the secret link.");
    }
  };
  return (
    <>
      <Sheet
        open={open}
        onOpenChange={(next) => {
          if (!next) requestDiscard();
        }}
      >
        <SheetContent size="md">
          <SheetHeader>
            <SheetTitle>共享密钥</SheetTitle>
            <SheetDescription>
              通过加密且带有效期的链接发送此值。
            </SheetDescription>
          </SheetHeader>
          <SheetBody>
            {result ? (
              <div className={styles.shareResult}>
                <span className={styles.resultMark}>
                  <Icon name="info" size={20} />
                </span>
                <div className={styles.resultTitle}>
                  {result.url ? "密钥链接已创建" : "密钥链接已发送"}
                </div>
                <SmallText muted className={styles.center}>
                  {result.url
                    ? "任何拥有此链接的人均可在限制范围内查看该密钥。"
                    : `这 ${result.recipients} 位收件人${result.recipients === 1 ? "" : "s"}中的每位都会通过电子邮件收到各自的链接。`}
                </SmallText>
                {result.url && (
                  <Input
                    readOnly
                    mono
                    aria-label="密钥链接"
                    value={result.url}
                    trailing={
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        iconOnly
                        icon="copy"
                        onClick={() => copyText(result.url ?? "")}
                      >
                        复制链接
                      </Button>
                    }
                  />
                )}
                <div className={styles.resultSummary}>
                  <span>
                    <Icon name="calendar" size="var(--cipher-size-icon-caption)" />
                    {`过期时间：${result.expiresAt}`}
                  </span>
                  <span>
                    {result.views === "Unlimited"
                      ? "无限次查看"
                      : `${result.views} 个视图${result.views === "1" ? "" : "s"}`}
                  </span>
                </div>
              </div>
            ) : (
              <form
                id="share-secret-form"
                className={styles.sheetForm}
                onSubmit={(event) => {
                  event.preventDefault();
                  submit();
                }}
              >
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
                <Field
                  label="密钥值"
                  description="使用已保存的值。此处无法编辑。"
                  error={errors.secret}
                >
                  <SecretValue value={value} label="密钥值" copyable={false} />
                </Field>
                {failure && <SmallText className={styles.center}>{failure}</SmallText>}
                <div className={styles.formLabel}>过期时间</div>
                <Field
                  label="有效期"
                  description={`该链接将于 ${formatExpiry(form.expiresIn)} 失效。`}
                >
                  <Select
                    value={form.expiresIn}
                    options={expiresInOptions}
                    onChange={(expiresIn) => patch({ expiresIn })}
                  />
                </Field>
                <Accordion type="single" collapsible>
                  <AccordionItem value="options">
                    <AccordionTrigger>
                      <span className={styles.accordionTitle}>
                        更多选项
                        <span className={styles.constraintCount}>
                          {constraints === 0
                            ? "无约束"
                            : `${constraints} 项约束${constraints === 1 ? "" : "s"}`}
                        </span>
                      </span>
                    </AccordionTrigger>
                    <AccordionContent>
                      <div className={styles.sheetForm}>
                        <span className={styles.toggleLabel}>
                          <Switch
                            id="share-limit-views"
                            checked={form.shouldLimitView}
                            onCheckedChange={(shouldLimitView) => patch({ shouldLimitView })}
                          />
                          <FieldLabel htmlFor="share-limit-views">
                            限制可查看次数
                          </FieldLabel>
                        </span>
                        {form.shouldLimitView && (
                          <Field label="最大查看次数" error={errors.viewLimit}>
                            <Input
                              type="number"
                              min={1}
                              max={ABSOLUTE_VIEW_CEILING}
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
                            placeholder="密码"
                            autoComplete="off"
                            spellCheck={false}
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
                        <div className={styles.formLabel}>投递</div>
                        <span className={styles.toggleLabel}>
                          <Switch
                            id="share-org-only"
                            checked={form.orgOnly}
                            onCheckedChange={(orgOnly) =>
                              patch(orgOnly ? { orgOnly, allowExternalEmails: false } : { orgOnly })
                            }
                          />
                          <FieldLabel htmlFor="share-org-only">
                            仅限组织内人员访问
                          </FieldLabel>
                        </span>
                        <span className={styles.toggleLabel}>
                          <Switch
                            id="share-allow-external"
                            checked={!form.orgOnly && form.allowExternalEmails}
                            disabled={form.orgOnly}
                            onCheckedChange={(allowExternalEmails) =>
                              patch({ allowExternalEmails })
                            }
                          />
                          <FieldLabel htmlFor="share-allow-external">
                            允许没有 Infisical 账户的接收者
                          </FieldLabel>
                        </span>
                        <Field
                          label="邮件收件人"
                          optional
                          error={errors.emails}
                          description={
                            form.allowExternalEmails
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
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                </Accordion>
              </form>
            )}
          </SheetBody>
          <SheetFooter>
            <Inline gap={8} justify="end">
              {result ? (
                <Button onClick={() => setResult(undefined)}>共享另一个密钥</Button>
              ) : (
                <>
                  <Button type="button" variant="ghost" onClick={requestDiscard}>
                    取消
                  </Button>
                  <Button
                    type="submit"
                    form="share-secret-form"
                    loading={createSharedSecret.isPending}
                  >
                    创建密钥链接
                  </Button>
                </>
              )}
            </Inline>
          </SheetFooter>
        </SheetContent>
      </Sheet>
      <DiscardChangesAlertDialog {...discardDialogProps} title="放弃密钥？" />
    </>
  );
}
