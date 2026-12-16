import crypto from "crypto";
import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ChevronLeft } from "lucide-react";
import { z } from "zod";

import { createNotification } from "@app/components/notifications";
import {
  Button,
  DialogClose,
  DialogFooter,
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  Input
} from "@app/components/v3";
import { useOrganization } from "@app/context";
import { useScopeVariant } from "@app/hooks";
import {
  useGetMicrosoftTeamsClientId,
  useGetMicrosoftTeamsIntegrationById,
  useUpdateMicrosoftTeamsIntegration
} from "@app/hooks/api";
import { slugSchema } from "@app/lib/schemas";

type Props = {
  id?: string;
  onClose: () => void;
  onBack?: () => void;
};

const microsoftTeamsFormSchema = z.object({
  slug: slugSchema({ min: 1, field: "Alias" }),
  tenantId: z
    .string()
    .min(1, { message: "租户 ID 为必填项" })
    .trim()
    .uuid("租户 ID 必须是有效的 UUID"),
  description: z.string().optional()
});

type TMicrosoftTeamsFormData = z.infer<typeof microsoftTeamsFormSchema>;

export const MicrosoftTeamsIntegrationForm = ({ id, onClose, onBack }: Props) => {
  const scopeVariant = useScopeVariant();
  const {
    control,
    handleSubmit,
    setValue,
    formState: { isSubmitting, isDirty }
  } = useForm<TMicrosoftTeamsFormData>({
    resolver: zodResolver(microsoftTeamsFormSchema)
  });

  const { currentOrg } = useOrganization();
  const { data: microsoftTeamsIntegration } = useGetMicrosoftTeamsIntegrationById(id);
  const { mutateAsync: updateMicrosoftTeamsIntegration } = useUpdateMicrosoftTeamsIntegration();
  const { data: microsoftTeamsClientId } = useGetMicrosoftTeamsClientId();

  useEffect(() => {
    if (microsoftTeamsIntegration) {
      setValue("slug", microsoftTeamsIntegration.slug);
      setValue("description", microsoftTeamsIntegration.description ?? "");
      setValue("tenantId", microsoftTeamsIntegration.tenantId);
    }
  }, [microsoftTeamsIntegration]);

  const handleMicrosoftTeamsFormSubmit = async ({
    slug,
    description,
    tenantId
  }: TMicrosoftTeamsFormData) => {
    if (!microsoftTeamsClientId) {
      createNotification({
        text: "未设置 Microsoft Teams 客户端 ID。请联系您的实例管理员。",
        type: "error"
      });
      return;
    }

    if (id && microsoftTeamsIntegration) {
      if (!currentOrg) {
        return;
      }

      if (tenantId !== microsoftTeamsIntegration.tenantId) {
        createNotification({
          text: "租户 ID 不可更改",
          type: "error"
        });
        return;
      }

      await updateMicrosoftTeamsIntegration({
        id,
        orgId: currentOrg.id,
        slug,
        description
      });

      createNotification({
        text: "已更新 Microsoft Teams 集成",
        type: "success"
      });

      onClose();
    } else {
      const csrfToken = crypto.randomBytes(32).toString("hex");
      localStorage.setItem("latestCSRFToken", csrfToken);

      const state = {
        redirectUri: `${window.location.origin}/organization/settings/oauth/callback`,
        tenantId,
        slug,
        description,
        csrfToken,
        clientId: microsoftTeamsClientId.clientId
      };

      const url = `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/authorize?
      client_id=${microsoftTeamsClientId.clientId}
      &redirect_uri=${state.redirectUri}
      &response_type=code
      &response_mode=query
      &scope=https://graph.microsoft.com/.default
      &state=${encodeURIComponent(JSON.stringify(state))}
      &prompt=consent
      &admin_consent=true`;

      window.location.href = url;
    }
  };

  return (
    <form
      onSubmit={handleSubmit(handleMicrosoftTeamsFormSubmit)}
      className="flex flex-col gap-4"
      autoComplete="off"
    >
      <p className="text-xs text-muted">
        为确保顺利安装，请确保您的 Microsoft Teams 租户中已安装 Infisical 机器人。请参阅{" "}
        <a
          className="text-org underline underline-offset-2"
          href="https://infisical.com/docs/documentation/platform/workflow-integrations/microsoft-teams-integration"
          target="_blank"
          rel="noopener noreferrer"
        >
          文档
        </a>{" "}
        以了解下载和安装过程。
      </p>
      <Controller
        control={control}
        name="slug"
        render={({ field, fieldState: { error } }) => (
          <Field>
            <FieldLabel htmlFor="microsoft-teams-integration-alias">
              别名 <span className="text-danger">*</span>
            </FieldLabel>
            <Input id="microsoft-teams-integration-alias" isError={Boolean(error)} {...field} />
            <FieldError>{error?.message}</FieldError>
          </Field>
        )}
      />
      {!microsoftTeamsIntegration && (
        <Controller
          control={control}
          name="tenantId"
          render={({ field, fieldState: { error } }) => (
            <Field>
              <FieldLabel htmlFor="microsoft-teams-integration-tenant-id">
                租户 ID <span className="text-danger">*</span>
              </FieldLabel>
              <Input
                id="microsoft-teams-integration-tenant-id"
                isError={Boolean(error)}
                {...field}
              />
              <FieldError>{error?.message}</FieldError>
              <FieldDescription>要连接的 Microsoft Teams 租户 ID。</FieldDescription>
            </Field>
          )}
        />
      )}
      <Controller
        control={control}
        name="description"
        render={({ field, fieldState: { error } }) => (
          <Field>
            <FieldLabel htmlFor="microsoft-teams-integration-description">描述</FieldLabel>
            <Input
              id="microsoft-teams-integration-description"
              isError={Boolean(error)}
              {...field}
            />
            <FieldError>{error?.message}</FieldError>
          </Field>
        )}
      />
      {microsoftTeamsIntegration && (
        <Field>
          <FieldLabel htmlFor="microsoft-teams-integration-tenant">
            已连接的 Microsoft Teams 租户
          </FieldLabel>
          <Input
            id="microsoft-teams-integration-tenant"
            value={microsoftTeamsIntegration.tenantId}
            readOnly
          />
        </Field>
      )}
      <DialogFooter>
        {onBack && (
          <Button type="button" variant="ghost" className="mr-auto" onClick={onBack}>
            <ChevronLeft />
            返回
          </Button>
        )}
        <DialogClose asChild>
          <Button type="button" variant="ghost">
            取消
          </Button>
        </DialogClose>
        <Button
          type="submit"
          variant={scopeVariant}
          isPending={isSubmitting}
          isDisabled={!isDirty || isSubmitting}
        >
          {id && microsoftTeamsIntegration ? "保存" : "连接 Microsoft Teams"}
        </Button>
      </DialogFooter>
    </form>
  );
};
