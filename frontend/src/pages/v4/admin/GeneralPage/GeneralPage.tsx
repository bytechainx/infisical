import { useState } from "react";
import { Button } from "@infisical/cipher/ui/button";
import { Checkbox } from "@infisical/cipher/ui/checkbox";
import { Combobox } from "@infisical/cipher/ui/combobox";
import { Field } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";
import { PageHeader } from "@infisical/cipher/ui/page-header";
import { Select } from "@infisical/cipher/ui/select";
import { SettingsCard, useAutosave } from "@infisical/cipher/ui/settings-card";
import { Textarea } from "@infisical/cipher/ui/textarea";
import { z } from "zod";

import { PageTitle } from "@app/components/PageTitle";
import { isStorageHostname } from "@app/helpers/appConnections";
import { downloadFile } from "@app/helpers/download";
import { allowedEmailDomainsSchema } from "@app/helpers/email";
import type { TServerConfig, TUpdateServerConfigDTO } from "@app/hooks/api/admin/types";

import { failed, saved, toast } from "../../access/toast";
import { useV4Adapter } from "../../data/adapters";

const noop = () => {};

enum SignUpMode {
  Disabled = "disabled",
  Anyone = "anyone"
}

const ALL_ORGANIZATIONS = "all";
const NOTICE_HINT = "Supports HTML, Markdown, and plain text.";
const storageHostnamesSchema = z.string().array().max(50, "最多添加 50 个主机名");

const useSave = () => {
  const update = useV4Adapter("admin").useUpdateServerConfig();
  return async (dto: TUpdateServerConfigDTO) => {
    await update.mutateAsync(dto).catch((error: unknown) => {
      failed("Settings not saved", error);
      throw error;
    });
  };
};

const SignUpCard = ({ config }: { config: TServerConfig }) => {
  const save = useSave();
  const initial = {
    mode: config.allowSignUp ? SignUpMode.Anyone : SignUpMode.Disabled,
    domain: config.allowedSignUpDomain ?? ""
  };
  const [draft, setDraft] = useState(initial);
  const parsed = allowedEmailDomainsSchema.safeParse(draft.domain);
  const domainError =
    draft.mode === SignUpMode.Anyone ? parsed.error?.issues[0]?.message : undefined;
  return (
    <SettingsCard
      title="允许用户注册"
      dirty={draft.mode !== initial.mode || draft.domain !== initial.domain}
      saveDisabledReason={domainError ? "Fix the allowed email domains first" : undefined}
      onDiscard={() => setDraft(initial)}
      onSave={async () => {
        await save({
          allowSignUp: draft.mode !== SignUpMode.Disabled,
          allowedSignUpDomain: draft.mode === SignUpMode.Anyone ? (parsed.data ?? null) : null
        });
        saved("Signup settings updated");
      }}
    >
      <Field label="注册模式">
        <Select
          label="注册模式"
          value={draft.mode}
          onChange={(mode) => setDraft({ ...draft, mode: mode as SignUpMode })}
          options={[
            { value: SignUpMode.Disabled, label: "已禁用" },
            { value: SignUpMode.Anyone, label: "任何人" }
          ]}
        />
      </Field>
      {draft.mode === SignUpMode.Anyone && (
        <Field
          label="允许的邮箱域名"
          description="留空则允许任何邮箱域名。"
          error={domainError}
        >
          <Input
            value={draft.domain}
            invalid={Boolean(domainError)}
            autoComplete="off"
            placeholder="gmail.com, aws.com, redhat.com"
            onChange={(event) => setDraft({ ...draft, domain: event.target.value })}
          />
        </Field>
      )}
    </SettingsCard>
  );
};

const DefaultOrganizationCard = ({ config }: { config: TServerConfig }) => {
  const save = useSave();
  const { data: organizations = [] } = useV4Adapter("admin").useUserOrganizations();
  const initial = config.defaultAuthOrgId ?? "";
  const [draft, setDraft] = useState(initial);
  return (
    <SettingsCard
      title="默认组织"
      description="SAML、LDAP、OIDC 和 GitHub 登录的作用域限定为此组织。"
      dirty={draft !== initial}
      onDiscard={() => setDraft(initial)}
      onSave={async () => {
        await save({ defaultAuthOrgId: draft || null });
        saved("Default organization updated");
      }}
    >
      <Field label="组织">
        <Combobox
          label="组织"
          value={draft || ALL_ORGANIZATIONS}
          onChange={(next) => setDraft(next === ALL_ORGANIZATIONS ? "" : next)}
          options={[
            { value: ALL_ORGANIZATIONS, label: "允许所有组织" },
            ...organizations.map((org) => ({ value: org.id, label: org.name }))
          ]}
        />
      </Field>
    </SettingsCard>
  );
};

const TrustLdapEmailsCard = ({ config }: { config: TServerConfig }) => {
  const update = useV4Adapter("admin").useUpdateServerConfig();
  const { value, save, status, pending } = useAutosave({
    value: config.trustLdapEmails ?? false,
    errorMessage: "无法更新 LDAP 邮箱验证。请重试。",
    onSave: async (trustLdapEmails) => {
      await update.mutateAsync({ trustLdapEmails });
      saved("LDAP email verification setting updated");
    }
  });
  return (
    <SettingsCard title="LDAP 邮箱验证" saveStatus={status}>
      <Checkbox
        label="信任 LDAP 邮箱"
        description="通过 LDAP 预配的用户在首次登录时跳过邮箱验证。SAML 和 OIDC 用户不受影响。"
        checked={value}
        disabled={pending}
        onChange={(checked) => save(checked)}
      />
    </SettingsCard>
  );
};

