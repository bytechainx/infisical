import { useMemo, useRef, useState } from "react";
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
import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { Field } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { Select } from "@infisical/cipher/ui/select";
import { SettingsCard, useAutosave } from "@infisical/cipher/ui/settings-card";
import { Skeleton } from "@infisical/cipher/ui/skeleton";
import { Switch } from "@infisical/cipher/ui/switch";
import { SmallText, Text } from "@infisical/cipher/ui/text";
import { Tooltip } from "@infisical/cipher/ui/tooltip";
import ms from "ms";

import { getObjectFromSeconds } from "@app/helpers/datetime";
import type { Organization } from "@app/hooks/api/organization/types";

import { failed, toast } from "../access/toast";
import { useV4Adapter } from "../data/adapters";
import type { BrandingAssetType } from "../data/secret-sharing/contract";
import { DEFAULT_PRIMARY, DEFAULT_SECONDARY, HEX_COLOR_EXAMPLE } from "./public/shared";

import styles from "./settings.module.css";

const NO_EDIT = "You need permission to edit organization settings.";
const MAX_LIFETIME_SECONDS = 30 * 24 * 60 * 60;
const MIN_LIFETIME_SECONDS = 5 * 60;
const MAX_FILE_SIZE = 1024 * 1024;
const ALLOWED_FILE_TYPES = ["image/png", "image/jpeg"];
const HEX_COLOR = /^#[0-9A-Fa-f]{6}$/;

type Props = { organization: Organization; canEdit: boolean };

const ExternalSharing = ({ organization, canEdit }: Props) => {
  const updateOrganization = useV4Adapter("org").useUpdateOrganization();
  const enabled = organization.allowSecretSharingOutsideOrganization ?? true;
  const toggle = (
    <Switch
      aria-label="允许共享给此组织外部人员"
      checked={enabled}
      disabled={!canEdit || updateOrganization.isPending}
      onCheckedChange={async (value) => {
        try {
          await updateOrganization.mutateAsync({
            orgId: organization.id,
            allowSecretSharingOutsideOrganization: value
          });
          toast({
            tone: "ok",
            title: value
              ? "已允许在此组织外部共享密钥"
              : "已禁止在此组织外部共享密钥"
          });
        } catch (error) {
          failed("Could not update external sharing", error);
        }
      }}
    />
  );
  return (
    <SettingsCard
      flush
      title="允许共享给此组织外部人员"
      description="关闭时，共享密钥仅可由本组织成员打开。"
      action={
        canEdit ? (
          toggle
        ) : (
          <Tooltip content={NO_EDIT}>
            <span>{toggle}</span>
          </Tooltip>
        )
      }
    />
  );
};

const limitsOf = (organization: Organization) => {
  const lifetime = getObjectFromSeconds(organization.maxSharedSecretLifetime, ["m", "h", "d"]);
  return {
    lifetimeValue: String(lifetime.value),
    lifetimeUnit: lifetime.unit as string,
    shouldLimitView: Boolean(organization.maxSharedSecretViewLimit),
    viewLimit: organization.maxSharedSecretViewLimit?.toString() || "1"
  };
};

const ShareLimits = ({ organization, canEdit }: Props) => {
  const updateOrganization = useV4Adapter("org").useUpdateOrganization();
  const [saved, setSaved] = useState(() => limitsOf(organization));
  const [draft, setDraft] = useState(saved);
  const lifetimeSeconds = ms(`${draft.lifetimeValue}${draft.lifetimeUnit}`) / 1000;
  let lifetimeError: string | undefined;
  if (!Number.isInteger(Number(draft.lifetimeValue)) || Number(draft.lifetimeValue) < 1)
    lifetimeError = "Value must be at least 1";
  else if (lifetimeSeconds > MAX_LIFETIME_SECONDS)
    lifetimeError = "Duration exceeds a maximum of 30 days";
  else if (lifetimeSeconds < MIN_LIFETIME_SECONDS)
    lifetimeError = "Duration must be at least 5 minutes";
  const views = Number(draft.viewLimit);
  const viewError =
    draft.shouldLimitView && (!Number.isInteger(views) || views < 1 || views > 1000)
      ? "Enter a whole number from 1 to 1000"
      : undefined;
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  return (
    <SettingsCard
      title="密钥共享限制"
      description="此组织中任意共享密钥可允许的最高上限。新链接不得超过这些限制。"
      dirty={dirty}
      locked={canEdit ? undefined : NO_EDIT}
      onDiscard={() => setDraft(saved)}
      onSave={async () => {
        if (lifetimeError || viewError)
          throw new Error("Fix the highlighted fields, then save again.");
        await updateOrganization.mutateAsync({
          orgId: organization.id,
          maxSharedSecretLifetime: lifetimeSeconds,
          maxSharedSecretViewLimit: draft.shouldLimitView ? views : null
        });
        setSaved(draft);
        toast({ tone: "ok", title: "已更新密钥共享限制" });
      }}
    >
      <Stack gap={16}>
        <Inline gap={12} align="start" wrap={false} className={styles.pair}>
          <Field label="最长生命周期" error={lifetimeError} className={styles.grow}>
            <Input
              type="number"
              min={1}
              step={1}
              value={draft.lifetimeValue}
              invalid={Boolean(lifetimeError)}
              onChange={(event) => setDraft({ ...draft, lifetimeValue: event.target.value })}
            />
          </Field>
          <Field label="时间单位" className={styles.grow}>
            <Select
              value={draft.lifetimeUnit}
              options={[
                { value: "m", label: "分钟" },
                { value: "h", label: "小时" },
                { value: "d", label: "天" }
              ]}
              onChange={(lifetimeUnit) => setDraft({ ...draft, lifetimeUnit })}
            />
          </Field>
        </Inline>
        <Inline gap={12} align="start" wrap={false} className={styles.pair}>
          <Field label="最大查看次数" className={styles.grow}>
            <Select
              value={String(draft.shouldLimitView)}
              options={[
                { value: "false", label: "无限" },
                { value: "true", label: "受限" }
              ]}
              onChange={(value) => setDraft({ ...draft, shouldLimitView: value === "true" })}
            />
          </Field>
          {draft.shouldLimitView ? (
            <Field label="查看限制" error={viewError} className={styles.grow}>
              <Input
                type="number"
                min={1}
                max={1000}
                value={draft.viewLimit}
                invalid={Boolean(viewError)}
                onChange={(event) => setDraft({ ...draft, viewLimit: event.target.value })}
              />
            </Field>
          ) : (
            <span className={styles.grow} />
          )}
        </Inline>
      </Stack>
    </SettingsCard>
  );
};

