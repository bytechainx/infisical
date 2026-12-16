import { useState } from "react";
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
import { Icon } from "@infisical/cipher/ui/icon";
import { Switch } from "@infisical/cipher/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@infisical/cipher/ui/table";

import { slugSchema } from "@app/lib/schemas/slugSchema";

import { ResourceKindIcon } from "../../../resource-kind-icon";
import type { Secret } from "../../secrets-model";
import type { OverlayHostProps } from "../row-actions/types";

import styles from "./bulk-dialogs.module.css";

type Props = OverlayHostProps & { targets?: Secret[]; onCompleted?: () => void };

function BulkTagDialogContent({
  open,
  targets,
  scope,
  resources,
  onClose,
  onApply,
  onCompleted
}: Props & { targets: Secret[]; open: boolean }) {
  const [tags, setTags] = useState<string[]>([]);
  const [createdTags, setCreatedTags] = useState<string[]>([]);
  const [isReplaceMode, setIsReplaceMode] = useState(false);
  const [createError, setCreateError] = useState<string>();

  const projectTags = [
    ...new Set(
      resources.flatMap((resource) =>
        resource.kind === "secret" && resource.project === scope.project ? resource.tags : []
      )
    )
  ];
  const tagOptions = [...new Set([...projectTags, ...createdTags])]
    .sort()
    .map((tag) => ({ value: tag, label: tag }));

  const selectedResources = [...new Set(targets.map(({ name }) => name))].map((name) => ({
    name,
    envSlugs: new Set(targets.filter((secret) => secret.name === name).map((s) => s.environment))
  }));
  const selectedSecretCount = selectedResources.length;

  const handleCreateTag = (inputValue: string) => {
    const parsedSlug = slugSchema().safeParse(inputValue);
    if (!parsedSlug.success) {
      setCreateError("Tag must be slug-friendly");
      return;
    }
    if (projectTags.includes(parsedSlug.data)) {
      setCreateError("Tag already exists");
      return;
    }
    setCreateError(undefined);
    setCreatedTags((current) => [...current, parsedSlug.data]);
    setTags((current) => [...new Set([...current, parsedSlug.data])]);
  };

  const onSubmit = () => {
    if (!tags.length) return;
    const ids = new Set(targets.map(({ id }) => id));
    onApply(
      (current) =>
        current.map((resource) => {
          if (resource.kind !== "secret" || !ids.has(resource.id)) return resource;
          return {
            ...resource,
            tags: isReplaceMode ? [...tags] : [...new Set([...resource.tags, ...tags])],
            updatedAt: new Date().toISOString()
          };
        }),
      { title: "成功更新所选密钥的标签" }
    );
    onClose();
    onCompleted?.();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <DialogContent className={styles.tagDialog}>
        <DialogHeader>
          <DialogTitle>批量标记密钥</DialogTitle>
          <DialogDescription>
            {`适用于所有环境中的 ${selectedSecretCount} 个已选密钥${selectedSecretCount !== 1 ? "s" : ""}。`}
          </DialogDescription>
        </DialogHeader>
        <form
          id="bulk-tag-dialog"
          noValidate
          className={styles.stack}
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit();
          }}
        >
          {selectedResources.length > 0 && (
            <div className={styles.selection}>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className={styles.typeColumn}>类型</TableHead>
                    <TableHead>名称</TableHead>
                    {scope.visibleEnvironments.map((environment) => (
                      <TableHead key={environment.value} className={styles.envColumn}>
                        {environment.label}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {selectedResources.map(({ name, envSlugs }) => (
                    <TableRow key={name}>
                      <TableCell>
                        <span className={styles.kind}>
                          <ResourceKindIcon kind="secret" />
                        </span>
                      </TableCell>
                      <TableCell className={styles.nameCell} title={name}>
                        {name}
                      </TableCell>
                      {scope.visibleEnvironments.map((environment) => (
                        <TableCell key={environment.value} className={styles.envColumn}>
                          {envSlugs.has(environment.value) ? (
                            <span className={styles.tagged}>
                              <Icon name="tag" label="将添加标签" />
                            </span>
                          ) : (
                            <span className={styles.missing}>
                              <Icon name="minus" label="不在此环境中" />
                            </span>
                          )}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
          <Field label="标签" error={createError}>
            <Combobox
              multiple
              label="标签"
              options={tagOptions}
              value={tags}
              placeholder="选择或创建标签..."
              noMatchText="No tags match search"
              invalid={Boolean(createError)}
              onValueChange={(value) => {
                setTags(value);
                setCreateError(undefined);
              }}
              onCreate={handleCreateTag}
            />
          </Field>
          <Switch
            checked={isReplaceMode}
            onCheckedChange={setIsReplaceMode}
            label="替换现有标签"
            description="先从所选密钥中移除现有标签。"
          />
        </form>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            取消
          </Button>
          <Button
            type="submit"
            form="bulk-tag-dialog"
            disabledReason={tags.length ? undefined : "Select at least one tag first"}
          >
            应用标签
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function BulkTagDialog(props: Props) {
  const { targets } = props;
  const [last, setLast] = useState(targets);
  const [session, setSession] = useState(0);
  if (targets && targets !== last) {
    setLast(targets);
    setSession(session + 1);
  }
  if (!last) return null;
  return <BulkTagDialogContent key={session} {...props} targets={last} open={Boolean(targets)} />;
}
