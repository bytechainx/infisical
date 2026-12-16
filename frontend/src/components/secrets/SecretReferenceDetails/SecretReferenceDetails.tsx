import { useCallback, useEffect, useMemo } from "react";
import {
  StaticTreeDataProvider,
  Tree,
  TreeItem,
  TreeItemIndex,
  UncontrolledTreeEnvironment
} from "react-complex-tree";
import { useNavigate, useParams } from "@tanstack/react-router";
import {
  Background,
  BackgroundVariant,
  ConnectionLineType,
  Controls,
  ReactFlow,
  ReactFlowProvider
} from "@xyflow/react";
import { AxiosError } from "axios";
import {
  CircleHelpIcon,
  EyeIcon,
  EyeOffIcon,
  LoaderCircleIcon,
  TriangleAlertIcon
} from "lucide-react";

import { createNotification } from "@app/components/notifications";
import {
  Field,
  FieldContent,
  FieldLabel,
  SecretInput,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { ROUTE_PATHS } from "@app/const/routes";
import { useProject } from "@app/context";
import { useGetSecretReferences, useGetSecretReferenceTree } from "@app/hooks/api";
import { ApiErrorTypes, TApiErrors, TSecretReferenceTraceNode } from "@app/hooks/api/types";

import { SecretReferenceEdge } from "./edges/SecretReferenceEdge";
import { ProjectGroupNode } from "./nodes/ProjectGroupNode";
import { SecretNode } from "./nodes/SecretNode";
import { SecretReferenceCloseContext } from "./SecretReferenceContext";
import { convertDependencyTreeToFlow } from "./utils/convertToFlowElements";

import "./SecretReferenceTree.css";

type Props = {
  environment: string;
  secretPath: string;
  secretKey: string;
};

const INTERPOLATION_SYNTAX_REG = /\${([^}]+)}/;
export const hasSecretReference = (value: string | undefined) =>
  value ? INTERPOLATION_SYNTAX_REG.test(value) : false;

type TreeNodeData = {
  title: string;
  value?: string;
  rootValue?: string;
  isRoot?: boolean;
  isNested?: boolean;
  environment?: string;
  secretPath?: string;
  secretKey?: string;
};

const createNodeId = (node: TSecretReferenceTraceNode, parentId?: string): string => {
  const baseId = `${node.environment}:${node.secretPath}:${node.key}`;
  return parentId ? `${parentId}>${baseId}` : baseId;
};

const convertToTreeItems = (
  node: TSecretReferenceTraceNode,
  secretKey: string,
  visitedPath: Set<string> = new Set(),
  parentId?: string
): Record<TreeItemIndex, TreeItem<TreeNodeData>> => {
  const items: Record<TreeItemIndex, TreeItem<TreeNodeData>> = {};
  const nodeId = createNodeId(node, parentId);

  const circularKey = `${node.environment}:${node.secretPath}:${node.key}`;
  const isCircular = visitedPath.has(circularKey);
  const newVisitedPath = new Set([...visitedPath, circularKey]);

  const displayName = parentId
    ? `${node.environment}${node.secretPath === "/" ? "" : node.secretPath.split("/").join(".")}.${node.key}`
    : secretKey;

  const childIds: TreeItemIndex[] = [];

  if (!isCircular) {
    node.children.forEach((child) => {
      const childId = createNodeId(child, nodeId);
      childIds.push(childId);
      const childItems = convertToTreeItems(child, secretKey, newVisitedPath, nodeId);
      Object.assign(items, childItems);
    });
  }

  items[nodeId] = {
    index: nodeId,
    isFolder: childIds.length > 0,
    children: childIds,
    data: {
      title: displayName,
      value: node.value,
      isRoot: !parentId,
      environment: node.environment,
      secretPath: node.secretPath,
      secretKey: node.key
    }
  };

  if (!parentId) {
    items.root = {
      index: "root",
      isFolder: true,
      children: [nodeId],
      data: { title: "root", isRoot: false }
    };
  }

  return items;
};

