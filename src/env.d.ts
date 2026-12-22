import type { DesktopAPI } from './shared/models';
declare global { interface Window { lab: DesktopAPI } }
