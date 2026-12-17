import type { LucideIcon } from 'lucide-react';
import type { AdminSection } from '@/lib/auth/adminSections';
import type { PermissionKey } from '@/lib/auth/permissions';
import {
  Activity,
  AlertTriangle,
  Banknote,
  BarChart3,
  BellOff,
  Boxes,
  Building2,
  ChefHat,
  ClipboardCheck,
  ClipboardList,
  Cookie,
  Cpu,
  Flag,
  FolderOpen,
  GitCompareArrows,
  HandCoins,
  HardHat,
  HelpCircle,
  Inbox,
  LayoutDashboard,
  Lightbulb,
  ListChecks,
  Mail,
  MailPlus,
  MapPinned,
  Megaphone,
  MessageCircle,
  MessageSquare,
  MessageSquareQuote,
  MonitorSmartphone,
  Package,
  PackageSearch,
  Palette,
  Plug,
  Receipt,
  Scale,
  ScrollText,
  Search,
  Settings,
  Share2,
  Ticket,
  Gift,
  TrendingUp,
  Truck,
  Tv,
  UserCog,
  Users,
  Warehouse,
  Wrench,
} from 'lucide-react';

/**
 * The Admin Portal's real navigation — every entry here has a real,
 * working page behind it today. Deliberately not pre-populated with
 * the full eventual section list (Orders, Products, Inventory, ...):
 * each one is added to this array in the same change that ships its
 * real page, never before, so the sidebar never links to something
 * that isn't actually built yet.
 */
/**
 * Which part of running the business a page belongs to (§ Admin mobile
 * UX overhaul). Twenty-six equally-weighted links is a wall to scan on
 * a desktop rail and unusable in a phone drawer, where the last third
 * sits below the fold — grouping turns "read every label" into "pick a
 * heading, then pick a page".
 *
 * Ordered by how often a working day touches them: what happened, what
 * was ordered, what has to ship, who bought it, who promoted it, the
 * money, then the things that are set up once and rarely revisited.
 */
export type AdminNavGroup =
  | 'Overview'
  | 'Orders & delivery'
  | 'Catalogue & stock'
  | 'Vending'
  | 'Customers'
  | 'Creators'
  | 'Money'
  | 'Marketing'
  | 'System';

export const ADMIN_NAV_GROUP_ORDER: AdminNavGroup[] = [
  'Overview',
  'Orders & delivery',
  'Catalogue & stock',
  'Vending',
  'Customers',
  'Creators',
  'Money',
  'Marketing',
  'System',
];

export interface AdminNavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Which per-workspace toggle (§ Staff access control) gates this page — absent means every staff member with Admin Portal access sees it (Dashboard, Analytics, Staff). */
  section?: AdminSection;
  /**
   * A compact name for the phone's bottom bar, where a slot is about
   * a fifth of the screen. Only set where the full label would be
   * truncated there; everywhere else (sidebar, drawer, search) keeps
   * `label`, which stays the unambiguous one.
   */
  shortLabel?: string;
  group: AdminNavGroup;
  /**
   * Reachable from the phone's bottom bar without opening the drawer
   * (§ Admin mobile UX overhaul). Reserved for the handful of pages a
   * working day returns to constantly — every other page is one tap
   * further, behind "More".
   */
  quickAccess?: true;
}

