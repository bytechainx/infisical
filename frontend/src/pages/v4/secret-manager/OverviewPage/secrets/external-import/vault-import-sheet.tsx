import { useReducer, useRef, useState } from "react";
import { useDiscardChangesGuard } from "@infisical/cipher/hooks/use-discard-changes-guard";
import { DiscardChangesAlertDialog } from "@infisical/cipher/ui/alert-dialog";
import { MultiStep } from "@infisical/cipher/ui/multi-step";

import { buildVaultImportPreview } from "@app/components/external-migrations/VaultImportPreview.utils";
import {
  createVaultImportSelection,
  vaultImportSelectionReducer
} from "@app/components/external-migrations/vaultImportSelection";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import type { TAvailableAppConnection } from "@app/hooks/api/appConnections/types";
import {
  ExternalMigrationImportStatus,
  type TImportVaultSecretsResponse
} from "@app/hooks/api/migration/types";
import { ProviderLabel } from "@app/pages/v4/components/provider-label";

import { readableFailure, toast } from "../../../../access/toast";
import { useV4Adapter } from "../../../../data/adapters";
import { MAX_IMPORT_PATHS } from "./external-import";
import { VaultReviewStep, VaultSourceStep } from "./vault-import-steps";

const sourceBlockOf = (
  { connectionId, namespace, mountPath }: { [key: string]: unknown },
  count: number
) => {
  if (!connectionId) return "Select an app connection";
  if (!namespace) return "Select a namespace";
  if (!mountPath) return "Select a secrets engine";
  if (!count) return "Select at least one secret path";
  if (count > MAX_IMPORT_PATHS) return `Select at most ${MAX_IMPORT_PATHS} secret paths`;
  return undefined;
};

const announce = (
  { status, importedPaths, approvalRequiredPaths }: TImportVaultSecretsResponse,
  count: number
) => {
  if (status === ExternalMigrationImportStatus.ApprovalRequired) {
    const pending = approvalRequiredPaths?.length ?? count;
    toast({
      title:
        pending > 1
          ? `已为 ${pending} 个 Vault 路径创建密钥变更请求，正在等待审批。`
          : "密钥变更请求已成功创建，正在等待审批。"
    });
    return;
  }
  const folders = importedPaths?.length ?? 0;
  const source = count > 1 ? `${count} HashiCorp Vault paths` : "HashiCorp Vault";
  toast({
    tone: "ok",
    title:
      folders > 1
        ? `已将密钥从 ${source} 导入到 ${folders} 个文件夹`
        : `已从 ${source} 导入密钥`
  });
};

export function VaultImportSheet({
  connections,
  projectId,
  environment,
  path,
  onClose
}: {
  connections: TAvailableAppConnection[];
  projectId: string;
  environment: { value: string; label: string };
  path: string;
  onClose: () => void;
}) {
  const importVault = useV4Adapter("secrets").useImportVaultSecrets();
  const [keepStructure, setKeepStructure] = useState(false);
  const [state, dispatch] = useReducer(
    vaultImportSelectionReducer<string[]>,
    connections.map(({ id }) => id),
    createVaultImportSelection<string[]>
  );
  const selected = state.selection ?? [];
  const initialConnection = useRef(state.connectionId);
  const completed = useRef(false);
  const { requestDiscard, discardDialogProps } = useDiscardChangesGuard({
    isDirty:
      state.connectionId !== initialConnection.current ||
      Boolean(state.namespace || state.mountPath || selected.length || keepStructure),
    onDiscard: onClose
  });
  const preview = buildVaultImportPreview({
    selectedPaths: selected,
    destinationPath: path,
    mountPath: state.mountPath ?? "",
    keepVaultStructure: keepStructure
  });

  const submit = async () => {
    completed.current = true;
    try {
      const result = await importVault
        .mutateAsync({
          projectId,
          environment: environment.value,
          secretPath: path,
          vaultNamespace: state.namespace ?? "",
          mountPath: state.mountPath ?? "",
          vaultSecretPaths: selected,
          connectionId: state.connectionId ?? "",
          keepVaultStructure: keepStructure
        })
        .catch(readableFailure("Couldn't import secrets from HashiCorp Vault."));
      announce(result, selected.length);
      onClose();
    } catch (error) {
      completed.current = false;
      throw error;
    }
  };

  return (
    <>
      <MultiStep
        variant="sheet"
        completeVariant="accent"
        size="lg"
        open
        title={
          <ProviderLabel kind="app-connection" value={AppConnection.HCVault}>
            从 HashiCorp Vault 导入
          </ProviderLabel>
        }
        description={`密钥将写入 ${environment.label} 的 ${path}。`}
        onOpenChange={(next) => {
          if (next || completed.current) return;
          requestDiscard();
        }}
        completeLabel="Import secrets"
        onComplete={submit}
        steps={[
          {
            title: "来源",
            disabledReason: sourceBlockOf(state, selected.length),
            content: <VaultSourceStep connections={connections} state={state} dispatch={dispatch} />
          },
          {
            title: "审核",
            disabledReason: preview.invalidPaths.length
              ? "Rename these paths in Vault or turn off folder structure"
              : undefined,
            content: (
              <VaultReviewStep
                preview={preview}
                keepStructure={keepStructure}
                onKeepStructureChange={setKeepStructure}
              />
            )
          }
        ]}
      />
      <DiscardChangesAlertDialog
        {...discardDialogProps}
        title="放弃 Vault 导入？"
        description="您所选的 Vault 命名空间和密钥路径将丢失。"
      />
    </>
  );
}
