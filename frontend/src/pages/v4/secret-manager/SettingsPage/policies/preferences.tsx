import { useState } from "react";
import { Card } from "@infisical/cipher/ui/card";
import { Switch } from "@infisical/cipher/ui/switch";

import type { Project, UpdateProjectDTO } from "@app/hooks/api/projects/types";

import { saved } from "../../../access/toast";
import { useV4Adapter } from "../../../data/adapters";

type PreferenceKey =
  | "autoCapitalization"
  | "enforceEncryptedSecretManagerSecretMetadata"
  | "secretSharing";

const PREFERENCES: {
  key: PreferenceKey;
  title: string;
  description: string;
  label: string;
  fallback: boolean;
}[] = [
  {
    key: "autoCapitalization",
    title: "强制大写",
    description: "密钥将以大写形式保存。",
    label: "自动大写",
    fallback: false
  },
  {
    key: "enforceEncryptedSecretManagerSecretMetadata",
    title: "强制加密元数据",
    description:
      "密钥只能包含已加密的元数据。未加密的元数据字段将被拒绝。",
    label: "强制加密元数据",
    fallback: false
  },
  {
    key: "secretSharing",
    title: "允许共享密钥",
    description: "成员之间可以安全地共享密钥。",
    label: "密钥共享",
    fallback: true
  }
];

const Preference = ({
  project,
  preference,
  disabled
}: {
  project: Project;
  preference: (typeof PREFERENCES)[number];
  disabled: boolean;
}) => {
  const updateProject = useV4Adapter("projectSettings").useUpdateProject();
  const [pending, setPending] = useState(false);
  return (
    <Card
      title={preference.title}
      description={preference.description}
      action={
        <Switch
          aria-label={preference.title}
          checked={project[preference.key] ?? preference.fallback}
          disabled={disabled || pending}
          onCheckedChange={async (state) => {
            setPending(true);
            try {
              await updateProject.mutateAsync({
                projectId: project.id,
                [preference.key]: state
              } as UpdateProjectDTO);
              saved(`${preference.label} turned ${state ? "on" : "off"}`);
            } finally {
              setPending(false);
            }
          }}
        />
      }
    />
  );
};

export const PreferencesSection = ({
  project,
  canEdit
}: {
  project: Project;
  canEdit: boolean;
}) => (
  <>
    {PREFERENCES.map((preference) => (
      <Preference
        key={preference.key}
        project={project}
        preference={preference}
        disabled={!canEdit}
      />
    ))}
  </>
);
