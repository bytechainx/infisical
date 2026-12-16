import { CSSProperties, useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Trash2 } from "lucide-react";
import { z } from "zod";

import { createNotification } from "@app/components/notifications";
import { OrgPermissionCan } from "@app/components/permissions";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
  Button,
  DocumentationLinkBadge,
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldTitle,
  Input,
  Loader,
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  TextArea,
  Toggle
} from "@app/components/v3";
import { OrgPermissionActions, OrgPermissionSubjects, useOrganization } from "@app/context";
import { useToggle } from "@app/hooks";
import {
  useCreateLDAPConfig,
  useDeleteLDAPConfig,
  useGetLDAPConfig,
  useTestLDAPConnection,
  useUpdateLDAPConfig
} from "@app/hooks/api";
import { UsePopUpState } from "@app/hooks/usePopUp";

const LDAPFormSchema = z
  .object({
    url: z.string().trim().min(1, "URL 为必填项"),
    bindDN: z.string().trim().min(1, "必须填写 Bind DN"),
    bindPass: z.string().min(1, "必须填写绑定密码"),
    searchBase: z.string().trim().min(1, "用户搜索基准为必填项"),
    groupSearchBase: z.string().default(""),
    searchFilter: z.string().default(""),
    uniqueUserAttribute: z.string().default(""),
    groupSearchFilter: z.string().default(""),
    caCert: z.string().optional(),
    clientCertificate: z.string().optional(),
    clientKeyCertificate: z.string().optional(),
    hasStoredClientKey: z.boolean().default(false),
    enableMtls: z.boolean().default(false)
  })
  .refine(
    (data) => {
      if (!data.enableMtls) return true;
      const hasCert = Boolean(data.clientCertificate?.trim());
      const hasKey = Boolean(data.clientKeyCertificate?.trim()) || data.hasStoredClientKey;
      return hasCert && hasKey;
    },
    {
      message: "启用 mTLS 时，必须提供客户端证书和客户端私钥。",
      path: ["clientKeyCertificate"]
    }
  );

export type TLDAPFormData = z.infer<typeof LDAPFormSchema>;

type Props = {
  popUp: UsePopUpState<["addLDAP"]>;
  handlePopUpClose: (popUpName: keyof UsePopUpState<["addLDAP"]>) => void;
  handlePopUpToggle: (popUpName: keyof UsePopUpState<["addLDAP"]>, state?: boolean) => void;
  hideDelete?: boolean;
};