const hasCircularReferences = (
  node: TSecretReferenceTraceNode,
  visitedPath: Set<string> = new Set()
): boolean => {
  const nodeId = `${node.environment}:${node.secretPath}:${node.key}`;

  if (visitedPath.has(nodeId)) {
    return true;
  }

  const newVisitedPath = new Set([...visitedPath, nodeId]);
  return node.children.some((child) => hasCircularReferences(child, newVisitedPath));
};

// Live-region guidance for a read-only tree. Announce navigation only, and omit the rename
// and drag keybindings the environment disables, so the announced actions match what works.
const READ_ONLY_LIVE_DESCRIPTORS = {
  introduction:
    "<p>Accessibility guide for tree {treeLabel}.</p><p>Navigate the tree with the arrow keys. Press {keybinding:primaryAction} to activate the focused item.</p>",
  renamingItem: "<p>Renaming is not available in this tree.</p>",
  searching: "<p>Searching</p>",
  programmaticallyDragging: "<p>Dragging is not available in this tree.</p>",
  programmaticallyDraggingTarget: ""
};

const SecretTree = ({
  items,
  rootId,
  treeId,
  defaultExpandedIds = [],
  onSecretClick
}: {
  items: Record<TreeItemIndex, TreeItem<TreeNodeData>>;
  rootId: string;
  treeId: string;
  defaultExpandedIds?: string[];
  onSecretClick?: (env: string, path: string, key: string) => void;
}) => {
  const renderItemTitle = ({ item }: { item: TreeItem<TreeNodeData> }) => {
    const { title, value, isRoot, environment, secretPath, secretKey } = item.data;
    const isClickable = !isRoot && onSecretClick && environment && secretPath && secretKey;

    return (
      <span className="flex items-center gap-1">
        {isClickable ? (
          <button
            type="button"
            className={`${isRoot ? "font-medium" : ""} cursor-pointer hover:underline`}
            onClick={() => onSecretClick(environment, secretPath, secretKey)}
          >
            {title}
          </button>
        ) : (
          <span className={isRoot ? "font-medium" : ""}>{title}</span>
        )}
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              aria-label={value ? "查看引用的密钥值" : "引用的密钥没有值"}
              className={`px-1 text-xs ${value ? "text-muted" : "text-danger"}`}
            >
              {value ? <EyeIcon className="size-3" /> : <EyeOffIcon className="size-3" />}
            </button>
          </TooltipTrigger>
          <TooltipContent className="max-w-md break-words">{value || "无值"}</TooltipContent>
        </Tooltip>
      </span>
    );
  };

  const dataProvider = useMemo(
    () =>
      new StaticTreeDataProvider(items, (item, newName) => ({
        ...item,
        data: { ...item.data, title: newName }
      })),
    [items]
  );

  return (
    <UncontrolledTreeEnvironment
      dataProvider={dataProvider}
      getItemTitle={(item) => item.data.title}
      viewState={{
        [treeId]: {
          expandedItems: defaultExpandedIds
        }
      }}
      canDragAndDrop={false}
      canDropOnFolder={false}
      canReorderItems={false}
      // Reference tree is read-only, so inline rename is disabled.
      canRename={false}
      liveDescriptors={READ_ONLY_LIVE_DESCRIPTORS}
      renderItemTitle={renderItemTitle}
    >
      <Tree treeId={treeId} rootItem={rootId} />
    </UncontrolledTreeEnvironment>
  );
};

const NODE_TYPES = { secretNode: SecretNode, projectGroupNode: ProjectGroupNode };
const EDGE_TYPES = { secretEdge: SecretReferenceEdge };

