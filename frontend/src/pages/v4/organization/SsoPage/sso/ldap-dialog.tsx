import { useEffect, useId, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@infisical/cipher/ui/alert-dialog";
import { Button } from "@infisical/cipher/ui/button";
import { Checkbox } from "@infisical/cipher/ui/checkbox";
import { DocumentationLink } from "@infisical/cipher/ui/documentation-link";
import { Field } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { SecretInput } from "@infisical/cipher/ui/secret-input";
import {
  Sheet,
  SheetBody,
  SheetClose,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle
} from "@infisical/cipher/ui/sheet";
import { Textarea } from "@infisical/cipher/ui/textarea";
import { z } from "zod";

import { useOrgId } from "../../../access/permissions";
import { failed, saved, toast } from "../../../access/toast";
import { useV4Adapter } from "../../../data/adapters";
import type { LdapConfig } from "../../../data/sso/contract";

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

type TLDAPFormData = z.infer<typeof LDAPFormSchema>;

const toFormValues = (data: LdapConfig | null | undefined): TLDAPFormData => ({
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
  enableMtls: Boolean(data?.hasClientKeyCertificate) || Boolean(data?.clientCertificate),
  uniqueUserAttribute: data?.uniqueUserAttribute ?? ""
});

type TextFieldName =
  | "url"
  | "bindDN"
  | "searchBase"
  | "uniqueUserAttribute"
  | "searchFilter"
  | "groupSearchBase"
  | "groupSearchFilter";

export const LdapConfigDialog = ({
  open,
  onOpenChange,
  hideDelete
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  hideDelete?: boolean;
}) => {
  const orgId = useOrgId();
  const sso = useV4Adapter("sso");
  const { data } = sso.useLdapConfig(orgId);
  const create = sso.useCreateLdapConfig();
  const update = sso.useUpdateLdapConfig();
  const remove = sso.useDeleteLdapConfig();
  const test = sso.useTestLdapConnection();
  const formId = useId();
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const { control, handleSubmit, reset, watch } = useForm<TLDAPFormData>({
    resolver: zodResolver(LDAPFormSchema),
    defaultValues: toFormValues(data)
  });

  useEffect(() => {
    if (open) reset(toFormValues(data));
  }, [data, open]);

  const watchUrl = watch("url");
  const watchBindDN = watch("bindDN");
  const watchBindPass = watch("bindPass");
  const watchCaCert = watch("caCert");
  const watchClientCertificate = watch("clientCertificate");
  const watchClientKeyCertificate = watch("clientKeyCertificate");
  const watchHasStoredClientKey = watch("hasStoredClientKey");
  const watchEnableMtls = watch("enableMtls");

  const handleLdapSoftDelete = async () => {
    setDeleting(true);
    try {
      await remove.mutateAsync({ organizationId: orgId });
      saved("Successfully deleted LDAP configuration");
      setIsDeleteOpen(false);
    } catch (error) {
      failed("Failed to delete LDAP configuration", error);
    } finally {
      setDeleting(false);
    }
  };

  const onSubmit = async ({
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
    // Without mTLS both values are sent empty to clear them; with mTLS and no new key, the key is
    // omitted so the stored one is kept.
    const certForPayload = enableMtls ? clientCertificate : "";
    let keyForPayload: string | undefined;
    if (!enableMtls) {
      keyForPayload = "";
    } else if (hasStoredClientKey && !clientKeyCertificate?.trim()) {
      keyForPayload = undefined;
    } else {
      keyForPayload = clientKeyCertificate;
    }

    const fields = {
      organizationId: orgId,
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
    };

    try {
      if (!data) {
        await create.mutateAsync({ ...fields, isActive: false });
      } else {
        await update.mutateAsync(fields);
      }
      onOpenChange(false);
      saved(`Successfully ${!data ? "added" : "updated"} LDAP configuration`);
    } catch (error) {
      failed(`Failed to ${!data ? "add" : "update"} LDAP configuration`, error);
    }
  };

  const handleTestLDAPConnection = async () => {
    if (watchEnableMtls) {
      if (watchHasStoredClientKey && !watchClientKeyCertificate?.trim()) {
        toast({
          title:
            "粘贴客户端私钥以测试连接。已存储的密钥不会发送至浏览器。"
        });
        return;
      }
      if (!watchClientCertificate?.trim() || !watchClientKeyCertificate?.trim()) {
        failed("Client certificate and client private key are required when mTLS is enabled.");
        return;
      }
    }

    const connectionFailed =
      "Failed to connect to the LDAP server. Verify the URL, bind DN/password, and CA certificate.";
    try {
      const isConnected = await test.mutateAsync({
        url: watchUrl,
        bindDN: watchBindDN,
        bindPass: watchBindPass,
        caCert: watchCaCert ?? "",
        clientCertificate: watchEnableMtls ? (watchClientCertificate ?? "") : "",
        clientKeyCertificate: watchEnableMtls ? (watchClientKeyCertificate ?? "") : ""
      });
      if (isConnected) {
        saved("Successfully tested the LDAP connection: Bind operation was successful");
      } else {
        failed(connectionFailed);
      }
    } catch (error) {
      failed(connectionFailed, error);
    }
  };

  const isPending = create.isPending || update.isPending;
  const isExistingConfig = Boolean(data?.url);
  const canTest = Boolean(watchUrl && watchBindDN && watchBindPass);

  const textField = (name: TextFieldName, label: string, placeholder: string, optional = false) => (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState: { error } }) => (
        <Field wide label={label} optional={optional} error={error?.message}>
          <Input
            mono
            placeholder={placeholder}
            autoComplete="off"
            invalid={Boolean(error)}
            {...field}
            value={field.value ?? ""}
          />
        </Field>
      )}
    />
  );

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent size="lg" pending={isPending}>
          <form id={formId} noValidate onSubmit={handleSubmit(onSubmit)}>
            <SheetHeader>
              <SheetTitle
                badges={
                  <DocumentationLink
                    href="https://infisical.com/docs/integrations/user-authentication"
                    subject="LDAP"
                  />
                }
              >
                管理 LDAP 配置
              </SheetTitle>
            </SheetHeader>
            <SheetBody>
              <Stack gap={16}>
                {textField("url", "URL", "ldaps://ldap.myorg.com:636")}
                {textField("bindDN", "Bind DN", "cn=infisical,ou=Users,dc=example,dc=com")}
                <Controller
                  control={control}
                  name="bindPass"
                  render={({ field, fieldState: { error } }) => (
                    <Field wide label="绑定密码" error={error?.message}>
                      <SecretInput
                        placeholder="********"
                        invalid={Boolean(error)}
                        name={field.name}
                        ref={field.ref}
                        onBlur={field.onBlur}
                        value={field.value ?? ""}
                        onChange={field.onChange}
                      />
                    </Field>
                  )}
                />
                {textField("searchBase", "User search base / user DN", "ou=people,dc=acme,dc=com")}
                {textField("uniqueUserAttribute", "Unique user attribute", "uidNumber", true)}
                {textField("searchFilter", "User search filter", "(uid={{username}})", true)}
                {textField(
                  "groupSearchBase",
                  "Group search base / group DN",
                  "ou=groups,dc=acme,dc=com",
                  true
                )}
                {textField(
                  "groupSearchFilter",
                  "Group filter",
                  "(&(objectClass=posixGroup)(memberUid={{.Username}}))",
                  true
                )}
                <Controller
                  control={control}
                  name="caCert"
                  render={({ field, fieldState: { error } }) => (
                    <Field wide label="CA 证书" optional error={error?.message}>
                      <Textarea
                        mono
                        placeholder="-----BEGIN CERTIFICATE----- ..."
                        aria-invalid={Boolean(error) || undefined}
                        {...field}
                        value={field.value ?? ""}
                      />
                    </Field>
                  )}
                />
                <Controller
                  control={control}
                  name="enableMtls"
                  render={({ field }) => (
                    <Checkbox
                      label="双向 TLS (mTLS)"
                      description="在 TLS 握手期间提供客户端证书。"
                      checked={field.value}
                      onChange={field.onChange}
                    />
                  )}
                />
                {watchEnableMtls && (
                  <>
                    <Controller
                      control={control}
                      name="clientCertificate"
                      render={({ field, fieldState: { error } }) => (
                        <Field
                          wide
                          label="客户端证书"
                          error={error?.message}
                          description="用于双向 TLS (mTLS) 的 PEM 编码客户端证书。"
                        >
                          <Textarea
                            mono
                            placeholder="-----BEGIN CERTIFICATE----- ..."
                            aria-invalid={Boolean(error) || undefined}
                            {...field}
                            value={field.value ?? ""}
                          />
                        </Field>
                      )}
                    />
                    <Controller
                      control={control}
                      name="clientKeyCertificate"
                      render={({ field, fieldState: { error } }) => (
                        <Field
                          wide
                          label="客户端私钥"
                          error={error?.message}
                          description="与客户端证书匹配的 PEM 编码私钥。将在服务端加密存储，保存后永不返回至浏览器。"
                        >
                          <SecretInput
                            multiline
                            placeholder={
                              watchHasStoredClientKey
                                ? "密钥已配置。请粘贴新值以替换。"
                                : "-----BEGIN PRIVATE KEY----- ..."
                            }
                            invalid={Boolean(error)}
                            name={field.name}
                            ref={field.ref}
                            onBlur={field.onBlur}
                            value={field.value ?? ""}
                            onChange={field.onChange}
                          />
                        </Field>
                      )}
                    />
                  </>
                )}
                <Inline>
                  <Button
                    type="button"
                    variant="outline"
                    loading={test.isPending}
                    disabledReason={
                      canTest
                        ? undefined
                        : "Enter the URL, bind DN and bind pass to test the connection"
                    }
                    onClick={handleTestLDAPConnection}
                  >
                    测试连接
                  </Button>
                </Inline>
              </Stack>
            </SheetBody>
            <SheetFooter>
              <Inline justify="between">
                <Inline gap={8}>
                  <Button
                    type="submit"
                    loading={isPending}
                    disabledReason={
                      test.isPending ? "Wait for the connection test to finish" : undefined
                    }
                  >
                    {isExistingConfig ? "更新" : "配置 LDAP"}
                  </Button>
                  <SheetClose asChild>
                    <Button type="button" variant="outline">
                      取消
                    </Button>
                  </SheetClose>
                </Inline>
                {!hideDelete && (
                  <Button type="button" variant="destructive" onClick={() => setIsDeleteOpen(true)}>
                    删除
                  </Button>
                )}
              </Inline>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>

      <AlertDialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <AlertDialogContent tone="danger" pending={deleting}>
          <AlertDialogHeader>
            <AlertDialogTitle>删除 LDAP 配置？</AlertDialogTitle>
            <AlertDialogDescription>
              这将删除 LDAP 配置及其用户组映射，并关闭组织的强制 SSO。在重新配置之前，成员将无法通过 LDAP 登录。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <Button variant="destructive" loading={deleting} onClick={handleLdapSoftDelete}>
              删除
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
