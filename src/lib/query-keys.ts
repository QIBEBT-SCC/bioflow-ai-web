import type { AgentScope } from '@/app/actions/agent'
import type { AgentArtifact } from '@/types/agent-artifact'
import type { CodeNodeType } from '@/types/code'
import type { ProjectSort } from '@/types/project'
import type { WorkflowType } from '@/types/workflow'
import type { WorkflowRunStatusV2 } from '@/types/workflow-v2'

export const authQueryKeys = {
  me: () => ['auth', 'me'] as const,
}

export const userQueryKeys = {
  all: ['users'] as const,
}

export const projectQueryKeys = {
  all: ['projects'] as const,
  list: (
    offset: number,
    limit: number,
    filter?: string,
    sort?: ProjectSort,
    search?: string,
    tagId?: number | null,
  ) => ['projects', offset, limit, filter, sort, search, tagId] as const,
  recent: (limit: number) => ['projects', 'recent', limit] as const,
  detail: (id: string) => ['projects', id] as const,
  tags: () => ['project-tags'] as const,
  workflowsAll: (projectId: string) =>
    ['projects', projectId, 'workflows'] as const,
  workflows: (projectId: string, offset: number, limit: number) =>
    ['projects', projectId, 'workflows', offset, limit] as const,
  runsAll: (projectId: string) => ['projects', projectId, 'runs'] as const,
  runs: (
    projectId: string,
    workflowUid: string | null,
    offset: number,
    limit: number,
  ) => ['projects', projectId, 'runs', workflowUid, offset, limit] as const,
  runCount: (projectId: string) =>
    ['projects', projectId, 'runs', 'count'] as const,
  runStats: (projectId: string) =>
    ['projects', projectId, 'runs', 'stats'] as const,
  runDetail: (projectId: string, runUid: string) =>
    ['projects', projectId, 'runs', runUid] as const,
}

export const sampleQueryKeys = {
  project: (projectId: string) => ['samples', projectId] as const,
  list: (projectId: string, offset: number, limit: number) =>
    ['samples', projectId, offset, limit] as const,
  page: (projectId: string, offset: number, limit: number) =>
    ['samples', projectId, 'page', offset, limit] as const,
  count: (projectId: string) => ['samples', projectId, 'count'] as const,
  detail: (projectId: string, sampleUid: string) =>
    ['samples', projectId, sampleUid] as const,
  files: (projectId: string, sampleUid: string) =>
    ['samples', projectId, sampleUid, 'files'] as const,
  fileMappingsAll: (projectId: string) =>
    ['projectFileMappings', projectId] as const,
  fileMapping: (projectId: string, keyword: string) =>
    ['projectFileMappings', projectId, keyword] as const,
}

export const workflowQueryKeys = {
  all: ['workflows'] as const,
  list: (
    offset: number,
    limit: number,
    wfType?: WorkflowType,
    query: string = '',
  ) => ['workflows', offset, limit, wfType, query] as const,
  search: (query: string, limit: number) =>
    ['workflows', 'search', query, limit] as const,
  detail: (uid: string) => ['workflow', uid] as const,
  count: () => ['workflowCount'] as const,
}

export const runQueryKeys = {
  all: ['runs'] as const,
  list: (offset: number, limit: number) => ['runs', offset, limit] as const,
  monitor: (offset: number, limit: number, status?: WorkflowRunStatusV2) =>
    ['runs', 'monitor', offset, limit, status] as const,
  count: () => ['runCount'] as const,
  stats: () => ['runStats'] as const,
  detail: (uid: string) => ['run', uid] as const,
  parent: (parentRunUid: string) => ['run-parent', parentRunUid] as const,
  files: (runUid: string, generation?: number) =>
    ['runFiles', runUid, generation] as const,
  foreachItemsAll: ['foreach-items'] as const,
  foreachItems: (runUid: string, nodeUid: string, offset: number) =>
    ['foreach-items', runUid, nodeUid, offset] as const,
}

export const nodeRunQueryKeys = {
  all: ['node-runs'] as const,
  recent: (hours: number) => ['node-runs', 'recent', hours] as const,
  byRun: (runUid: string) => ['node-runs', 'run', runUid] as const,
  detail: (uid: string) => ['node-runs', uid] as const,
  monitor: (uid: string) => ['node-runs', uid, 'monitor'] as const,
  log: (uid: string) => ['node-runs', uid, 'log'] as const,
  logStream: (uid: string) => ['node-run-log', uid] as const,
}

export const toolQueryKeys = {
  listAll: ['toolList'] as const,
  list: (offset: number, limit: number) => ['toolList', offset, limit] as const,
  groups: () => ['toolGroupList'] as const,
  groupToolsAll: ['groupTools'] as const,
  groupTools: (parentId?: number) => ['groupTools', parentId] as const,
  searchAll: ['searchTools'] as const,
  search: (name: string, offset: number, limit: number) =>
    ['searchTools', name, offset, limit] as const,
  tags: () => ['toolTagList'] as const,
  detail: (uid: string) => ['tool', uid] as const,
  arg: (uid: string) => ['toolArg', uid] as const,
  usageAll: ['toolUsage'] as const,
  usage: (
    uid: string,
    workflowOffset: number,
    runOffset: number,
    limit: number,
  ) => ['toolUsage', uid, workflowOffset, runOffset, limit] as const,
  imagesAll: ['images'] as const,
  images: (name: string, offset: number, limit: number) =>
    ['images', name, offset, limit] as const,
  imageListAll: ['imageList'] as const,
  imageList: (offset: number, limit: number) =>
    ['imageList', offset, limit] as const,
  imageDetail: (uid: string) => ['image', uid] as const,
}

