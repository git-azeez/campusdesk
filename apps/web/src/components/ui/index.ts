/**
 * Barrel for the shared UI kit. Pages import from '@/components/ui'.
 * If a component you need is missing, add it here rather than inlining a
 * one-off in a page — see docs/CONTRACT.md §6.
 */
export { Button, IconButton, buttonVariants, type ButtonProps, type IconButtonProps } from './button';
export { Field, Input, Textarea, Select, Checkbox, Switch, type InputProps, type TextareaProps, type SelectProps } from './field';
export { Badge, StatusBadge, PriorityBadge, Dot, Tag, badgeVariants, type BadgeProps } from './badge';
export { Card, CardHeader, CardBody, CardFooter, StatCard } from './card';
export { Modal, Drawer, ConfirmDialog, type ModalProps, type DrawerProps, type ConfirmDialogProps } from './overlay';
export { Spinner, Skeleton, TableSkeleton, EmptyState, ErrorState, Alert, Avatar } from './feedback';
export { DataTable, Pagination, type Column, type SortValue, type DataTableProps } from './table';
export { Tabs, SegmentedControl, type TabItem } from './tabs';
export { toast, toastUndo, toastError, toastSuccess } from './toast';
