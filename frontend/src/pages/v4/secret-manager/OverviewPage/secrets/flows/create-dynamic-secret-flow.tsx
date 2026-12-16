import { DynamicSecretFlow, type DynamicSecretResource } from "./dynamic-secret-flow";
import { environmentLabel } from "./shared";
import type { AddFlowProps } from "./types";

export function CreateDynamicSecretFlow({
  open,
  onOpenChange,
  scope,
  resources,
  onCreate,
  onError
}: AddFlowProps) {
  const create = (batch: DynamicSecretResource[]) => {
    const taken = (entry: DynamicSecretResource) =>
      resources.some(
        (resource) =>
          resource.kind === "dynamic" &&
          resource.project === entry.project &&
          resource.environment === entry.environment &&
          resource.path === entry.path &&
          resource.name === entry.name
      );
    const duplicates = batch.filter(taken);
    const created = batch.filter((entry) => !taken(entry));
    if (created.length)
      onCreate(
        created.map(({ id: _id, createdAt: _createdAt, updatedAt: _updatedAt, ...entry }) => entry),
        {
          title:
            created.length === 1
              ? `创建于 ${created[0].name}`
              : `已创建 ${created.length} 个动态密钥`
        }
      );
    if (!duplicates.length) return true;
    onError({
      title: created.length
        ? `已创建 ${created.length}/${batch.length} 个动态密钥。请先检查已创建的密钥，再重试失败项。`
        : "未能创建动态密钥",
      description: duplicates
        .map(
          (entry) =>
            `A dynamic secret named ${entry.name} already exists in ${environmentLabel(entry.environment)} at ${entry.path}.`
        )
        .join(" ")
    });
    return false;
  };
  return (
    <DynamicSecretFlow
      open={open}
      onOpenChange={onOpenChange}
      project={scope.project}
      environments={scope.environments}
      secretPath={scope.path}
      onCreate={create}
    />
  );
}
