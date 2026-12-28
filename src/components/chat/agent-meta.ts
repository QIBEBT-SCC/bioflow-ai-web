import {
  BarChart3Icon,
  BotIcon,
  ClipboardListIcon,
  type LucideIcon,
  MessageSquareTextIcon,
  PencilRulerIcon,
  SparklesIcon,
  WrenchIcon,
} from 'lucide-react'
import type { AgentName, SelectableAgentName } from '@/types/agent'

/** Display order of agents in command menus and the empty state. */
export const AGENT_NAMES: SelectableAgentName[] = [
  'project-planner',
  'workflow-editor',
  'downstream-builder',
  'workflow-assistant',
  'tool-generator',
]

export const AGENT_ICONS: Record<AgentName, LucideIcon> = {
  auto: SparklesIcon,
  'auto-executor': BotIcon,
  'workflow-editor': PencilRulerIcon,
  'workflow-assistant': MessageSquareTextIcon,
  'downstream-builder': BarChart3Icon,
  'project-planner': ClipboardListIcon,
  'tool-generator': WrenchIcon,
}
