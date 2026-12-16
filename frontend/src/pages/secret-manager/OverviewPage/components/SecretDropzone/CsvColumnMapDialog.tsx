import { Dispatch, ReactNode, SetStateAction, useState } from "react";
import {
  ArrowRightIcon,
  AsteriskIcon,
  CodeXmlIcon,
  InfoIcon,
  KeyIcon,
  MessageSquareIcon,
  TagsIcon,
  WrapTextIcon
} from "lucide-react";

import { createNotification } from "@app/components/notifications";
import { CsvDelimiter } from "@app/components/utilities/parseSecrets";
import {
  Badge,
  Button,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";

import { TParsedEnv } from "./types";

type SecretMatrixMap = {
  key: number;
  value: number | null;
  comment: number | null;
  tags: number | null;
  metadata: number | null;
  skipMultilineEncoding: number | null;
};

type MapKey = keyof SecretMatrixMap;

const TRUTHY_VALUES = new Set(["true", "1", "yes", "y", "t"]);

// Prefer `,` since it's the most natural list separator;
// fall back to `;` only when `,` is itself the outer CSV delimiter.
const pickInnerSeparator = (primaryDelimiter: CsvDelimiter): "," | ";" =>
  primaryDelimiter === "," ? ";" : ",";

const HEADER_ALIASES: Record<MapKey, string[]> = {
  key: ["key", "name", "secret", "secret_key", "secretkey", "secret_name", "secretname"],
  value: ["value", "val", "secret_value", "secretvalue"],
  comment: ["comment", "comments", "description", "note", "notes"],
  tags: ["tag", "tags", "labels", "label"],
  metadata: ["metadata", "meta"],
  skipMultilineEncoding: [
    "skip_ml",
    "skipml",
    "skip_multiline",
    "skipmultiline",
    "skip_multiline_encoding",
    "skipmultilineencoding",
    "multiline",
    "multiline_encoding",
    "multilineencoding"
  ]
};

const buildInitialMatrixMap = (headers: string[]): SecretMatrixMap => {
  const normalized = headers.map((h) =>
    h
      .trim()
      .toLowerCase()
      .replace(/[\s-]+/g, "_")
  );
  const used = new Set<number>();
  const pick = (aliases: string[]): number | null => {
    const idx = normalized.findIndex((h, i) => !used.has(i) && aliases.includes(h));
    if (idx === -1) return null;
    used.add(idx);
    return idx;
  };

  let keyIdx = pick(HEADER_ALIASES.key);
  const value = pick(HEADER_ALIASES.value);
  const comment = pick(HEADER_ALIASES.comment);
  const tags = pick(HEADER_ALIASES.tags);
  const metadata = pick(HEADER_ALIASES.metadata);
  const skipMultilineEncoding = pick(HEADER_ALIASES.skipMultilineEncoding);

  if (keyIdx === null) {
    const firstFree = headers.findIndex((_, i) => !used.has(i));
    keyIdx = firstFree === -1 ? 0 : firstFree;
  }

  return { key: keyIdx, value, comment, tags, metadata, skipMultilineEncoding };
};

const parseTagCell = (cell: string, innerSeparator: string): string[] => [
  ...new Set(
    cell
      .split(innerSeparator)
      .map((s) => s.trim())
      .filter(Boolean)
  )
];

const parseMetadataCell = (
  cell: string,
  innerSeparator: string
): { pairs: { key: string; value: string }[]; malformed: boolean } => {
  if (!cell.trim()) return { pairs: [], malformed: false };
  const pairs: { key: string; value: string }[] = [];
  let malformed = false;
  cell.split(innerSeparator).forEach((chunk) => {
    const trimmed = chunk.trim();
    if (!trimmed) return;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) {
      malformed = true;
      return;
    }
    const key = trimmed.slice(0, eqIdx).trim();
    const value = trimmed.slice(eqIdx + 1).trim();
    if (!key) {
      malformed = true;
      return;
    }
    pairs.push({ key, value });
  });
  return { pairs, malformed };
};

const parseBooleanCell = (cell: string): boolean => TRUTHY_VALUES.has(cell.trim().toLowerCase());

const formatDelimiter = (d: CsvDelimiter): string => (d === "\t" ? "tab" : d);

