import {
  LayoutDashboard,
  Package,
  Layers,
  ShoppingBag,
  Users,
  Tag,
  MailQuestion,
  Settings,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react';
import { PATHS } from '@/lib/paths';

export interface AdminNavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
}

export interface AdminNavSection {
  title: string;
  items: AdminNavItem[];
}

export const ADMIN_NAV_SECTIONS: AdminNavSection[] = [
  {
    title: 'Overview',
    items: [
      { href: PATHS.admin.dashboard, label: 'Dashboard', icon: LayoutDashboard, exact: true },
      { href: PATHS.admin.auditLog, label: 'Audit Log', icon: ShieldCheck },
    ],
  },
  {
    title: 'Catalog',
    items: [
      { href: PATHS.admin.products, label: 'Paintings', icon: Package },
      { href: PATHS.admin.categories, label: 'Categories', icon: Layers },
    ],
  },
  {
    title: 'Orders & Sales',
    items: [
      { href: PATHS.admin.orders, label: 'Orders & Shipments', icon: ShoppingBag },
      { href: PATHS.admin.coupons, label: 'Coupons', icon: Tag },
    ],
  },
  {
    title: 'Customers',
    items: [
      { href: PATHS.admin.customers, label: 'Accounts', icon: Users },
      { href: PATHS.admin.enquiries, label: 'Inquiries', icon: MailQuestion },
    ],
  },
  {
    title: 'System',
    items: [
      { href: PATHS.admin.settings, label: 'Gallery Settings', icon: Settings },
    ],
  },
];
