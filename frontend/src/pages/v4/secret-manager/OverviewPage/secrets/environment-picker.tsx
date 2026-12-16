import { useState } from "react";
import { Button } from "@infisical/cipher/ui/button";
import { Checkbox } from "@infisical/cipher/ui/checkbox";
import {
  Command,
  CommandEmpty,
  CommandFooter,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator
} from "@infisical/cipher/ui/command";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@infisical/cipher/ui/dialog";
import { Field } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";
import { MultiSelectFooterAction } from "@infisical/cipher/ui/multi-select";
import { Popover, PopoverContent, PopoverTrigger } from "@infisical/cipher/ui/popover";
import { Tooltip } from "@infisical/cipher/ui/tooltip";

import {
  ProjectPermissionActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import { slugSchema } from "@app/lib/schemas/slugSchema";

import { useProjectPermission } from "../../../access/permissions";
import { errorMessage } from "../../../access/toast";
import { useV4Adapter } from "../../../data/adapters";
import type { EnvironmentOption } from "./overview-cells";
import { usePlanGates } from "./plan-gates";

import styles from "./overview.module.css";

const slugOf = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

export function AddEnvironmentDialog({
  projectId,
  open,
  onOpenChange,
  onCreated,
  report
}: {
  projectId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (slug: string) => void;
  report: (message: string, tone: "ok" | "bad") => void;
}) {
  const create = useV4Adapter("secrets").useCreateEnvironment();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugDirty, setSlugDirty] = useState(false);
  const [errors, setErrors] = useState<{ name?: string; slug?: string; form?: string }>({});
  const close = (next: boolean) => {
    onOpenChange(next);
    if (next) return;
    setName("");
    setSlug("");
    setSlugDirty(false);
    setErrors({});
  };
  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>创建新环境</DialogTitle>
        </DialogHeader>
        <form
          id="create-environment"
          onSubmit={async (event) => {
            event.preventDefault();
            const parsed = slugSchema({ max: 64 }).safeParse(slug);
            const next = {
              name: name.trim() ? undefined : "Enter an environment name",
              slug: parsed.success ? undefined : parsed.error.issues[0]?.message
            };
            setErrors(next);
            if (next.name || next.slug) return;
            try {
              const environment = await create.mutateAsync({
                projectId,
                name: name.trim(),
                slug: slug.trim()
              });
              report(`Created the ${environment.name} environment.`, "ok");
              onCreated(environment.slug);
              close(false);
            } catch (error) {
              setErrors({
                form: errorMessage(error) || "Could not create the environment."
              });
            }
          }}
        >
          <Stack gap={16}>
            <Field label="环境名称" error={errors.name}>
              <Input
                autoComplete="off"
                placeholder="预发布"
                value={name}
                invalid={Boolean(errors.name)}
                onChange={(event) => {
                  setName(event.target.value);
                  if (!slugDirty) setSlug(slugOf(event.target.value));
                }}
              />
            </Field>
            <Field
              label="环境标识"
              error={errors.slug}
              description="用于在 CLI 和 API 中引用此环境。"
            >
              <Input
                mono
                autoComplete="off"
                placeholder="预发布"
                value={slug}
                invalid={Boolean(errors.slug)}
                onChange={(event) => {
                  setSlug(event.target.value);
                  setSlugDirty(true);
                }}
              />
            </Field>
            {errors.form && (
              <span role="alert" className={styles.fieldError}>
                {errors.form}
              </span>
            )}
          </Stack>
        </form>
        <DialogFooter>
          <Button variant="ghost" onClick={() => close(false)}>
            取消
          </Button>
          <Button
            variant="accent"
            type="submit"
            form="create-environment"
            loading={create.isPending}
          >
            创建
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function EnvironmentPicker({
  projectId,
  environments,
  selected,
  disabledReason,
  onChange,
  onCreated,
  report
}: {
  projectId: string;
  environments: EnvironmentOption[];
  selected: string[];
  disabledReason?: string;
  onChange: (selected: string[]) => void;
  onCreated: () => void;
  report: (message: string, tone: "ok" | "bad") => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  const { guard } = usePlanGates();
  const { permission } = useProjectPermission(projectId);
  const canCreate = permission.can(
    ProjectPermissionActions.Create,
    ProjectPermissionSub.Environments
  );
  const changeOpen = (next: boolean) => {
    setOpen(next);
    if (!next) setQuery("");
  };
  const chosen = environments.filter((environment) => selected.includes(environment.value));
  let label = "All environments";
  let shortLabel = `${environments.length} envs`;
  if (chosen.length === 1) {
    label = chosen[0].label;
    shortLabel = chosen[0].label;
  } else if (chosen.length > 0 && chosen.length < environments.length) {
    label = `${chosen.length} environments`;
    shortLabel = `${chosen.length} envs`;
  }
  const switchTo = (value: string) => {
    onChange(selected.length === 1 && selected[0] === value ? [] : [value]);
    changeOpen(false);
  };
  const toggle = (value: string) =>
    onChange(
      selected.includes(value)
        ? selected.filter((entry) => entry !== value)
        : environments
            .map((environment) => environment.value)
            .filter((entry) => entry === value || selected.includes(entry))
    );
  return (
    <>
      <Popover open={open} onOpenChange={changeOpen}>
        <PopoverTrigger asChild>
          <Button
            layout="trigger"
            variant="outline"

            className={styles.envTrigger}
            aria-label={`环境：${label}`}
            disabledReason={disabledReason}
          >
            <span className={`${styles.truncate} ${styles.envTriggerLabel}`}>{label}</span>
            <span className={`${styles.truncate} ${styles.envTriggerShort}`}>{shortLabel}</span>
          </Button>
        </PopoverTrigger>
        <PopoverContent surface="menu" align="start" className={styles.envMenu}>
          <Command>
            <CommandInput
              aria-label="筛选环境"
              placeholder="筛选环境"
              value={query}
              onValueChange={setQuery}
            />
            <CommandList
              style={{
                maxHeight: query
                  ? "calc(8 * var(--cipher-size-control-sm) + var(--cipher-space-3))"
                  : "calc(8 * var(--cipher-size-control-sm) + 3 * var(--cipher-space-3) + var(--cipher-size-control-border))"
              }}
            >
              <CommandEmpty>未找到环境</CommandEmpty>
              {environments.length > 0 && !query && (
                <>
                  <CommandGroup>
                    <CommandItem
                      value="__all__"
                      keywords={[]}
                      data-checked={!selected.length}
                      onSelect={() => {
                        onChange([]);
                        changeOpen(false);
                      }}
                    >
                      所有环境
                    </CommandItem>
                  </CommandGroup>
                  <CommandSeparator />
                </>
              )}
              <CommandGroup>
                {environments.map((environment) => (
                  <CommandItem
                    key={environment.value}
                    value={environment.value}
                    keywords={[environment.label, environment.value]}
                    onSelect={switchTo}
                  >
                    <span className={styles.truncate}>{environment.label}</span>
                    <Tooltip content="从视图中添加或移除">
                      <span className={styles.envCheck}>
                        <Checkbox
                          aria-label={`与其他项一起显示 ${environment.label}`}
                          checked={selected.includes(environment.value)}
                          onClick={(event) => event.stopPropagation()}
                          onCheckedChange={() => toggle(environment.value)}
                        />
                      </span>
                    </Tooltip>
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
            <CommandFooter>
              <MultiSelectFooterAction
                icon="plus"
                disabled={!canCreate}
                onClick={() => {
                  changeOpen(false);
                  guard("environment", () => setAdding(true));
                }}
              >
                添加环境
              </MultiSelectFooterAction>
            </CommandFooter>
            <CommandFooter>
              <p className={styles.envHint}>
                {canCreate
                  ? "使用复选框选择多个环境。"
                  : "使用复选框选择多个环境。您没有添加环境的权限。"}
              </p>
            </CommandFooter>
          </Command>
        </PopoverContent>
      </Popover>
      <AddEnvironmentDialog
        projectId={projectId}
        open={adding}
        onOpenChange={setAdding}
        report={report}
        onCreated={(slug) => {
          onCreated();
          onChange([slug]);
        }}
      />
    </>
  );
}

export const environmentOptions = (environments: readonly { value: string; label: string }[]) =>
  environments.map((environment) => ({ ...environment, meta: environment.value }));
