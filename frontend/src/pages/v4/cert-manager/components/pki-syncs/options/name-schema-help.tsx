import type { ReactNode } from "react";
import { FieldHelp } from "@infisical/cipher/ui/field";
import { Stack } from "@infisical/cipher/ui/layout";

import type { PkiSync } from "@app/hooks/api/pkiSyncs/enums";

import { useDraftValue } from "../fields";
import { usePkiSyncOption } from "../shared";

export function NameSchemaHelp({ children }: { children: ReactNode }) {
  const destination = useDraftValue<PkiSync>("destination");
  const { syncOption } = usePkiSyncOption(destination);
  return (
    <FieldHelp label="名称模式占位符">
      <Stack gap={8}>
        {children}
        {syncOption?.forbiddenCharacters && syncOption.forbiddenCharacters.length > 0 && (
          <span>
            以下项中不允许使用的字符： {syncOption.name}:{" "}
            {syncOption.forbiddenCharacters.split("").join(" ")}
          </span>
        )}
      </Stack>
    </FieldHelp>
  );
}
