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
import { MultiSelect } from "@infisical/cipher/ui/multi-select";

import { hostPatternOf } from "@app/components/agent-vault/service-sheet/serviceSchema";
import { AGENT_VAULT_MAX_SKILLS_PER_BUNDLE } from "@app/helpers/agentVaultSkills";
import { useDebounce } from "@app/hooks/useDebounce";

import { failed, saved } from "../../access/toast";
import { useV4Adapter } from "../../data/adapters";

const PICKER_LIMIT = 100;
const MAX_SERVICES_PER_ADD = 25;

type TOption = { id: string; name: string; meta?: string };

const AddDialog = ({
  noun,
  description,
  options,
  loading,
  isTruncated,
  limit,
  limitMessage,
  pending,
  createLabel,
  onSearchChange,
  onCreate,
  onAdd,
  onOpenChange
}: {
  noun: string;
  description: string;
  options: readonly TOption[];
  loading: boolean;
  isTruncated: boolean;
  limit: number;
  limitMessage: string;
  pending: boolean;
  createLabel?: string;
  onSearchChange: (search: string) => void;
  onCreate?: (query: string) => void;
  onAdd: (ids: string[]) => Promise<boolean>;
  onOpenChange: (open: boolean) => void;
}) => {
  const [picked, setPicked] = useState<TOption[]>([]);
  const selected = picked.map((option) => option.id);
  const pickedIds = new Set(selected);
  const shown = [...picked, ...options.filter((option) => !pickedIds.has(option.id))];
  const isOverLimit = selected.length > limit;
  const plural = `${noun}s`;
  return (
    <Dialog open onOpenChange={(open) => !pending && onOpenChange(open)}>
      <DialogContent pending={pending}>
        <DialogHeader>
          <DialogTitle>{`添加 ${plural}`}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <Field
          label={plural[0].toUpperCase() + plural.slice(1)}
          error={isOverLimit ? limitMessage : undefined}
          description={
            !isOverLimit && isTruncated
              ? `仅列出前 ${PICKER_LIMIT} 个匹配项。请通过搜索查看更多。`
              : undefined
          }
          wide
        >
          <MultiSelect
            label={plural}
            placeholder={`选择 ${plural}`}
            searchPlaceholder={`搜索 ${plural}...`}
            onSearch={onSearchChange}
            loading={loading}
            emptyText={`没有可添加的 ${plural}`}
            noMatchText={`No ${plural} match your search`}
            invalid={isOverLimit}
            options={shown.map((option) => ({
              value: option.id,
              label: option.name,
              description: option.meta
            }))}
            value={selected}
            onChange={(ids) =>
              setPicked(ids.flatMap((id) => shown.find((option) => option.id === id) ?? []))
            }
            createAction={
              onCreate && createLabel
                ? { label: createLabel, onSelect: ({ query }) => onCreate(query) }
                : undefined
            }
          />
        </Field>
        <DialogFooter>
          <Button
            variant="outline"
            disabledReason={pending ? `Wait for the ${plural} to be added` : undefined}
            onClick={() => onOpenChange(false)}
          >
            取消
          </Button>
          <Button
            variant="accent"
            loading={pending}
            disabledReason={
              (selected.length === 0 && `Select at least one ${noun} first`) ||
              (isOverLimit && `Select up to ${limit} ${plural}`) ||
              undefined
            }
            onClick={async () => {
              if (await onAdd(selected)) onOpenChange(false);
            }}
          >
            {selected.length > 1 ? `添加 ${selected.length} ${plural}` : `添加 ${noun}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export const AddBundleServicesDialog = ({
  projectId,
  accessBundleId,
  bundleServiceIds,
  onCreateNew,
  onOpenChange
}: {
  projectId: string;
  accessBundleId: string;
  bundleServiceIds: readonly string[];
  onCreateNew: () => void;
  onOpenChange: (open: boolean) => void;
}) => {
  const resources = useV4Adapter("agentVaultResources");
  const add = resources.useAddAccessBundleServices(projectId);
  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebounce(search, 300);
  const { data, isFetching } = resources.useServices(projectId, {
    limit: PICKER_LIMIT,
    search: debouncedSearch.trim() || undefined
  });
  const inBundle = new Set(bundleServiceIds);
  const options = (data?.services ?? [])
    .filter((service) => !inBundle.has(service.id))
    .map((service) => ({
      id: service.id,
      name: service.name,
      meta: service.description ?? hostPatternOf(service) ?? undefined
    }));
  return (
    <AddDialog
      noun="service"
      description="使用此捆绑包的会话将在下次代理轮询时访问它们。"
      options={options}
      loading={Boolean(isFetching)}
      isTruncated={(data?.totalCount ?? 0) > (data?.services.length ?? 0)}
      limit={MAX_SERVICES_PER_ADD}
      limitMessage={`You can add up to ${MAX_SERVICES_PER_ADD} services at a time.`}
      pending={add.isPending}
      createLabel="Create new service"
      onSearchChange={setSearch}
      onCreate={() => {
        onOpenChange(false);
        onCreateNew();
      }}
      onAdd={async (serviceIds) => {
        try {
          const { services } = await add.mutateAsync({
            accessBundleId,
            serviceIds
          });
          if (services.length)
            saved(
              services.length === 1
                ? `Service ${services[0].name} added`
                : `${services.length} services added`
            );
          return true;
        } catch (error) {
          failed("Failed to add services", error);
          return false;
        }
      }}
      onOpenChange={onOpenChange}
    />
  );
};

export const AddBundleSkillsDialog = ({
  projectId,
  accessBundleId,
  bundleSkillIds,
  onCreateNew,
  onOpenChange
}: {
  projectId: string;
  accessBundleId: string;
  bundleSkillIds: readonly string[];
  onCreateNew?: (name: string) => void;
  onOpenChange: (open: boolean) => void;
}) => {
  const resources = useV4Adapter("agentVaultResources");
  const add = resources.useAddAccessBundleSkills(projectId);
  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebounce(search, 300);
  const { data, isFetching } = resources.useSkills(projectId, {
    limit: PICKER_LIMIT,
    search: debouncedSearch.trim() || undefined
  });
  const inBundle = new Set(bundleSkillIds);
  const roomLeft = Math.max(0, AGENT_VAULT_MAX_SKILLS_PER_BUNDLE - bundleSkillIds.length);
  const options = (data?.skills ?? [])
    .filter((skill) => !inBundle.has(skill.id))
    .map((skill) => ({
      id: skill.id,
      name: skill.name,
      meta: skill.description
    }));
  return (
    <AddDialog
      noun="skill"
      description="使用此访问包运行的 Agent 将在下次启动时获取这些技能。"
      options={options}
      loading={Boolean(isFetching)}
      isTruncated={(data?.totalCount ?? 0) > (data?.skills.length ?? 0)}
      limit={roomLeft}
      limitMessage={`An access bundle can have at most ${AGENT_VAULT_MAX_SKILLS_PER_BUNDLE} skills. This one has room for ${roomLeft} more.`}
      pending={add.isPending}
      createLabel={onCreateNew ? "Create new skill" : undefined}
      onSearchChange={setSearch}
      onCreate={
        onCreateNew
          ? (query) => {
              onOpenChange(false);
              onCreateNew(query);
            }
          : undefined
      }
      onAdd={async (skillIds) => {
        try {
          const { skills } = await add.mutateAsync({
            accessBundleId,
            skillIds
          });
          if (skills.length)
            saved(
              skills.length === 1
                ? `Skill ${skills[0].name} added`
                : `${skills.length} skills added`
            );
          return true;
        } catch (error) {
          failed("Failed to add skills", error);
          return false;
        }
      }}
      onOpenChange={onOpenChange}
    />
  );
};