export const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  { href: '/admin', label: 'Dashboard', icon: LayoutDashboard, group: 'Overview', quickAccess: true },
  { href: '/admin/analytics', label: 'Analytics', icon: BarChart3, group: 'Overview' },

  { href: '/admin/orders', label: 'Orders', icon: ClipboardList, section: 'orders', group: 'Orders & delivery', quickAccess: true },
  { href: '/admin/deliveries', label: 'Deliveries', icon: Truck, section: 'orders', group: 'Orders & delivery', quickAccess: true },
  { href: '/admin/fulfillment-batches', label: 'Fulfillment batches', shortLabel: 'Batches', icon: PackageSearch, section: 'orders', group: 'Orders & delivery', quickAccess: true },
  { href: '/admin/delivery-zones', label: 'Delivery zones', icon: MapPinned, section: 'orders', group: 'Orders & delivery' },
  { href: '/admin/fulfilment-costs', label: 'Fulfilment costs', shortLabel: 'Costs', icon: Receipt, section: 'orders', group: 'Orders & delivery' },

  { href: '/admin/products', label: 'Products', icon: Package, section: 'orders', group: 'Catalogue & stock' },
  { href: '/admin/inventory', label: 'Inventory', icon: Boxes, section: 'orders', group: 'Catalogue & stock' },
  { href: '/admin/snack-items', label: 'Snacks', icon: Cookie, section: 'orders', group: 'Catalogue & stock' },
  { href: '/admin/recipes', label: 'Box recipes', shortLabel: 'Recipes', icon: ChefHat, section: 'orders', group: 'Catalogue & stock' },
  { href: '/admin/purchase-orders', label: 'Purchase orders', icon: ClipboardCheck, section: 'orders', group: 'Catalogue & stock' },
  { href: '/admin/suppliers', label: 'Suppliers', icon: Warehouse, section: 'orders', group: 'Catalogue & stock' },

  { href: '/admin/vending', label: 'Vending Machines', shortLabel: 'Vending', icon: Cpu, section: 'vending', group: 'Vending' },
  { href: '/admin/vending/alerts', label: 'Alert Center', shortLabel: 'Alerts', icon: AlertTriangle, section: 'vending', group: 'Vending' },
  { href: '/admin/vending/kiosk-screen', label: 'Machine Screen', shortLabel: 'Screen', icon: MonitorSmartphone, section: 'vending', group: 'Vending' },
  { href: '/admin/vending/kiosk-design', label: 'Screen Design', shortLabel: 'Design', icon: Palette, section: 'vending', group: 'Vending' },
  { href: '/admin/vending/advertising', label: 'Advertising', shortLabel: 'Ads', icon: Tv, section: 'vending', group: 'Vending' },
  { href: '/admin/vending/restock', label: 'Restock Command Center', shortLabel: 'Restock', icon: PackageSearch, section: 'vending', group: 'Vending' },
  { href: '/admin/vending/maintenance', label: 'Maintenance', icon: Wrench, section: 'vending', group: 'Vending' },
  { href: '/admin/vending/technicians', label: 'Technicians', icon: HardHat, section: 'vending', group: 'Vending' },
  { href: '/admin/vending/leads', label: 'Leads', icon: Inbox, section: 'vending', group: 'Vending' },
  { href: '/admin/vending/partners', label: 'Machine Owners', shortLabel: 'Owners', icon: Banknote, section: 'vending', group: 'Vending' },
  { href: '/admin/vending/invoices', label: 'Owner Invoices', shortLabel: 'Invoices', icon: Receipt, section: 'vending', group: 'Vending' },
  { href: '/admin/vending/intelligence', label: 'Network Intelligence', shortLabel: 'Intelligence', icon: BarChart3, section: 'vending', group: 'Vending' },
  { href: '/admin/vending/locations', label: 'Locations', icon: Building2, section: 'vending', group: 'Vending' },
  { href: '/admin/vending/intelligence/locations', label: 'Location Intelligence', shortLabel: 'Location insights', icon: MapPinned, section: 'vending', group: 'Vending' },
  { href: '/admin/vending/intelligence/products', label: 'Product Intelligence', shortLabel: 'Products', icon: TrendingUp, section: 'vending', group: 'Vending' },
  { href: '/admin/vending/intelligence/recommendations', label: 'Recommendations', icon: Lightbulb, section: 'vending', group: 'Vending' },
  { href: '/admin/vending/sales', label: 'Sales', icon: HandCoins, section: 'vending', group: 'Vending' },
  { href: '/admin/vending/sales/review', label: 'Sales to Review', shortLabel: 'Review', icon: ListChecks, section: 'vending', group: 'Vending' },
  { href: '/admin/vending/trace', label: 'Trace a Sale', shortLabel: 'Trace', icon: Search, section: 'vending', group: 'Vending' },
  { href: '/admin/vending/reconciliation', label: 'Payment Reconciliation', shortLabel: 'Reconciliation', icon: GitCompareArrows, section: 'vending', group: 'Vending' },
  { href: '/admin/vending/integrations', label: 'Machine Integrations', shortLabel: 'Integrations', icon: Plug, section: 'vending', group: 'Vending' },

  { href: '/admin/conversations', label: 'Conversations', icon: MessageCircle, section: 'conversations', group: 'Customers' },
  { href: '/admin/customers', label: 'Customers', icon: Users, section: 'marketing', group: 'Customers' },
  { href: '/admin/reviews', label: 'Reviews', icon: MessageSquareQuote, section: 'marketing', group: 'Customers' },

  { href: '/admin/creators', label: 'Creators', icon: Megaphone, section: 'marketing', group: 'Creators' },
  { href: '/admin/campaigns', label: 'Campaigns', icon: Flag, section: 'marketing', group: 'Creators' },
  { href: '/admin/referrals', label: 'Referrals', icon: Share2, section: 'marketing', group: 'Creators' },

  { href: '/admin/withdrawals', label: 'Withdrawals', icon: Banknote, section: 'finance', group: 'Money' },
  { href: '/admin/reconciliation', label: 'Reconciliation', icon: Scale, section: 'finance', group: 'Money' },

  { href: '/admin/discount-codes', label: 'Discount codes', shortLabel: 'Discounts', icon: Ticket, section: 'marketing', group: 'Marketing' },
  { href: '/admin/secret-santa', label: 'Secret Santa', icon: Gift, section: 'marketing', group: 'Marketing' },
  { href: '/admin/faqs', label: 'FAQ', icon: HelpCircle, section: 'marketing', group: 'Marketing' },
  { href: '/admin/marketing-emails', label: 'Marketing Emails', icon: Mail, section: 'marketing', group: 'Marketing' },
  { href: '/admin/marketing-sms', label: 'Marketing SMS', shortLabel: 'SMS', icon: MessageSquare, section: 'marketing', group: 'Marketing' },
  { href: '/admin/sms-opt-outs', label: 'SMS opt-outs', shortLabel: 'Opt-outs', icon: BellOff, section: 'marketing', group: 'Marketing' },
  { href: '/admin/notification-templates', label: 'Notification Templates', icon: MailPlus, section: 'marketing', group: 'Marketing' },

  { href: '/admin/storage', label: 'Storage', icon: FolderOpen, section: 'operations', group: 'System' },
  { href: '/admin/operations', label: 'Operations', icon: Activity, section: 'operations', group: 'System' },
  { href: '/admin/audit-logs', label: 'Audit logs', icon: ScrollText, section: 'operations', group: 'System' },
  { href: '/admin/staff', label: 'Users & permissions', shortLabel: 'Users', icon: UserCog, group: 'System' },
  { href: '/admin/settings', label: 'Settings', icon: Settings, section: 'operations', group: 'System' },
];

