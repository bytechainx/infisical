import { useState } from "react";
import { Button } from "@infisical/cipher/ui/button";
import { DocumentationLink } from "@infisical/cipher/ui/documentation-link";
import { Inline } from "@infisical/cipher/ui/layout";
import { List, ListRow } from "@infisical/cipher/ui/list";

import { ExternalMigrationProviders } from "@app/hooks/api/migration/types";

import { useOrgId } from "../../access/permissions";
import { ProviderIcon } from "../../components/provider-icon";
import { useV4Adapter } from "../../data/adapters";
import { EnvKeyImportSheet, VaultImportSheet } from "./migration-sheets";

const MIGRATIONS_DOCS =
  "https://infisical.com/docs/documentation/platform/external-migrations/overview";

type Source = ExternalMigrationProviders.Vault | ExternalMigrationProviders.EnvKey;

const SOURCES: { id: Source; title: string; icon: string; description: string }[] = [
  {
    id: ExternalMigrationProviders.Vault,
    title: "HCP Vault",
    icon: "Vault.png",
    description: "将 Key Vault 或命名空间导入为项目和环境"
  },
  {
    id: ExternalMigrationProviders.EnvKey,
    title: "EnvKey",
    icon: "EnvKey.png",
    description: "从导出文件中导入应用、环境和密钥"
  }
];

export const ExternalMigrationsTab = () => {
  const orgId = useOrgId();
  const { data: isAdmin, isPending } = useV4Adapter("integrations").useIsOrgAdmin(orgId);
  const [source, setSource] = useState<Source>();
  const close = () => setSource(undefined);
  return (
    <>
      <List
        label="迁移源"
        title={
          <Inline gap={8} align="center">
            从其他密钥管理工具导入
            <DocumentationLink href={MIGRATIONS_DOCS} subject="external migrations" />
          </Inline>
        }
      >
        {SOURCES.map(({ id, title, icon, description }) => (
          <ListRow
            key={id}
            value={id}
            label={title}
            title={title}
            description={description}
            media={<ProviderIcon icon={icon} alt="" />}
            actions={
              <Button
                variant="outline"
                loading={isPending}
                disabledReason={
                  isPending || isAdmin ? undefined : "Only organization admins can import data"
                }
                onClick={() => setSource(id)}
              >
                导入
              </Button>
            }
          />
        ))}
      </List>
      {source === ExternalMigrationProviders.Vault && <VaultImportSheet onClose={close} />}
      {source === ExternalMigrationProviders.EnvKey && <EnvKeyImportSheet onClose={close} />}
    </>
  );
};
