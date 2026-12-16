import { useEffect } from "react";
import { Controller, useFormContext, useFormState, useWatch } from "react-hook-form";
import { AxiosError } from "axios";
import { Info } from "lucide-react";

import {
  Combobox,
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
  Label,
  Spinner,
  Toggle,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { getPaloAltoNetworksProfileLabel } from "@app/helpers/pkiSyncs";
import {
  TPaloAltoNetworksSslTlsServiceProfile,
  usePaloAltoNetworksConnectionListSslTlsServiceProfiles,
  usePaloAltoNetworksConnectionListTemplates
} from "@app/hooks/api/appConnections/palo-alto-networks";
import { PkiSync } from "@app/hooks/api/pkiSyncs";

import { PkiSyncConnectionField } from "./PkiSyncConnectionField";
import { TPkiSyncForm } from "./schemas/pki-sync-schema";

type TPaloAltoNetworksForm = TPkiSyncForm & { destination: PkiSync.PaloAltoNetworksSslTlsProfile };

const getProfileValue = (profile: TPaloAltoNetworksSslTlsServiceProfile) =>
  `${profile.name}:${profile.vsys ?? ""}`;

const getFetchErrorMessage = (error: unknown, fallback: string) =>
  (error as AxiosError<{ message?: string }>)?.response?.data?.message ?? fallback;

export const PaloAltoNetworksPkiSyncFields = ({
  withSslTlsServiceProfile = false
}: {
  withSslTlsServiceProfile?: boolean;
}) => {
  const { control, setValue, clearErrors, getFieldState } = useFormContext<TPaloAltoNetworksForm>();

  const connectionId = useWatch({ name: "connection.id", control });
  const template = useWatch({ name: "destinationConfig.template", control });
  const profileName = useWatch({ name: "destinationConfig.sslTlsServiceProfileName", control });
  const profileVsys = useWatch({ name: "destinationConfig.sslTlsServiceProfileVsys", control });
  const profileNameError = getFieldState(
    "destinationConfig.sslTlsServiceProfileName",
    useFormState({ control, name: "destinationConfig.sslTlsServiceProfileName" })
  ).error;

  const {
    data: templatesData,
    isLoading: isDetectingDevice,
    isError: isTemplatesError,
    error: templatesError
  } = usePaloAltoNetworksConnectionListTemplates(connectionId);

  const isPanorama = Boolean(templatesData?.isPanorama);
  const templates = templatesData?.templates ?? [];

  const isProfileSelectReady = Boolean(templatesData) && (!isPanorama || Boolean(template));

  const {
    data: profiles = [],
    isFetching: isLoadingProfiles,
    isError: isProfilesError,
    error: profilesError
  } = usePaloAltoNetworksConnectionListSslTlsServiceProfiles(connectionId, template, {
    enabled: withSslTlsServiceProfile && isProfileSelectReady
  });

  useEffect(() => {
    if (templatesData && !templatesData.isPanorama && template) {
      setValue("destinationConfig.template", "", { shouldDirty: true });
    }
  }, [templatesData, template]);

  const clearProfile = () => {
    setValue("destinationConfig.sslTlsServiceProfileName", "", { shouldDirty: true });
    setValue("destinationConfig.sslTlsServiceProfileVsys", "", { shouldDirty: true });
    clearErrors("destinationConfig.sslTlsServiceProfileName");
  };

  let profilePlaceholder = "Select an SSL/TLS service profile";
  if (!connectionId) profilePlaceholder = "Select a connection first";
  else if (isDetectingDevice) profilePlaceholder = "Loading...";
  else if (isPanorama && !template) profilePlaceholder = "Select a template first";

  const deviceError =
    connectionId && isTemplatesError
      ? {
          message: getFetchErrorMessage(
            templatesError,
            "Failed to read the device. Check the connection settings."
          )
        }
      : undefined;

  const profileError =
    profileNameError ??
    (connectionId && isProfilesError
      ? {
          message: getFetchErrorMessage(
            profilesError,
            "Failed to fetch SSL/TLS service profiles. Check the connection settings."
          )
        }
      : undefined);

  return (
    <>
      <PkiSyncConnectionField
        onChange={() => {
          setValue("destinationConfig.template", "");
          clearProfile();
        }}
      />
      {deviceError && <FieldError className="mb-4" errors={[deviceError]} />}
      {connectionId && isDetectingDevice && (
        <FieldDescription className="mb-4 flex items-center gap-2">
          <Spinner size="xs" />
          正在检测设备类型...
        </FieldDescription>
      )}
      {connectionId && templatesData && (
        <FieldDescription className="mb-4">
          {templatesData.isPanorama
            ? "Palo Alto Networks Panorama：证书将导入所选模板中。"
            : "Palo Alto Networks 防火墙：证书将导入共享证书存储中。"}
        </FieldDescription>
      )}
      {isPanorama && (
        <Controller
          name="destinationConfig.template"
          control={control}
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <Field className="mb-4">
              <FieldLabel htmlFor="palo-alto-networks-template">
                模板
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Info />
                  </TooltipTrigger>
                  <TooltipContent className="max-w-sm">
                    Panorama 通过模板向防火墙下发证书。此同步会将证书存储在该模板中。
                  </TooltipContent>
                </Tooltip>
              </FieldLabel>
              <Combobox
                id="palo-alto-networks-template"
                options={templates.map((name) => ({ name }))}
                value={value ? { name: value } : null}
                isClearable={false}
                onValueChange={(option) => {
                  onChange(option.name);
                  clearErrors("destinationConfig.template");
                  clearProfile();
                }}
                getOptionLabel={(option) => option.name}
                getOptionValue={(option) => option.name}
                placeholder="选择模板"
                isError={Boolean(error)}
              />
              <FieldError errors={[error]} />
            </Field>
          )}
        />
      )}
      {withSslTlsServiceProfile && (
        <Field className="mb-4">
          <FieldLabel htmlFor="palo-alto-networks-ssl-tls-service-profile">
            SSL/TLS 服务配置文件
            <Tooltip>
              <TooltipTrigger asChild>
                <Info />
              </TooltipTrigger>
              <TooltipContent className="max-w-sm">
                该同步会导入证书并将其设为该配置文件的证书。一个配置文件使用一个证书，且此同步持有一个证书。
              </TooltipContent>
            </Tooltip>
          </FieldLabel>
          <Combobox
            id="palo-alto-networks-ssl-tls-service-profile"
            isDisabled={!isProfileSelectReady}
            isLoading={isLoadingProfiles}
            options={profiles}
            value={profileName ? { name: profileName, vsys: profileVsys ?? null } : null}
            isClearable={false}
            onValueChange={(profile) => {
              setValue("destinationConfig.sslTlsServiceProfileVsys", profile.vsys ?? "", {
                shouldDirty: true
              });
              setValue("destinationConfig.sslTlsServiceProfileName", profile.name, {
                shouldDirty: true,
                shouldValidate: true
              });
            }}
            getOptionLabel={(option) => getPaloAltoNetworksProfileLabel(option)}
            getOptionValue={(option) => getProfileValue(option)}
            getOptionKeywords={(option) => [getProfileValue(option)]}
            placeholder={profilePlaceholder}
            isError={Boolean(profileError)}
          />
          <FieldError errors={[profileError]} />
        </Field>
      )}
      {isPanorama && (
        <Controller
          name="destinationConfig.pushToDevices"
          control={control}
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <Field className="mb-4">
              <Field orientation="horizontal">
                <FieldContent>
                  <Label htmlFor="palo-alto-networks-push-to-devices">推送至设备</Label>
                  <FieldDescription>
                    当同步更改此模板时，将包含该模板的每个模板堆栈推送到其防火墙。
                  </FieldDescription>
                </FieldContent>
                <Toggle
                  id="palo-alto-networks-push-to-devices"
                  variant="project"
                  checked={value ?? true}
                  onCheckedChange={onChange}
                />
              </Field>
              <FieldError errors={[error]} />
            </Field>
          )}
        />
      )}
    </>
  );
};
