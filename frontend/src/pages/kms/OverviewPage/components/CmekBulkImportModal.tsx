import { useRef, useState } from "react";
import slugify from "@sindresorhus/slugify";
import { AlertTriangleIcon, CircleXIcon, InfoIcon, LockIcon, UploadIcon } from "lucide-react";

import { createNotification } from "@app/components/notifications";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { kmsKeyUsageOptions } from "@app/helpers/kms";
import {
  AsymmetricKeyAlgorithm,
  HmacAlgorithm,
  KmsKeyUsage,
  SymmetricKeyAlgorithm,
  useBulkImportCmekKeys
} from "@app/hooks/api/cmeks";

type ParsedKey = {
  name: string;
  keyType: KmsKeyUsage;
  algorithm: string;
  keyMaterial?: string;
  privateKey?: string;
  publicKey?: string;
  isExportable?: boolean;
  hasDeleteProtection?: boolean;
};

const MIN_HMAC_KEY_BYTE_LENGTH = 16;
const MAX_HMAC_KEY_BYTE_LENGTH = 1024;

type ValidationError = {
  index: number;
  message: string;
};

const KEY_NAME_MAX_LENGTH = 32;

const SYMMETRIC_KEY_BYTE_LENGTHS: Record<SymmetricKeyAlgorithm, number> = {
  [SymmetricKeyAlgorithm.AES_GCM_128]: 16,
  [SymmetricKeyAlgorithm.AES_GCM_256]: 32
};

const BASE64_REGEX =
  /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=|[A-Za-z0-9+/]{4})$/;

const isBase64 = (value: string) =>
  value.length > 0 && value.length % 4 === 0 && BASE64_REGEX.test(value);

const getBase64PaddingLength = (value: string) => {
  if (value.endsWith("==")) return 2;
  if (value.endsWith("=")) return 1;
  return 0;
};

const getBase64ByteLength = (value: string) => {
  if (!isBase64(value)) return null;
  return (value.length * 3) / 4 - getBase64PaddingLength(value);
};

const validateEntry = (entry: unknown, index: number): ValidationError | null => {
  if (typeof entry !== "object" || entry === null) {
    return { index, message: "must be an object" };
  }
  const e = entry as Record<string, unknown>;

  if (!e.name || typeof e.name !== "string") {
    return { index, message: '"name" is required' };
  }
  if (e.name.length > KEY_NAME_MAX_LENGTH) {
    return {
      index,
      message: `"name" must be at most ${KEY_NAME_MAX_LENGTH} characters`
    };
  }
  if (slugify(e.name, { lowercase: true }) !== e.name) {
    return {
      index,
      message: '"name" can only contain lowercase letters, numbers, and hyphens'
    };
  }
  if (
    e.keyType !== KmsKeyUsage.ENCRYPT_DECRYPT &&
    e.keyType !== KmsKeyUsage.SIGN_VERIFY &&
    e.keyType !== KmsKeyUsage.GENERATE_VERIFY_MAC
  ) {
    return {
      index,
      message: '"keyType" must be "encrypt-decrypt", "sign-verify" or "generate-verify-mac"'
    };
  }
  if (!e.algorithm || typeof e.algorithm !== "string") {
    return { index, message: '"algorithm" is required' };
  }
  if (e.isExportable !== undefined && typeof e.isExportable !== "boolean") {
    return { index, message: '"isExportable" must be a boolean' };
  }
  if (e.hasDeleteProtection !== undefined && typeof e.hasDeleteProtection !== "boolean") {
    return { index, message: '"hasDeleteProtection" must be a boolean' };
  }
  if (e.keyType === KmsKeyUsage.ENCRYPT_DECRYPT) {
    const validSymmetric = Object.values(SymmetricKeyAlgorithm) as string[];
    if (!validSymmetric.includes(e.algorithm)) {
      return {
        index,
        message: `"algorithm" must be one of ${validSymmetric.join(", ")} for encrypt-decrypt keys`
      };
    }
    if (!e.keyMaterial || typeof e.keyMaterial !== "string") {
      return {
        index,
        message: '"keyMaterial" is required for encrypt-decrypt keys'
      };
    }
    if (!isBase64(e.keyMaterial)) {
      return { index, message: '"keyMaterial" must be base64 encoded' };
    }
    const expectedLength = SYMMETRIC_KEY_BYTE_LENGTHS[e.algorithm as SymmetricKeyAlgorithm];
    const actualLength = getBase64ByteLength(e.keyMaterial);
    if (actualLength !== expectedLength) {
      return {
        index,
        message: `"keyMaterial" must decode to ${expectedLength} bytes for ${e.algorithm} (got ${actualLength ?? "invalid"})`
      };
    }
  }
  if (e.keyType === KmsKeyUsage.SIGN_VERIFY) {
    const validAsymmetric = Object.values(AsymmetricKeyAlgorithm) as string[];
    if (!validAsymmetric.includes(e.algorithm)) {
      return {
        index,
        message: `"algorithm" must be one of ${validAsymmetric.join(", ")} for sign-verify keys`
      };
    }
    if (!e.privateKey || typeof e.privateKey !== "string") {
      return {
        index,
        message: '"privateKey" is required for sign-verify keys'
      };
    }
    if (!isBase64(e.privateKey)) {
      return { index, message: '"privateKey" must be base64 encoded' };
    }
  }
  if (e.keyType === KmsKeyUsage.GENERATE_VERIFY_MAC) {
    const validHmac = Object.values(HmacAlgorithm) as string[];
    if (!validHmac.includes(e.algorithm)) {
      return {
        index,
        message: `"algorithm" must be one of ${validHmac.join(", ")} for generate-verify-mac keys`
      };
    }
    if (!e.keyMaterial || typeof e.keyMaterial !== "string") {
      return {
        index,
        message: '"keyMaterial" is required for generate-verify-mac keys'
      };
    }
    if (!isBase64(e.keyMaterial)) {
      return { index, message: '"keyMaterial" must be base64 encoded' };
    }
    const actualLength = getBase64ByteLength(e.keyMaterial);
    if (
      actualLength === null ||
      actualLength < MIN_HMAC_KEY_BYTE_LENGTH ||
      actualLength > MAX_HMAC_KEY_BYTE_LENGTH
    ) {
      return {
        index,
        message: `"keyMaterial" must decode to between ${MIN_HMAC_KEY_BYTE_LENGTH} and ${MAX_HMAC_KEY_BYTE_LENGTH} bytes (got ${actualLength ?? "invalid"})`
      };
    }
  }
  return null;
};

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  projectId: string;
};

