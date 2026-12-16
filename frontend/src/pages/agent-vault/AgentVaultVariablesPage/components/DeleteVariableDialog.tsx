import { Link } from "@tanstack/react-router";

import { ServiceIcon } from "@app/components/agent-vault/ServiceIconStack";
import { createNotification } from "@app/components/notifications";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button
} from "@app/components/v3";
import { useOrganization, useProject } from "@app/context";
import { AgentVaultVariableScope, useDeleteAgentVaultVariable } from "@app/hooks/api/agentVault";
import { TAgentVaultVariable } from "@app/hooks/api/agentVault/types";

type Props = {
  variable: TAgentVaultVariable | null;
  onOpenChange: (isOpen: boolean) => void;
};

export const DeleteVariableDialog = ({ variable, onOpenChange }: Props) => {
  const { projectId } = useProject();
  const { currentOrg } = useOrganization();
  const deleteVariable = useDeleteAgentVaultVariable(projectId);
  const isPersonal = variable?.scope === AgentVaultVariableScope.Personal;
  const usedByServices = variable?.usedByServices ?? [];
  const isInUse = usedByServices.length > 0;

  const handleDelete = async () => {
    if (!variable) return;
    try {
      await deleteVariable.mutateAsync(variable.id);
      createNotification({ text: `已删除变量“${variable.key}”`, type: "success" });
      onOpenChange(false);
    } catch {
      // A failed request returns a 4xx that the global request handler surfaces as a toast
    }
  };

  return (
    <AlertDialog open={Boolean(variable)} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>删除 "{variable?.key}&quot;</AlertDialogTitle>
          <AlertDialogDescription>
            {isInUse && isPersonal
              ? `${usedByServices.length === 1 ? "Your personal values for a service use" : `Your personal values for ${usedByServices.length} services use`} 此变量。请在删除前先将其从 ${usedByServices.length === 1 ? "the service" : "those services"} 中移除。`
              : null}
            {isInUse && !isPersonal
              ? `${usedByServices.length === 1 ? "A service uses" : `${usedByServices.length} services use`} 此变量。请在删除前先从 ${usedByServices.length === 1 ? "it" : "them"} 中移除该引用。`
              : null}
            {!isInUse && "其值将随之一同删除。此操作无法撤销。"}
          </AlertDialogDescription>
        </AlertDialogHeader>

        {isInUse && (
          <ul className="flex max-h-48 flex-col gap-2 overflow-y-auto rounded-md border border-border bg-container/50 p-3">
            {usedByServices.map((service) => (
              <li key={service.id} className="flex items-center gap-2">
                <ServiceIcon hostPattern={service.hostPattern} serviceType={service.type} />
                <div className="flex min-w-0 flex-col">
                  <span className="truncate text-sm">{service.name}</span>
                  {service.accessBundles?.length ? (
                    <span className="truncate text-xs text-muted">
                      {service.accessBundles.map((bundle, index) => (
                        <span key={bundle.id}>
                          {index > 0 && ", "}
                          <Link
                            to="/organizations/$orgId/projects/agent-vault/$projectId/access-bundles/$accessBundleId"
                            params={{ orgId: currentOrg.id, projectId, accessBundleId: bundle.id }}
                            className="underline-offset-4 hover:text-foreground hover:underline"
                          >
                            {bundle.name}
                          </Link>
                        </span>
                      ))}
                    </span>
                  ) : (
                    <span className="truncate text-xs text-muted">不在任何访问包中</span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel variant="outline">取消</AlertDialogCancel>
          {/* A plain button rather than AlertDialogAction, which closes on click and would drop the
              pending state before the request settles. */}
          <Button
            variant="danger"
            size="sm"
            isDisabled={isInUse}
            isPending={deleteVariable.isPending}
            onClick={handleDelete}
          >
            删除变量
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
