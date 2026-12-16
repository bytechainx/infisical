import { useState } from "react";
import { DocumentationLink } from "@infisical/cipher/ui/documentation-link";
import { Field } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";
import { DataList } from "@infisical/cipher/ui/list";
import { SettingsCard } from "@infisical/cipher/ui/settings-card";
import { Switch } from "@infisical/cipher/ui/switch";
import { StatusText } from "@infisical/cipher/ui/text";
import { format } from "date-fns";
import { z } from "zod";

import type { TCertificateCleanupConfig } from "@app/hooks/api/certificateCleanup/types";

import { saved } from "../../access/toast";
import { useV4Adapter } from "../../data/adapters";

const noop = () => {};

const DOCS_URL =
  "https://infisical.com/docs/documentation/platform/pki/settings/certificate-cleanup";

const schema = z.object({
  isEnabled: z.boolean(),
  postExpiryRetentionDays: z.coerce
    .number({ invalid_type_error: "输入天数" })
    .int("输入整数天数")
    .min(1, "至少使用 1 天")
    .max(30, "最多使用 30 天"),
  skipCertsWithActiveSyncs: z.boolean()
});

type Draft = {
  isEnabled: boolean;
  postExpiryRetentionDays: string;
  skipCertsWithActiveSyncs: boolean;
};

const draftOf = (config: TCertificateCleanupConfig | null | undefined): Draft => ({
  isEnabled: config?.isEnabled ?? false,
  postExpiryRetentionDays: String(config?.postExpiryRetentionDays ?? 3),
  skipCertsWithActiveSyncs: config?.skipCertsWithActiveSyncs ?? true
});

const docs = <DocumentationLink href={DOCS_URL} subject="certificate cleanup" />;

const CleanupForm = ({ config }: { config: TCertificateCleanupConfig | null }) => {
  const updateConfig = useV4Adapter("certManagerSettings").useUpdateCleanupConfig();
  const [savedDraft, setSavedDraft] = useState(() => draftOf(config));
  const [draft, setDraft] = useState(savedDraft);
  const dirty =
    draft.isEnabled !== savedDraft.isEnabled ||
    draft.postExpiryRetentionDays !== savedDraft.postExpiryRetentionDays ||
    draft.skipCertsWithActiveSyncs !== savedDraft.skipCertsWithActiveSyncs;
  const parsed = schema.safeParse(draft);
  const error = dirty
    ? parsed.error?.flatten().fieldErrors.postExpiryRetentionDays?.[0]
    : undefined;
  return (
    <SettingsCard
      title="证书清理"
      badges={docs}
      dirty={dirty}
      onDiscard={() => setDraft(savedDraft)}
      onSave={async () => {
        if (!parsed.success) throw new Error("Fix the highlighted field, then save again.");
        await updateConfig.mutateAsync(parsed.data);
        setSavedDraft(draft);
        saved("Certificate cleanup saved");
      }}
    >
      <Stack gap={16}>
        {config?.lastRunAt && (
          <DataList
            variant="props"
            density="compact"
            items={[
              [
                "Last run",
                <StatusText
                  key="status"
                  tone={config.lastRunStatus === "success" ? "ok" : "bad"}
                  icon={config.lastRunStatus === "success" ? "check-c" : "alert"}
                >
                  {config.lastRunStatus === "success" ? "已成功" : "失败"} 于{" "}
                  {format(new Date(config.lastRunAt), "MMM d, yyyy, h:mm a")}
                </StatusText>
              ],
              [
                "Removed",
                `${config.lastRunCertsDeleted} ${config.lastRunCertsDeleted === 1 ? "certificate" : "certificates"}`
              ]
            ]}
          />
        )}
        <Switch
          layout="row"
          label="移除已过期的证书"
          description="删除过期时间超过保留期限的证书。"
          checked={draft.isEnabled}
          onChange={(checked) => setDraft({ ...draft, isEnabled: checked })}
        />
        <Field
          label="过期后保留时间（天）"
          description="介于 1 到 30 天之间。"
          error={error}
        >
          <Input
            type="number"
            min={1}
            max={30}
            step={1}
            value={draft.postExpiryRetentionDays}
            invalid={Boolean(error)}
            disabled={!draft.isEnabled}
            onChange={(event) =>
              setDraft({ ...draft, postExpiryRetentionDays: event.target.value })
            }
          />
        </Field>
        <Switch
          layout="row"
          label="跳过存在活跃同步的证书"
          description="保留已同步至外部服务的证书。"
          checked={draft.isEnabled && draft.skipCertsWithActiveSyncs}
          disabled={!draft.isEnabled}
          onChange={(checked) => setDraft({ ...draft, skipCertsWithActiveSyncs: checked })}
        />
      </Stack>
    </SettingsCard>
  );
};

export const CleanupTab = () => {
  const { data: config, isPending } = useV4Adapter("certManagerSettings").useCleanupConfig();
  if (isPending)
    return <SettingsCard title="证书清理" badges={docs} loading onSave={noop} />;
  return <CleanupForm config={config ?? null} />;
};