type ImportResult = {
  succeeded: { id: string; name: string }[];
  failed: { name: string; message: string }[];
};

export const CmekBulkImportModal = ({ isOpen, onOpenChange, projectId }: Props) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [parsedKeys, setParsedKeys] = useState<ParsedKey[] | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [validationErrors, setValidationErrors] = useState<ValidationError[]>([]);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const bulkImport = useBulkImportCmekKeys();

  const reset = () => {
    setParsedKeys(null);
    setParseError(null);
    setValidationErrors([]);
    setImportResult(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleOpenChange = (open: boolean) => {
    if (!open) reset();
    onOpenChange(open);
  };

  const handleFile = (file: File) => {
    setParseError(null);
    setValidationErrors([]);
    const reader = new FileReader();
    const handleReadFailure = () => {
      setParsedKeys(null);
      setValidationErrors([]);
      setParseError("Failed to read file. Please try again.");
    };
    reader.onerror = handleReadFailure;
    reader.onabort = handleReadFailure;
    reader.onload = (e) => {
      try {
        const raw = JSON.parse(e.target?.result as string) as unknown;
        if (!Array.isArray(raw)) {
          setParseError("File must contain a JSON array.");
          return;
        }
        if (raw.length === 0) {
          setParseError("File contains no keys.");
          return;
        }
        if (raw.length > 100) {
          setParseError(
            `File contains ${raw.length} keys. A maximum of 100 keys can be imported at once.`
          );
          return;
        }
        const errors = raw
          .map((entry, i) => validateEntry(entry, i))
          .filter((err): err is ValidationError => err !== null);
        setValidationErrors(errors);
        setParsedKeys(raw as ParsedKey[]);
      } catch {
        setParseError("Could not parse file. Make sure it is valid JSON.");
      }
    };
    reader.readAsText(file);
  };

  const handleImport = async () => {
    if (!parsedKeys) return;
    try {
      const { keys: imported, errors } = await bulkImport.mutateAsync({
        projectId,
        keys: parsedKeys.map((k) => ({
          name: k.name,
          keyUsage: k.keyType,
          algorithm: k.algorithm as never,
          keyMaterial:
            k.keyType === KmsKeyUsage.SIGN_VERIFY ? (k.privateKey ?? "") : (k.keyMaterial ?? ""),
          isExportable: k.isExportable,
          hasDeleteProtection: k.hasDeleteProtection
        }))
      });
      if (errors.length === 0) {
        createNotification({
          text: `已成功导入 ${imported.length} 个密钥`,
          type: "success"
        });
        reset();
        onOpenChange(false);
      } else {
        setImportResult({ succeeded: imported, failed: errors });
      }
    } catch {
      createNotification({ text: "导入密钥失败", type: "error" });
    }
  };

  const encryptCount =
    parsedKeys?.filter((k) => k?.keyType === KmsKeyUsage.ENCRYPT_DECRYPT).length ?? 0;
  const signCount = parsedKeys?.filter((k) => k?.keyType === KmsKeyUsage.SIGN_VERIFY).length ?? 0;
  const macCount =
    parsedKeys?.filter((k) => k?.keyType === KmsKeyUsage.GENERATE_VERIFY_MAC).length ?? 0;
  const errorByIndex = new Map(validationErrors.map((err) => [err.index, err.message]));
  const hasErrors = validationErrors.length > 0;

  const renderFieldValue = (value: unknown, displayValue?: string) => {
    if (typeof value !== "string" || value.length === 0) {
      return <span className="text-foreground/40">N/A</span>;
    }
    return displayValue ?? value;
  };

  const renderContent = () => {
    if (importResult) {
      return (
        <div className="space-y-4">
          {importResult.failed.length > 0 && (
            <Alert variant="danger">
              <CircleXIcon />
              <AlertTitle>
                {importResult.failed.length} 密钥{importResult.failed.length !== 1 ? "s" : ""} 导入失败
              </AlertTitle>
              <AlertDescription>
                <ul className="max-h-[50vh] thin-scrollbar w-full space-y-1 overflow-y-auto pr-2">
                  {importResult.failed.map((err, idx) => (
                    // eslint-disable-next-line react/no-array-index-key
                    <li key={`${err.name}-${idx}`}>
                      <span className="font-medium">{err.name}</span>
                      {" — "}
                      {err.message}
                    </li>
                  ))}
                </ul>
              </AlertDescription>
            </Alert>
          )}

          <DialogFooter>
            <DialogClose asChild>
              <Button variant="project" onClick={reset}>
                完成
              </Button>
            </DialogClose>
          </DialogFooter>
        </div>
      );
    }

    if (!parsedKeys) {
      return (
        <div className="space-y-4">
          <Empty
            className={`cursor-pointer border transition-colors duration-75 ${isDragging ? "bg-container-hover" : ""}`}
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const file = e.dataTransfer.files[0];
              if (file) handleFile(file);
            }}
          >
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <UploadIcon />
              </EmptyMedia>
              <EmptyTitle>{isDragging ? "将您的文件拖放到此处" : "上传您的密钥"}</EmptyTitle>
              <EmptyDescription>
                将 .json 文件拖放到此处，或点击浏览
              </EmptyDescription>
            </EmptyHeader>
          </Empty>

          {parseError && (
            <Alert variant="warning">
              <AlertTriangleIcon />
              <AlertTitle>{parseError}</AlertTitle>
            </Alert>
          )}

          <Accordion variant="ghost" type="single" collapsible>
            <AccordionItem value="format">
              <AccordionTrigger>
                预期格式 <InfoIcon className="size-3.5 text-accent" />
              </AccordionTrigger>
              <AccordionContent className="text-xs text-foreground/75">
                <p>该文件必须是 JSON 数组。每个条目为以下之一：</p>
                <pre className="mt-1 thin-scrollbar w-full overflow-x-auto rounded-md border border-border bg-card p-3 font-mono text-[11px] leading-relaxed text-foreground/75">{`// Encrypt/Decrypt key
{
  "name": "...",
  "keyType": "encrypt-decrypt",
  "algorithm": "...",
  "keyMaterial": "<base64>",
  "isExportable": true  // optional, default: true
}

// Sign/Verify key
{
  "name": "...",
  "keyType": "sign-verify",
  "algorithm": "...",
  "privateKey": "<base64>",
  "publicKey": "<base64>",
  "isExportable": true  // optional, default: true
}

// Generate/Verify MAC (HMAC) key
{
  "name": "...",
  "keyType": "generate-verify-mac",
  "algorithm": "HMAC_SHA_256",
  "keyMaterial": "<base64>",
  "isExportable": true  // optional, default: true
}`}</pre>
                <p className="mt-2">
                  设置 <code className="rounded bg-card px-1 py-0.5">isExportable</code> 至{" "}
                  <code className="rounded bg-card px-1 py-0.5">false</code> 以永久禁止导出密钥材料。导入后无法更改此设置。
                </p>
              </AccordionContent>
            </AccordionItem>
          </Accordion>

          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">取消</Button>
            </DialogClose>
          </DialogFooter>
        </div>
      );
    }

    return (
      <div className="flex flex-col gap-4">
        <Table
          className="border-collapse"
          containerClassName="max-h-[60vh] overflow-y-auto overflow-x-hidden"
        >
          <TableHeader className="sticky top-0 z-[1] after:pointer-events-none after:absolute after:inset-x-0 after:-top-px after:h-px after:bg-container">
            <TableRow className="relative h-9">
              <TableHead className="bg-container shadow-[inset_0_-1px_0_var(--color-border)]">
                名称
              </TableHead>
              <TableHead className="bg-container shadow-[inset_0_-1px_0_var(--color-border)]">
                密钥类型
              </TableHead>
              <TableHead className="bg-container shadow-[inset_0_-1px_0_var(--color-border)]">
                算法
              </TableHead>
              <TableHead className="w-5 bg-container shadow-[inset_0_-1px_0_var(--color-border)]" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {parsedKeys.map((rawKey, i) => {
              const errorMsg = errorByIndex.get(i);
              const key: Partial<ParsedKey> = rawKey && typeof rawKey === "object" ? rawKey : {};
              return (
                <TableRow
                  // eslint-disable-next-line react/no-array-index-key
                  key={i}
                  className={
                    errorMsg
                      ? "border-danger/20 bg-danger/[0.075] hover:bg-danger/[0.075]"
                      : "hover:bg-transparent"
                  }
                >
                  <TableCell isTruncatable className="w-1/2 max-w-0 font-mono text-xs">
                    <div className="flex items-center gap-1.5">
                      {errorMsg ? (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <AlertTriangleIcon className="size-3.5 shrink-0 text-danger" />
                          </TooltipTrigger>
                          <TooltipContent>{errorMsg}</TooltipContent>
                        </Tooltip>
                      ) : null}
                      <p className="truncate">{renderFieldValue(key.name)}</p>
                    </div>
                  </TableCell>
                  <TableCell isTruncatable className="w-1/4 max-w-0">
                    <p className="truncate">
                      {renderFieldValue(
                        key.keyType,
                        kmsKeyUsageOptions[key.keyType as KmsKeyUsage]?.label ?? key.keyType
                      )}
                    </p>
                  </TableCell>
                  <TableCell isTruncatable className="w-1/4 max-w-0 uppercase">
                    <p className="truncate">{renderFieldValue(key.algorithm)}</p>
                  </TableCell>
                  <TableCell>
                    {key.isExportable === false && (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <LockIcon className="size-4 text-muted" />
                        </TooltipTrigger>
                        <TooltipContent>不可导出</TooltipContent>
                      </Tooltip>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>

        {hasErrors && (
          <div className="flex min-h-10 items-center gap-2 rounded-md border border-danger/35 bg-danger/[0.075] px-3 py-2 text-sm">
            <AlertTriangleIcon className="size-4 text-danger" />
            <span>
              {validationErrors.length} 校验错误
              {validationErrors.length > 1 ? "s" : ""} — 请解决后继续
            </span>
          </div>
        )}

        <DialogFooter className="items-center">
          <Button variant="outline" onClick={reset} className="mr-auto">
            返回
          </Button>
          <DialogClose asChild>
            <Button variant="ghost">取消</Button>
          </DialogClose>
          <Button
            variant="project"
            isDisabled={hasErrors || bulkImport.isPending}
            isPending={bulkImport.isPending}
            onClick={handleImport}
          >
            导入 {parsedKeys.length} 密钥{parsedKeys.length !== 1 ? "s" : ""}
          </Button>
        </DialogFooter>
      </div>
    );
  };

  const getHeaderContent = (): { title: string; description: string } => {
    if (importResult) {
      const total = importResult.succeeded.length + importResult.failed.length;
      return {
        title: "导入结果",
        description: `已导入 ${importResult.succeeded.length} / ${total} 个密钥。`
      };
    }
    if (parsedKeys) {
      return {
        title: "审核并导入密钥",
        description: `找到 ${parsedKeys.length} 个密钥${parsedKeys.length !== 1 ? "s" : ""} — ${encryptCount} 用于加密/解密，${signCount} 用于签名/验证，${macCount} 用于生成/验证 MAC。`
      };
    }
    return {
      title: "导入密钥",
      description:
        "上传从 Infisical KMS 导出的 JSON 文件，以将密钥导入此项目。"
    };
  };

  const header = getHeaderContent();

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{header.title}</DialogTitle>
          <DialogDescription>{header.description}</DialogDescription>
        </DialogHeader>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFile(file);
          }}
        />

        {renderContent()}
      </DialogContent>
    </Dialog>
  );
};