const AssetRow = ({
  assetType,
  title,
  description,
  hasAsset,
  canEdit
}: {
  assetType: BrandingAssetType;
  title: string;
  description: string;
  hasAsset: boolean;
  canEdit: boolean;
}) => {
  const sharing = useV4Adapter("secretSharing");
  const { data: preview, isPending } = sharing.useBrandingAsset(assetType, hasAsset);
  const upload = sharing.useUploadBrandingAsset();
  const remove = sharing.useDeleteBrandingAsset();
  const input = useRef<HTMLInputElement>(null);
  const [deleting, setDeleting] = useState(false);
  const busy = upload.isPending || remove.isPending;
  const noun = title.toLowerCase();
  return (
    <div className={styles.asset}>
      {hasAsset && (
        <div className={styles.assetPreview}>
          {isPending && <Skeleton className={styles.assetImage} />}
          {preview && <img src={preview} alt={`${title} 预览`} className={styles.assetImage} />}
        </div>
      )}
      <div className={styles.grow}>
        <Text>{title}</Text>
        <SmallText muted>{description}</SmallText>
      </div>
      <input
        ref={input}
        type="file"
        hidden
        accept={ALLOWED_FILE_TYPES.join(",")}
        onChange={async (event) => {
          const picker = event.currentTarget;
          const file = picker.files?.[0];
          picker.value = "";
          if (!file) return;
          if (file.size > MAX_FILE_SIZE) {
            toast({ tone: "bad", title: "文件过大。最大大小为 1MB" });
            return;
          }
          if (!ALLOWED_FILE_TYPES.includes(file.type)) {
            toast({ tone: "bad", title: "无效的文件类型。请上传 PNG 或 JPEG 图片。" });
            return;
          }
          try {
            await upload.mutateAsync({ assetType, file });
            toast({ tone: "ok", title: `已上传 ${noun}` });
          } catch (error) {
            failed(`Could not upload the ${noun}`, error);
          }
        }}
      />
      <Inline gap={8} wrap={false}>
        {hasAsset && (
          <Button
            variant="outline"
            size="sm"
            icon="trash"
            disabledReason={
              (!canEdit && NO_EDIT) ||
              (busy && "Wait for the current change to finish") ||
              undefined
            }
            onClick={() => setDeleting(true)}
          >
            删除
          </Button>
        )}
        <Button
          variant="outline"
          size="sm"
          icon="upload"
          disabledReason={
            (!canEdit && NO_EDIT) || (busy && "Wait for the current change to finish") || undefined
          }
          onClick={() => input.current?.click()}
        >
          {hasAsset ? "替换" : "上传"}
        </Button>
      </Inline>
      <AlertDialog open={deleting} onOpenChange={setDeleting}>
        <AlertDialogContent tone="danger">
          <AlertDialogHeader>
            <AlertDialogTitle>{`删除 ${noun}？`}</AlertDialogTitle>
            <AlertDialogDescription>
              {`共享密钥页面将不再显示您的 ${noun}。`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={async () => {
                setDeleting(false);
                try {
                  await remove.mutateAsync({ assetType });
                  toast({ tone: "ok", title: `已删除 ${noun}` });
                } catch (error) {
                  failed(`Could not delete the ${noun}`, error);
                }
              }}
            >
              删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

const ColorField = ({
  label,
  description,
  placeholder,
  value,
  error,
  disabled,
  onChange,
  onCommit
}: {
  label: string;
  description: string;
  placeholder: string;
  value: string;
  error?: string;
  disabled: boolean;
  onChange: (value: string) => void;
  onCommit: (value: string) => void;
}) => (
  <Field label={label} description={error ? undefined : description} error={error}>
    <Input
      mono
      value={value}
      placeholder={placeholder}
      invalid={Boolean(error)}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
      onBlur={(event) => onCommit(event.target.value)}
      trailing={
        <input
          ref={(node) => {
            if (!node) return undefined;
            const commit = () => onCommit(node.value);
            node.addEventListener("change", commit);
            return () => node.removeEventListener("change", commit);
          }}
          type="color"
          aria-label={`选择 ${label.toLowerCase()}`}
          className={styles.swatch}
          value={HEX_COLOR.test(value) ? value : placeholder}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
        />
      }
    />
  </Field>
);

const Branding = ({ organization, canEdit }: Props) => {
  const sharing = useV4Adapter("secretSharing");
  const updateOrganization = useV4Adapter("org").useUpdateOrganization();
  const { data: entitled, isPending } = sharing.useBrandingEntitlement(organization.id);
  const { data: config } = sharing.useBrandingConfig();
  const storedPrimary = organization.secretShareBrandConfig?.primaryColor || "";
  const storedSecondary = organization.secretShareBrandConfig?.secondaryColor || "";
  const stored = useMemo(
    () => ({ primaryColor: storedPrimary, secondaryColor: storedSecondary }),
    [storedPrimary, storedSecondary]
  );
  const { value, edit, save, status, pending } = useAutosave({
    value: stored,
    errorMessage: "无法更新品牌配色。请重试。",
    onSave: async ({ primaryColor, secondaryColor }) => {
      await updateOrganization.mutateAsync({
        orgId: organization.id,
        secretShareBrandConfig:
          primaryColor || secondaryColor
            ? {
                primaryColor: primaryColor || undefined,
                secondaryColor: secondaryColor || undefined
              }
            : null
      });
      toast({ tone: "ok", title: "已更新品牌配色" });
    }
  });
  if (isPending) return <SettingsCard title="自定义品牌" loading />;
  if (!entitled)
    return (
      <SettingsCard
        flush
        title={
          <Inline gap={8}>
            自定义品牌
            <Badge tone="info">企业版</Badge>
          </Inline>
        }
        description="在共享密钥页面上显示您自己的徽标、网站图标和配色。"
        action={
          <Button asChild variant="outline" size="sm">
            <a href="https://infisical.com/schedule-demo" target="_blank" rel="noreferrer">
              联系我们
            </a>
          </Button>
        }
      />
    );
  const colorError = (hex: string) =>
    hex && !HEX_COLOR.test(hex) ? `Use a hex color, such as ${HEX_COLOR_EXAMPLE}` : undefined;
  const errors = {
    primary: colorError(value.primaryColor),
    secondary: colorError(value.secondaryColor)
  };
  const commit = (next: typeof value) => {
    if (colorError(next.primaryColor) || colorError(next.secondaryColor)) return;
    if (next.primaryColor === stored.primaryColor && next.secondaryColor === stored.secondaryColor)
      return;
    save(next);
  };
  return (
    <>
      <SettingsCard title="品牌资产" flush>
        <div className={styles.assets}>
          <AssetRow
            assetType="brand-logo"
            title="徽标"
            description="显示在共享密钥页面上。支持 PNG 或 JPEG，最大 1MB。"
            hasAsset={config?.hasLogo ?? false}
            canEdit={canEdit}
          />
          <AssetRow
            assetType="brand-favicon"
            title="Favicon"
            description="显示在浏览器标签页中。支持 PNG 或 JPEG，最大 1MB。"
            hasAsset={config?.hasFavicon ?? false}
            canEdit={canEdit}
          />
        </div>
      </SettingsCard>
      <SettingsCard title="品牌颜色" locked={canEdit ? undefined : NO_EDIT} saveStatus={status}>
        <Inline gap={12} align="start" wrap={false} className={styles.pair}>
          <div className={styles.grow}>
            <ColorField
              label="主色调"
              description="页面背景。"
              placeholder={DEFAULT_PRIMARY}
              value={value.primaryColor}
              error={errors.primary}
              disabled={pending}
              onChange={(primaryColor) => edit({ ...value, primaryColor })}
              onCommit={(primaryColor) => commit({ ...value, primaryColor })}
            />
          </div>
          <div className={styles.grow}>
            <ColorField
              label="辅助色"
              description="面板与组件背景。"
              placeholder={DEFAULT_SECONDARY}
              value={value.secondaryColor}
              error={errors.secondary}
              disabled={pending}
              onChange={(secondaryColor) => edit({ ...value, secondaryColor })}
              onCommit={(secondaryColor) => commit({ ...value, secondaryColor })}
            />
          </div>
        </Inline>
      </SettingsCard>
    </>
  );
};

export const SecretSharingSettings = ({ organization, canEdit }: Props) => (
  <Stack gap={24}>
    <ExternalSharing organization={organization} canEdit={canEdit} />
    <ShareLimits key={organization.id} organization={organization} canEdit={canEdit} />
    <Branding key={`branding-${organization.id}`} organization={organization} canEdit={canEdit} />
  </Stack>
);