/**
 * The permission a page needs before it appears in the menu
 * (`lib/auth/permissions.ts`). A page missing from this list shows for
 * anyone who can open its section.
 */
export const NAV_PERMISSION: Record<string, PermissionKey> = {
  '/admin/orders': 'orders.view',
  '/admin/deliveries': 'orders.view',
  '/admin/fulfillment-batches': 'logistics.manage',
  '/admin/delivery-zones': 'logistics.view',
  '/admin/fulfilment-costs': 'orders.costs.bulk',
  '/admin/products': 'products.view',
  '/admin/inventory': 'products.view',
  '/admin/snack-items': 'products.view',
  '/admin/recipes': 'products.view',
  '/admin/purchase-orders': 'procurement.manage',
  '/admin/suppliers': 'procurement.manage',
  '/admin/vending': 'machines.view',
  '/admin/vending/alerts': 'alerts.view',
  '/admin/vending/kiosk-screen': 'machine_screen.manage',
  '/admin/vending/kiosk-design': 'kiosk.view',
  '/admin/vending/advertising': 'advertising.view',
  '/admin/vending/restock': 'restock.view',
  '/admin/vending/maintenance': 'maintenance.view',
  '/admin/vending/technicians': 'maintenance.view',
  '/admin/vending/leads': 'owners.view',
  '/admin/vending/partners': 'owners.view',
  '/admin/vending/invoices': 'owner_finance.view',
  '/admin/vending/locations': 'locations.view',
  '/admin/vending/intelligence': 'analytics.vending.view',
  '/admin/vending/intelligence/locations': 'analytics.vending.view',
  '/admin/vending/intelligence/products': 'analytics.vending.view',
  '/admin/vending/intelligence/recommendations': 'analytics.vending.view',
  '/admin/vending/sales': 'sales.view',
  '/admin/vending/sales/review': 'sales.view',
  '/admin/vending/trace': 'sales.view',
  '/admin/vending/reconciliation': 'sales.view',
  '/admin/vending/integrations': 'integrations.view',
  '/admin/conversations': 'support.conversations.handle',
  '/admin/customers': 'customers.view',
  '/admin/reviews': 'content.manage',
  '/admin/creators': 'creators.manage',
  '/admin/campaigns': 'marketing.campaigns.manage',
  '/admin/referrals': 'marketing.campaigns.manage',
  '/admin/analytics': 'finance.view',
  '/admin/withdrawals': 'finance.view',
  '/admin/reconciliation': 'finance.view',
  '/admin/discount-codes': 'marketing.discounts.manage',
  '/admin/secret-santa': 'marketing.campaigns.manage',
  '/admin/faqs': 'content.manage',
  '/admin/marketing-emails': 'marketing.messages.manage',
  '/admin/marketing-sms': 'marketing.messages.manage',
  '/admin/sms-opt-outs': 'marketing.optouts.manage',
  '/admin/notification-templates': 'settings.notifications.manage',
  '/admin/storage': 'settings.view',
  '/admin/operations': 'settings.view',
  '/admin/audit-logs': 'audit.view',
  '/admin/staff': 'users.manage',
  '/admin/settings': 'settings.view',
};

