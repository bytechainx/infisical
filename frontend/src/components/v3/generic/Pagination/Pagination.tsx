import { ReactElement } from "react";
import {
  ChevronDownIcon,
  ChevronFirstIcon,
  ChevronLastIcon,
  ChevronLeftIcon,
  ChevronRightIcon
} from "lucide-react";
import { twMerge } from "tailwind-merge";

import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger
} from "../Dropdown";
import { IconButton } from "../IconButton";

type PaginationProps = {
  count: number;
  page: number;
  perPage?: number;
  onChangePage: (pageNumber: number) => void;
  onChangePerPage: (newRows: number) => void;
  className?: string;
  perPageList?: number[];
  startAdornment?: ReactElement;
};

const Pagination = ({
  count,
  page = 1,
  perPage = 20,
  onChangePage,
  onChangePerPage,
  perPageList = [10, 20, 50, 100],
  className,
  startAdornment
}: PaginationProps) => {
  const prevPageNumber = Math.max(1, page - 1);
  const canGoPrev = page > 1;

  const upperLimit = Math.ceil(count / perPage);
  const nextPageNumber = Math.min(upperLimit, page + 1);
  const canGoNext = page + 1 <= upperLimit;
  const canGoFirst = page > 1;
  const canGoLast = page < upperLimit;

  return (
    <div
      className={twMerge(
        "flex w-full items-center justify-end px-2 pt-2 text-foreground",
        className
      )}
    >
      {startAdornment}
      <div className={twMerge("mr-4 flex items-center space-x-2", startAdornment && "ml-auto")}>
        <div className="text-xs">
          {(page - 1) * perPage + 1} - {Math.min((page - 1) * perPage + perPage, count)} 共 {count}
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <IconButton variant="ghost" size="xs" aria-label="选择每页行数">
              <ChevronDownIcon />
            </IconButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {perPageList.map((perPageOption) => (
              <DropdownMenuCheckboxItem
                checked={perPageOption === perPage}
                key={`pagination-per-page-options-${perPageOption}`}
                onClick={() => {
                  const totalPages = Math.ceil(count / perPageOption);

                  if (page > totalPages) {
                    onChangePage(totalPages);
                  }

                  onChangePerPage(perPageOption);
                }}
              >
                {perPageOption} 每页行数
              </DropdownMenuCheckboxItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div className="flex items-center space-x-2">
        <IconButton
          variant="ghost"
          size="xs"
          aria-label="转到第一页"
          onClick={() => onChangePage(1)}
          isDisabled={!canGoFirst}
        >
          <ChevronFirstIcon />
        </IconButton>
        <IconButton
          variant="ghost"
          size="xs"
          aria-label="转到上一页"
          onClick={() => onChangePage(prevPageNumber)}
          isDisabled={!canGoPrev}
        >
          <ChevronLeftIcon />
        </IconButton>
        <IconButton
          variant="ghost"
          size="xs"
          aria-label="转到下一页"
          onClick={() => onChangePage(nextPageNumber)}
          isDisabled={!canGoNext}
        >
          <ChevronRightIcon />
        </IconButton>
        <IconButton
          variant="ghost"
          size="xs"
          aria-label="转到最后一页"
          onClick={() => onChangePage(upperLimit)}
          isDisabled={!canGoLast}
        >
          <ChevronLastIcon />
        </IconButton>
      </div>
    </div>
  );
};

export { Pagination, type PaginationProps };
