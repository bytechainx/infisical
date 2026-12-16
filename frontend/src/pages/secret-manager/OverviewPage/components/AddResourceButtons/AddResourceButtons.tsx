import { cloneElement, type ComponentProps, type ReactElement, type ReactNode } from "react";
import {
  ChevronDown,
  ChevronsLeftRightEllipsisIcon,
  ClipboardPasteIcon,
  FingerprintIcon,
  FolderIcon,
  HexagonIcon,
  ImportIcon,
  KeyIcon,
  ListPlusIcon,
  PlusIcon,
  RefreshCwIcon,
  UploadIcon
} from "lucide-react";

import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
  IconButton,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import type {
  SecretsAddResourceAction,
  SecretsAddResourceMenuLevel,
  SecretsAddResourceMenuSource
} from "@app/lib/analytics";

type MenuItemTooltipProps = {
  children: ReactElement<ComponentProps<typeof DropdownMenuItem>>;
  content: ReactNode;
  isDisabled: boolean;
};

function MenuItemTooltip({ children, content, isDisabled }: MenuItemTooltipProps) {
  const trigger = isDisabled
    ? cloneElement(children, {
        isDisabled: true,
        isDisabledFocusable: true
      })
    : children;

  return (
    <Tooltip open={isDisabled ? undefined : false}>
      <TooltipTrigger asChild>{trigger}</TooltipTrigger>
      <TooltipContent side="left">{content}</TooltipContent>
    </Tooltip>
  );
}

export type AddResourceButtonsProps = {
  onMenuOpen: (
    source: SecretsAddResourceMenuSource,
    menuLevel: SecretsAddResourceMenuLevel
  ) => void;
  onActionSelect: (action: SecretsAddResourceAction, source: SecretsAddResourceMenuSource) => void;
  onAddSecret: () => void;
  onAddFolder: () => void;
  onAddDyanamicSecret: () => void;
  onAddSecretRotation: () => void;
  onAddHoneyToken: () => void;
  onAddProxiedService: () => void;
  onAddSecretImport: () => void;
  onAddSecretSync: () => void;
  onImportSecrets: () => void;
  onCopySecrets: () => void;
  canCopySecrets: boolean;
  isCopySecretsDisabled: boolean;
  copySecretsDisabledReason?: string;
  onImportFromVault: () => void;
  onImportFromDoppler: () => void;
  isDyanmicSecretAvailable: boolean;
  isSecretRotationAvailable: boolean;
  isHoneyTokenAvailable: boolean;
  isSecretImportAvailable: boolean;
  isSingleEnvSelected: boolean;
  hasVaultConnection: boolean;
  hasDopplerConnection: boolean;
  isDisabled?: boolean;
  variant?: "toolbar" | "object-type";
  canCreateSecrets: boolean;
  canCreateFolders: boolean;
  canCreateHoneyTokens: boolean;
  canCreateSecretSyncs: boolean;
};

