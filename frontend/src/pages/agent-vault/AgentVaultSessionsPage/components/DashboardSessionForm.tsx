import { useEffect, useRef, useState } from "react";
import { Controller, FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link } from "@tanstack/react-router";
import { BookOpenTextIcon, TriangleAlertIcon } from "lucide-react";
import ms from "ms";
import { z } from "zod";

import { PersonalValuesDialog } from "@app/components/agent-vault/PersonalValuesDialog";
import { hostPatternOf } from "@app/components/agent-vault/service-sheet/serviceSchema";
import { ServiceIcon } from "@app/components/agent-vault/ServiceIconStack";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  Combobox,
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@app/components/v3";
import { useOrganization, useProject } from "@app/context";
import { useDebounce } from "@app/hooks";
import {
  useGetAgentVaultAccessBundle,
  useListAgentVaultServices,
  useListAgentVaultSkills,
  useListAllAgentVaultServicesRequiringSetup
} from "@app/hooks/api/agentVault";
import {
  TAgentVaultAccessBundleListItem,
  TAgentVaultProjectService,
  TAgentVaultService,
  TAgentVaultSkill
} from "@app/hooks/api/agentVault/types";

import { TSessionFieldErrors } from "./sessionFormErrors";
import { sessionLabelSchema } from "./sessionLabelSchema";
import { SessionMetadataFields } from "./SessionMetadataFields";
import { metadataRowsToRecord, sessionMetadataRowsSchema } from "./sessionMetadataSchema";

const NEVER_TTL = "never";
const CUSTOM_TTL = "custom";

const TTL_PRESETS = [
  { value: "1h", label: "1 小时" },
  { value: "8h", label: "8 小时" },
  { value: "24h", label: "24 小时" },
  { value: "7d", label: "7 天" },
  { value: NEVER_TTL, label: "从不" },
  { value: CUSTOM_TTL, label: "自定义" }
];
const DEFAULT_TTL_PRESET = "7d";

// The most of the project's services and skills the API takes on one session.
const MAX_SERVICES = 50;
const SERVICE_PICKER_LIMIT = 50;
const MAX_SKILLS = 20;
const SKILL_PICKER_LIMIT = 50;

const MIN_TTL_MS = 60 * 1000;
// Mirrors the API's ceiling: past it the expiry overflows and the request fails with a 500.
const MAX_TTL_MS = 100 * 365 * 24 * 60 * 60 * 1000;

const getCustomTtlError = (value: string) => {
  let parsed: number | undefined;
  try {
    parsed = ms(value.trim() as Parameters<typeof ms>[0]);
  } catch {
    parsed = undefined;
  }

  if (typeof parsed !== "number" || Number.isNaN(parsed)) return "Not a valid duration.";
  if (parsed < MIN_TTL_MS) return "At least 1 minute.";
  if (parsed > MAX_TTL_MS) return "At most 100 years. Pick Never for no expiry.";
  return null;
};

const schema = z
  .object({
    services: z.custom<TAgentVaultProjectService[]>(),
    skills: z.custom<TAgentVaultSkill[]>(),
    label: sessionLabelSchema,
    metadata: sessionMetadataRowsSchema,
    ttlPreset: z.string(),
    customTtl: z.string()
  })
  .superRefine((data, ctx) => {
    if (data.services.length > MAX_SERVICES) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["services"],
        message: `You can pick up to ${MAX_SERVICES} services. Remove ${
          data.services.length - MAX_SERVICES
        } to continue.`
      });
    }
    if (data.skills.length > MAX_SKILLS) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["skills"],
        message: `You can pick up to ${MAX_SKILLS} skills. Remove ${
          data.skills.length - MAX_SKILLS
        } to continue.`
      });
    }
    if (data.ttlPreset === CUSTOM_TTL) {
      const error = getCustomTtlError(data.customTtl);
      if (error) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["customTtl"], message: error });
    }
  });

type FormData = z.infer<typeof schema>;

export type TDashboardSessionInput = {
  label?: string;
  metadata?: Record<string, string>;
  ttl: string;
  services: string[];
  skills: string[];
};

const PICK_SOMETHING_ERROR = "pickSomething";

