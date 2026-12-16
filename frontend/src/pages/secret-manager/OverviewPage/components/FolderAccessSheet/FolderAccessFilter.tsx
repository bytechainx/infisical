import {
  BotIcon,
  ClockIcon,
  CornerLeftUpIcon,
  FilterIcon,
  FolderIcon,
  FolderTreeIcon,
  ShieldIcon,
  UserIcon,
  UsersIcon
} from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  IconButton,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";

import { TFolderAccessActor } from "./folder-access.utils";

export type TFolderAccessActorType = TFolderAccessActor["type"];

export enum FolderAccessKind {
  Admin = "admin",
  ProjectRole = "project-role",
  FolderGrant = "folder-grant",
  Override = "override",
  Temporary = "temporary",
  Recursive = "recursive",
  Inherited = "inherited"
}

export type TFolderAccessFilter = {
  types: TFolderAccessActorType[];
  kinds: FolderAccessKind[];
};

export const EMPTY_FOLDER_ACCESS_FILTER: TFolderAccessFilter = { types: [], kinds: [] };

const TYPE_OPTIONS: { value: TFolderAccessActorType; label: string; icon: React.ReactNode }[] = [
  { value: "user", label: "用户", icon: <UserIcon /> },
  { value: "identity", label: "机器身份", icon: <BotIcon /> }
];

const KIND_OPTIONS: { value: FolderAccessKind; label: string; icon: React.ReactNode }[] = [
  { value: FolderAccessKind.Admin, label: "管理员", icon: <ShieldIcon /> },
  { value: FolderAccessKind.ProjectRole, label: "项目角色", icon: <UsersIcon /> },
  { value: FolderAccessKind.FolderGrant, label: "文件夹授权", icon: <FolderIcon /> },
  { value: FolderAccessKind.Override, label: "覆盖项目角色", icon: <ShieldIcon /> },
  { value: FolderAccessKind.Temporary, label: "临时", icon: <ClockIcon /> },
  { value: FolderAccessKind.Recursive, label: "应用于子文件夹", icon: <FolderTreeIcon /> },
  { value: FolderAccessKind.Inherited, label: "继承自根目录", icon: <CornerLeftUpIcon /> }
];

const kindsOf = (actor: TFolderAccessActor) => {
  const kinds: FolderAccessKind[] = [];
  if (actor.isProjectAdmin) kinds.push(FolderAccessKind.Admin);
  else if (actor.access || actor.inheritedAccess) kinds.push(FolderAccessKind.FolderGrant);
  else kinds.push(FolderAccessKind.ProjectRole);
  if (actor.access && actor.roles.length > 0) kinds.push(FolderAccessKind.Override);
  if ((actor.access ?? actor.inheritedAccess)?.isTemporary) kinds.push(FolderAccessKind.Temporary);
  if (actor.access?.isPermissionRecursive) kinds.push(FolderAccessKind.Recursive);
  if (!actor.access && actor.inheritedAccess) kinds.push(FolderAccessKind.Inherited);
  return kinds;
};

// an actor matches when it fits any selected type and any selected access kind; an empty group
// does not filter
export const matchesFolderAccessFilter = (
  actor: TFolderAccessActor,
  { types, kinds }: TFolderAccessFilter
) =>
  (!types.length || types.includes(actor.type)) &&
  (!kinds.length || kindsOf(actor).some((kind) => kinds.includes(kind)));

const toggle = <T,>(values: T[], value: T) =>
  values.includes(value) ? values.filter((v) => v !== value) : [...values, value];

type Props = {
  value: TFolderAccessFilter;
  onChange: (value: TFolderAccessFilter) => void;
};

export const FolderAccessFilter = ({ value, onChange }: Props) => {
  const isActive = Boolean(value.types.length || value.kinds.length);

  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <IconButton
              aria-label="筛选访问权限"
              size="md"
              variant={isActive ? "project" : "outline"}
            >
              <FilterIcon />
            </IconButton>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent>筛选访问权限</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel>类型</DropdownMenuLabel>
        {TYPE_OPTIONS.map((option) => (
          <DropdownMenuCheckboxItem
            key={option.value}
            checked={value.types.includes(option.value)}
            onClick={(e) => {
              e.preventDefault();
              onChange({ ...value, types: toggle(value.types, option.value) });
            }}
          >
            {option.icon}
            {option.label}
          </DropdownMenuCheckboxItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuLabel>访问</DropdownMenuLabel>
        {KIND_OPTIONS.map((option) => (
          <DropdownMenuCheckboxItem
            key={option.value}
            checked={value.kinds.includes(option.value)}
            onClick={(e) => {
              e.preventDefault();
              onChange({ ...value, kinds: toggle(value.kinds, option.value) });
            }}
          >
            {option.icon}
            {option.label}
          </DropdownMenuCheckboxItem>
        ))}
        {isActive && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => onChange(EMPTY_FOLDER_ACCESS_FILTER)}>
              清除筛选
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
