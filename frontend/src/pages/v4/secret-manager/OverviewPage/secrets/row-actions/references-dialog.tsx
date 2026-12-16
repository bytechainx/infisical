import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from "@infisical/cipher/ui/dialog";
import { Field } from "@infisical/cipher/ui/field";
import { FileTree, type FileTreeNode } from "@infisical/cipher/ui/file-tree";
import { Icon } from "@infisical/cipher/ui/icon";
import { SecretValue } from "@infisical/cipher/ui/sensitive-editor";
import { SmallText } from "@infisical/cipher/ui/text";
import { Tooltip } from "@infisical/cipher/ui/tooltip";
import { EyeOffIcon } from "lucide-react";

import type {
  TSecretDependencyTreeNode,
  TSecretReferenceTraceNode
} from "@app/hooks/api/secrets/types";

import { useV4Adapter } from "../../../../data/adapters";
import type { Scope, Secret } from "../../secrets-model";

import styles from "./row-actions.module.css";

const location = (target: Pick<Scope, "environment" | "path">) =>
  `${target.environment} ${target.path}`;

export type Dependent = {
  id: string;
  name: string;
  environment: string;
  path: string;
  children: Dependent[];
};

const toDependent = (node: TSecretDependencyTreeNode, parent: string): Dependent => {
  const id = `${parent}>${node.environment} ${node.secretPath} ${node.key}`;
  return {
    id,
    name: node.key,
    environment: node.environment,
    path: node.secretPath,
    children: node.children.map((child) => toDependent(child, id))
  };
};

export const useDependents = (
  secret: Pick<Secret, "project" | "environment" | "path" | "name">
) => {
  const { data, isPending } = useV4Adapter("secrets").useSecretReferences({
    projectId: secret.project,
    environment: secret.environment,
    secretPath: secret.path,
    secretKey: secret.name
  });
  return {
    dependents: data?.tree.children.map((child) => toDependent(child, "root")) ?? [],
    isPending
  };
};

const toDependentNode = (dependent: Dependent): FileTreeNode => ({
  id: dependent.id,
  name: dependent.name,
  icon: "key",
  meta: location(dependent),
  ...(dependent.children.length
    ? { children: dependent.children.map(toDependentNode), type: "folder" as const }
    : { type: "file" as const })
});

const lastTarget = (id: string) => (id.split(">").at(-1) ?? "").split(" ");

export function ReferencesDialog({
  open,
  secret,
  onOpenChange,
  onNavigate
}: {
  open: boolean;
  secret: Secret;
  onOpenChange: (open: boolean) => void;
  onNavigate: (environment: string, path: string, key: string) => void;
}) {
  const { data: trace, error } = useV4Adapter("secrets").useSecretReferenceTree({
    projectId: secret.project,
    environmentSlug: secret.environment,
    secretPath: secret.path,
    secretKey: secret.name
  });
  const { dependents } = useDependents(secret);
  let circular = false;
  const nodeFor = (node: TSecretReferenceTraceNode, seen: string[]): FileTreeNode => {
    const id = `${node.environment} ${node.secretPath} ${node.key}`;
    const loops = seen.includes(id);
    if (loops) circular = true;
    const children = loops ? [] : node.children.map((child) => nodeFor(child, [...seen, id]));
    const target = { environment: node.environment, path: node.secretPath };
    return {
      id: [...seen, id].join(">"),
      name: node.key,
      icon: "key",
      meta:
        node.value || node.children.length ? (
          location(target)
        ) : (
          <span className={styles.nodeMeta}>
            {location(target)}
            <Tooltip content="无值">
              <span className={styles.hint} data-tone="bad">
                <Icon
                  icon={EyeOffIcon}
                  size="var(--cipher-size-icon-small)"
                  label="引用的密钥没有值"
                />
              </span>
            </Tooltip>
          </span>
        ),
      ...(children.length ? { children, type: "folder" as const } : { type: "file" as const })
    };
  };
  const self = `${location(secret)} ${secret.name}`;
  const tree = trace?.tree.children.map((child) => nodeFor(child, [self])) ?? [];
  const forbidden = Boolean(error);
  const expanded = trace?.value ?? "";
  const go = (environment: string, path: string, key: string) => {
    onOpenChange(false);
    onNavigate(environment, path, key);
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={styles.referencesDialog}
        onOpenAutoFocus={(event) => event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>密钥引用详情</DialogTitle>
          <DialogDescription>
            此密钥引用的密钥，以及依赖它的密钥。
          </DialogDescription>
        </DialogHeader>
        <div className={styles.referenceBody}>
          <Field label="展开后的值">
            <SecretValue value={forbidden ? "" : expanded} label="展开后的值" />
          </Field>
          {circular && (
            <SmallText muted>
              此密钥存在循环引用。该值仅解析一次，循环路径已在下方的树中被截断。
            </SmallText>
          )}
          <section className={styles.referenceSection}>
            <h3 className={styles.sectionHead}>
              引用树
              <Tooltip content="此密钥引用的密钥。您只能看到自己有权访问的引用。">
                <span className={styles.hint}>
                  <Icon
                    name="info"
                    size="var(--cipher-size-icon-small)"
                    label="关于引用树"
                  />
                </span>
              </Tooltip>
            </h3>
            <div className={styles.treeFrame}>
              {forbidden ? (
                <SmallText role="alert" className={styles.treeError}>
                  <Icon name="alert" size="var(--cipher-size-icon-small)" />
                  获取密钥引用树失败
                </SmallText>
              ) : (
                <FileTree
                  label="引用树"
                  items={tree}
                  defaultExpanded={tree.map((node) => node.id)}
                  selectable="all"
                  selected={null}
                  onSelect={(id) => {
                    const [environment, path, key] = lastTarget(id);
                    go(environment, path, key);
                  }}
                  empty={
                    <SmallText muted className={styles.center}>
                      此密钥不包含引用
                    </SmallText>
                  }
                />
              )}
            </div>
          </section>
          <section className={styles.referenceSection}>
            <h3 className={styles.sectionHead}>
              依赖树
              <Tooltip content="引用此密钥的其他密钥。您只能看到自己有权访问的引用。">
                <span className={styles.hint}>
                  <Icon
                    name="info"
                    size="var(--cipher-size-icon-small)"
                    label="关于依赖树"
                  />
                </span>
              </Tooltip>
            </h3>
            <div className={styles.treeFrame}>
              <FileTree
                label="依赖树"
                items={[
                  {
                    id: "root",
                    name: secret.name,
                    icon: "key",
                    meta: location(secret),
                    type: "folder",
                    children: dependents.map(toDependentNode)
                  }
                ]}
                defaultExpanded={["root"]}
                selected={null}
                onSelect={(id) => {
                  if (id === "root") return;
                  const [environment, path, key] = lastTarget(id);
                  go(environment, path, key);
                }}
              />
              {!dependents.length && (
                <SmallText muted className={styles.center}>
                  没有其他密钥引用此密钥
                </SmallText>
              )}
            </div>
          </section>
        </div>
      </DialogContent>
    </Dialog>
  );
}
