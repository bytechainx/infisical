import { useEffect, useMemo, useRef, useState } from "react";
import { Controller, useFormContext, useWatch } from "react-hook-form";
import { Info, TriangleAlert } from "lucide-react";

import { SecretSyncConnectionField } from "@app/components/secret-syncs/forms/SecretSyncConnectionField";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Combobox,
  Field,
  FieldContent,
  FieldError,
  FieldGroup,
  FieldLabel,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { GCP_SYNC_SCOPES } from "@app/helpers/secretSyncs";
import {
  useGcpConnectionListProjectLocations,
  useGcpConnectionListProjects
} from "@app/hooks/api/appConnections/gcp/queries";
import { TGcpLocation } from "@app/hooks/api/appConnections/gcp/types";
import { SecretSync } from "@app/hooks/api/secretSyncs";
import { GcpSyncScope } from "@app/hooks/api/secretSyncs/types/gcp-sync";

import { TSecretSyncForm } from "../schemas";

const renderLocationOption = ({ displayName, locationId }: TGcpLocation) => (
  <div className="flex w-full flex-row items-center gap-1">
    <span>{displayName}</span> <Badge variant="info">{locationId}</Badge>
  </div>
);

const renderLocationValue = ({ displayName, locationId }: TGcpLocation) => (
  <span>
    {displayName} ({locationId})
  </span>
);

const ADVANCED_ITEM_VALUE = "gcp-secret-manager-advanced";

