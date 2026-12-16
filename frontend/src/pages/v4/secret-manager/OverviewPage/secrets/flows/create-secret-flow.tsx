import { type ClipboardEvent, useMemo, useRef, useState } from "react";
import { useDiscardChangesGuard } from "@infisical/cipher/hooks/use-discard-changes-guard";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger
} from "@infisical/cipher/ui/accordion";
import { DiscardChangesAlertDialog } from "@infisical/cipher/ui/alert-dialog";
import { Button } from "@infisical/cipher/ui/button";
import { Field, FieldError, FieldLabel } from "@infisical/cipher/ui/field";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { MultiSelect } from "@infisical/cipher/ui/multi-select";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle
} from "@infisical/cipher/ui/sheet";
import { Switch } from "@infisical/cipher/ui/switch";
import { SmallText } from "@infisical/cipher/ui/text";
import { Textarea } from "@infisical/cipher/ui/textarea";
import { Tooltip } from "@infisical/cipher/ui/tooltip";

import { parsePastedEnv } from "@app/components/utilities/parseSecrets";
import { getKeyValue } from "@app/helpers/parseEnvVar";
import { slugSchema } from "@app/lib/schemas/slugSchema";

import type { Scope } from "../../secrets-model";
import { ReferenceEditor } from "../secret-references";
import { PasswordGenerator } from "./password-generator";
import { environmentLabel, folderExists, secretsAt } from "./shared";
import type { AddFlowProps, NewResource } from "./types";

import styles from "./flows.module.css";

type Metadata = { id: string; key: string; value: string; isEncrypted: boolean };
export type Entry = {
  id: string;
  key: string;
  value: string;
  comment: string;
  skipMultilineEncoding: boolean;
  tags: string[];
  metadata: Metadata[];
};

const blankEntry = (key = ""): Entry => ({
  id: crypto.randomUUID(),
  key,
  value: "",
  comment: "",
  skipMultilineEncoding: false,
  tags: [],
  metadata: []
});