/**
 * Filters the nav for a session's actual access. `visibleSections: null`
 * means every section; `permissions: null` means every permission (a
 * super admin). A page shows when its section is open and, if it names a
 * permission, the person holds it.
 */
export function visibleNavItems(visibleSections: AdminSection[] | null, permissions: readonly string[] | null = null): AdminNavItem[] {
  return ADMIN_NAV_ITEMS.filter((item) => {
    if (visibleSections !== null && item.section && !visibleSections.includes(item.section)) return false;
    const needed = NAV_PERMISSION[item.href];
    return !needed || permissions === null || permissions.includes(needed);
  });
}

/**
 * The same items, bucketed by group and keeping array order within
 * each. Empty groups are dropped rather than rendered as a heading
 * with nothing under it — a restricted staff member should see a
 * shorter menu, never a hollow one.
 */
export function groupedNavItems(
  items: AdminNavItem[],
): { group: AdminNavGroup; items: AdminNavItem[] }[] {
  return ADMIN_NAV_GROUP_ORDER.map((group) => ({
    group,
    items: items.filter((item) => item.group === group),
  })).filter((entry) => entry.items.length > 0);
}

/**
 * What the phone's bottom bar offers directly. Capped so the row never
 * becomes a scrolling strip of tiny targets — the cap is a layout
 * constraint, not a preference, since a fifth slot always belongs to
 * "More".
 */
export const MAX_QUICK_ACCESS_ITEMS = 4;

export function quickAccessNavItems(items: AdminNavItem[]): AdminNavItem[] {
  return items.filter((item) => item.quickAccess).slice(0, MAX_QUICK_ACCESS_ITEMS);
}

/** `/admin` only matches its own page exactly; every other section also matches its own detail sub-routes (e.g. `/admin/orders/abc123`). */
export function isNavItemActive(pathname: string, href: string): boolean {
  return href === '/admin' ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
}