type Props = {
  formId: string;
  accessBundle: TAgentVaultAccessBundleListItem | null;
  onSubmit: (input: TDashboardSessionInput) => Promise<TSessionFieldErrors | undefined>;
};

export const DashboardSessionForm = ({ formId, accessBundle, onSubmit }: Props) => {
  const { projectId } = useProject();
  const { currentOrg } = useOrganization();

  const formMethods = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      services: [],
      skills: [],
      label: "",
      metadata: [],
      ttlPreset: DEFAULT_TTL_PRESET,
      customTtl: ""
    }
  });
  const { control, handleSubmit, watch, setError, clearErrors, getFieldState } = formMethods;
  const ttlPreset = watch("ttlPreset");
  const selectedServices = watch("services");
  const selectedSkillCount = watch("skills").length;

  // The bundle is picked outside this form, and picking a skill re-validates only the skills field, so neither clears
  // the error that asked for something to be picked, which sits on services.
  useEffect(() => {
    if (
      (accessBundle || selectedSkillCount > 0) &&
      getFieldState("services").error?.type === PICK_SOMETHING_ERROR
    ) {
      clearErrors("services");
    }
  }, [accessBundle?.id, selectedSkillCount]);

  // An admin can pick any of the project's services, and a member only those in their bundles, which is what this
  // list returns to each.
  const [serviceSearch, setServiceSearch] = useState("");
  const [debouncedServiceSearch] = useDebounce(serviceSearch);
  const { data: pickableServices, isFetching: isSearchingServices } = useListAgentVaultServices(
    projectId,
    {
      search: debouncedServiceSearch.trim() || undefined,
      orderBy: "name",
      orderDirection: "asc",
      limit: SERVICE_PICKER_LIMIT
    }
  );

  // The same for skills: an admin can pick any of them, and a member only those in their bundles.
  const [skillSearch, setSkillSearch] = useState("");
  const [debouncedSkillSearch] = useDebounce(skillSearch);
  const { data: pickableSkills, isFetching: isSearchingSkills } = useListAgentVaultSkills(
    projectId,
    {
      search: debouncedSkillSearch.trim() || undefined,
      limit: SKILL_PICKER_LIMIT
    }
  );

  const { data: bundleDetails } = useGetAgentVaultAccessBundle(projectId, accessBundle?.id ?? "");
  // Read again rather than taken from the picked options, so values set up from this dialog clear the warning.
  const { data: servicesRequiringSetup } = useListAllAgentVaultServicesRequiringSetup(projectId, {
    enabled: selectedServices.length > 0
  });
  const bundleNeedsSetup =
    accessBundle && bundleDetails?.id === accessBundle.id
      ? bundleDetails.services.filter(
          (service) => service.personalValues && !service.personalValues.isConfigured
        )
      : [];
  const pickedIds = new Set(selectedServices.map((service) => service.id));
  // A picked service can be in the bundle too, so each is listed once.
  const pickedNeedsSetup = (servicesRequiringSetup ?? []).filter(
    (service) =>
      pickedIds.has(service.id) && !bundleNeedsSetup.some((other) => other.id === service.id)
  );
  const needsSetup = [...bundleNeedsSetup, ...pickedNeedsSetup];
  // Past four, three are listed and the rest link to where every one is: the bundle's table, or with picked services
  // among them, the Services page filtered to the ones that need setting up.
  const shownNeedsSetup = needsSetup.length > 4 ? needsSetup.slice(0, 3) : needsSetup;
  const hiddenNeedsSetupCount = needsSetup.length - shownNeedsSetup.length;
  const [serviceToSetUp, setServiceToSetUp] = useState<TAgentVaultService | null>(null);
  const customTtlInputRef = useRef<HTMLInputElement | null>(null);
  const shouldFocusCustomTtlRef = useRef(false);

  return (
    <form
      id={formId}
      onSubmit={handleSubmit(
        async ({ services, skills, label, metadata, ttlPreset: preset, customTtl }) => {
          // The bundle is picked outside this form, so this check can't live in the schema.
          if (!accessBundle && !services.length && !skills.length) {
            setError("services", {
              type: PICK_SOMETHING_ERROR,
              message: "Pick an access bundle, or at least one service or skill."
            });
            return;
          }
          const metadataRecord = metadataRowsToRecord(metadata);
          const result = await onSubmit({
            services: services.map((service) => service.name),
            skills: skills.map((skill) => skill.name),
            label: label || undefined,
            metadata: Object.keys(metadataRecord).length > 0 ? metadataRecord : undefined,
            ttl: preset === CUSTOM_TTL ? customTtl.trim() : preset
          });
          if (result?.servicesError) {
            setError("services", { type: "server", message: result.servicesError });
          }
          if (result?.skillsError) {
            setError("skills", { type: "server", message: result.skillsError });
          }
        }
      )}
      className="flex flex-col gap-4"
    >
      <Controller
        control={control}
        name="services"
        render={({ field, fieldState }) => (
          <Field>
            <FieldLabel htmlFor="agent-vault-session-services">服务</FieldLabel>
            <FieldContent>
              <Combobox<TAgentVaultProjectService>
                id="agent-vault-session-services"
                multiple
                options={pickableServices?.services ?? []}
                value={field.value}
                isLoading={isSearchingServices}
                onSearchChange={setServiceSearch}
                includeMissingSelectedOptions
                getOptionValue={(service) => service.id}
                getOptionLabel={(service) => service.name}
                renderOption={(service) => (
                  <div className="flex min-w-0 items-center gap-2">
                    <ServiceIcon hostPattern={hostPatternOf(service)} serviceType={service.type} />
                    <div className="flex min-w-0 flex-col">
                      <span className="truncate text-sm">{service.name}</span>
                      {service.description && (
                        <span className="truncate text-xs text-muted">{service.description}</span>
                      )}
                    </div>
                  </div>
                )}
                placeholder="选择服务"
                searchAriaLabel="Search services"
                emptyMessage={
                  serviceSearch ? "没有与您的搜索匹配的服务" : "暂无可供您使用的服务"
                }
                modal
                isError={Boolean(fieldState.error)}
                onValueChange={field.onChange}
              />
              <FieldDescription>
                此会话可访问的项目服务，可作为访问包的补充或替代。
              </FieldDescription>
              <FieldError>{fieldState.error?.message}</FieldError>
            </FieldContent>
          </Field>
        )}
      />
      <Controller
        control={control}
        name="skills"
        render={({ field, fieldState }) => (
          <Field>
            <FieldLabel htmlFor="agent-vault-session-skills">技能</FieldLabel>
            <FieldContent>
              <Combobox<TAgentVaultSkill>
                id="agent-vault-session-skills"
                multiple
                options={pickableSkills?.skills ?? []}
                value={field.value}
                isLoading={isSearchingSkills}
                onSearchChange={setSkillSearch}
                includeMissingSelectedOptions
                getOptionValue={(skill) => skill.id}
                getOptionLabel={(skill) => skill.name}
                renderOption={(skill) => (
                  <div className="flex min-w-0 items-center gap-2">
                    <BookOpenTextIcon className="size-4 shrink-0 text-muted" />
                    <div className="flex min-w-0 flex-col">
                      <span className="truncate text-sm">{skill.name}</span>
                      <span className="truncate text-xs text-muted">{skill.description}</span>
                    </div>
                  </div>
                )}
                placeholder="选择技能"
                searchAriaLabel="Search skills"
                emptyMessage={
                  skillSearch ? "没有与您的搜索匹配的技能" : "暂无可供您使用的技能"
                }
                modal
                isError={Boolean(fieldState.error)}
                onValueChange={field.onChange}
              />
              <FieldDescription>
                Agent 通过此会话获取的项目技能，可作为访问包技能的补充或替代。
              </FieldDescription>
              <FieldError>{fieldState.error?.message}</FieldError>
            </FieldContent>
          </Field>
        )}
      />
      <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-[minmax(0,1fr)_10rem]">
        <Controller
          control={control}
          name="label"
          render={({ field, fieldState }) => (
            <Field>
              <FieldLabel htmlFor="agent-vault-session-label">
                标签 <span className="text-muted">（可选）</span>
              </FieldLabel>
              <FieldContent>
                <Input
                  {...field}
                  id="agent-vault-session-label"
                  placeholder="夜间部署"
                  isError={Boolean(fieldState.error)}
                />
                <FieldDescription>描述此会话的用途。</FieldDescription>
                <FieldError>{fieldState.error?.message}</FieldError>
              </FieldContent>
            </Field>
          )}
        />

        <Field>
          <FieldLabel>到期</FieldLabel>
          <FieldContent>
            <Controller
              control={control}
              name="ttlPreset"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={(value) => {
                    shouldFocusCustomTtlRef.current = value === CUSTOM_TTL;
                    field.onChange(value);
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent
                    position="popper"
                    onCloseAutoFocus={(e) => {
                      if (!shouldFocusCustomTtlRef.current) return;
                      shouldFocusCustomTtlRef.current = false;
                      e.preventDefault();
                      customTtlInputRef.current?.focus();
                    }}
                  >
                    {TTL_PRESETS.map((preset) => (
                      <SelectItem key={preset.value} value={preset.value}>
                        {preset.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            {ttlPreset === CUSTOM_TTL && (
              <Controller
                control={control}
                name="customTtl"
                render={({ field, fieldState }) => (
                  <>
                    <Input
                      {...field}
                      ref={(el) => {
                        field.ref(el);
                        customTtlInputRef.current = el;
                      }}
                      className="mt-2"
                      placeholder="90m"
                      isError={Boolean(fieldState.error)}
                    />
                    <FieldDescription>时长，例如 30m、8h 或 7d。</FieldDescription>
                    <FieldError>{fieldState.error?.message}</FieldError>
                  </>
                )}
              />
            )}
            {ttlPreset === NEVER_TTL && (
              <FieldDescription>此会话将持续运行，直到被撤销。</FieldDescription>
            )}
          </FieldContent>
        </Field>
      </div>

      <FormProvider {...formMethods}>
        <SessionMetadataFields idPrefix="agent-vault-session" />
      </FormProvider>

      {/* A warning, not a block: the session works for every other service, and picks up values
          set up later on the proxy's next poll. */}
      {needsSetup.length > 0 && (
        <Alert variant="warning">
          <TriangleAlertIcon />
          <AlertTitle>
            {needsSetup.length === 1
              ? "有 1 个服务需要您的个人值"
              : `${needsSetup.length} 个服务需要您的个人值`}
          </AlertTitle>
          <AlertDescription>
            <p>
              {needsSetup.length === 1
                ? "在完成设置之前，此会话无法访问它。"
                : "在完成设置之前，此会话无法访问它们。"}
            </p>
            <ul className="mt-2 w-full divide-y divide-warning/15 rounded-md border border-warning/20">
              {shownNeedsSetup.map((service) => (
                <li key={service.id} className="flex items-center gap-2 px-2.5 py-1.5">
                  <ServiceIcon hostPattern={hostPatternOf(service)} serviceType={service.type} />
                  <span className="min-w-0 flex-1 truncate text-sm text-foreground">
                    {service.name}
                  </span>
                  <Button variant="warning" size="xs" onClick={() => setServiceToSetUp(service)}>
                    设置
                  </Button>
                </li>
              ))}
              {hiddenNeedsSetupCount > 0 && (
                <li className="px-2.5 py-1.5 text-xs">
                  {accessBundle && !pickedNeedsSetup.length ? (
                    <Link
                      to="/organizations/$orgId/projects/agent-vault/$projectId/access-bundles/$accessBundleId"
                      params={{
                        orgId: currentOrg.id,
                        projectId,
                        accessBundleId: accessBundle.id
                      }}
                      className="underline underline-offset-2 hover:text-foreground"
                    >
                      {hiddenNeedsSetupCount} 更多位于 {accessBundle.name}
                    </Link>
                  ) : (
                    <Link
                      to="/organizations/$orgId/projects/agent-vault/$projectId/services"
                      params={{ orgId: currentOrg.id, projectId }}
                      search={{ requiresSetup: true }}
                      className="underline underline-offset-2 hover:text-foreground"
                    >
                      {hiddenNeedsSetupCount} 在“服务”页面查看更多
                    </Link>
                  )}
                </li>
              )}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      <PersonalValuesDialog
        target={serviceToSetUp ? { service: serviceToSetUp } : null}
        onOpenChange={(open) => {
          if (!open) setServiceToSetUp(null);
        }}
      />
    </form>
  );
};