export function SecretEntryFields({
  entry,
  index,
  framed,
  errors,
  tagOptions,
  keyRef,
  editing,
  nameLocked,
  scope,
  onPatch,
  onClearError,
  onPaste,
  onRemove,
  onCreateTag
}: {
  entry: Entry;
  index: number;
  framed?: boolean;
  errors: Record<string, string>;
  tagOptions: { value: string; label: string }[];
  keyRef?: (element: HTMLInputElement | null) => void;
  editing?: { valueCleared: boolean };
  nameLocked?: boolean;
  scope?: Scope;
  onPatch: (value: Partial<Entry>) => void;
  onClearError: (key: string) => void;
  onPaste?: (event: ClipboardEvent<HTMLInputElement>) => void;
  onRemove?: () => void;
  onCreateTag?: (query: string) => void;
}) {
  const keyError = errors[`${entry.id}.key`];
  const spaced = entry.key.trim().includes(" ");
  const locked = nameLocked || Boolean(editing);
  return (
    <div className={styles.entry} data-framed={framed || undefined}>
      <div className={styles.entryHead}>
        <Field label="密钥" error={keyError} wide className={styles.grow}>
          <Input
            ref={keyRef}
            value={entry.key}
            disabledReason={
              locked
                ? "The name is shared across environments. Rename it from the secret's row."
                : undefined
            }
            placeholder="输入密钥名称或粘贴 .env 内容"
            autoComplete="off"
            spellCheck={false}
            invalid={Boolean(keyError)}
            onPaste={onPaste}
            onChange={(event) => {
              onPatch({ key: event.target.value });
              onClearError(`${entry.id}.key`);
            }}
            trailing={
              <span className={styles.warnSlot}>
                {spaced && (
                  <Tooltip
                    content={`密钥包含空白字符。如果这是预期格式，您需要在发起 API 请求时将其作为 ${encodeURIComponent(entry.key.trim())} 提供。`}
                  >
                    <span className={styles.warnMark}>
                      <Icon name="alert" label="密钥包含空格" />
                    </span>
                  </Tooltip>
                )}
              </span>
            }
          />
        </Field>
        {onRemove && (
          <span className={styles.entryRemove}>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              icon="trash"
              iconOnly
              onClick={onRemove}
            >
              {`移除密钥 ${index + 1}`}
            </Button>
          </span>
        )}
      </div>
      <div className={styles.valueField}>
        <div className={styles.labelRow}>
          <FieldLabel htmlFor={`${entry.id}-value`}>值</FieldLabel>
          <Tooltip
            content={
              <>
                您可以使用以下格式添加对其他密钥的引用{" "}
                <code className={styles.mono}>${"{secret_name}"}</code>
              </>
            }
          >
            <span className={styles.hint}>
              <Icon
                name="info"
                size="var(--cipher-size-icon-small)"
                label="关于密钥引用"
              />
            </span>
          </Tooltip>
          <span className={styles.push}>
            <PasswordGenerator
              trigger={
                <Button type="button" variant="ghost" size="xs">
                  生成
                </Button>
              }
              onUsePassword={(value) => onPatch({ value })}
            />
          </span>
        </div>
        <ReferenceEditor
          multiline
          masked
          value={entry.value}
          scope={scope}
          onValueChange={(value) => onPatch({ value })}
        >
          {(control) => (
            <Textarea
              {...control}
              id={`${entry.id}-value`}
              placeholder="输入密钥值..."
              autoComplete="off"
              spellCheck={false}
              autoFocus={locked}
            />
          )}
        </ReferenceEditor>
        {editing?.valueCleared && (
          <SmallText muted>保存后会移除该值，但不会删除密钥。</SmallText>
        )}
      </div>
      <Field label="评论" wide>
        <Textarea
          value={entry.comment}
          placeholder="为此密钥添加备注..."
          onChange={(event) => onPatch({ comment: event.target.value })}
        />
      </Field>
      <Accordion type="single" collapsible>
        <AccordionItem value="advanced">
          <AccordionTrigger>高级选项</AccordionTrigger>
          <AccordionContent>
            <Stack gap={16}>
              <Field label="标签" wide>
                <MultiSelect
                  label="标签"
                  options={tagOptions}
                  value={entry.tags}
                  placeholder="选择要分配给密钥的标签..."
                  searchable
                  onChange={(value) => onPatch({ tags: value })}
                  onCreate={onCreateTag}
                />
              </Field>
              <div className={styles.switchRow}>
                <span className={styles.labelRow}>
                  <FieldLabel htmlFor={`${entry.id}-multiline`}>
                    启用多行编码
                  </FieldLabel>
                  <Tooltip content="启用时，密钥值中的换行符将转义为 \n 以用于环境变量输出。">
                    <span className={styles.hint}>
                      <Icon
                        name="info"
                        size="var(--cipher-size-icon-small)"
                        label="关于多行编码"
                      />
                    </span>
                  </Tooltip>
                </span>
                <Switch
                  id={`${entry.id}-multiline`}
                  checked={entry.skipMultilineEncoding}
                  onCheckedChange={(checked) => onPatch({ skipMultilineEncoding: checked })}
                />
              </div>
              <Field
                label="元数据"
                description="已加密的元数据无法在 UI 或 API 中搜索。"
                group
                wide
              >
                <div className={styles.metadata}>
                  {entry.metadata.length === 0 && (
                    <SmallText muted className={styles.emptyNote}>
                      无元数据条目。
                    </SmallText>
                  )}
                  {entry.metadata.map((item, itemIndex) => {
                    const itemError = errors[`${entry.id}.metadata.${item.id}`];
                    const update = (value: Partial<Metadata>) =>
                      onPatch({
                        metadata: entry.metadata.map((current) =>
                          current.id === item.id ? { ...current, ...value } : current
                        )
                      });
                    return (
                      <div key={item.id} className={styles.metadataRow}>
                        <div className={styles.grow}>
                          <Input
                            aria-label={`元数据键 ${itemIndex + 1}`}
                            value={item.key}
                            placeholder="输入键"
                            invalid={Boolean(itemError)}
                            onChange={(event) => {
                              update({ key: event.target.value });
                              onClearError(`${entry.id}.metadata.${item.id}`);
                            }}
                          />
                          {itemError && <FieldError>{itemError}</FieldError>}
                        </div>
                        <Input
                          aria-label={`元数据值 ${itemIndex + 1}`}
                          className={styles.grow}
                          value={item.value}
                          placeholder="输入值"
                          onChange={(event) => update({ value: event.target.value })}
                        />
                        <Tooltip content="加密">
                          <span className={styles.metadataSwitch}>
                            <Switch
                              aria-label={`加密元数据条目 ${itemIndex + 1}`}
                              checked={item.isEncrypted}
                              onCheckedChange={(checked) => update({ isEncrypted: checked })}
                            />
                          </span>
                        </Tooltip>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          icon="trash"
                          iconOnly
                          onClick={() =>
                            onPatch({
                              metadata: entry.metadata.filter((current) => current.id !== item.id)
                            })
                          }
                        >
                          {`移除元数据条目 ${itemIndex + 1}`}
                        </Button>
                      </div>
                    );
                  })}
                  <span
                    className={styles.metadataAdd}
                    data-empty={!entry.metadata.length || undefined}
                  >
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      icon="plus"
                      onClick={() =>
                        onPatch({
                          metadata: [
                            ...entry.metadata,
                            {
                              id: crypto.randomUUID(),
                              key: "",
                              value: "",
                              isEncrypted: false
                            }
                          ]
                        })
                      }
                    >
                      添加条目
                    </Button>
                  </span>
                </div>
              </Field>
            </Stack>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  );
}

