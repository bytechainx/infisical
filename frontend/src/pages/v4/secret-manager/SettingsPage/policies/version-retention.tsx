import { useState } from "react";
import { Field } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { SettingsCard } from "@infisical/cipher/ui/settings-card";
import { z } from "zod";

import type { Project } from "@app/hooks/api/projects/types";

import { saved } from "../../../access/toast";
import { useV4Adapter } from "../../../data/adapters";

const limitSchema = z.coerce
  .number({ invalid_type_error: "输入数字" })
  .int("输入整数")
  .min(1, "至少保留 1 个版本")
  .max(100, "最多保留 100 个版本");

export const VersionRetentionSection = ({
  project,
  lockedReason
}: {
  project: Project;
  lockedReason?: string;
}) => {
  const updateProject = useV4Adapter("projectSettings").useUpdateProject();
  const [savedLimit, setSavedLimit] = useState(String(project.pitVersionLimit || 10));
  const [draft, setDraft] = useState(savedLimit);
  const dirty = draft !== savedLimit;
  const parsed = limitSchema.safeParse(draft);
  const error = dirty && !parsed.success ? parsed.error.issues[0]?.message : undefined;
  return (
    <SettingsCard
      title="版本保留"
      description="超出限制的版本将在每天 UTC 午夜移除。"
      dirty={dirty}
      locked={lockedReason}
      onDiscard={() => setDraft(savedLimit)}
      onSave={async () => {
        if (!parsed.success) throw new Error("Enter a number from 1 to 100, then save again.");
        await updateProject.mutateAsync({ projectId: project.id, pitVersionLimit: parsed.data });
        setSavedLimit(String(parsed.data));
        setDraft(String(parsed.data));
        saved("Version limit updated");
      }}
    >
      <Field label="保留的最近版本数" description="每个文件夹 1 到 100 个。" error={error}>
        <Input
          type="number"
          min={1}
          max={100}
          step={1}
          value={draft}
          invalid={Boolean(error)}
          onChange={(event) => setDraft(event.target.value)}
        />
      </Field>
    </SettingsCard>
  );
};
