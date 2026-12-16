import { useState } from "react";
import { Button } from "@infisical/cipher/ui/button";
import { Field } from "@infisical/cipher/ui/field";
import { Inline } from "@infisical/cipher/ui/layout";
import { toast } from "@infisical/cipher/ui/sonner";
import { Textarea } from "@infisical/cipher/ui/textarea";

import { emailListSchema, MAX_INVITE_EMAILS, parseEmailList } from "@app/helpers/email";
import { useAddUsersToOrg } from "@app/hooks/api";
import { useFetchServerStatus } from "@app/hooks/api/serverDetails";
import { waitForMinimumDuration } from "@app/lib/fn/promise";

import { AuthPage } from "../components/AuthPage";
import { EmailServiceDialog } from "../components/EmailServiceDialog";

type Props = {
  draft: string;
  onDraftChange: (draft: string) => void;
  onBack: () => void;
  productName?: string;
  projectIds?: string[];
  grantPamAccess?: boolean;
  onComplete: () => void;
  progress: React.ReactNode;
  isPreview?: boolean;
};

export const InviteStep = ({
  draft,
  onDraftChange,
  onBack,
  productName,
  projectIds,
  grantPamAccess,
  onComplete,
  progress,
  isPreview
}: Props) => {
  const [validationError, setValidationError] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isEmailSetupOpen, setIsEmailSetupOpen] = useState(false);
  const { data: serverDetails } = useFetchServerStatus();
  const { mutateAsync } = useAddUsersToOrg();
  const grantCount = (projectIds?.length ?? 0) + (grantPamAccess ? 1 : 0);

  const inviteUsersAndContinue = async () => {
    if (isSending || isPreview) return;
    const result = emailListSchema({ max: MAX_INVITE_EMAILS, isRequired: true }).safeParse(
      parseEmailList([draft])
    );
    if (!result.success) {
      setValidationError(result.error.issues[0].message);
      return;
    }

    const parsed = result.data;
    setValidationError("");
    const startedAt = Date.now();
    setIsSending(true);

    try {
      const { data } = await mutateAsync({
        inviteeEmails: parsed,
        organizationId: String(localStorage.getItem("orgData.id")),
        organizationRoleSlug: "member",
        ...(projectIds?.length ? { projectIds } : {}),
        ...(grantPamAccess ? { grantPamAccess } : {})
      });
      await waitForMinimumDuration(startedAt, 500);
      if (data.grantFailures) {
        toast.warning(
          "邀请已发送，但部分产品访问权限未能授予。请从各产品的访问控制页面授予访问权限。"
        );
      } else {
        toast.success(`已发送 ${parsed.length} 份邀请${parsed.length === 1 ? "" : "s"}`);
      }
    } catch {
      setIsSending(false);
      return;
    }

    onDraftChange("");
    onComplete();
  };

  let description: string | undefined;
  if (grantCount > 0) {
    description = `They'll join your organization and get access to the ${
      grantCount > 1 ? "products" : "product"
    } you just set up.`;
  }

  return (
    <AuthPage
      pageTitle="Sign Up"
      title="邀请您的团队"
      description={`邀请日常使用 ${productName ?? "Infisical"} 的人员加入。`}
      progress={progress}
      variant="focused"
      wide
    >
      <Field label="团队成员邮箱" description={description} error={validationError || undefined}>
        <Textarea
          value={draft}
          rows={3}
          disabled={isSending}
          placeholder="email1@example.com, email2@example.com"
          onChange={(event) => {
            onDraftChange(event.target.value);
            if (validationError) setValidationError("");
          }}
        />
      </Field>
      <Inline justify="between">
        <Button
          type="button"
          variant="outline"
          onClick={onBack}
          disabledReason={isSending ? "Wait for the invites to send" : undefined}
        >
          返回
        </Button>
        <Inline gap={8}>
          <Button
            type="button"
            variant="ghost"
            onClick={() => onComplete()}
            disabledReason={isSending ? "Wait for the invites to send" : undefined}
          >
            暂时跳过
          </Button>
          <Button
            type="button"
            variant="accent"
            loading={isSending}
            disabledReason={draft.trim() ? undefined : "Enter at least one email first"}
            onClick={() => {
              if (serverDetails?.emailConfigured) inviteUsersAndContinue();
              else setIsEmailSetupOpen(true);
            }}
          >
            发送邀请
          </Button>
        </Inline>
      </Inline>
      <EmailServiceDialog open={isEmailSetupOpen} onOpenChange={setIsEmailSetupOpen} />
    </AuthPage>
  );
};