export const toolMemoryQueryKeys = {
  all: ['tool-memories'] as const,
  list: (toolUid: string | undefined, offset: number, limit: number) =>
    ['tool-memories', 'list', toolUid, offset, limit] as const,
  byTool: (toolUid: string) => ['tool-memories', 'tool', toolUid] as const,
  detail: (uid: string | null) => ['tool-memories', 'detail', uid] as const,
}

export const databaseQueryKeys = {
  all: ['databases'] as const,
  listAll: ['databases', 'list'] as const,
  list: (offset: number, limit: number) =>
    ['databases', 'list', offset, limit] as const,
  searchAll: ['databases', 'search'] as const,
  search: (name: string, offset: number, limit: number) =>
    ['databases', 'search', name, offset, limit] as const,
  detail: (id: number) => ['database', id] as const,
}

export const genomeQueryKeys = {
  listAll: ['genomes', 'list'] as const,
  list: (offset: number) => ['genomes', 'list', offset] as const,
  count: () => ['genomes', 'count'] as const,
  search: (q: string) => ['genomes', 'search', q] as const,
  detail: (id: number | null) => ['genome', id] as const,
}

export const codeQueryKeys = {
  all: ['codes'] as const,
  list: (
    query: string,
    nodeType: CodeNodeType | undefined,
    offset: number,
    limit: number,
  ) => ['codes', query, nodeType, offset, limit] as const,
  detail: (uid: string) => ['code', uid] as const,
}

export const skillQueryKeys = {
  catalog: () => ['skill-catalog'] as const,
  detail: (agentName: string, skillName: string) =>
    ['skill', agentName, skillName] as const,
  resource: (agentName: string, skillName: string, resourcePath: string) =>
    ['skill-resource', agentName, skillName, resourcePath] as const,
}

export const notificationQueryKeys = {
  channels: () => ['notification-channels'] as const,
  events: () => ['notification-events'] as const,
}

export const settingQueryKeys = {
  providers: () => ['llm-providers'] as const,
  models: () => ['llm-models'] as const,
  providerModelsAll: ['llm-provider-models'] as const,
  providerModels: (providerId: number) =>
    ['llm-provider-models', providerId] as const,
  provider: (id: number) => ['llm-provider', id] as const,
  model: (id: number) => ['llm-model', id] as const,
  settings: () => ['llm-settings'] as const,
  statsOverview: (params?: { start_date?: string; end_date?: string }) =>
    ['llm-statistics-overview', params] as const,
  statsDetails: (params: {
    start_date?: string
    end_date?: string
    limit?: number
    offset?: number
  }) => ['llm-statistics-details', params] as const,
}

export const libraryQueryKeys = {
  all: ['library'] as const,
  stats: () => ['library', 'stats'] as const,
  taxonomy: (limit: number = 36) => ['library', 'taxonomy', limit] as const,
  recentMemories: () => ['library', 'recent-memories'] as const,
  browser: (tab: string, debouncedQuery?: string) =>
    debouncedQuery !== undefined
      ? (['library', 'browser', tab, debouncedQuery] as const)
      : (['library', 'browser', tab] as const),
}

export const agentQueryKeys = {
  all: ['agent-sessions'] as const,
  lists: () => ['agent-sessions', 'list'] as const,
  list: (scope: AgentScope, limit: number) =>
    ['agent-sessions', 'list', scope, limit] as const,
  session: (id: string) => ['agent-sessions', 'detail', id] as const,
  messages: (id: string) =>
    ['agent-sessions', 'detail', id, 'messages'] as const,
  runs: (id: string) => ['agent-sessions', 'detail', id, 'runs'] as const,
  runsRoot: ['agent-runs'] as const,
  run: (id: string) => ['agent-runs', id] as const,
  events: (id: string) => ['agent-runs', id, 'events'] as const,
}

export const agentArtifactQueryKeys = {
  project: (projectId: string) =>
    ['projects', projectId, 'agent-files'] as const,
  run: (runId: string) => ['agent-runs', runId, 'artifacts'] as const,
  content: (file: AgentArtifact) =>
    [
      'projects',
      String(file.project_id),
      'agent-files',
      file.id,
      file.revision,
    ] as const,
}

export const downstreamQueryKeys = {
  all: ['downstream'] as const,
  list: (projectId: string | number) =>
    ['downstream', String(projectId)] as const,
  detail: (projectId: string | number, wfUid: string) =>
    ['downstream', String(projectId), wfUid] as const,
  availableInputs: (projectId: string | number) =>
    ['downstream', String(projectId), 'available-inputs'] as const,
  runs: (projectId: string | number, wfUid: string) =>
    ['downstream', String(projectId), wfUid, 'runs'] as const,
  run: (projectId: string | number, wfUid: string, runUid: string) =>
    ['downstream', String(projectId), wfUid, 'runs', runUid] as const,
  logsPrefix: (projectId: string | number, wfUid: string) =>
    ['downstream', String(projectId), wfUid, 'log'] as const,
  nodeLog: (
    projectId: string | number,
    wfUid: string,
    runUid: string,
    nodeId: string,
  ) => ['downstream', String(projectId), wfUid, 'log', runUid, nodeId] as const,
  outputs: (projectId: string | number, wfUid: string) =>
    ['downstream', String(projectId), wfUid, 'outputs'] as const,
  nodeTablePreview: (
    projectId: string | number,
    wfUid: string,
    nodeId: string,
    cacheKey: string,
  ) =>
    [
      'downstream',
      String(projectId),
      wfUid,
      'table-preview',
      nodeId,
      cacheKey,
    ] as const,
}