export const GcpSyncFields = () => {
  const { control, setValue, formState } = useFormContext<
    TSecretSyncForm & { destination: SecretSync.GCPSecretManager }
  >();

  const connectionId = useWatch({ name: "connection.id", control });
  const projectId = useWatch({ name: "destinationConfig.projectId", control });
  const selectedScope = useWatch({ name: "destinationConfig.scope", control });
  const locationId = useWatch({ name: "destinationConfig.locationId", control });
  const userReplicaLocationIds = useWatch({
    name: "destinationConfig.userReplicaLocationIds",
    control
  });

  // Replica regions are immutable on GCP once the secret is created. When editing an existing
  // Global-scope sync that already committed replica regions, lock the field (values come from
  // the saved record, populated only in the edit form).
  const defaultConfig = formState.defaultValues?.destinationConfig;
  const committedReplicaLocationIds = useMemo(() => {
    if (defaultConfig?.scope !== GcpSyncScope.Global) return [];
    return (
      (defaultConfig as { userReplicaLocationIds?: (string | undefined)[] })
        .userReplicaLocationIds ?? []
    ).filter((id): id is string => Boolean(id));
  }, [defaultConfig]);
  const isGlobalScope = selectedScope === GcpSyncScope.Global;
  const isCommittedGlobalSync = committedReplicaLocationIds.length > 0;
  const lockReplicaRegions = isCommittedGlobalSync && isGlobalScope;

  // locationId counts as configured: legacy Global syncs store their replica region there, and it
  // is seeded into userReplicaLocationIds after mount, too late for the accordion's initial state.
  const hasConfiguredReplicaRegions =
    isGlobalScope && ((userReplicaLocationIds?.length ?? 0) > 0 || Boolean(locationId));
  const hasAccordionError = Boolean(
    formState.errors.destinationConfig &&
    "userReplicaLocationIds" in formState.errors.destinationConfig
  );

  const [openItem, setOpenItem] = useState<string>(
    hasConfiguredReplicaRegions || hasAccordionError ? ADVANCED_ITEM_VALUE : ""
  );

  // The accordion content clips its children (overflow-hidden for the height animation), so the
  // select menu is portaled to the enclosing sheet. The ref must sit on a plain, always-mounted
  // element: v3 components don't forward refs on React 18, and the accordion content only exists
  // in the DOM while open.
  const containerRef = useRef<HTMLDivElement>(null);
  const [menuPortalTarget, setMenuPortalTarget] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setMenuPortalTarget(containerRef.current?.closest<HTMLElement>('[role="dialog"]') ?? null);
  }, []);

  useEffect(() => {
    if (hasAccordionError) setOpenItem(ADVANCED_ITEM_VALUE);
  }, [hasAccordionError, formState.submitCount]);

  const { data: projects, isPending } = useGcpConnectionListProjects(connectionId, {
    enabled: Boolean(connectionId)
  });

  const { data: locations, isPending: areLocationsPending } = useGcpConnectionListProjectLocations(
    { connectionId, projectId },
    {
      enabled: Boolean(connectionId) && Boolean(projectId)
    }
  );

  useEffect(() => {
    if (!selectedScope) setValue("destinationConfig.scope", GcpSyncScope.Global);
  }, []);

  useEffect(() => {
    if (selectedScope === GcpSyncScope.Global && locationId && !userReplicaLocationIds?.length) {
      setValue("destinationConfig.userReplicaLocationIds", [locationId], {
        shouldDirty: false
      });
    }
  }, []);

  useEffect(() => {
    if (isCommittedGlobalSync && isGlobalScope && !userReplicaLocationIds?.length) {
      setValue("destinationConfig.userReplicaLocationIds", committedReplicaLocationIds, {
        shouldDirty: false
      });
    }
  }, [
    isCommittedGlobalSync,
    isGlobalScope,
    userReplicaLocationIds,
    committedReplicaLocationIds,
    setValue
  ]);

  return (
    <div ref={containerRef} className="contents">
      <FieldGroup className="min-h-0 flex-1">
        <SecretSyncConnectionField
          onChange={() => {
            setValue("destinationConfig.projectId", "");
            setValue("destinationConfig.locationId", "");
            setValue("destinationConfig.userReplicaLocationIds", []);
          }}
        />
        <Controller
          name="destinationConfig.projectId"
          control={control}
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <Field>
              <FieldLabel
                id="secret-sync-gcp-project-id-label"
                htmlFor="secret-sync-gcp-project-id"
              >
                项目
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Info />
                  </TooltipTrigger>
                  <TooltipContent className="max-w-md">
                    请确保已在您的 GCP 项目上启用 Secret Manager API、Cloud Resource Manager API 和 Service Usage API。此外，请确保已为该服务账户分配适当的 GCP 角色。
                  </TooltipContent>
                </Tooltip>
              </FieldLabel>
              <FieldContent>
                <Combobox
                  aria-labelledby="secret-sync-gcp-project-id-label"
                  aria-describedby={error ? "secret-sync-gcp-project-id-error" : undefined}
                  id="secret-sync-gcp-project-id"
                  isError={Boolean(error)}
                  isLoading={isPending && Boolean(connectionId)}
                  isDisabled={!connectionId}
                  value={projects?.find((project) => project.id === value) ?? null}
                  onValueChange={(option) => {
                    setValue("destinationConfig.locationId", "");
                    setValue("destinationConfig.userReplicaLocationIds", []);
                    onChange(option?.id ?? "");
                  }}
                  options={projects ?? []}
                  placeholder="选择 GCP 项目..."
                  getOptionLabel={(option) => option.name}
                  getOptionValue={(option) => option.id.toString()}
                  getOptionKeywords={(option) => [option.id.toString()]}
                  modal
                />
                <FieldError id="secret-sync-gcp-project-id-error" errors={[error]} />
              </FieldContent>
            </Field>
          )}
        />
        <Controller
          name="destinationConfig.scope"
          control={control}
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <Field>
              <FieldLabel>
                范围
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Info />
                  </TooltipTrigger>
                  <TooltipContent className="max-w-lg">
                    <div className="flex flex-col gap-3">
                      <p>
                        指定 Infisical 应如何将密钥同步至 GCP。可用选项如下：
                      </p>
                      <ul className="flex list-disc flex-col gap-3 pl-4">
                        {Object.values(GCP_SYNC_SCOPES).map(({ name, description }) => (
                          <li key={name}>
                            <p className="text-label">
                              <span className="font-medium text-foreground-soft">{name}</span>:{" "}
                              {description}
                            </p>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </TooltipContent>
                </Tooltip>
              </FieldLabel>
              <FieldContent>
                <Select
                  value={value}
                  onValueChange={(val) => {
                    onChange(val);
                    setValue("destinationConfig.locationId", "");
                    setValue("destinationConfig.userReplicaLocationIds", []);
                  }}
                  disabled={!projectId}
                >
                  <SelectTrigger className="w-full capitalize" isError={Boolean(error)}>
                    <SelectValue placeholder="选择范围..." />
                  </SelectTrigger>
                  <SelectContent position="popper">
                    {Object.values(GcpSyncScope).map((scope) => (
                      <SelectItem className="capitalize" value={scope} key={scope}>
                        {scope}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FieldError errors={[error]} />
              </FieldContent>
            </Field>
          )}
        />
        {selectedScope === GcpSyncScope.Region && (
          <Controller
            name="destinationConfig.locationId"
            control={control}
            render={({ field: { value, onChange }, fieldState: { error } }) => (
              <Field>
                <FieldLabel
                  id="secret-sync-gcp-location-id-label"
                  htmlFor="secret-sync-gcp-location-id"
                >
                  区域
                </FieldLabel>
                <FieldContent>
                  <Combobox
                    aria-labelledby="secret-sync-gcp-location-id-label"
                    aria-describedby={error ? "secret-sync-gcp-location-id-error" : undefined}
                    id="secret-sync-gcp-location-id"
                    isError={Boolean(error)}
                    isLoading={areLocationsPending && Boolean(projectId)}
                    isDisabled={!projectId}
                    value={locations?.find((option) => option.locationId === value) ?? null}
                    onValueChange={(option) => onChange(option?.locationId ?? "")}
                    options={locations ?? []}
                    placeholder="选择区域..."
                    getOptionLabel={(option) => `${option.displayName} (${option.locationId})`}
                    getOptionValue={(option) => option.locationId}
                    renderOption={renderLocationOption}
                    renderValue={renderLocationValue}
                    modal
                  />
                  <FieldError id="secret-sync-gcp-location-id-error" errors={[error]} />
                </FieldContent>
              </Field>
            )}
          />
        )}
        {selectedScope === GcpSyncScope.Global && (
          <Accordion
            type="single"
            collapsible
            variant="ghost"
            value={openItem}
            onValueChange={setOpenItem}
            className="flex min-h-0 flex-1 flex-col"
          >
            <AccordionItem
              value={ADVANCED_ITEM_VALUE}
              className="flex min-h-0 flex-1 flex-col [&>[data-slot=accordion-content]]:flex [&>[data-slot=accordion-content]]:min-h-0 [&>[data-slot=accordion-content]]:flex-1 [&>[data-slot=accordion-content]]:flex-col"
            >
              <AccordionTrigger>高级</AccordionTrigger>
              <AccordionContent>
                <Controller
                  name="destinationConfig.userReplicaLocationIds"
                  control={control}
                  render={({ field: { value, onChange }, fieldState: { error } }) => (
                    <Field>
                      <FieldLabel
                        id="secret-sync-gcp-user-replica-location-ids-label"
                        htmlFor="secret-sync-gcp-user-replica-location-ids"
                      >
                        副本区域
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Info />
                          </TooltipTrigger>
                          <TooltipContent className="max-w-md">
                            设置后，密钥仅在所选区域中复制。留空时，GCP 将自动管理复制。
                          </TooltipContent>
                        </Tooltip>
                      </FieldLabel>
                      <FieldContent>
                        <Combobox
                          aria-labelledby="secret-sync-gcp-user-replica-location-ids-label"
                          aria-describedby={
                            error ? "secret-sync-gcp-user-replica-location-ids-error" : undefined
                          }
                          id="secret-sync-gcp-user-replica-location-ids"
                          isError={Boolean(error)}
                          multiple
                          isLoading={areLocationsPending && Boolean(projectId)}
                          isDisabled={!projectId || lockReplicaRegions}
                          value={
                            locations?.filter((option) =>
                              (value || []).includes(option.locationId)
                            ) ?? []
                          }
                          onValueChange={(options) =>
                            onChange(options.map((option) => option.locationId))
                          }
                          options={locations ?? []}
                          placeholder="自动复制"
                          getOptionLabel={(option) =>
                            `${option.displayName} (${option.locationId})`
                          }
                          getOptionValue={(option) => option.locationId}
                          renderOption={renderLocationOption}
                          renderValue={renderLocationValue}
                          portalContainer={menuPortalTarget}
                          modal
                        />

                        {(value?.length ?? 0) > 0 && (
                          <Alert variant="warning" className="mt-2">
                            <TriangleAlert />
                            <AlertTitle>
                              创建后无法更改副本区域
                            </AlertTitle>
                            <AlertDescription>
                              <p>
                                由于 GCP 不支持后续修改，副本区域在创建密钥同步时即已固定，之后无法更改。您仍可将范围更改为 <span className="font-medium">区域</span>{" "}
                                并为密钥指定区域。
                              </p>
                            </AlertDescription>
                          </Alert>
                        )}
                        <FieldError
                          id="secret-sync-gcp-user-replica-location-ids-error"
                          errors={[error]}
                        />
                      </FieldContent>
                    </Field>
                  )}
                />
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        )}
      </FieldGroup>
    </div>
  );
};