type MatrixRow = {
  mapKey: MapKey;
  label: string;
  icon: ReactNode;
  hint?: (innerSeparator: "," | ";", outerDelimiter: CsvDelimiter) => ReactNode;
};

const MATRIX_ROWS: MatrixRow[] = [
  { mapKey: "key", label: "密钥", icon: <KeyIcon /> },
  { mapKey: "value", label: "密钥值", icon: <AsteriskIcon /> },
  { mapKey: "comment", label: "评论", icon: <MessageSquareIcon /> },
  {
    mapKey: "tags",
    label: "标签",
    icon: <TagsIcon />,
    hint: (sep, outer) => (
      <div className="flex flex-col gap-1.5">
        <p>
          分隔多个标签 Slug 请使用{" "}
          <code className="rounded bg-foreground/10 px-1">,</code> 或{" "}
          <code className="rounded bg-foreground/10 px-1">;</code> ——以较 <em>不</em> 您的 CSV 列分隔符。
        </p>
        <p>
          检测到的列分隔符：{" "}
          <code className="rounded bg-foreground/10 px-1">{formatDelimiter(outer)}</code>，因此请使用{" "}
          <code className="rounded bg-foreground/10 px-1">{sep}</code> (e.g.{" "}
          <code className="rounded bg-foreground/10 px-1">prod{sep}api</code>).
        </p>
        <p>如果您有权限，将自动创建缺失的标签。</p>
      </div>
    )
  },
  {
    mapKey: "metadata",
    label: "元数据",
    icon: <CodeXmlIcon />,
    hint: (sep, outer) => (
      <div className="flex flex-col gap-1.5">
        <p>
          提供 <code className="rounded bg-foreground/10 px-1">key=value</code> 键值对，使用以下任一分隔符： <code className="rounded bg-foreground/10 px-1">,</code> 或{" "}
          <code className="rounded bg-foreground/10 px-1">;</code> ——以较 <em>不</em> 您的 CSV 列分隔符。
        </p>
        <p>
          检测到的列分隔符：{" "}
          <code className="rounded bg-foreground/10 px-1">{formatDelimiter(outer)}</code>，因此请使用{" "}
          <code className="rounded bg-foreground/10 px-1">{sep}</code> (e.g.{" "}
          <code className="rounded bg-foreground/10 px-1">owner=team-a{sep}tier=p0</code>).
        </p>
      </div>
    )
  },
  {
    mapKey: "skipMultilineEncoding",
    label: "多行编码",
    icon: <WrapTextIcon />,
    hint: () => (
      <>
        真值单元格 (<code className="rounded bg-foreground/10 px-1">true</code>,{" "}
        <code className="rounded bg-foreground/10 px-1">1</code>,{" "}
        <code className="rounded bg-foreground/10 px-1">yes</code>）将启用多行编码；其他任何值均保持禁用状态。
      </>
    )
  }
];

const MatrixImportModalTableRow = ({
  importSecretMatrixMap,
  setImportSecretMatrixMap,
  headers,
  mapKey,
  label,
  icon,
  hint
}: {
  importSecretMatrixMap: SecretMatrixMap;
  setImportSecretMatrixMap: Dispatch<SetStateAction<SecretMatrixMap>>;
  headers: string[];
  mapKey: MapKey;
  label: string;
  icon: ReactNode;
  hint?: ReactNode;
}) => {
  return (
    <tr>
      <td className="w-full py-2">
        <Select
          value={importSecretMatrixMap[mapKey]?.toString() || (null as unknown as string)}
          onValueChange={(v) =>
            setImportSecretMatrixMap((ism) => ({
              ...ism,
              [mapKey]: v ? parseInt(v, 10) : null
            }))
          }
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder="选择一个选项..." />
          </SelectTrigger>
          <SelectContent position="popper" className="max-w-none">
            {mapKey !== "key" && <SelectItem value={null as unknown as string}>无</SelectItem>}
            {headers.map((header, col) => (
              <SelectItem value={col.toString()} key={`${mapKey}-${header}`}>
                {header}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </td>
      <td className="pr-5 pl-5 whitespace-nowrap">
        <div className="flex items-center justify-center">
          <ArrowRightIcon className="size-5 text-accent" />
        </div>
      </td>
      <td className="whitespace-nowrap">
        <div className="flex h-full items-center justify-center gap-1.5">
          <Badge className="flex-1 justify-center" variant="neutral">
            {icon}
            {label}
          </Badge>
          {hint && (
            <Tooltip delayDuration={300}>
              <TooltipTrigger asChild>
                <span className="flex size-4 shrink-0 items-center justify-center text-muted">
                  <InfoIcon className="size-3.5" />
                </span>
              </TooltipTrigger>
              <TooltipContent className="max-w-xs">{hint}</TooltipContent>
            </Tooltip>
          )}
        </div>
      </td>
    </tr>
  );
};

type ContentProps = {
  headers: string[];
  matrix: string[][];
  delimiter: CsvDelimiter;
  onParsedSecrets: (env: TParsedEnv) => void;
  onClose: () => void;
};

export const CsvColumnMapContent = ({
  headers,
  matrix,
  delimiter,
  onParsedSecrets,
  onClose
}: ContentProps) => {
  const [importSecretMatrixMap, setImportSecretMatrixMap] = useState<SecretMatrixMap>(() =>
    buildInitialMatrixMap(headers)
  );

  const innerSeparator = pickInnerSeparator(delimiter);

  const handleImport = () => {
    if (!matrix.length) {
      createNotification({
        text: "无效的密钥矩阵。",
        type: "error"
      });
      return;
    }

    const env: TParsedEnv = {};
    let malformedMetadataRows = 0;

    matrix.forEach((row) => {
      const key = row[importSecretMatrixMap.key];
      if (!key) return;

      const entry: TParsedEnv[string] = {
        value: importSecretMatrixMap.value !== null ? row[importSecretMatrixMap.value] || "" : "",
        comments:
          importSecretMatrixMap.comment !== null ? [row[importSecretMatrixMap.comment] || ""] : []
      };

      if (importSecretMatrixMap.tags !== null) {
        const tagSlugs = parseTagCell(row[importSecretMatrixMap.tags] || "", innerSeparator);
        if (tagSlugs.length) entry.tagSlugs = tagSlugs;
      }

      if (importSecretMatrixMap.metadata !== null) {
        const { pairs, malformed } = parseMetadataCell(
          row[importSecretMatrixMap.metadata] || "",
          innerSeparator
        );
        if (malformed) malformedMetadataRows += 1;
        if (pairs.length) entry.secretMetadata = pairs;
      }

      if (importSecretMatrixMap.skipMultilineEncoding !== null) {
        const raw = row[importSecretMatrixMap.skipMultilineEncoding];
        if (raw?.trim()) entry.skipMultilineEncoding = parseBooleanCell(raw);
      }

      env[key] = entry;
    });

    if (malformedMetadataRows > 0) {
      createNotification({
        type: "warning",
        text: `已跳过 ${malformedMetadataRows} 行格式错误的元数据${malformedMetadataRows > 1 ? "s" : ""}。预期格式：key=value${innerSeparator}key=value`
      });
    }

    setImportSecretMatrixMap(buildInitialMatrixMap(headers));
    onClose();
    onParsedSecrets(env);
  };

  return (
    <>
      <SheetHeader>
        <SheetTitle>导入列映射</SheetTitle>
        <SheetDescription>将数据列映射到密钥的不同部分。</SheetDescription>
      </SheetHeader>
      <div className="w-full flex-1 overflow-y-auto p-4">
        <table className="w-full table-auto">
          <thead>
            <tr className="text-left">
              <th>
                <Label>导入列</Label>
              </th>
              <th />
              <th className="whitespace-nowrap">
                <Label>导入结果</Label>
              </th>
            </tr>
          </thead>
          <tbody>
            {MATRIX_ROWS.map((row) => (
              <MatrixImportModalTableRow
                key={row.mapKey}
                importSecretMatrixMap={importSecretMatrixMap}
                setImportSecretMatrixMap={setImportSecretMatrixMap}
                headers={headers}
                mapKey={row.mapKey}
                label={row.label}
                icon={row.icon}
                hint={row.hint?.(innerSeparator, delimiter)}
              />
            ))}
          </tbody>
        </table>
      </div>
      <SheetFooter className="justify-end border-t">
        <Button variant="outline" onClick={onClose} className="mr-auto">
          返回
        </Button>
        <Button variant="project" onClick={handleImport}>
          确认映射
        </Button>
      </SheetFooter>
    </>
  );
};