export const LDAPModal = ({ popUp, handlePopUpClose, handlePopUpToggle, hideDelete }: Props) => {
  const { currentOrg } = useOrganization();

  const { mutateAsync: createMutateAsync, isPending: createIsLoading } = useCreateLDAPConfig();
  const { mutateAsync: updateMutateAsync, isPending: updateIsLoading } = useUpdateLDAPConfig();
  const { mutateAsync: deleteMutateAsync, isPending: deleteIsLoading } = useDeleteLDAPConfig();
  const { mutateAsync: testLDAPConnection, isPending: testIsLoading } = useTestLDAPConnection();
  const { data } = useGetLDAPConfig(currentOrg?.id ?? "");

  const { control, handleSubmit, reset, watch } = useForm<TLDAPFormData>({
    resolver: zodResolver(LDAPFormSchema)
  });

  const [isDeletePopupOpen, setIsDeletePopupOpen] = useToggle();
  const [isBindPassFocused, setIsBindPassFocused] = useToggle();

  const handleLdapDelete = async () => {
    if (!currentOrg) {
      return;
    }
    await deleteMutateAsync({ organizationId: currentOrg.id });
    setIsDeletePopupOpen.off();
    reset();
    handlePopUpClose("addLDAP");

    createNotification({
      text: "LDAP 配置删除成功。",
      type: "success"
    });
  };

  const watchUrl = watch("url");
  const watchBindDN = watch("bindDN");
  const watchBindPass = watch("bindPass");
  const watchCaCert = watch("caCert");
  const watchClientCertificate = watch("clientCertificate");
  const watchClientKeyCertificate = watch("clientKeyCertificate");
  const watchHasStoredClientKey = watch("hasStoredClientKey");
  const watchEnableMtls = watch("enableMtls");

  useEffect(() => {
    if (data) {
      const hasMtls = Boolean(data?.hasClientKeyCertificate) || Boolean(data?.clientCertificate);
      reset({
        url: data?.url ?? "",
        bindDN: data?.bindDN ?? "",
        bindPass: data?.bindPass ?? "",
        searchBase: data?.searchBase ?? "",
        searchFilter: data?.searchFilter ?? "",
        groupSearchBase: data?.groupSearchBase ?? "",
        groupSearchFilter: data?.groupSearchFilter ?? "",
        caCert: data?.caCert ?? "",
        clientCertificate: data?.clientCertificate ?? "",
        clientKeyCertificate: "",
        hasStoredClientKey: Boolean(data?.hasClientKeyCertificate),
        enableMtls: hasMtls,
        uniqueUserAttribute: data?.uniqueUserAttribute ?? ""
      });
    }
  }, [data]);

  const onSSOModalSubmit = async ({
    url,
    bindDN,
    bindPass,
    uniqueUserAttribute,
    searchBase,
    searchFilter,
    groupSearchBase,
    groupSearchFilter,
    caCert,
    clientCertificate,
    clientKeyCertificate,
    hasStoredClientKey,
    enableMtls
  }: TLDAPFormData) => {
    if (!currentOrg) return;

    // When mTLS is disabled, send empty strings to clear both server-side values.
    // When enabled: send the cert as-is; omit the key when the user didn't paste a new one
    // and a key is already stored server-side (so the stored key is preserved).
    const certForPayload = enableMtls ? clientCertificate : "";
    let keyForPayload: string | undefined;
    if (!enableMtls) {
      keyForPayload = "";
    } else if (hasStoredClientKey && !clientKeyCertificate?.trim()) {
      keyForPayload = undefined;
    } else {
      keyForPayload = clientKeyCertificate;
    }

    if (!data) {
      await createMutateAsync({
        organizationId: currentOrg.id,
        isActive: false,
        url,
        bindDN,
        bindPass,
        searchBase,
        searchFilter,
        uniqueUserAttribute,
        groupSearchBase,
        groupSearchFilter,
        caCert,
        clientCertificate: certForPayload,
        clientKeyCertificate: keyForPayload
      });
    } else {
      await updateMutateAsync({
        organizationId: currentOrg.id,
        url,
        bindDN,
        bindPass,
        searchBase,
        searchFilter,
        uniqueUserAttribute,
        groupSearchBase,
        groupSearchFilter,
        caCert,
        clientCertificate: certForPayload,
        clientKeyCertificate: keyForPayload
      });
    }

    handlePopUpClose("addLDAP");

    createNotification({
      text: `已成功 ${!data ? "added" : "updated"} LDAP 配置`,
      type: "success"
    });
  };

  const handleTestLDAPConnection = async () => {
    if (watchEnableMtls) {
      if (watchHasStoredClientKey && !watchClientKeyCertificate?.trim()) {
        createNotification({
          text: "粘贴客户端私钥以测试连接。已存储的密钥不会发送至浏览器。",
          type: "warning"
        });
        return;
      }
      if (!watchClientCertificate?.trim() || !watchClientKeyCertificate?.trim()) {
        createNotification({
          text: "启用 mTLS 时，必须提供客户端证书和客户端私钥。",
          type: "error"
        });
        return;
      }
    }

    const isConnected = await testLDAPConnection({
      url: watchUrl,
      bindDN: watchBindDN,
      bindPass: watchBindPass,
      caCert: watchCaCert ?? "",
      clientCertificate: watchEnableMtls ? (watchClientCertificate ?? "") : "",
      clientKeyCertificate: watchEnableMtls ? (watchClientKeyCertificate ?? "") : ""
    });

    if (isConnected) {
      createNotification({
        text: "LDAP 连接测试成功：绑定操作已完成",
        type: "success"
      });
    } else {
      createNotification({
        text: "连接 LDAP 服务器失败。请验证 URL、绑定 DN/密码以及 CA 证书。",
        type: "error"
      });
    }
  };

  const isPending = createIsLoading || updateIsLoading || deleteIsLoading;
  const isExistingConfig = Boolean(data?.url);

  return (
    <>
      <Sheet
        open={popUp?.addLDAP?.isOpen}
        onOpenChange={(isOpen) => {
          handlePopUpToggle("addLDAP", isOpen);
          reset();
        }}
      >
        <SheetContent className="sm:max-w-xl" isPending={isPending}>
          <form onSubmit={handleSubmit(onSSOModalSubmit)} className="flex h-full min-h-0 flex-col">
            <SheetHeader>
              <SheetTitle className="flex items-center gap-x-2">
                管理 LDAP 配置
                <DocumentationLinkBadge href="https://infisical.com/docs/integrations/user-authentication" />
              </SheetTitle>
            </SheetHeader>
            <div className="flex thin-scrollbar flex-1 flex-col overflow-y-auto p-4">
              <FieldGroup className="mb-auto">
                <Controller
                  control={control}
                  name="url"
                  render={({ field, fieldState: { error } }) => (
                    <Field>
                      <FieldLabel htmlFor="ldap-url">URL</FieldLabel>
                      <Input
                        id="ldap-url"
                        placeholder="ldaps://ldap.myorg.com:636"
                        autoComplete="off"
                        isError={Boolean(error)}
                        {...field}
                      />
                      <FieldError>{error?.message}</FieldError>
                    </Field>
                  )}
                />
                <Controller
                  control={control}
                  name="bindDN"
                  render={({ field, fieldState: { error } }) => (
                    <Field>
                      <FieldLabel htmlFor="ldap-bind-dn">绑定 DN</FieldLabel>
                      <Input
                        id="ldap-bind-dn"
                        placeholder="cn=infisical,ou=Users,dc=example,dc=com"
                        autoComplete="off"
                        isError={Boolean(error)}
                        {...field}
                      />
                      <FieldError>{error?.message}</FieldError>
                    </Field>
                  )}
                />
                <Controller
                  control={control}
                  name="bindPass"
                  render={({ field, fieldState: { error } }) => (
                    <Field>
                      <FieldLabel htmlFor="ldap-bind-pass">绑定密码</FieldLabel>
                      <Input
                        id="ldap-bind-pass"
                        placeholder="********"
                        type={isBindPassFocused ? "text" : "password"}
                        autoComplete="off"
                        isError={Boolean(error)}
                        onFocus={() => setIsBindPassFocused.on()}
                        {...field}
                        onBlur={() => {
                          field.onBlur();
                          setIsBindPassFocused.off();
                        }}
                      />
                      <FieldError>{error?.message}</FieldError>
                    </Field>
                  )}
                />
                <Controller
                  control={control}
                  name="searchBase"
                  render={({ field, fieldState: { error } }) => (
                    <Field>
                      <FieldLabel htmlFor="ldap-search-base">用户搜索基准 / 用户 DN</FieldLabel>
                      <Input
                        id="ldap-search-base"
                        placeholder="ou=people,dc=acme,dc=com"
                        autoComplete="off"
                        isError={Boolean(error)}
                        {...field}
                      />
                      <FieldError>{error?.message}</FieldError>
                    </Field>
                  )}
                />
                <Controller
                  control={control}
                  name="uniqueUserAttribute"
                  render={({ field, fieldState: { error } }) => (
                    <Field>
                      <FieldLabel htmlFor="ldap-unique-user-attribute">
                        唯一用户属性（可选）
                      </FieldLabel>
                      <Input
                        id="ldap-unique-user-attribute"
                        placeholder="uidNumber"
                        autoComplete="off"
                        isError={Boolean(error)}
                        {...field}
                      />
                      <FieldError>{error?.message}</FieldError>
                    </Field>
                  )}
                />
                <Controller
                  control={control}
                  name="searchFilter"
                  render={({ field, fieldState: { error } }) => (
                    <Field>
                      <FieldLabel htmlFor="ldap-search-filter">
                        用户搜索筛选器（可选）
                      </FieldLabel>
                      <Input
                        id="ldap-search-filter"
                        placeholder="(uid={{username}})"
                        autoComplete="off"
                        isError={Boolean(error)}
                        {...field}
                      />
                      <FieldError>{error?.message}</FieldError>
                    </Field>
                  )}
                />
                <Controller
                  control={control}
                  name="groupSearchBase"
                  render={({ field, fieldState: { error } }) => (
                    <Field>
                      <FieldLabel htmlFor="ldap-group-search-base">
                        用户组搜索基准 / 用户组 DN（可选）
                      </FieldLabel>
                      <Input
                        id="ldap-group-search-base"
                        placeholder="ou=groups,dc=acme,dc=com"
                        autoComplete="off"
                        isError={Boolean(error)}
                        {...field}
                      />
                      <FieldError>{error?.message}</FieldError>
                    </Field>
                  )}
                />
                <Controller
                  control={control}
                  name="groupSearchFilter"
                  render={({ field, fieldState: { error } }) => (
                    <Field>
                      <FieldLabel htmlFor="ldap-group-search-filter">
                        用户组过滤器（可选）
                      </FieldLabel>
                      <Input
                        id="ldap-group-search-filter"
                        placeholder="(&(objectClass=posixGroup)(memberUid={{.Username}}))"
                        autoComplete="off"
                        isError={Boolean(error)}
                        {...field}
                      />
                      <FieldError>{error?.message}</FieldError>
                    </Field>
                  )}
                />
                <Controller
                  control={control}
                  name="caCert"
                  render={({ field, fieldState: { error } }) => (
                    <Field>
                      <FieldLabel htmlFor="ldap-ca-cert">CA 证书（可选）</FieldLabel>
                      <TextArea
                        id="ldap-ca-cert"
                        placeholder="-----BEGIN CERTIFICATE----- ..."
                        isError={Boolean(error)}
                        {...field}
                      />
                      <FieldError>{error?.message}</FieldError>
                    </Field>
                  )}
                />
                <Controller
                  control={control}
                  name="enableMtls"
                  render={({ field }) => (
                    <Field orientation="horizontal">
                      <FieldContent>
                        <FieldTitle>双向 TLS (mTLS)</FieldTitle>
                        <FieldDescription>
                          启用后可在 TLS 握手期间提供客户端证书。
                        </FieldDescription>
                      </FieldContent>
                      <Toggle
                        id="ldap-enable-mtls"
                        variant="org"
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </Field>
                  )}
                />
                {watchEnableMtls && (
                  <>
                    <Controller
                      control={control}
                      name="clientCertificate"
                      render={({ field, fieldState: { error } }) => (
                        <Field>
                          <FieldLabel htmlFor="ldap-client-cert">客户端证书</FieldLabel>
                          <TextArea
                            id="ldap-client-cert"
                            placeholder="-----BEGIN CERTIFICATE----- ..."
                            isError={Boolean(error)}
                            {...field}
                          />
                          <FieldError>{error?.message}</FieldError>
                          <p className="mt-1 text-xs text-muted">
                            用于双向 TLS (mTLS) 的 PEM 编码客户端证书。
                          </p>
                        </Field>
                      )}
                    />
                    <Controller
                      control={control}
                      name="clientKeyCertificate"
                      render={({ field, fieldState: { error } }) => (
                        <Field>
                          <FieldLabel htmlFor="ldap-client-key">客户端私钥</FieldLabel>
                          <TextArea
                            id="ldap-client-key"
                            placeholder={
                              watchHasStoredClientKey
                                ? "密钥已配置。请粘贴新值以替换。"
                                : "-----BEGIN PRIVATE KEY----- ..."
                            }
                            isError={Boolean(error)}
                            style={{ WebkitTextSecurity: "disc" } as CSSProperties}
                            {...field}
                          />
                          <FieldError>{error?.message}</FieldError>
                          <p className="mt-1 text-xs text-muted">
                            与客户端证书匹配的 PEM 编码私钥。将在服务端加密存储，保存后永不返回至浏览器。
                          </p>
                        </Field>
                      )}
                    />
                  </>
                )}
              </FieldGroup>
              <Button
                type="button"
                variant="outline"
                isFullWidth
                size="lg"
                className="my-4"
                onClick={handleTestLDAPConnection}
                isDisabled={!watchUrl || !watchBindDN || !watchBindPass || testIsLoading}
              >
                {testIsLoading ? (
                  <Loader variant="brand" size="xs" className="mr-2 h-6 w-6" />
                ) : (
                  "测试连接"
                )}
              </Button>
            </div>
            <SheetFooter className="justify-between border-t">
              <div className="flex gap-2">
                <Button
                  type="submit"
                  variant="org"
                  isPending={isPending}
                  isDisabled={isPending || testIsLoading}
                >
                  {isExistingConfig ? "更新" : "配置 LDAP"}
                </Button>
                <Button type="button" variant="ghost" onClick={() => handlePopUpClose("addLDAP")}>
                  取消
                </Button>
              </div>
              {!hideDelete && (
                <OrgPermissionCan I={OrgPermissionActions.Delete} a={OrgPermissionSubjects.Ldap}>
                  {(isAllowed) => (
                    <Button
                      type="button"
                      variant="danger"
                      isDisabled={!isAllowed}
                      onClick={() => setIsDeletePopupOpen.on()}
                    >
                      删除
                    </Button>
                  )}
                </OrgPermissionCan>
              )}
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>

      <AlertDialog
        open={isDeletePopupOpen}
        onOpenChange={() => setIsDeletePopupOpen.toggle()}
        isPending={deleteIsLoading}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia>
              <Trash2 />
            </AlertDialogMedia>
            <AlertDialogTitle>删除 LDAP 配置？</AlertDialogTitle>
            <AlertDialogDescription>
              这将删除 LDAP 配置及其用户组映射，并关闭组织的强制 SSO。在重新配置之前，成员将无法通过 LDAP 登录。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="danger"
              isPending={deleteIsLoading}
              onClick={(event) => {
                event.preventDefault();
                handleLdapDelete().catch(() => undefined);
              }}
            >
              删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