const SecretDependencyTree = ({ secretPath, environment, secretKey }: Props) => {
  const { currentProject } = useProject();
  const projectId = currentProject?.id || "";

  const { data, isPending, isError, error } = useGetSecretReferences(
    {
      secretPath,
      environment,
      projectId,
      secretKey
    },
    { enabled: Boolean(projectId && environment && secretPath && secretKey) }
  );

  const tree = data?.tree;

  const flowData = useMemo(() => {
    if (!tree || tree.children.length === 0) return null;
    return convertDependencyTreeToFlow(tree);
  }, [tree]);

  useEffect(() => {
    if (error instanceof AxiosError) {
      const err = error?.response?.data as TApiErrors;

      if (err?.error === ApiErrorTypes.CustomForbiddenError) {
        createNotification({
          title: "您无权查看依赖树",
          text: "您无权查看一个或多个依赖密钥。",
          type: "error"
        });
        return;
      }
      createNotification({
        title: "获取密钥依赖树失败",
        text: "请稍后重试。",
        type: "error"
      });
    }
  }, [error]);

  if (isPending) {
    return (
      <div className="flex items-center justify-center py-4" role="status">
        <LoaderCircleIcon className="size-4 animate-spin text-muted" />
        <span className="sr-only">正在加载密钥依赖</span>
      </div>
    );
  }

  if (!flowData || flowData.nodes.length === 0) {
    return (
      <div className="flex items-center justify-center py-4">
        <span className="text-sm text-muted">没有密钥引用此密钥</span>
      </div>
    );
  }

  return (
    <div>
      <div className="h-72 w-full rounded-md border border-border">
        {isError ? (
          <div className="flex h-full items-center justify-center gap-2 text-danger" role="alert">
            <TriangleAlertIcon className="size-4" />
            <p>获取密钥依赖树失败</p>
          </div>
        ) : (
          <ReactFlowProvider>
            <ReactFlow
              nodes={flowData.nodes}
              edges={flowData.edges}
              nodeTypes={NODE_TYPES}
              edgeTypes={EDGE_TYPES}
              colorMode="dark"
              nodesDraggable={false}
              edgesReconnectable={false}
              nodesConnectable={false}
              connectionLineType={ConnectionLineType.SmoothStep}
              fitView
              fitViewOptions={{ padding: 0.3 }}
              minZoom={0.1}
              proOptions={{ hideAttribution: false }}
            >
              <Background
                color="var(--color-border)"
                bgColor="var(--color-container)"
                variant={BackgroundVariant.Dots}
              />
              <Controls position="bottom-left" showInteractive={false} />
            </ReactFlow>
          </ReactFlowProvider>
        )}
      </div>
      <div className="mt-2 text-xs text-muted">
        显示依赖于此密钥的其他密钥。每一层级均由其上一层级引用。
      </div>
    </div>
  );
};

