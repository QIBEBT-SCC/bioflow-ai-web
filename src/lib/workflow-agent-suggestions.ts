import type { AgentName, AgentRun } from '@/types/agent'

type WorkflowSuggestionAgent = Extract<
  AgentName,
  'workflow-assistant' | 'workflow-editor'
>

export function getSuggestedWorkflowAgent(
  runs: AgentRun[],
  sourceRunUid: string,
): WorkflowSuggestionAgent | null {
  const completed = runs.filter(
    (run) =>
      run.status === 'completed' &&
      run.result_payload?.source_run_uid === sourceRunUid,
  )
  if (completed.some((run) => run.agent_name === 'workflow-editor')) return null
  const hasDiagnosis = completed.some(
    (run) =>
      run.agent_name === 'workflow-assistant' &&
      Boolean(run.result_payload?.diagnosis_path?.trim()),
  )
  return hasDiagnosis ? 'workflow-editor' : 'workflow-assistant'
}

/** Offer a build until the editor creates a workflow after the latest plan. */
export function shouldSuggestBuild(runs: AgentRun[], hasProjectPlan: boolean) {
  if (!hasProjectPlan) return false
  const plannedAt = runs
    .filter(
      (run) =>
        run.agent_name === 'project-planner' && run.status === 'completed',
    )
    .reduce<string | null>(
      (latest, run) =>
        latest === null || run.create_time > latest ? run.create_time : latest,
      null,
    )
  if (plannedAt === null) return false
  return !runs.some(
    (run) =>
      run.agent_name === 'workflow-editor' &&
      run.create_time > plannedAt &&
      Boolean(run.result_payload?.workflow_uids?.length),
  )
}
