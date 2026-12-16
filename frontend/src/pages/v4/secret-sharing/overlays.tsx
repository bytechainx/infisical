import { useId, useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@infisical/cipher/ui/alert-dialog";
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
import { Inline } from "@infisical/cipher/ui/layout";
import { Select } from "@infisical/cipher/ui/select";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle
} from "@infisical/cipher/ui/sheet";

import type { Organization } from "@app/hooks/api/organization/types";
import { SecretSharingAccessType } from "@app/hooks/api/secretSharing/types";

import { toast } from "../access/toast";
import { useV4Adapter } from "../data/adapters";
import { LinkResult, secretRequestLink, writeLink } from "./links";
import { EXPIRES_IN_OPTIONS, formatExpiry, useShareSecretForm } from "./share-secret-form";

import styles from "./secret-sharing.module.css";

export const ShareSecretSheet = ({
  open,
  onOpenChange,
  organization,
  subOrganization
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organization?: Organization;
  subOrganization?: string;
}) => {
  const formId = useId();
  const create = useV4Adapter("secretSharing").useCreateSharedSecret();
  const [discarding, setDiscarding] = useState(false);
  const form = useShareSecretForm({
    isPublic: false,
    create,
    formId,
    subOrganization,
    allowSecretSharingOutsideOrganization:
      organization?.allowSecretSharingOutsideOrganization ?? true,
    maxSharedSecretLifetime: organization?.maxSharedSecretLifetime,
    maxSharedSecretViewLimit: organization?.maxSharedSecretViewLimit
  });
  const close = () => {
    form.reset();
    onOpenChange(false);
  };
  const requestClose = () => (form.dirty ? setDiscarding(true) : close());
  return (
    <>
      <Sheet open={open} onOpenChange={(next) => !next && requestClose()}>
        <SheetContent size="md" pending={form.pending}>
          <SheetHeader>
            <SheetTitle>共享密钥</SheetTitle>
          </SheetHeader>
          <SheetBody>{form.body}</SheetBody>
          <SheetFooter>
            <Inline gap={8} justify="end">
              {!form.hasResult && (
                <Button type="button" variant="ghost" onClick={requestClose}>
                  取消
                </Button>
              )}
              {form.submitButton}
            </Inline>
          </SheetFooter>
        </SheetContent>
      </Sheet>
      <AlertDialog open={discarding} onOpenChange={setDiscarding}>
        <AlertDialogContent tone="danger">
          <AlertDialogHeader>
            <AlertDialogTitle>放弃密钥？</AlertDialogTitle>
            <AlertDialogDescription>
              您输入的密钥和选项将会丢失。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>继续编辑</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                setDiscarding(false);
                close();
              }}
            >
              放弃
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

const REQUEST_BLANK = {
  name: "",
  expiresIn: "7d",
  accessType: SecretSharingAccessType.Organization
};

export const RequestSecretDialog = ({
  open,
  onOpenChange,
  subOrganization
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  subOrganization?: string;
}) => {
  const formId = useId();
  const create = useV4Adapter("secretSharing").useCreateSecretRequest();
  const [form, setForm] = useState(REQUEST_BLANK);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{ url: string; expiresAt: string }>();
  const close = (next: boolean) => {
    onOpenChange(next);
    if (!next) {
      setForm(REQUEST_BLANK);
      setResult(undefined);
    }
  };
  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent pending={pending}>
        <DialogHeader>
          <DialogTitle>请求密钥</DialogTitle>
          {!result && (
            <DialogDescription>
              创建一个链接，让他人无需通过聊天或电子邮件暴露即可向您发送密钥。
            </DialogDescription>
          )}
        </DialogHeader>
        {result ? (
          <LinkResult
            title="已创建请求链接"
            description="将此链接发送给持有密钥的人员。其提交的值经过加密，仅对您的组织可见。"
            url={result.url}
            meta={[{ icon: "calendar", label: `在 ${result.expiresAt} 前可接收密钥` }]}
          />
        ) : (
          <form
            id={formId}
            noValidate
            className={styles.form}
            onSubmit={async (event) => {
              event.preventDefault();
              setPending(true);
              try {
                const { id } = await create.mutateAsync({
                  name: form.name || undefined,
                  accessType: form.accessType,
                  expiresIn: form.expiresIn
                });
                const url = secretRequestLink(id, subOrganization);
                setResult({ url, expiresAt: formatExpiry(form.expiresIn) });
                setForm(REQUEST_BLANK);
                await writeLink(url, {
                  copied: "Secret request link copied to clipboard",
                  blocked:
                    "Request link created. Copy it below, your browser blocked clipboard access."
                });
              } catch (error) {
                toast({
                  tone: "bad",
                  title: "无法创建请求链接",
                  description: error instanceof Error ? error.message : undefined
                });
              } finally {
                setPending(false);
              }
            }}
          >
            <Field
              label="名称"
              optional
              description="仅对您的组织可见，对发送方不可见。"
            >
              <Input
                value={form.name}
                placeholder="API 密钥"
                autoComplete="off"
                onChange={(event) => setForm({ ...form, name: event.target.value })}
              />
            </Field>
            <Field
              label="有效期"
              description={`此链接将于 ${formatExpiry(form.expiresIn)} 停止接收密钥。在此之前提交的密钥仍可供您查看。`}
            >
              <Select
                value={form.expiresIn}
                options={EXPIRES_IN_OPTIONS}
                onChange={(expiresIn) => setForm({ ...form, expiresIn })}
              />
            </Field>
            <Field
              label="谁可以响应"
              description="限制仅限您的组织访问时，发送者必须登录 Infisical。"
            >
              <Select
                value={form.accessType}
                options={[
                  { value: SecretSharingAccessType.Anyone, label: "任何人" },
                  {
                    value: SecretSharingAccessType.Organization,
                    label: "您组织内的人员"
                  }
                ]}
                onChange={(accessType) =>
                  setForm({ ...form, accessType: accessType as SecretSharingAccessType })
                }
              />
            </Field>
          </form>
        )}
        <DialogFooter>
          {result ? (
            <Button onClick={() => setResult(undefined)}>请求另一个密钥</Button>
          ) : (
            <>
              <Button variant="outline" onClick={() => close(false)}>
                取消
              </Button>
              <Button type="submit" form={formId} loading={pending}>
                创建请求链接
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
