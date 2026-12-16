import { useState } from "react";
import { Button } from "@infisical/cipher/ui/button";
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
import { Stack, Inline } from "@infisical/cipher/ui/layout";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle
} from "@infisical/cipher/ui/sheet";
import slugify from "@sindresorhus/slugify";

import { slugSchema } from "@app/lib/schemas/slugSchema";

import styles from "./roles.module.css";

export type RoleDraft = { name: string; slug: string; description: string };
type Role = { name: string; slug: string; description?: string | null };
type Errors = Partial<Record<keyof RoleDraft, string>>;

const validate = (draft: RoleDraft, taken: readonly string[]): Errors => {
  const errors: Errors = {};
  if (!draft.name.trim()) errors.name = "Name required";
  const slug = slugSchema({ min: 1 }).safeParse(draft.slug);
  if (!slug.success) errors.slug = slug.error.issues[0]?.message;
  else if (taken.includes(draft.slug.trim())) errors.slug = "A role with this slug already exists";
  return errors;
};

const duplicateDraft = (role: Role): RoleDraft => ({
  name: `${role.name} Duplicate`,
  slug: slugify(`${role.name} Duplicate`, { lowercase: true }),
  description: ""
});

const RoleFields = ({
  formId,
  draft,
  errors,
  autoSlug,
  descriptionOptional,
  descriptionPlaceholder,
  withDescription = true,
  onChange
}: {
  formId: string;
  draft: RoleDraft;
  errors: Errors;
  autoSlug: boolean;
  descriptionOptional: boolean;
  descriptionPlaceholder: string;
  withDescription?: boolean;
  onChange: (draft: RoleDraft, slugTouched?: boolean) => void;
}) => (
  <Stack gap={16}>
    <Field label="名称" error={errors.name}>
      <Input
        id={`${formId}-name`}
        placeholder="账单团队"
        autoComplete="off"
        data-1p-ignore
        invalid={Boolean(errors.name)}
        value={draft.name}
        onChange={(event) =>
          onChange({
            ...draft,
            name: event.target.value,
            slug: autoSlug ? slugify(event.target.value, { lowercase: true }) : draft.slug
          })
        }
      />
    </Field>
    <Field label="标识" error={errors.slug}>
      <Input
        id={`${formId}-slug`}
        placeholder="账单"
        mono
        autoComplete="off"
        data-1p-ignore
        invalid={Boolean(errors.slug)}
        value={draft.slug}
        onChange={(event) => onChange({ ...draft, slug: event.target.value }, true)}
      />
    </Field>
    {withDescription && (
      <Field label="描述" optional={descriptionOptional}>
        <Input
          id={`${formId}-description`}
          placeholder={descriptionPlaceholder}
          autoComplete="off"
          data-1p-ignore
          value={draft.description}
          onChange={(event) => onChange({ ...draft, description: event.target.value })}
        />
      </Field>
    )}
  </Stack>
);

const useRoleForm = (
  initial: () => RoleDraft,
  taken: readonly string[],
  autoSlug: boolean,
  onSubmit: (draft: RoleDraft) => Promise<void>
) => {
  const [draft, setDraft] = useState(initial);
  const [errors, setErrors] = useState<Errors>({});
  const [slugTouched, setSlugTouched] = useState(false);
  const [pending, setPending] = useState(false);
  const check = () => {
    const next = validate(draft, taken);
    setErrors(next);
    return Object.keys(next).length === 0;
  };
  return {
    draft,
    errors,
    pending,
    autoSlug: autoSlug && !slugTouched,
    change: (next: RoleDraft, touched?: boolean) => {
      if (touched) setSlugTouched(true);
      setDraft(next);
      if (Object.keys(errors).length) setErrors(validate(next, taken));
    },
    reset: () => {
      setDraft(initial());
      setErrors({});
      setSlugTouched(false);
    },
    submit: async () => {
      if (!check()) return;
      setPending(true);
      try {
        await onSubmit(draft);
      } finally {
        setPending(false);
      }
    }
  };
};

export const OrgRoleDialog = ({
  role,
  mode,
  taken,
  open,
  onOpenChange,
  onSubmit
}: {
  role: Role;
  mode: "update" | "duplicate";
  taken: readonly string[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (draft: RoleDraft) => Promise<void>;
}) => {
  const form = useRoleForm(
    () =>
      mode === "update"
        ? { name: role.name, slug: role.slug, description: role.description ?? "" }
        : duplicateDraft(role),
    taken,
    mode === "duplicate",
    onSubmit
  );
  const formId = `org-role-${mode}`;
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        form.reset();
      }}
    >
      <DialogContent className={styles.formDialog} pending={form.pending}>
        <DialogHeader>
          <DialogTitle>{mode === "update" ? "更新角色" : "复制角色"}</DialogTitle>
          {mode === "duplicate" && (
            <DialogDescription>创建一个具有相同权限的新角色。</DialogDescription>
          )}
        </DialogHeader>
        <form
          id={formId}
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            form.submit();
          }}
        >
          <RoleFields
            formId={formId}
            draft={form.draft}
            errors={form.errors}
            autoSlug={form.autoSlug}
            descriptionOptional
            descriptionPlaceholder="To manage billing"
            onChange={form.change}
          />
        </form>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button type="submit" form={formId} variant="primary" loading={form.pending}>
            {mode === "update" ? "更新" : "复制角色"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export const ProjectRoleSheet = ({
  role,
  mode,
  taken,
  open,
  withDescription,
  onOpenChange,
  onSubmit
}: {
  role: Role;
  mode: "update" | "duplicate";
  withDescription?: boolean;
  taken: readonly string[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (draft: RoleDraft) => Promise<void>;
}) => {
  const form = useRoleForm(
    () =>
      mode === "update"
        ? { name: role.name, slug: role.slug, description: role.description ?? "" }
        : duplicateDraft(role),
    taken,
    mode === "duplicate",
    onSubmit
  );
  const formId = `project-role-${mode}`;
  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) form.reset();
      }}
    >
      <SheetContent pending={form.pending}>
        <SheetHeader>
          <SheetTitle>{mode === "update" ? "编辑角色" : "复制角色"}</SheetTitle>
          {mode === "duplicate" && (
            <SheetDescription>{`创建一个具有与 ${role.name} 相同权限的新角色。`}</SheetDescription>
          )}
        </SheetHeader>
        <SheetBody>
          <form
            id={formId}
            noValidate
            autoComplete="off"
            onSubmit={(event) => {
              event.preventDefault();
              form.submit();
            }}
          >
            <RoleFields
              formId={formId}
              draft={form.draft}
              errors={form.errors}
              autoSlug={form.autoSlug}
              descriptionOptional={false}
              descriptionPlaceholder="Manage billing settings"
              withDescription={withDescription}
              onChange={form.change}
            />
          </form>
        </SheetBody>
        <SheetFooter>
          <Inline gap={8} justify="end">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              取消
            </Button>
            <Button type="submit" form={formId} variant="primary" loading={form.pending}>
              {mode === "update" ? "保存更改" : "复制角色"}
            </Button>
          </Inline>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
};
