import {
  LayoutDashboard,
  Radio,
  Factory,
  Database,
  GitCommitHorizontal,
  Calculator,
  FileSpreadsheet,
  Timer,
  Cpu,
  Power,
  SlidersHorizontal,
  CalendarClock,
  Bell,
  TrendingUp,
  FileDown,
  HeartPulse,
  Wrench,
  Terminal,
  Users,
  History,
  Settings
} from 'lucide-react';

export const NAV_GROUPS = [
  {
    label: 'Monitoring',
    items: [
      { path: '/', label: 'Overview Dashboard', icon: LayoutDashboard },
      { path: '/live', label: 'Live Monitoring', icon: Radio },
      { path: '/tanks', label: 'Tank Monitoring', icon: Database },
      { path: '/pipelines', label: 'Pipeline Monitoring', icon: GitCommitHorizontal },
      { path: '/sensors', label: 'Sensor Monitoring', icon: Cpu },
      { path: '/device-health', label: 'Device Health', icon: HeartPulse }
    ]
  },
  {
    label: 'Operations & Control',
    items: [
      { path: '/pump-control', label: 'Pump Control', icon: Power },
      { path: '/valve-control', label: 'Valve Control', icon: SlidersHorizontal },
      { path: '/sessions', label: 'Filling Sessions', icon: Timer },
      { path: '/scheduling', label: 'Automatic Scheduling', icon: CalendarClock },
      { path: '/industries', label: 'Industry Management', icon: Factory },
      { path: '/commands', label: 'Command History', icon: Terminal }
    ]
  },
  {
    label: 'Analytics & Records',
    items: [
      { path: '/water-calculation', label: 'Water Calculation', icon: Calculator },
      { path: '/water-records', label: 'Water Records', icon: FileSpreadsheet },
      { path: '/analytics', label: 'Analytics & Prediction', icon: TrendingUp },
      { path: '/reports', label: 'Reports & Exports', icon: FileDown },
      { path: '/alerts', label: 'Alerts & Notifications', icon: Bell }
    ]
  },
  {
    label: 'Maintenance & Admin',
    items: [
      { path: '/maintenance', label: 'Maintenance', icon: Wrench },
      { path: '/users', label: 'User Management', icon: Users, roles: ['admin'] },
      { path: '/activity-logs', label: 'Activity Logs', icon: History },
      { path: '/settings', label: 'Settings', icon: Settings }
    ]
  }
];
