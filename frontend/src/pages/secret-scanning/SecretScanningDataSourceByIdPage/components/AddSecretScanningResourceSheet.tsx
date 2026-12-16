import { useMemo, useState } from "react";
import { AlertTriangleIcon, FolderGitIcon, RefreshCwIcon, SearchIcon } from "lucide-react";

import { createNotification } from "@app/components/notifications";
import {
  Button,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  Item,
  ItemActions,
  ItemContent,
  ItemGroup,
  ItemTitle,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  Skeleton
} from "@app/components/v3";
import {
  getAddedResourceScanDescription,
  RESOURCE_DESCRIPTION_HELPER,
  SECRET_SCANNING_DATA_SOURCE_MAP
} from "@app/helpers/secretScanningV2";
import {
  TSecretScanningDataSource,
  useAddSecretScanningResource,
  useListSecretScanningAvailableResources
} from "@app/hooks/api/secretScanningV2";

type Props = {
  dataSource: TSecretScanningDataSource;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

export const AddSecretScanningResourceSheet = ({ dataSource, isOpen, onOpenChange }: Props) => {
  const [search, setSearch] = useState("");
  const [pendingName, setPendingName] = useState<string | null>(null);

  const {
    data: resources = [],
    isPending,
    isError,
    error,
    isRefetching,
    refetch
  } = useListSecretScanningAvailableResources(
    { dataSourceId: dataSource.id, type: dataSource.type },
    { enabled: isOpen }
  );

  const addResource = useAddSecretScanningResource();

  const resourceDetails = RESOURCE_DESCRIPTION_HELPER[dataSource.type];
  const { name: platform } = SECRET_SCANNING_DATA_SOURCE_MAP[dataSource.type];

  const availableResources = useMemo(() => {
    const searchValue = search.trim().toLowerCase();

    return resources.filter(
      ({ name, isIncluded }) => !isIncluded && name.toLowerCase().includes(searchValue)
    );
  }, [resources, search]);

  const hasExcludedResources = resources.some(({ isIncluded }) => !isIncluded);

  const handleEnableScanning = async (resourceName: string) => {
    setPendingName(resourceName);
    try {
      await addResource.mutateAsync({
        dataSourceId: dataSource.id,
        type: dataSource.type,
        projectId: dataSource.projectId,
        resourceName
      });
    } finally {
      setPendingName(null);
    }

    createNotification({
      text: `已添加“${resourceName}”。${getAddedResourceScanDescription(dataSource)}`,
      type: "success"
    });
  };

  const renderList = () => {
    if (isPending) {
      return (
        <ItemGroup>
          {["first", "second", "third"].map((row) => (
            <Item key={`available-resource-skeleton-${row}`} variant="outline" size="sm">
              <ItemContent>
                <Skeleton className="h-4 w-48" />
              </ItemContent>
            </Item>
          ))}
        </ItemGroup>
      );
    }

    // An empty list from a failed request would read as "everything is already being scanned".
    if (isError) {
      const message = (error as { response?: { data?: { message?: string } } })?.response?.data
        ?.message;

      return (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <AlertTriangleIcon />
            </EmptyMedia>
            <EmptyTitle>无法加载 {resourceDetails.pluralNoun}</EmptyTitle>
            <EmptyDescription>
              {message ??
                `无法从 ${platform} 列出 ${resourceDetails.pluralNoun}。请检查应用连接是否仍具有访问权限，然后重试。`}
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" isPending={isRefetching} onClick={() => refetch()}>
              <RefreshCwIcon />
              重试
            </Button>
          </EmptyContent>
        </Empty>
      );
    }

    if (!availableResources.length) {
      return (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              {hasExcludedResources ? <SearchIcon /> : <FolderGitIcon />}
            </EmptyMedia>
            <EmptyTitle>
              {hasExcludedResources
                ? `没有与您的搜索匹配的 ${resourceDetails.pluralNoun}`
                : `没有可添加的 ${resourceDetails.pluralNoun}`}
            </EmptyTitle>
            <EmptyDescription>
              {hasExcludedResources
                ? "试试其他搜索词。"
                : `此连接可访问的所有 ${resourceDetails.singularNoun} 均已在扫描中。没看到目标项？请在 ${platform} 中检查该应用连接是否拥有其访问权限。`}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      );
    }

    return (
      <ItemGroup>
        {availableResources.map(({ externalId, name }) => (
          <Item key={externalId} variant="outline" size="sm">
            <ItemContent className="min-w-0">
              <ItemTitle className="block w-full truncate" title={name}>
                {name}
              </ItemTitle>
            </ItemContent>
            <ItemActions className="shrink-0">
              <Button
                variant="outline"
                size="xs"
                isPending={pendingName === name}
                isDisabled={Boolean(pendingName)}
                onClick={() => handleEnableScanning(name)}
              >
                启用扫描
              </Button>
            </ItemActions>
          </Item>
        ))}
      </ItemGroup>
    );
  };

  return (
    <Sheet
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) setSearch("");
        onOpenChange(open);
      }}
    >
      <SheetContent onOpenAutoFocus={(event) => event.preventDefault()}>
        <SheetHeader>
          <SheetTitle>添加 {resourceDetails.singularTitle}</SheetTitle>
          <SheetDescription>
            启用扫描： {resourceDetails.singularNoun} 来自 {dataSource.name}.
            {dataSource.isHistoricalScanEnabled &&
              "添加后将立即扫描其完整历史记录。"}
          </SheetDescription>
        </SheetHeader>
        <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
          <InputGroup>
            <InputGroupAddon align="inline-start">
              <SearchIcon />
            </InputGroupAddon>
            <InputGroupInput
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`搜索 ${resourceDetails.pluralNoun}...`}
            />
          </InputGroup>
          {renderList()}
        </div>
        <SheetFooter className="justify-end">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            完成
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
};