export const SecretReferenceTree = ({
  secretPath,
  environment,
  secretKey,
  onClose
}: Props & { onClose?: () => void }) => {
  const { currentProject } = useProject();
  const projectId = currentProject?.id || "";
  const navigate = useNavigate();
  const routeParams = useParams({ strict: false });

  const handleSecretClick = useCallback(
    (env: string, path: string, key: string) => {
      onClose?.();
      navigate({
        to: ROUTE_PATHS.SecretManager.OverviewPage.path,
        params: {
          orgId: routeParams.orgId as string,
          projectId: currentProject?.id || ""
        },
        search: {
          secretPath: path || "/",
          search: key || "",
          environments: [env]
        }
      });
    },
    [navigate, routeParams.orgId, currentProject, onClose]
  );

  const { data, isPending, isError, error } = useGetSecretReferenceTree({
    secretPath,
    environmentSlug: environment,
    projectId,
    secretKey
  });

  const tree = data?.tree;
  const secretValue = data?.value;

  const hasCirculars = tree ? hasCircularReferences(tree) : false;

  const treeItems = useMemo(() => {
    if (!tree) return { items: {}, rootId: "", expandId: "" };
    const items = convertToTreeItems(tree, secretKey);
    const actualRootId = createNodeId(tree);
    return { items, rootId: "root", expandId: actualRootId };
  }, [tree, secretKey]);

  useEffect(() => {
    if (error instanceof AxiosError) {
      const err = error?.response?.data as TApiErrors;

      if (err?.error === ApiErrorTypes.CustomForbiddenError) {
        createNotification({
          title: "您无权查看引用树",
          text: "您无权查看一个或多个引用密钥。",
          type: "error"
        });
        return;
      }
      createNotification({
        title: "获取密钥引用树失败",
        text: "请稍后重试。",
        type: "error"
      });
    }
  }, [error]);

  if (isPending) {
    return (
      <div className="flex items-center justify-center py-4" role="status">
        <LoaderCircleIcon className="size-4 animate-spin text-muted" />
        <span className="sr-only">正在加载密钥引用</span>
      </div>
    );
  }

  const hasReferences = tree && tree.children?.length > 0;

  return (
    <SecretReferenceCloseContext.Provider value={onClose}>
      <div className="flex flex-col gap-6">
        <Field>
          <div className="flex items-center gap-1.5">
            <FieldLabel htmlFor="expanded-secret-value">展开后的值</FieldLabel>
            {hasCirculars && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    aria-label="关于循环引用"
                    className="text-muted hover:text-foreground"
                  >
                    <CircleHelpIcon className="size-3.5" />
                  </button>
                </TooltipTrigger>
                <TooltipContent className="max-w-md break-words">
                  此密钥包含循环引用。显示的值仅解析一次，循环路径已在下方的引用树中被截断。
                </TooltipContent>
              </Tooltip>
            )}
          </div>
          <FieldContent>
            <SecretInput
              id="expanded-secret-value"
              key="value-overriden"
              isReadOnly
              value={secretValue}
              containerClassName="bg-container font-mono"
            />
          </FieldContent>
        </Field>

        <section>
          <div className="mb-2 flex items-center gap-1.5 text-xs text-accent">
            <h3>引用树</h3>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  aria-label="关于引用树"
                  className="text-muted hover:text-foreground"
                >
                  <CircleHelpIcon className="size-3.5" />
                </button>
              </TooltipTrigger>
              <TooltipContent className="max-w-md">
                此密钥所引用的整个项目中的所有密钥概览。您只能查看您有权限访问的引用。
              </TooltipContent>
            </Tooltip>
          </div>
          <div className="secret-tree-container relative max-h-96 thin-scrollbar overflow-auto rounded-md border border-border bg-container p-3 text-sm text-foreground">
            {isError && (
              <div className="flex items-center justify-center gap-2 py-4 text-danger" role="alert">
                <TriangleAlertIcon className="size-4" />
                <p>获取密钥引用树失败</p>
              </div>
            )}
            {!isError && hasReferences && treeItems.rootId && (
              <SecretTree
                items={treeItems.items}
                rootId={treeItems.rootId}
                treeId="reference-tree"
                defaultExpandedIds={[treeItems.expandId]}
                onSecretClick={handleSecretClick}
              />
            )}
            {!isError && !hasReferences && (
              <div className="flex items-center justify-center py-4">
                <span className="text-muted">此密钥不包含引用</span>
              </div>
            )}
          </div>
          <div className="mt-2 text-xs text-muted">
            点击密钥以跳转至该项（使用箭头展开/折叠）。
          </div>
        </section>

        <section>
          <div className="mb-2 flex items-center gap-1.5 text-xs text-accent">
            <h3>依赖树</h3>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  aria-label="关于依赖树"
                  className="text-muted hover:text-foreground"
                >
                  <CircleHelpIcon className="size-3.5" />
                </button>
              </TooltipTrigger>
              <TooltipContent className="max-w-md">
                整个项目中引用此密钥的所有密钥概览。您只能查看您有权限访问的引用。
              </TooltipContent>
            </Tooltip>
          </div>
          <SecretDependencyTree
            secretPath={secretPath}
            environment={environment}
            secretKey={secretKey}
          />
        </section>
      </div>
    </SecretReferenceCloseContext.Provider>
  );
};
