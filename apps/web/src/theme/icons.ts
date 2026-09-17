// Central icon registry — every name from the handoff's icon inventory
// (website + admin portal, plus the design system's own component-internal
// icons), mapped to its lucide-react export. lucide-react is pinned to
// 0.428.0 to match lucide-static@0.428.0 exactly (the version the design
// bundle's Icon component references via CDN mask-image — verified here as
// real SVG components instead, never fetched from unpkg at runtime).
import {
  Archive,
  ArrowLeft,
  Banknote,
  Check,
  ChevronRight,
  CircleAlert,
  Clock,
  Contact,
  Copy,
  Download,
  Info,
  KeyRound,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Navigation,
  Package,
  ScanEye,
  Search,
  TriangleAlert,
  Upload,
  UploadCloud,
  UserPlus,
  Users,
  Volume2,
  X,
  type LucideIcon,
} from "lucide-react";

export const icons = {
  archive: Archive,
  "arrow-left": ArrowLeft,
  banknote: Banknote,
  check: Check,
  "chevron-right": ChevronRight,
  "circle-alert": CircleAlert,
  clock: Clock,
  contact: Contact,
  copy: Copy,
  download: Download,
  info: Info,
  "key-round": KeyRound,
  "layout-dashboard": LayoutDashboard,
  "log-out": LogOut,
  "map-pin": MapPin,
  menu: Menu,
  navigation: Navigation,
  package: Package,
  "scan-eye": ScanEye,
  search: Search,
  "triangle-alert": TriangleAlert,
  upload: Upload,
  "upload-cloud": UploadCloud,
  "user-plus": UserPlus,
  users: Users,
  "volume-2": Volume2,
  x: X,
} as const satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof icons;
