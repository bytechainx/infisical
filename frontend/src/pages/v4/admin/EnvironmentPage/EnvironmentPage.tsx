import { useState } from "react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger
} from "@infisical/cipher/ui/accordion";
import { DiscardChangesAlertDialog } from "@infisical/cipher/ui/alert-dialog";
import { Badge } from "@infisical/cipher/ui/badge";
import { Code } from "@infisical/cipher/ui/code";
import { DocumentationLink } from "@infisical/cipher/ui/documentation-link";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Field } from "@infisical/cipher/ui/field";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { NoResultsState } from "@infisical/cipher/ui/no-results";
import { PageHeader } from "@infisical/cipher/ui/page-header";
import { SecretInput } from "@infisical/cipher/ui/secret-input";
import { SettingsCard } from "@infisical/cipher/ui/settings-card";
import { useBlocker } from "@tanstack/react-router";

import { PageTitle } from "@app/components/PageTitle";
import type { TGetEnvOverrides } from "@app/hooks/api/admin/types";

import { failed, toast } from "../../access/toast";
import { ListToolbar } from "../../access/ui";
import { useV4Adapter } from "../../data/adapters";

const noop = () => {};

const DOCS =
  "https://infisical.com/docs/self-hosting/configuration/envars#environment-variable-overrides";

const plural = (count: number) => `${count} unsaved change${count === 1 ? "" : "s"}`;

const OverridesEditor = ({ overrides }: { overrides: TGetEnvOverrides }) => {
  const updateServerConfig = useV4Adapter("admin").useUpdateServerConfig();
  const groups = Object.values(overrides);
  const [saved, setSaved] = useState<Record<string, string>>(() =>
    Object.fromEntries(groups.flatMap(({ fields }) => fields.map((f) => [f.key, f.value ?? ""])))
  );
  const [draft, setDraft] = useState(saved);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState<string[]>([]);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const unsaved = Object.keys(draft).filter((key) => draft[key] !== saved[key]);
  const dirty = unsaved.length > 0;
  const blocker = useBlocker({
    shouldBlockFn: () => dirty,
    enableBeforeUnload: dirty,
    withResolver: true
  });

  const needle = search.toLowerCase().trim();
  const visible = groups
    .map((group) => ({
      ...group,
      fields: group.fields.filter(
        (field) =>
          !needle ||
          field.key.toLowerCase().includes(needle) ||
          (field.description ?? "").toLowerCase().includes(needle)
      )
    }))
    .filter((group) => group.fields.length > 0);

  return (
    <>
      <SettingsCard
        title="覆盖项"
        action={
          <ListToolbar
            search={search}
            onSearch={setSearch}
            placeholder="搜索密钥和描述"
          />
        }
        dirty={dirty}
        onDiscard={() => setConfirmDiscard(true)}
        onSave={async () => {
          await updateServerConfig
            .mutateAsync({
              envOverrides: Object.fromEntries(
                Object.entries(draft).filter(([, value]) => value !== "")
              )
            })
            .catch((error: unknown) => {
              failed("Environment overrides not saved", error);
              throw error;
            });
          setSaved(draft);
          toast({
            tone: "ok",
            title: "环境覆盖已保存",
            description: "更改可能需要最多 5 分钟才能生效。"
          });
        }}
      >
        {visible.length === 0 && groups.length > 0 && (
          <NoResultsState onClear={() => setSearch("")} />
        )}
        {groups.length === 0 && (
          <EmptyState size="sm" icon="search" title="没有可覆盖的环境变量" />
        )}
        {visible.length > 0 && (
          <Accordion
            type="multiple"
            value={needle ? visible.map((group) => group.name) : open}
            onValueChange={(next) => {
              if (!needle) setOpen(next);
            }}
          >
            {visible.map((group) => {
              const count = group.fields.filter((field) => unsaved.includes(field.key)).length;
              return (
                <AccordionItem key={group.name} value={group.name}>
                  <AccordionTrigger>
                    <Inline gap={8}>
                      {group.name}
                      {count > 0 && <Badge tone="warn">{plural(count)}</Badge>}
                    </Inline>
                  </AccordionTrigger>
                  <AccordionContent>
                    <Stack gap={16}>
                      {group.fields.map((field) => (
                        <Field
                          key={field.key}
                          label={
                            <Inline gap={8}>
                              <Code>{field.key}</Code>
                              {field.hasEnvEntry && (
                                <Badge tone="warn">覆盖现有变量</Badge>
                              )}
                            </Inline>
                          }
                          description={field.description}
                        >
                          <SecretInput
                            autoComplete="off"
                            value={draft[field.key] ?? ""}
                            onChange={(value) => setDraft({ ...draft, [field.key]: value })}
                          />
                        </Field>
                      ))}
                    </Stack>
                  </AccordionContent>
                </AccordionItem>
              );
            })}
          </Accordion>
        )}
      </SettingsCard>
      <DiscardChangesAlertDialog
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        onDiscard={() => setDraft(saved)}
        description="您对这些环境覆盖配置未保存的更改将丢失。"
      />
      <DiscardChangesAlertDialog
        open={blocker.status === "blocked"}
        onOpenChange={(next) => {
          if (!next) blocker.reset?.();
        }}
        onDiscard={() => blocker.proceed?.()}
        description="您对这些环境覆盖配置有未保存的更改。离开此页面将丢弃这些更改。"
      />
    </>
  );
};

export const EnvironmentPage = () => {
  const { data: overrides, error } = useV4Adapter("admin").useEnvOverrides();
  if (error) throw error;
  return (
    <Stack gap={24}>
      <PageTitle title="环境变量" />
      <PageHeader
        title="环境变量"
        badges={<DocumentationLink href={DOCS} subject="environment variables" />}
        description="已保存的覆盖配置最多可能需要五分钟才能同步到所有容器。"
      />
      {overrides ? (
        <OverridesEditor overrides={overrides} />
      ) : (
        <SettingsCard title="覆盖项" loading onSave={noop} />
      )}
    </Stack>
  );
};