export function AddResourceButtons({
  onMenuOpen,
  onActionSelect,
  onAddSecret,
  onAddFolder,
  onAddDyanamicSecret,
  onAddSecretRotation,
  onAddHoneyToken,
  onAddProxiedService,
  onAddSecretImport,
  onAddSecretSync,
  onImportSecrets,
  onCopySecrets,
  canCopySecrets,
  isCopySecretsDisabled,
  copySecretsDisabledReason,
  onImportFromVault,
  onImportFromDoppler,
  isDyanmicSecretAvailable,
  isSecretRotationAvailable,
  isHoneyTokenAvailable,
  isSecretImportAvailable,
  isSingleEnvSelected,
  hasVaultConnection,
  hasDopplerConnection,
  isDisabled,
  variant = "toolbar",
  canCreateSecrets,
  canCreateFolders,
  canCreateHoneyTokens,
  canCreateSecretSyncs
}: AddResourceButtonsProps) {
  const selectAction = (action: SecretsAddResourceAction, callback: () => void) => () => {
    onActionSelect(action, variant);
    callback();
  };

  return (
    <DropdownMenu onOpenChange={(isOpen) => isOpen && onMenuOpen(variant, "root")}>
      <DropdownMenuTrigger asChild>
        {variant === "object-type" ? (
          <IconButton
            aria-label={isDisabled ? "密钥草稿进行中" : "添加其他资源类型"}
            className="mx-auto border-0 [&>svg]:!size-4"
            isDisabled={isDisabled}
            size="2xs"
            variant="ghost-muted"
          >
            {isDisabled ? <KeyIcon className="text-secret" /> : <PlusIcon />}
          </IconButton>
        ) : (
          <Button variant="project">
            <ChevronDown />
            新增
          </Button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align={variant === "object-type" ? "start" : "end"}>
        <DropdownMenuLabel>基础</DropdownMenuLabel>
        {variant === "toolbar" && (
          <MenuItemTooltip isDisabled={!canCreateSecrets} content="访问受限">
            <DropdownMenuItem
              onClick={selectAction("secret", onAddSecret)}
              isDisabled={!canCreateSecrets}
            >
              <KeyIcon className="text-secret" />
              新密钥
            </DropdownMenuItem>
          </MenuItemTooltip>
        )}
        <MenuItemTooltip isDisabled={!canCreateFolders} content="访问受限">
          <DropdownMenuItem
            onClick={selectAction("folder", onAddFolder)}
            isDisabled={!canCreateFolders}
          >
            <FolderIcon className="text-folder" />
            新建文件夹
          </DropdownMenuItem>
        </MenuItemTooltip>
        <MenuItemTooltip isDisabled={!canCreateSecrets} content="访问受限">
          <DropdownMenuItem
            onClick={selectAction("upload-secrets", onImportSecrets)}
            isDisabled={!canCreateSecrets}
          >
            <UploadIcon className="text-accent" />
            上传密钥
          </DropdownMenuItem>
        </MenuItemTooltip>
        <MenuItemTooltip
          isDisabled={!isSecretImportAvailable || !isSingleEnvSelected}
          content={
            !isSecretImportAvailable
              ? "访问受限"
              : "选择单个环境以导入密钥"
          }
        >
          <DropdownMenuItem
            onClick={selectAction("secret-import", onAddSecretImport)}
            isDisabled={!isSecretImportAvailable || !isSingleEnvSelected}
          >
            <ImportIcon className="text-import" />
            导入密钥
          </DropdownMenuItem>
        </MenuItemTooltip>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>高级</DropdownMenuLabel>
        <MenuItemTooltip isDisabled={!isDyanmicSecretAvailable} content="访问受限">
          <DropdownMenuItem
            onClick={selectAction("dynamic-secret", onAddDyanamicSecret)}
            isDisabled={!isDyanmicSecretAvailable}
          >
            <FingerprintIcon className="text-dynamic-secret" />
            添加动态密钥
          </DropdownMenuItem>
        </MenuItemTooltip>
        <MenuItemTooltip isDisabled={!isSecretRotationAvailable} content="访问受限">
          <DropdownMenuItem
            onClick={selectAction("secret-rotation", onAddSecretRotation)}
            isDisabled={!isSecretRotationAvailable}
          >
            <RefreshCwIcon className="text-secret-rotation" />
            添加密钥轮换
          </DropdownMenuItem>
        </MenuItemTooltip>
        <DropdownMenuItem onClick={selectAction("proxied-service", onAddProxiedService)}>
          <ChevronsLeftRightEllipsisIcon className="text-proxied-service" />
          添加代理服务
        </DropdownMenuItem>
        <MenuItemTooltip
          isDisabled={!isHoneyTokenAvailable || !canCreateHoneyTokens}
          content="访问受限"
        >
          <DropdownMenuItem
            onClick={selectAction("honey-token", onAddHoneyToken)}
            isDisabled={!isHoneyTokenAvailable || !canCreateHoneyTokens}
          >
            <HexagonIcon className="text-warning" />
            添加蜜罐令牌
          </DropdownMenuItem>
        </MenuItemTooltip>
        <DropdownMenuSub onOpenChange={(isOpen) => isOpen && onMenuOpen(variant, "more")}>
          <DropdownMenuSubTrigger>
            <ListPlusIcon />
            更多
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            <MenuItemTooltip
              isDisabled={isCopySecretsDisabled || !canCopySecrets}
              content={
                !canCopySecrets
                  ? "访问受限"
                  : (copySecretsDisabledReason ?? "复制密钥功能不可用")
              }
            >
              <DropdownMenuItem
                onSelect={selectAction("copy-secrets", onCopySecrets)}
                isDisabled={isCopySecretsDisabled || !canCopySecrets}
              >
                <ClipboardPasteIcon className="text-accent" />
                复制密钥
              </DropdownMenuItem>
            </MenuItemTooltip>
            <MenuItemTooltip
              isDisabled={!canCreateSecretSyncs || !isSingleEnvSelected}
              content={
                !canCreateSecretSyncs
                  ? "访问受限"
                  : "选择单个环境以添加密钥同步"
              }
            >
              <DropdownMenuItem
                onSelect={selectAction("secret-sync", onAddSecretSync)}
                isDisabled={!canCreateSecretSyncs || !isSingleEnvSelected}
              >
                <RefreshCwIcon className="text-accent" />
                新建密钥同步
              </DropdownMenuItem>
            </MenuItemTooltip>
            {(hasVaultConnection || hasDopplerConnection) && <DropdownMenuSeparator />}
            {hasVaultConnection && (
              <MenuItemTooltip
                isDisabled={!canCreateSecrets || !isSingleEnvSelected}
                content={
                  isSingleEnvSelected
                    ? "访问受限"
                    : "选择单个环境以从 Vault 导入"
                }
              >
                <DropdownMenuItem
                  onSelect={selectAction("import-from-vault", onImportFromVault)}
                  isDisabled={!canCreateSecrets || !isSingleEnvSelected}
                >
                  <div className="flex w-4.5 justify-center rounded-full bg-foreground/75">
                    <img
                      src="/images/integrations/Vault.png"
                      alt="HashiCorp Vault"
                      className="mt-0.5 h-4 w-4"
                    />
                  </div>
                  从 HashiCorp Vault 添加
                </DropdownMenuItem>
              </MenuItemTooltip>
            )}
            {hasDopplerConnection && (
              <MenuItemTooltip
                isDisabled={!canCreateSecrets || !isSingleEnvSelected}
                content={
                  isSingleEnvSelected
                    ? "访问受限"
                    : "选择单个环境以从 Doppler 导入"
                }
              >
                <DropdownMenuItem
                  onSelect={selectAction("import-from-doppler", onImportFromDoppler)}
                  isDisabled={!canCreateSecrets || !isSingleEnvSelected}
                >
                  <div className="flex w-4.5 justify-center rounded-full bg-foreground/75">
                    <img
                      src="/images/integrations/Doppler.png"
                      alt="Doppler"
                      className="mt-0.5 h-4 w-4"
                    />
                  </div>
                  从 Doppler 添加
                </DropdownMenuItem>
              </MenuItemTooltip>
            )}
          </DropdownMenuSubContent>
        </DropdownMenuSub>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
