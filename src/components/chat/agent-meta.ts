import {
  BarChart3Icon,
  ClipboardListIcon,
  FlaskConicalIcon,
  HammerIcon,
  type LucideIcon,
  MessageSquareTextIcon,
  SparklesIcon,
  WrenchIcon,
} from 'lucide-react'
import type { AgentName, SelectableAgentName } from '@/types/agent'

/** Display order of agents in command menus and the empty state. */
export const AGENT_NAMES: SelectableAgentName[] = [
  'project-planner',
  'workflow-builder',
  'downstream-builder',
  'workflow-assistant',
  'workflow-fixer',
  'tool-generator',
]

export const AGENT_ICONS: Record<AgentName, LucideIcon> = {
  auto: SparklesIcon,
  'workflow-builder': FlaskConicalIcon,
  'workflow-assistant': MessageSquareTextIcon,
  'workflow-fixer': HammerIcon,
  'downstream-builder': BarChart3Icon,
  'project-planner': ClipboardListIcon,
  'tool-generator': WrenchIcon,
}