const NoticesCard = ({ config }: { config: TServerConfig }) => {
  const save = useSave();
  const initial = {
    authConsentContent: config.authConsentContent ?? "",
    pageFrameContent: config.pageFrameContent ?? ""
  };
  const [draft, setDraft] = useState(initial);
  return (
    <SettingsCard
      title="通知"
      description="在登录期间以及会话的每个页面周边显示。"
      dirty={
        draft.authConsentContent !== initial.authConsentContent ||
        draft.pageFrameContent !== initial.pageFrameContent
      }
      onDiscard={() => setDraft(initial)}
      onSave={async () => {
        await save(draft);
        saved("Notices updated");
      }}
    >
      <Field label="认证同意书内容" description={NOTICE_HINT}>
        <Textarea
          rows={8}
          placeholder="**认证同意消息**"
          value={draft.authConsentContent}
          onChange={(event) => setDraft({ ...draft, authConsentContent: event.target.value })}
        />
      </Field>
      <Field label="页面框架内容" description={NOTICE_HINT}>
        <Textarea
          rows={8}
          placeholder='<div style="background-color: red">TOP SECRET</div>'
          value={draft.pageFrameContent}
          onChange={(event) => setDraft({ ...draft, pageFrameContent: event.target.value })}
        />
      </Field>
    </SettingsCard>
  );
};

const StorageHostnamesCard = ({ config }: { config: TServerConfig }) => {
  const save = useSave();
  const initial = config.allowedStorageHostnames ?? [];
  const [draft, setDraft] = useState(initial);
  const [hostnameError, setHostnameError] = useState<string>();
  const limitError = storageHostnamesSchema.safeParse(draft).error?.issues[0]?.message;
  const error = hostnameError ?? limitError;
  return (
    <SettingsCard
      title="允许的存储主机名"
      description="允许 S3 兼容存储连接和会话回放使用您自己的存储服务器（例如 MinIO）。"
      dirty={draft.join("\n") !== initial.join("\n")}
      onDiscard={() => {
        setDraft(initial);
        setHostnameError(undefined);
      }}
      saveDisabledReason={limitError}
      onSave={async () => {
        await save({ allowedStorageHostnames: draft });
        toast({
          tone: "ok",
          title: "已更新允许的存储主机名",
          description: "在此标签页中使用它们之前，请先重新加载页面。"
        });
      }}
    >
      <Field label="主机名" description="如果端口不是 443，请包含端口号。" error={error}>
        <Combobox
          multiple
          mono
          label="主机名"
          placeholder="minio.example.com"
          emptyText="输入主机名并按 Enter"
          options={draft.map((hostname) => ({ value: hostname, label: hostname }))}
          value={draft}
          invalid={Boolean(error)}
          onChange={(next) => {
            setDraft(next);
            setHostnameError(undefined);
          }}
          onCreate={(query) => {
            const hostname = query.trim();
            if (!isStorageHostname(hostname)) {
              setHostnameError(
                "Enter a lowercase hostname, with a port if it isn't 443, such as minio.example.com:9000"
              );
              return;
            }
            if (draft.includes(hostname)) {
              setHostnameError(`${hostname} is already allowed`);
              return;
            }
            setDraft([...draft, hostname]);
            setHostnameError(undefined);
          }}
        />
      </Field>
    </SettingsCard>
  );
};

const UsageReportCard = () => {
  const generate = useV4Adapter("admin").useGenerateUsageReport();
  const [pending, setPending] = useState(false);
  return (
    <SettingsCard
      flush
      title="离线用量报告"
      description="用于离线许可证合规性与账单核验的已签名报告。"
      action={
        <Button
          variant="outline"
          size="sm"
          icon="download"
          loading={pending}
          onClick={async () => {
            setPending(true);
            try {
              const { csvContent, filename } = await generate.mutateAsync();
              downloadFile(csvContent, filename, "text/csv");
              toast({ tone: "ok", title: "已下载用量报告", description: filename });
            } catch {
              // The global mutation error handler already reports the failure.
            } finally {
              setPending(false);
            }
          }}
        >
          生成报告
        </Button>
      }
    />
  );
};

export const GeneralPage = () => {
  const { data: config, error } = useV4Adapter("admin").useServerConfig();
  if (error) throw error;
  if (!config)
    return (
      <Stack gap={24}>
        <PageTitle title="服务器设置" />
        <PageHeader title="常规" />
        <SettingsCard title="允许用户注册" loading onSave={noop} />
        <SettingsCard title="默认组织" loading onSave={noop} />
        <SettingsCard title="LDAP 邮箱验证" loading />
      </Stack>
    );
  return (
    <Stack gap={24}>
      <PageTitle title="服务器设置" />
      <PageHeader title="常规" />
      <SignUpCard key={`${config.allowSignUp}:${config.allowedSignUpDomain}`} config={config} />
      <DefaultOrganizationCard key={config.defaultAuthOrgId ?? ""} config={config} />
      <TrustLdapEmailsCard config={config} />
      <NoticesCard
        key={JSON.stringify([config.authConsentContent, config.pageFrameContent])}
        config={config}
      />
      <StorageHostnamesCard key={JSON.stringify(config.allowedStorageHostnames)} config={config} />
      {config.isOfflineUsageReportsEnabled && <UsageReportCard />}
    </Stack>
  );
};
