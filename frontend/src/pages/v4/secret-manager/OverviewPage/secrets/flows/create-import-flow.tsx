import { useState } from "react";
import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { Combobox } from "@infisical/cipher/ui/combobox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@infisical/cipher/ui/dialog";
import { Field } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { MiddleTruncate } from "@infisical/cipher/ui/middle-truncate";
import { Select } from "@infisical/cipher/ui/select";
import { SmallText } from "@infisical/cipher/ui/text";

import {
  ProjectPermissionActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";

import { useOrgId } from "../../../../access/permissions";
import { useV4Adapter } from "../../../../data/adapters";
import { importName } from "../../secrets-model";
import { usePlanGates } from "../plan-gates";
import { useCreateBlock } from "../row-actions/permissions";
import { environmentLabel, folderExists } from "./shared";
import type { AddFlowProps } from "./types";

import styles from "./flows.module.css";

const replicationOptions = [
  { value: "false", label: "忽略密钥审批策略" },
  { value: "true", label: "遵循密钥审批策略" }
];

export function CreateImportFlow({
  open,
  onOpenChange,
  scope,
  resources,
  initial,
  onCreate,
  onError
}: AddFlowProps) {
  const destination = initial?.environments?.[0] ?? scope.visibleEnvironments[0].value;
  const createBlock = useCreateBlock(
    scope.project,
    ProjectPermissionSub.SecretImports,
    ProjectPermissionActions.Create,
    [destination],
    scope.path,
    "add secret imports here"
  );
  const policies = useV4Adapter("secretPolicies");
  const gates = policies.useGates(useOrgId()).data;
  const { data: grants = [] } = policies.useReceivedFolderGrants(scope.project, {
    enabled:
      open &&
      Boolean(gates?.allowCrossProjectSecretSharing && gates.crossProjectSecretSharingInPlan)
  });
  const [sourceProject, setSourceProject] = useState(scope.project);
  const [environment, setEnvironment] = useState("");
  const [secretPath, setSecretPath] = useState("/");
  const [replicationSelected, setReplicationSelected] = useState(false);
  const [errors, setErrors] = useState<{ environment?: string; path?: string }>({});
  const { plan, guard } = usePlanGates();
  const destinationPolicy = useV4Adapter("approvalPolicies").useFolderChangePolicy({
    projectId: scope.project,
    environment: destination,
    secretPath: scope.path,
    enabled: open
  });
  const enforcingPolicy = destinationPolicy.data?.enforceOnSecretImports
    ? destinationPolicy.data
    : undefined;
  const replicationChoiceShown =
    Boolean(destinationPolicy.data) || Boolean(destinationPolicy.error);
  const replication = Boolean(enforcingPolicy) || (replicationChoiceShown && replicationSelected);

  const crossProject = sourceProject !== scope.project;
  const projectGrants = grants.filter((grant) => grant.sourceProjectId === sourceProject);
  const projectOptions = [
    { value: scope.project, label: "此项目" },
    ...[...new Map(grants.map((grant) => [grant.sourceProjectId, grant])).values()].map(
      (grant) => ({ value: grant.sourceProjectId, label: grant.sourceProjectName })
    )
  ];
  const environmentOptions = crossProject
    ? [...new Map(projectGrants.map((grant) => [grant.environmentSlug, grant])).values()].map(
        (grant) => ({
          value: grant.environmentSlug,
          label: grant.environmentName,
          meta: grant.environmentSlug
        })
      )
    : scope.environments.map((entry) => ({ ...entry, meta: entry.value }));
  const pathOptions = projectGrants
    .filter((grant) => grant.environmentSlug === environment)
    .map((grant) => ({ value: grant.secretPath, label: grant.secretPath }));

  const submitCrossProject = () => {
    const grant = projectGrants.find(
      (entry) => entry.environmentSlug === environment && entry.secretPath === secretPath
    );
    if (!grant) {
      setErrors({
        environment: environment ? undefined : "Required",
        path: "Required"
      });
      return;
    }
    if (
      resources.some(
        (resource) =>
          resource.kind === "import" &&
          resource.project === scope.project &&
          resource.environment === destination &&
          resource.path === scope.path &&
          resource.source.project === grant.sourceProjectId &&
          resource.source.environment === grant.environmentSlug &&
          resource.source.path === grant.secretPath
      )
    ) {
      onError({
        title: "导入未创建",
        description: `此文件夹已从 ${grant.sourceProjectName} 导入 ${grant.secretPath}。`
      });
      return;
    }
    onCreate(
      [
        {
          kind: "import",
          project: scope.project,
          environment: destination,
          path: scope.path,
          name: importName(
            scope.project,
            grant.sourceProjectId,
            grant.environmentSlug,
            grant.secretPath
          ),
          source: {
            project: grant.sourceProjectId,
            environment: grant.environmentSlug,
            path: grant.secretPath
          },
          sourceProjectName: grant.sourceProjectName,
          revoked: false,
          replicated: false
        }
      ],
      { title: "关联成功。" }
    );
    onOpenChange(false);
  };

  const submit = () => {
    if (crossProject) {
      submitCrossProject();
      return;
    }
    if (!environment) {
      setErrors({ environment: "Required" });
      return;
    }
    if (replication && plan && !plan.secretApproval) {
      guard("replication", () => undefined);
      return;
    }
    const trimmed = secretPath.trim();
    const sourcePath = trimmed.length > 1 && trimmed.endsWith("/") ? trimmed.slice(0, -1) : trimmed;
    const source = { project: scope.project, environment, path: sourcePath };
    if (environment === destination && sourcePath === scope.path) {
      onError({
        title: "导入未创建",
        description:
          "文件夹无法从自身导入密钥。请选择其他环境或路径。"
      });
      return;
    }
    if (
      !sourcePath.startsWith("/") ||
      !folderExists(resources, scope.project, environment, sourcePath)
    ) {
      onError({
        title: "导入未创建",
        description: `${environmentLabel(environment)} 中的 ${sourcePath || "an empty path"} 处不存在文件夹。`
      });
      return;
    }
    if (
      resources.some(
        (resource) =>
          resource.kind === "import" &&
          resource.project === scope.project &&
          resource.environment === destination &&
          resource.path === scope.path &&
          resource.source.environment === environment &&
          resource.source.path === sourcePath &&
          Boolean(resource.replicated) === replication
      )
    ) {
      onError({
        title: "导入未创建",
        description: `此文件夹已从 ${environmentLabel(environment)} 导入 ${sourcePath}。`
      });
      return;
    }
    onCreate(
      [
        {
          kind: "import",
          project: scope.project,
          environment: destination,
          path: scope.path,
          name: `${environment}:${sourcePath}`,
          source,
          revoked: false,
          replicated: replication
        }
      ],
      enforcingPolicy
        ? {
            title: "已创建导入",
            description: `策略 ${enforcingPolicy.name} 要求对导入的密钥进行审批，因此其值将作为变更请求提交。`
          }
        : { title: "关联成功。" }
    );
    onOpenChange(false);
  };

  const replicationDescription = () => {
    if (enforcingPolicy)
      return "Secrets from the source are sent to the destination as change requests. Nothing is imported until a request is approved.";
    if (!replication)
      return "Secrets from the source location will be imported to the selected destination immediately, ignoring any approval policies at the destination.";
    return destinationPolicy.data
      ? `Secrets from the source are sent to the destination as change requests for the policy ${destinationPolicy.data.name}. Nothing is imported until a request is approved.`
      : "Secrets from the source will be automatically sent to the destination. If approval policies exist at the destination, the secrets will be sent as approval requests instead of being applied immediately.";
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>添加密钥导入</DialogTitle>
          <DialogDescription className={styles.destination}>
            至
            <Badge tone="outline" collapse>
              {scope.environments.find((entry) => entry.value === destination)?.label ??
                destination}
            </Badge>
            <MiddleTruncate
              className={styles.destinationPath}
              keepEnd={Math.min(scope.path.length - scope.path.lastIndexOf("/"), 24)}
            >
              {scope.path}
            </MiddleTruncate>
          </DialogDescription>
        </DialogHeader>
        <form
          id="create-import-flow"
          noValidate
          className={styles.form}
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          {grants.length > 0 && (
            <Field label="源项目">
              <Combobox
                label="源项目"
                options={projectOptions}
                value={sourceProject}
                onValueChange={(value) => {
                  setSourceProject(value);
                  setEnvironment("");
                  setSecretPath("/");
                  setErrors({});
                }}
              />
            </Field>
          )}
          <Field label="源环境" error={errors.environment}>
            <Combobox
              label="源环境"
              options={environmentOptions}
              value={environment}
              placeholder="选择环境..."
              invalid={Boolean(errors.environment)}
              onValueChange={(value) => {
                setEnvironment(value);
                if (crossProject) setSecretPath("");
                setErrors({});
              }}
            />
          </Field>
          <Field label="源密钥路径" error={errors.path}>
            {crossProject ? (
              <Combobox
                label="源密钥路径"
                options={pathOptions}
                value={secretPath}
                placeholder={environment ? "选择文件夹..." : "请先选择环境"}
                disabled={!environment}
                invalid={Boolean(errors.path)}
                onValueChange={(value) => {
                  setSecretPath(value);
                  setErrors({});
                }}
              />
            ) : (
              <Input
                mono
                value={secretPath}
                autoComplete="off"
                spellCheck={false}
                onChange={(event) => setSecretPath(event.target.value)}
              />
            )}
          </Field>
          {!crossProject && replicationChoiceShown && (
            <div className={styles.stackTight}>
              <Select
                label="密钥审批策略"
                value={replication ? "true" : "false"}
                options={replicationOptions}
                disabledReason={
                  enforcingPolicy
                    ? `The policy ${enforcingPolicy.name} requires approval for imported secrets in this folder.`
                    : undefined
                }
                onChange={(value) => setReplicationSelected(value === "true")}
              />
              <SmallText muted>{replicationDescription()}</SmallText>
            </div>
          )}
        </form>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button
            type="submit"
            form="create-import-flow"
            disabledReason={
              createBlock ??
              (destinationPolicy.isPending ? "Checking the folder's approval policy" : undefined)
            }
          >
            创建导入
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
