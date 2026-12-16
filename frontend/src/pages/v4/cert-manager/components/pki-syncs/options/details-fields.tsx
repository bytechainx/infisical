import { Field } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";
import { Textarea } from "@infisical/cipher/ui/textarea";

import { useDraftField } from "../fields";

export function PkiSyncDetailsFields() {
  const name = useDraftField<string | undefined>("name");
  const description = useDraftField<string | undefined>("description");
  return (
    <Stack gap={16}>
      <Field label="名称" description="必须符合 slug 格式要求。" error={name.error}>
        <Input
          name="pki-sync-name"
          value={name.value ?? ""}
          onChange={(event) => name.onChange(event.target.value)}
          placeholder="my-certificate-sync"
          autoComplete="off"
          invalid={Boolean(name.error)}
        />
      </Field>
      <Field label="描述" optional error={description.error}>
        <Textarea
          name="description"
          value={description.value ?? ""}
          onChange={(event) => description.onChange(event.target.value)}
          placeholder="描述此同步的用途..."
          rows={4}
          aria-invalid={Boolean(description.error) || undefined}
        />
      </Field>
    </Stack>
  );
}