export function CreateSecretFlow({
  open,
  onOpenChange,
  scope,
  resources,
  initial,
  onCreate,
  onError,
  onUploadSecrets
}: AddFlowProps) {
  const { project, path } = scope;
  const lockedName = Boolean(initial?.name);
  const [selected, setSelected] = useState(
    () => initial?.environments ?? scope.visibleEnvironments.map((environment) => environment.value)
  );
  const [entries, setEntries] = useState(() => [blankEntry(initial?.name)]);
  const [createdTags, setCreatedTags] = useState<string[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pristine] = useState(() => JSON.stringify({ selected, entries }));
  const keyInputs = useRef<Record<string, HTMLInputElement | null>>({});
  const dirty = JSON.stringify({ selected, entries }) !== pristine;
  const tagOptions = useMemo(
    () =>
      [
        ...new Set([
          ...resources.flatMap((resource) =>
            resource.kind === "secret" && resource.project === project ? resource.tags : []
          ),
          ...createdTags
        ])
      ]
        .sort()
        .map((tag) => ({ value: tag, label: tag })),
    [resources, project, createdTags]
  );

  const patch = (id: string, value: Partial<Entry>) =>
    setEntries((current) =>
      current.map((entry) => (entry.id === id ? { ...entry, ...value } : entry))
    );
  const clearError = (key: string) =>
    setErrors((current) => {
      if (!(key in current)) return current;
      const rest = { ...current };
      delete rest[key];
      return rest;
    });
  const { requestDiscard, discardDialogProps } = useDiscardChangesGuard({
    isDirty: dirty,
    onDiscard: () => onOpenChange(false)
  });

  const handlePaste = (event: ClipboardEvent<HTMLInputElement>, entry: Entry) => {
    const content = event.clipboardData.getData("text");
    const { key, value } = getKeyValue(content, [":", "="]);
    const whole =
      event.currentTarget.selectionStart === 0 &&
      event.currentTarget.selectionEnd === event.currentTarget.value.length;
    if (entry.key && !whole) return;
    event.preventDefault();
    const parsed = Object.entries(parsePastedEnv(content));
    if (parsed.length > 1) {
      const [first, ...rest] = parsed.map(([parsedKey, parsedValue]) => ({
        ...blankEntry(parsedKey),
        value: parsedValue.value,
        comment: parsedValue.comments.join("\n")
      }));
      setEntries((current) => [
        ...current.map((item) => (item.id === entry.id ? { ...first, id: entry.id } : item)),
        ...rest
      ]);
      return;
    }
    patch(entry.id, value ? { key, value } : { key });
  };

  const toSecret = (entry: Entry, environment: string): NewResource => ({
    kind: "secret",
    project,
    environment,
    path,
    name: entry.key.trim(),
    value: { status: "present", value: entry.value },
    comment: entry.comment,
    tags: entry.tags,
    metadata: entry.metadata
      .filter((item) => item.key && item.value)
      .map(({ key, value, isEncrypted }) => ({ key, value, encrypted: isEncrypted })),
    version: 1,
    ...(entry.skipMultilineEncoding ? { skipMultilineEncoding: true } : {})
  });
  const folderFor = (environment: string): NewResource[] => {
    if (folderExists(resources, project, environment, path)) return [];
    const segments = path.split("/").filter(Boolean);
    return [
      {
        kind: "folder",
        project,
        environment,
        path: `/${segments.slice(0, -1).join("/")}`,
        name: segments.at(-1) ?? "",
        description: ""
      }
    ];
  };
  const exists = (environment: string, key: string) =>
    secretsAt(resources, project, environment, path).some((secret) => secret.name === key);

  const submit = () => {
    const issues: Record<string, string> = {};
    if (!selected.length) issues.environments = "Required";
    const seen = new Set<string>();
    entries.forEach((entry) => {
      const key = entry.key.trim();
      if (!key) issues[`${entry.id}.key`] = "Key is required";
      else if (seen.has(key)) issues[`${entry.id}.key`] = "Key must be unique";
      seen.add(key);
      entry.metadata.forEach((item) => {
        if (!item.key) issues[`${entry.id}.metadata.${item.id}`] = "Key is required";
      });
    });
    setErrors(issues);
    if (Object.keys(issues).length) return;

    if (selected.length === 1 && entries.length > 1) {
      const [environment] = selected;
      const taken = entries
        .map((entry) => entry.key.trim())
        .filter((key) => exists(environment, key));
      if (taken.length) {
        onError({
          title: "未能创建密钥",
          description: `${taken.join(", ")} 在 ${environmentLabel(environment)} 中已 ${taken.length > 1 ? "exist" : "exists"}。未创建任何密钥。`
        });
        return;
      }
      onCreate(
        [...folderFor(environment), ...entries.map((entry) => toSecret(entry, environment))],
        { title: `已创建 ${entries.length} 个密钥` }
      );
      onOpenChange(false);
      return;
    }

    const created: NewResource[] = [];
    const failed: string[] = [];
    const updated = new Set<string>();
    selected.forEach((environment) => {
      const additions = entries.filter((entry) => {
        if (!exists(environment, entry.key.trim())) return true;
        failed.push(`${entry.key.trim()} already exists in ${environmentLabel(environment)}.`);
        return false;
      });
      if (!additions.length) return;
      updated.add(environment);
      created.push(
        ...folderFor(environment),
        ...additions.map((entry) => toSecret(entry, environment))
      );
    });
    if (updated.size)
      onCreate(created, {
        title: `在 ${updated.size > 1 ? "environments" : "environment"} 中创建的密钥：${[...updated].join(", ")}`
      });
    if (failed.length) {
      onError({ title: "部分密钥未创建", description: failed.join(" ") });
      return;
    }
    onOpenChange(false);
  };

  return (
    <>
      <Sheet
        open={open}
        onOpenChange={(next) => {
          if (!next) requestDiscard();
        }}
      >
        <SheetContent
          size="md"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            if (!lockedName) keyInputs.current[entries[0].id]?.focus();
          }}
        >
          <SheetHeader>
            <SheetTitle>{lockedName ? "添加值" : "创建密钥"}</SheetTitle>
          </SheetHeader>
          <SheetBody>
            {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */}
            <form
              id="create-secret-flow"
              noValidate
              className={styles.form}
              onSubmit={(event) => {
                event.preventDefault();
                submit();
              }}
              onKeyDown={(event) => {
                if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
                  event.preventDefault();
                  submit();
                }
              }}
            >
              <Field label="环境" error={errors.environments} wide>
                <MultiSelect
                  label="环境"
                  options={scope.environments}
                  value={selected}
                  placeholder="选择要在其中创建密钥的环境..."
                  invalid={Boolean(errors.environments)}
                  searchable
                  onChange={(value) => {
                    setSelected(value);
                    clearError("environments");
                  }}
                />
              </Field>
              {entries.map((entry, index) => (
                <SecretEntryFields
                  key={entry.id}
                  entry={entry}
                  index={index}
                  framed={entries.length > 1}
                  errors={errors}
                  tagOptions={tagOptions}
                  scope={{
                    project: scope.project,
                    environment: selected[0] ?? "",
                    path: scope.path
                  }}
                  nameLocked={lockedName}
                  keyRef={(element) => {
                    keyInputs.current[entry.id] = element;
                  }}
                  onPatch={(value) => patch(entry.id, value)}
                  onClearError={clearError}
                  onPaste={lockedName ? undefined : (event) => handlePaste(event, entry)}
                  onRemove={
                    entries.length > 1
                      ? () =>
                          setEntries((current) => current.filter((item) => item.id !== entry.id))
                      : undefined
                  }
                  onCreateTag={(query) => {
                    const parsed = slugSchema().safeParse(query.trim());
                    if (!parsed.success) return;
                    setCreatedTags((current) => [...current, parsed.data]);
                    patch(entry.id, { tags: [...entry.tags, parsed.data] });
                  }}
                />
              ))}
              {!lockedName && (
                <Button
                  type="button"
                  variant="outline"
                  icon="plus"
                  onClick={() => {
                    const next = blankEntry();
                    setEntries((current) => [...current, next]);
                    setTimeout(() => keyInputs.current[next.id]?.focus(), 0);
                  }}
                >
                  继续添加
                </Button>
              )}
            </form>
          </SheetBody>
          <SheetFooter>
            <Inline justify={lockedName ? "end" : "between"}>
              {!lockedName && (
                <Button
                  type="button"
                  variant="outline"
                  icon="upload"
                  onClick={() => {
                    onOpenChange(false);
                    onUploadSecrets();
                  }}
                >
                  上传或粘贴
                </Button>
              )}
              <Inline gap={8}>
                <Button type="button" variant="ghost" onClick={requestDiscard}>
                  取消
                </Button>
                <Button type="submit" form="create-secret-flow">
                  创建
                </Button>
              </Inline>
            </Inline>
          </SheetFooter>
        </SheetContent>
      </Sheet>
      <DiscardChangesAlertDialog {...discardDialogProps} />
    </>
  );
}
