import { useState } from "react";
import { Button } from "@infisical/cipher/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@infisical/cipher/ui/dialog";
import { Field } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Textarea } from "@infisical/cipher/ui/textarea";
import { z } from "zod";

import type { AddFlowProps } from "./types";

import styles from "./flows.module.css";

export const nameSchema = z
  .string()
  .trim()
  .max(255, "名称不能超过 255 个字符")
  .regex(/^[a-zA-Z0-9-_]+$/, "名称只能包含字母、数字、短横线和下划线");
export const MAX_DESCRIPTION_LINES = 10;

export function CreateFolderFlow({
  open,
  onOpenChange,
  scope,
  resources,
  onCreate,
  onNotice
}: AddFlowProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string>();

  const submit = () => {
    const parsed = nameSchema.safeParse(name);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message);
      return;
    }
    const folderName = parsed.data;
    const missing = scope.visibleEnvironments.filter(
      (environment) =>
        !resources.some(
          (resource) =>
            resource.kind === "folder" &&
            resource.project === scope.project &&
            resource.environment === environment.value &&
            resource.path === scope.path &&
            resource.name === folderName
        )
    );
    onOpenChange(false);
    if (!missing.length) {
      onNotice({ title: "所有环境中已存在该文件夹" });
      return;
    }
    onCreate(
      missing.map((environment) => ({
        kind: "folder",
        project: scope.project,
        environment: environment.value,
        path: scope.path,
        name: folderName,
        description: description.trim() ? description : ""
      })),
      { title: "成功创建文件夹" }
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>添加文件夹</DialogTitle>
        </DialogHeader>
        <form
          id="create-folder-flow"
          noValidate
          className={styles.form}
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <Field label="名称" error={error}>
            <Input
              autoFocus
              value={name}
              placeholder="输入文件夹名称"
              autoComplete="off"
              invalid={Boolean(error)}
              onChange={(event) => {
                setName(event.target.value);
                setError(undefined);
              }}
            />
          </Field>
          <Field label="描述">
            <Textarea
              value={description}
              placeholder="文件夹描述"
              rows={3}
              maxLength={255}
              className={styles.fixedTextarea}
              onChange={(event) =>
                setDescription(
                  event.target.value.split("\n").slice(0, MAX_DESCRIPTION_LINES).join("\n")
                )
              }
            />
          </Field>
        </form>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button type="submit" form="create-folder-flow">
            添加文件夹
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
