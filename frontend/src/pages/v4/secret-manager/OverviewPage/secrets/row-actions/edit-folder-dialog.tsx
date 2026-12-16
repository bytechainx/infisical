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

import { MAX_DESCRIPTION_LINES, nameSchema } from "../flows/create-folder-flow";

import flowStyles from "../flows/flows.module.css";

export function EditFolderDialog({
  name: defaultName,
  description: defaultDescription,
  showDescriptionOverwriteWarning,
  onClose,
  onSave
}: {
  name: string;
  description: string;
  showDescriptionOverwriteWarning: boolean;
  onClose: () => void;
  onSave: (name: string, description: string) => void;
}) {
  const [name, setName] = useState(defaultName);
  const [description, setDescription] = useState(defaultDescription);
  const [error, setError] = useState<string>();
  const submit = () => {
    const parsed = nameSchema.safeParse(name);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message);
      return;
    }
    onSave(parsed.data, description.trim() ? description : "");
  };
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>编辑文件夹</DialogTitle>
        </DialogHeader>
        <form
          id="edit-folder-dialog"
          noValidate
          className={flowStyles.form}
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
          <Field
            label="描述"
            description={
              showDescriptionOverwriteWarning
                ? "覆盖每个环境文件夹中的自定义描述。"
                : undefined
            }
          >
            <Textarea
              value={description}
              placeholder="文件夹描述"
              rows={3}
              maxLength={255}
              className={flowStyles.fixedTextarea}
              onChange={(event) =>
                setDescription(
                  event.target.value.split("\n").slice(0, MAX_DESCRIPTION_LINES).join("\n")
                )
              }
            />
          </Field>
        </form>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onClose}>
            取消
          </Button>
          <Button type="submit" form="edit-folder-dialog">
            更新文件夹
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
