import { FormEvent, useMemo, useState } from "react";
import { EyeIcon, EyeOffIcon, FolderIcon, KeyIcon } from "lucide-react";

import {
  Badge,
  Button,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  IconButton,
  ProjectIcon,
  SecretInput,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@app/components/v3";
import { useDelayedLoading } from "@app/hooks";
import { useGetUserProjects } from "@app/hooks/api";
import {
  TSearchSecretsByValueResponse,
  useSearchSecretsByValue
} from "@app/hooks/api/secretInsights";

import { GoToSecretButton } from "./GoToSecretButton";
import { SecretValueTrackingPrompt, useOrgSecretValueTracking } from "./SecretValueTrackingGate";

// Mirrors SECRET_VALUE_SEARCH_LIMIT on the server, which truncates without saying so.
const SEARCH_RESULT_LIMIT = 1000;

type Props = {
  orgId: string;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

const SearchContent = ({ orgId, onClose }: { orgId: string; onClose: () => void }) => {
  const [value, setValue] = useState("");
  const [isRevealed, setIsRevealed] = useState(false);
  const search = useSearchSecretsByValue();
  // Held in state rather than read off the mutation, so the last answer stays on screen while a
  // repeat search runs instead of blanking out and back.
  const [matches, setMatches] = useState<TSearchSecretsByValueResponse["secrets"] | null>(null);
  // Most searches return well under the delay, so the skeleton only shows for a slow one.
  const isSearchSlow = useDelayedLoading(search.isPending, { delay: 300, minDuration: 500 });
  const { data: memberProjects } = useGetUserProjects();
  const memberProjectIds = useMemo(
    () => new Set(memberProjects?.map((project) => project.id)),
    [memberProjects]
  );

  const tracking = useOrgSecretValueTracking({ orgId, enabled: true });

  if (!tracking.isReady) {
    return (
      <div className="p-4">
        <SecretValueTrackingPrompt
          tracking={tracking}
          featureName="secret value search"
          description="启用密钥值搜索，以查找使用该值的每个项目、环境和路径。"
        />
      </div>
    );
  }

  // Each search is an audited event, so it runs on submit rather than on every keystroke.
  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!value || search.isPending) return;
    search.mutate(
      { secretValue: value },
      {
        onSuccess: (data) => setMatches(data.secrets),
        // A failed search must not leave the previous value's results looking like its answer.
        onError: () => setMatches(null)
      }
    );
  };

  const renderResults = () => {
    if (isSearchSlow) return <Skeleton className="h-[240px] w-full" />;

    if (!matches) {
      return (
        <Empty variant="unstyled">
          <EmptyHeader>
            <EmptyTitle>粘贴密钥值，然后按 Enter 键搜索。</EmptyTitle>
            <EmptyDescription>
              结果涵盖组织中的所有项目，包括您不是其成员的项目。
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      );
    }

    if (matches.length === 0) {
      return (
        <Empty variant="unstyled">
          <EmptyHeader>
            <EmptyTitle>组织内没有密钥包含此值</EmptyTitle>
            <EmptyDescription>不会搜索个人覆盖值。</EmptyDescription>
          </EmptyHeader>
        </Empty>
      );
    }

    return (
      <div className="flex min-h-0 flex-1 flex-col gap-2">
        <p className="text-sm text-muted">
          {matches.length >= SEARCH_RESULT_LIMIT
            ? `当前显示前 ${SEARCH_RESULT_LIMIT} 个匹配项`
            : `${matches.length} ${matches.length === 1 ? "secret holds" : "secrets hold"} 此值`}
        </p>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[24%]">项目</TableHead>
                <TableHead className="w-[28%]">密钥</TableHead>
                <TableHead className="w-[18%]">环境</TableHead>
                <TableHead>路径</TableHead>
                <TableHead variant="action" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {matches.map((match, idx) => (
                <TableRow
                  key={`${match.projectId}-${match.key}-${match.environment.slug}-${match.secretPath}-${String(idx)}`}
                  className="group/row"
                >
                  <TableCell isTruncatable className="max-w-48">
                    <div className="flex items-center gap-2">
                      <ProjectIcon className="size-3.5 shrink-0 text-muted" />
                      <span className="truncate">{match.projectName}</span>
                    </div>
                  </TableCell>
                  <TableCell isTruncatable className="max-w-60">
                    <div className="flex items-center gap-2">
                      <KeyIcon className="size-4 shrink-0 text-muted" />
                      <span className="truncate font-mono">{match.key}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="info" isTruncatable className="max-w-full">
                      <span>{match.environment.name}</span>
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <FolderIcon className="size-3.5 shrink-0 text-folder" />
                      <span className="truncate">{match.secretPath}</span>
                    </div>
                  </TableCell>
                  <TableCell variant="action">
                    <GoToSecretButton
                      orgId={orgId}
                      projectId={match.projectId}
                      secretKey={match.key}
                      secretPath={match.secretPath}
                      environmentSlug={match.environment.slug}
                      isProjectMember={memberProjectIds.has(match.projectId)}
                      onNavigate={onClose}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>
    );
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 p-4 pb-6">
      <form className="flex gap-2" onSubmit={handleSubmit}>
        <div className="flex flex-1 items-center gap-2">
          {/* SecretInput rather than a password field: a masked textarea keeps the line breaks
              in a pasted multi-line value (eg a PEM key), and password managers do not offer to
              save what is pasted into it. */}
          <SecretInput
            autoFocus
            valueAlwaysHidden
            maskEachCharacter
            isVisible={isRevealed}
            containerClassName="flex-1"
            placeholder="粘贴完整密钥值..."
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => {
              // A textarea would otherwise take Enter as a newline rather than a search.
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
          />
          <IconButton
            type="button"
            variant="outline"
            aria-label={isRevealed ? "隐藏值" : "显示值"}
            onClick={() => setIsRevealed((prev) => !prev)}
          >
            {isRevealed ? <EyeOffIcon /> : <EyeIcon />}
          </IconButton>
        </div>
        <Button type="submit" variant="org" isDisabled={!value} isPending={isSearchSlow}>
          搜索
        </Button>
      </form>
      {renderResults()}
    </div>
  );
};

export const SecretValueSearchSheet = ({ orgId, isOpen, onOpenChange }: Props) => (
  <Sheet open={isOpen} onOpenChange={onOpenChange}>
    <SheetContent size="workspace" className="flex flex-col overflow-hidden">
      <SheetHeader>
        <SheetTitle>按值查找密钥</SheetTitle>
        <SheetDescription>
          定位使用某个密钥值的所有项目、环境和路径。仅精确匹配完整存储值：部分匹配或空白字符不同的值不会被查到。
        </SheetDescription>
      </SheetHeader>
      {/* Mounted only while open, so the value and results are dropped the moment it closes. */}
      {isOpen && <SearchContent orgId={orgId} onClose={() => onOpenChange(false)} />}
    </SheetContent>
  </Sheet>
);
