'use client'

import { useQueryClient } from '@tanstack/react-query'
import { cn } from 'cn'
import {
  ArrowDownIcon,
  ArrowUpIcon,
  BotIcon,
  ChevronDownIcon,
  HourglassIcon,
  Loader2Icon,
  MousePointerClickIcon,
  PencilIcon,
  PlusIcon,
  SparklesIcon,
  SquareIcon,
  ZapIcon,
} from 'lucide-react'
import dynamic from 'next/dynamic'
import { useParams } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import type React from 'react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import type { AgentScope } from '@/app/actions/agent'
import { AgentImage } from '@/components/chat/agent-image'
import { AGENT_ICONS, AGENT_NAMES } from '@/components/chat/agent-meta'
import { AgentPDF } from '@/components/chat/agent-pdf'
import {
  AgentRunArtifacts,
  RunTodoQueue,
} from '@/components/chat/agent-run-content'
import { AgentRunTrace } from '@/components/chat/agent-run-trace'
import { AgentWorkflowNode } from '@/components/chat/agent-workflow-node'
import { BioDbAcquisitionChoice } from '@/components/chat/biodb-acquisition-choice'
import { BioDbDownloadApproval } from '@/components/chat/biodb-download-approval'
import { SidebarHistoryMenu } from '@/components/chat/chat-history-menu'
import { ContextUsage } from '@/components/chat/context-usage'
import { DraftAttachments } from '@/components/chat/draft-attachments'
import { InterruptApproval } from '@/components/chat/interrupt-approval'
import type { MessageFileSelection } from '@/components/chat/message-file-dialog'
import { MessageImageGallery } from '@/components/chat/message-image-gallery'
import { MessageMarkdown } from '@/components/chat/message-markdown'
import { PlanApproval } from '@/components/chat/plan-approval'
import { QuestionApproval } from '@/components/chat/question-approval'
import {
  type SlashCommand,
  SlashCommandItem,
  SlashCommandItemDescription,
  SlashCommandItemLabel,
  SlashCommandMenu,
  useSlashCommand,
} from '@/components/chat/slash-commannd'
import { Markdown } from '@/components/markdown'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { AttachmentGroup } from '@/components/ui/attachment'
import { Bubble, BubbleContent } from '@/components/ui/bubble'
import { Button } from '@/components/ui/button'
import { CopyButton } from '@/components/ui/copy-button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from '@/components/ui/input-group'
import { Message, MessageContent } from '@/components/ui/message'
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from '@/components/ui/message-scroller'
import { Skeleton } from '@/components/ui/skeleton'
import {
  useAgentMessages,
  useAgentRun,
  useAgentRunEventHistory,
  useAgentRunEvents,
  useAgentSession,
  useAgentSessionRuns,
  useCancelAgentRun,
  useCreateAgentRun,
  useCreateAgentSession,
  useInfiniteAgentSessions,
  usePauseSessionAutoExecutions,
  useResumeAgentRun,
  useRetryAgentRun,
  useSubmitAgentInput,
} from '@/hooks/use-agent'
import { useProjectAgentArtifacts } from '@/hooks/use-agent-artifact'
import {
  CHAT_ATTACHMENT_ACCEPT,
  useChatAttachments,
} from '@/hooks/use-chat-attachment'
import type { Locale } from '@/i18n/config'
import {
  type AgentInputStatus,
  acceptsAgentInput,
  agentInputStatuses,
} from '@/lib/agent-inputs'
import { ClientApiError } from '@/lib/api-client'
import { agentQueryKeys } from '@/lib/query-keys'
import {
  getSuggestedWorkflowAgent,
  shouldSuggestBuild,
} from '@/lib/workflow-agent-suggestions'
import { useChatSidebarStore } from '@/stores/chat-sidebar-store'
import {
  ACTIVE_AGENT_STATUSES,
  type AgentFileReferencePart,
  type AgentImagePart,
  type AgentMessage,
  type AgentName,
  type AgentPDFPart,
  type AgentRun,
  type AgentWorkflowNodePart,
  type AgentWorkflowNodeReference,
  type ExecutionMode,
  type SelectableAgentName,
  STREAMING_AGENT_STATUSES,
} from '@/types/agent'

const MessageFileDialog = dynamic(() =>
  import('@/components/chat/message-file-dialog').then(
    (mod) => mod.MessageFileDialog,
  ),
)

interface NodeAttachmentProps {
  workflowUid?: string
  hasUnsavedChangesAction?: () => boolean
  nodeAttachment?: AgentWorkflowNodePart | null
  sourceGeneration?: number
  onRemoveNodeAction?: () => void
  onNodeSentAction?: (node: AgentWorkflowNodePart) => void
  onSessionCreatedAction?: (sessionId: string) => void
}

type AgentSlashCommand = SlashCommand & {
  key: SelectableAgentName
}

function parseAgentCommand(value: string, commands: AgentSlashCommand[]) {
  const match = /^\/([\w-]+)(?:\s+([\s\S]*))?$/.exec(value)
  if (!match) return null
  const command = commands.find((candidate) => candidate.key === match[1])
  if (!command) return null
  return { command, prompt: match[2] ?? '' }
}

type AttachmentPart = AgentImagePart | AgentPDFPart | AgentWorkflowNodePart

function MessageAttachment({ part }: { part: AttachmentPart }) {
  if (part.type === 'image') return <AgentImage image={part} />
  if (part.type === 'pdf') return <AgentPDF pdf={part} />
  return <AgentWorkflowNode node={part} />
}

function attachmentKey(part: AttachmentPart) {
  if (part.type === 'image') return `image-${part.id}`
  if (part.type === 'pdf') return `pdf-${part.id}`
  return `node-${part.run_uid}-${part.node_id}`
}

function ChatMessage({
  message,
  projectId,
  onOpenFile,
  inputStatus,
  isSubmittingEdit = false,
  onEditSubmit,
}: {
  message: AgentMessage
  projectId?: string
  onOpenFile?: (selection: MessageFileSelection) => void
  inputStatus?: AgentInputStatus
  isSubmittingEdit?: boolean
  onEditSubmit?: (text: string) => Promise<boolean>
}) {
  const t = useTranslations('Chat')
  const isUser = message.role === 'user'
  const canEdit = Boolean(onEditSubmit)
  const attachments = message.parts.filter(
    (part) => part.type !== 'text' && part.type !== 'file_ref',
  )
  const files =
    !isUser && projectId
      ? message.parts.filter((part) => part.type === 'file_ref')
      : []
  const images = Array.from(
    new Map(
      files
        .filter((file) => file.kind === 'image')
        .map((file) => [file.href, file]),
    ).values(),
  )
  const openFile = (file: AgentFileReferencePart) =>
    onOpenFile?.({ messageUid: message.uid, file, images })
  const texts = message.parts.flatMap((part) =>
    part.type === 'text' && part.text.trim() ? [part.text] : [],
  )
  const copyText = texts.join('\n\n')
  const [isEditing, setIsEditing] = useState(false)
  const [draft, setDraft] = useState(copyText)

  const startEdit = () => {
    setDraft(copyText)
    setIsEditing(true)
  }

  const cancelEdit = () => {
    setDraft(copyText)
    setIsEditing(false)
  }

  const submitEdit = async () => {
    const trimmed = draft.trim()
    if (!trimmed || isSubmittingEdit || !onEditSubmit) return
    const result = await onEditSubmit(trimmed)
    if (result !== false) {
      setIsEditing(false)
    }
  }

  return (
    <Message align={isUser ? 'end' : 'start'}>
      <MessageContent>
        {inputStatus && (
          <output className='self-end text-xs text-muted-foreground'>
            {t(`input.${inputStatus}`)}
          </output>
        )}
        {attachments.length > 0 && (
          <AttachmentGroup className={cn('max-w-full', isUser && 'self-end')}>
            {attachments.map((part) => (
              <MessageAttachment key={attachmentKey(part)} part={part} />
            ))}
          </AttachmentGroup>
        )}
        {isEditing ? (
          <div className='w-full rounded-xl border bg-background p-2.5 shadow-xs focus-within:ring-1 focus-within:ring-ring'>
            <textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  event.preventDefault()
                  cancelEdit()
                } else if (
                  event.key === 'Enter' &&
                  !event.shiftKey &&
                  !event.nativeEvent.isComposing
                ) {
                  event.preventDefault()
                  void submitEdit()
                }
              }}
              placeholder={t('edit_placeholder')}
              rows={3}
              // biome-ignore lint/a11y/noAutofocus: inline edit opens directly from an explicit user click on the edit button.
              autoFocus
              disabled={isSubmittingEdit}
              className='w-full resize-none bg-transparent text-sm leading-relaxed outline-none placeholder:text-muted-foreground'
            />
            <div className='mt-2 flex items-center justify-end gap-1.5'>
              <Button
                type='button'
                variant='ghost'
                size='xs'
                onClick={cancelEdit}
                disabled={isSubmittingEdit}
              >
                {t('cancel')}
              </Button>
              <Button
                type='button'
                size='xs'
                onClick={() => void submitEdit()}
                disabled={!draft.trim() || isSubmittingEdit}
              >
                {isSubmittingEdit && (
                  <Loader2Icon className='size-3.5 animate-spin' />
                )}
                {t('send')}
              </Button>
            </div>
          </div>
        ) : (
          <>
            {texts.map((text) =>
              isUser ? (
                <Bubble
                  key={`${message.uid}-${text}`}
                  align='end'
                  variant='tinted'
                >
                  <BubbleContent>
                    <Markdown>{text}</Markdown>
                  </BubbleContent>
                </Bubble>
              ) : files.length ? (
                <MessageMarkdown
                  key={`${message.uid}-${text}`}
                  text={text}
                  files={files}
                  onOpen={openFile}
                />
              ) : (
                <Markdown
                  key={`${message.uid}-${text}`}
                  className='leading-relaxed'
                >
                  {text}
                </Markdown>
              ),
            )}
            {projectId && images.length > 0 && (
              <MessageImageGallery
                projectId={projectId}
                messageUid={message.uid}
                images={images}
                onOpen={openFile}
              />
            )}
            {(copyText.length > 0 || canEdit) && (
              <div
                className={cn(
                  '-mt-1 flex items-center gap-0.5',
                  isUser ? 'self-end' : 'self-start',
                )}
              >
                {copyText.length > 0 && (
                  <CopyButton
                    code={copyText}
                    aria-label={t('copy')}
                    title={t('copy')}
                    className='size-6 text-muted-foreground hover:text-foreground'
                  />
                )}
                {canEdit && (
                  <Button
                    type='button'
                    variant='ghost'
                    size='icon'
                    aria-label={t('edit')}
                    title={t('edit')}
                    disabled={isSubmittingEdit}
                    className='size-6 text-muted-foreground hover:text-foreground'
                    onClick={startEdit}
                  >
                    <PencilIcon className='size-3.5' />
                  </Button>
                )}
              </div>
            )}
          </>
        )}
      </MessageContent>
    </Message>
  )
}

function ConversationSkeleton({ label }: { label: string }) {
  return (
    <div aria-busy='true' className='flex flex-col gap-4'>
      <span className='sr-only'>{label}</span>
      <Skeleton className='ml-auto h-10 w-3/5 rounded-2xl' />
      <Skeleton className='h-14 w-full rounded-xl' />
      <div className='space-y-2'>
        <Skeleton className='h-4 w-11/12' />
        <Skeleton className='h-4 w-4/5' />
        <Skeleton className='h-4 w-2/3' />
      </div>
    </div>
  )
}

function ActiveAgentPill({ command }: { command: AgentSlashCommand }) {
  const Icon = command.icon ?? SparklesIcon
  return (
    <span className='flex h-6 min-w-0 items-center gap-1.5 rounded-full bg-primary/10 px-2 text-primary text-xs'>
      <Icon className='size-3.5 shrink-0' />
      <span className='truncate'>{command.label}</span>
    </span>
  )
}

function ExecutionModeMenu({
  mode,
  disabled,
  onChange,
}: {
  mode: ExecutionMode
  disabled: boolean
  onChange: (mode: ExecutionMode) => void
}) {
  const t = useTranslations('Chat.execution')
  const automatic = mode === 'auto-executor'
  const Icon = automatic ? ZapIcon : MousePointerClickIcon
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <InputGroupButton
          disabled={disabled}
          aria-label={`${t('mode')} · ${t(mode)}`}
          className={cn(
            'h-7 rounded-full px-2 text-xs',
            automatic && 'bg-primary/10 text-primary',
          )}
        >
          <Icon />
          {t(mode)}
          <ChevronDownIcon className='size-3' />
        </InputGroupButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent side='top' align='start' className='w-auto min-w-40'>
        <DropdownMenuRadioGroup
          value={mode}
          onValueChange={(value) => onChange(value as ExecutionMode)}
        >
          <DropdownMenuRadioItem value='auto'>
            <MousePointerClickIcon />
            {t('auto')}
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value='auto-executor'>
            <ZapIcon />
            {t('auto-executor')}
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function ChatSidebarInner({
  scope,
  scopeKey,
  workflowUid,
  hasUnsavedChangesAction,
  sourceRunUid,
  downstreamWorkflowUid,
  width,
  onResizeStart,
  nodeAttachment,
  sourceGeneration,
  onRemoveNodeAction,
  onNodeSentAction,
  onSessionCreatedAction,
}: {
  scope: AgentScope
  scopeKey: string
  sourceRunUid?: string
  downstreamWorkflowUid?: string
  width: number
  onResizeStart: (event: React.MouseEvent) => void
} & NodeAttachmentProps) {
  const t = useTranslations('Chat')
  const language = useLocale() as Locale
  const queryClient = useQueryClient()
  const [fileSelection, setFileSelection] =
    useState<MessageFileSelection | null>(null)
  const sessionId = useChatSidebarStore(
    (state) => state.sessions[scopeKey] ?? null,
  )
  const setSessionId = useChatSidebarStore((state) => state.setSessionId)
  const clearSession = useChatSidebarStore((state) => state.clearSession)
  const { data: sessionsData } = useInfiniteAgentSessions(scope)
  const activeOtherSession = useMemo(() => {
    const chats = sessionsData?.pages.flatMap((page) => page.data) ?? []
    return (
      chats.find(
        (chat) =>
          chat.uid !== sessionId &&
          chat.latest_run !== null &&
          ACTIVE_AGENT_STATUSES.includes(chat.latest_run.status),
      ) ?? null
    )
  }, [sessionId, sessionsData])
  const {
    data: session,
    error: sessionError,
    isLoading: isSessionLoading,
  } = useAgentSession(sessionId)

  useEffect(() => {
    if (
      sessionId &&
      sessionError instanceof ClientApiError &&
      (sessionError.status === 404 || sessionError.status === 403)
    ) {
      clearSession(scopeKey)
      void queryClient.invalidateQueries({ queryKey: agentQueryKeys.lists() })
    }
  }, [clearSession, queryClient, scopeKey, sessionError, sessionId])
  const { data: messages = [], isLoading: isMessagesLoading } =
    useAgentMessages(sessionId)
  const mode = useChatSidebarStore((state) => state.executionMode)
  const setMode = useChatSidebarStore((state) => state.setExecutionMode)
  const { mutateAsync: pauseAuto, isPending: isPausing } =
    usePauseSessionAutoExecutions()
  const hasWaitingExecution = Boolean(session?.has_waiting_execution)
  const { data: storedRuns = [], isLoading: isRunsLoading } =
    useAgentSessionRuns(sessionId, hasWaitingExecution)
  // The API orders runs by creation time. A background turn has no local submit or initial message.
  const latest = storedRuns.at(-1) ?? session?.latest_run
  const runId = latest?.uid ?? null
  const { data: queriedRun } = useAgentRun(runId)
  const run =
    queriedRun && (!latest || queriedRun.update_time >= latest.update_time)
      ? queriedRun
      : (latest ?? undefined)
  const changeMode = async (next: ExecutionMode) => {
    if (next === mode) return
    if (next === 'auto' && sessionId) {
      try {
        const { paused } = await pauseAuto(sessionId)
        if (paused > 0) toast.info(t('execution.paused'))
        setMode(next)
      } catch {
        toast.error(t('execution.pause_failed'))
      }
      return
    }
    setMode(next)
  }
  const [text, setText] = useState('')
  const [feedback, setFeedback] = useState('')
  const [localError, setLocalError] = useState<string | null>(null)
  const inputRequest = useRef<{
    runId: string
    text: string
    uid: string
  } | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const attachments = useChatAttachments(sessionId)
  const { mutateAsync: createSession, isPending: isCreating } =
    useCreateAgentSession()
  const { mutateAsync: createRun, isPending: isSubmitting } =
    useCreateAgentRun()
  const { mutateAsync: submitInput, isPending: isSendingInput } =
    useSubmitAgentInput()
  const { mutateAsync: resumeRun, isPending: isResuming } = useResumeAgentRun()
  const { mutateAsync: cancelRun, isPending: isCancelling } =
    useCancelAgentRun()
  const { mutateAsync: retryRun, isPending: isRetrying } = useRetryAgentRun()

  const displayRuns = useMemo(() => {
    const runs = storedRuns.map((storedRun) =>
      storedRun.uid === run?.uid ? run : storedRun,
    )
    if (run && !runs.some((storedRun) => storedRun.uid === run.uid)) {
      runs.push(run)
    }
    return runs
  }, [run, storedRuns])

  const visibleRuns = useMemo(() => {
    const retriedRunIds = new Set(
      displayRuns.flatMap((item) =>
        item.retry_of_uid ? [item.retry_of_uid] : [],
      ),
    )
    return displayRuns.filter((item) => !retriedRunIds.has(item.uid))
  }, [displayRuns])

  const streamingRunId =
    run && STREAMING_AGENT_STATUSES.includes(run.status) ? run.uid : null

  useAgentRunEvents({
    runId: streamingRunId,
    sessionId,
    projectId: run?.project_id,
  })
  const eventHistory = useAgentRunEventHistory(visibleRuns, streamingRunId)

  const sessionEvents = useMemo(
    () =>
      visibleRuns
        .filter(
          (item) => item.status !== 'failed' && item.status !== 'cancelled',
        )
        .flatMap((visibleRun) => eventHistory[visibleRun.uid] ?? []),
    [visibleRuns, eventHistory],
  )

  const { data: projectArtifacts = [] } = useProjectAgentArtifacts(
    scope.scope === 'project' ? scope.projectId : '',
  )
  const hasProjectPlan =
    projectArtifacts.some((file) => file.kind === 'plan') &&
    projectArtifacts.some((file) => file.kind === 'samples')

  const supportsAutoRoute = scope.scope === 'project'
  const availableCommands = useMemo(() => {
    const names =
      scope.scope === 'project'
        ? sourceRunUid
          ? AGENT_NAMES.filter(
              (name) =>
                name === 'workflow-assistant' ||
                name === 'workflow-editor' ||
                name === 'tool-generator',
            )
          : downstreamWorkflowUid
            ? AGENT_NAMES.filter(
                (name) =>
                  name === 'downstream-builder' || name === 'tool-generator',
              )
            : AGENT_NAMES.filter((name) => name !== 'workflow-assistant')
        : AGENT_NAMES.filter((name) => name === 'tool-generator')
    return names.map<AgentSlashCommand>((name) => ({
      key: name,
      icon: AGENT_ICONS[name],
      label: t(`assistants.${name}.label`),
      description: t(`assistants.${name}.description`),
    }))
  }, [downstreamWorkflowUid, scope.scope, sourceRunUid, t])
  const slashCommand = useSlashCommand({
    commands: availableCommands,
    value: text,
    onValueChange: setText,
  })
  const parsedCommand = useMemo(
    () => parseAgentCommand(text, availableCommands),
    [availableCommands, text],
  )
  const nodeError = nodeAttachment
    ? nodeAttachment.run_uid !== sourceRunUid ||
      nodeAttachment.generation !== sourceGeneration
      ? t('node.stale')
      : parsedCommand &&
          parsedCommand.command.key !== 'workflow-assistant' &&
          parsedCommand.command.key !== 'workflow-editor'
        ? t('node.assistant_required')
        : null
    : null
  const currentRunEvents = eventHistory[runId ?? ''] ?? []
  const acceptsInput = acceptsAgentInput(run, currentRunEvents)
  const canSubmit = acceptsInput
    ? Boolean(text.trim() && attachments.drafts.length === 0 && !nodeAttachment)
    : Boolean(
        !attachments.blocked &&
          !nodeError &&
          (parsedCommand
            ? parsedCommand.prompt.trim()
            : supportsAutoRoute && text.trim()),
      )
  const isBusy = Boolean(run && ACTIVE_AGENT_STATUSES.includes(run.status))
  const inputDisabled =
    isPausing ||
    Boolean(
      sessionId && (isSessionLoading || isMessagesLoading || isRunsLoading),
    )

  const workflowSuggestions = useMemo(() => {
    const suggestions: {
      agentName: AgentName
      label: string
      prompt: string
    }[] = []
    const runAgent = sourceRunUid
      ? getSuggestedWorkflowAgent(displayRuns, sourceRunUid)
      : null
    if (runAgent) {
      suggestions.push({
        agentName: runAgent,
        label: t(
          runAgent === 'workflow-assistant'
            ? 'suggestions.diagnose'
            : 'suggestions.fix',
        ),
        prompt: t(
          runAgent === 'workflow-assistant'
            ? 'default_requests.workflow-assistant'
            : 'default_requests.fix',
        ),
      })
    }
    if (
      scope.scope === 'project' &&
      !sourceRunUid &&
      !workflowUid &&
      !downstreamWorkflowUid &&
      shouldSuggestBuild(displayRuns, hasProjectPlan)
    ) {
      suggestions.push({
        agentName: 'workflow-editor',
        label: t('suggestions.build'),
        prompt: t('default_requests.build'),
      })
    }
    return suggestions
  }, [
    displayRuns,
    hasProjectPlan,
    scope.scope,
    sourceRunUid,
    workflowUid,
    downstreamWorkflowUid,
    t,
  ])

  const unmatchedMessages = useMemo(() => {
    const runIds = new Set(displayRuns.map((storedRun) => storedRun.uid))
    return messages.filter((message) => !runIds.has(message.run_uid))
  }, [displayRuns, messages])

  const newChat = async () => {
    setLocalError(null)
    try {
      const created = await createSession(scope)
      if (!sessionId) onSessionCreatedAction?.(created.uid)
      setSessionId(scopeKey, created.uid)
      setText('')
      attachments.clear()
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : String(error))
    }
  }

  const runWorkflowSuggestion = async (
    suggestion: (typeof workflowSuggestions)[number],
  ) => {
    if (isBusy) return
    setLocalError(null)
    try {
      let targetSessionId = sessionId
      if (!targetSessionId) {
        const createdSession = await createSession(scope)
        targetSessionId = createdSession.uid
      }
      await createRun({
        sessionId: targetSessionId,
        agentName: mode === 'auto-executor' ? mode : suggestion.agentName,
        text: suggestion.prompt,
        language,
        sourceRunUid,
      })
      if (targetSessionId !== sessionId) {
        setSessionId(scopeKey, targetSessionId)
      }
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : String(error))
    }
  }

  const submit = async () => {
    if (inputDisabled || isCreating || isSubmitting || isSendingInput) return
    if (acceptsInput && sessionId && run) {
      const correction = text.trim()
      if (!correction || attachments.drafts.length > 0 || nodeAttachment) return
      const previous = inputRequest.current
      const request =
        previous?.runId === run.uid && previous.text === correction
          ? previous
          : { runId: run.uid, text: correction, uid: crypto.randomUUID() }
      inputRequest.current = request
      setLocalError(null)
      try {
        await submitInput({
          runId: run.uid,
          messageUid: request.uid,
          text: correction,
        })
        setText('')
        inputRequest.current = null
      } catch (error) {
        setLocalError(error instanceof Error ? error.message : String(error))
      }
      return
    }
    if (isBusy) return
    if (!parsedCommand && !supportsAutoRoute) {
      setLocalError(t('command_required'))
      return
    }
    const agentName: AgentName = parsedCommand
      ? parsedCommand.command.key
      : mode
    const prompt = (parsedCommand ? parsedCommand.prompt : text).trim()
    if (attachments.blocked) return
    if (nodeError) {
      setLocalError(nodeError)
      return
    }
    if (!prompt) {
      setLocalError(t('command_prompt_required'))
      return
    }
    const requiresSourceRun = agentName === 'workflow-assistant'
    if (requiresSourceRun && !sourceRunUid) {
      setLocalError(t('run_context_required'))
      return
    }
    const routesProject = agentName === 'auto' || agentName === 'auto-executor'
    const canEditWorkflow = agentName === 'workflow-editor' || routesProject
    if (canEditWorkflow && workflowUid && hasUnsavedChangesAction?.()) {
      setLocalError(t('save_before_edit'))
      return
    }
    const passSourceRunUid =
      requiresSourceRun || canEditWorkflow ? sourceRunUid : undefined
    const passDownstreamWorkflowUid =
      !passSourceRunUid &&
      Boolean(downstreamWorkflowUid) &&
      (agentName === 'downstream-builder' || routesProject)
        ? downstreamWorkflowUid
        : undefined
    setLocalError(null)
    try {
      let targetSessionId = sessionId
      if (!targetSessionId) {
        const createdSession = await createSession(scope)
        targetSessionId = createdSession.uid
      }
      await createRun({
        sessionId: targetSessionId,
        agentName,
        text: prompt,
        images: attachments.images,
        pdfs: attachments.pdfs,
        node: nodeAttachment ?? undefined,
        language,
        workflowUid:
          canEditWorkflow && !passSourceRunUid && !passDownstreamWorkflowUid
            ? workflowUid
            : undefined,
        sourceRunUid: passSourceRunUid,
        downstreamWorkflowUid: passDownstreamWorkflowUid,
      })
      if (nodeAttachment) onNodeSentAction?.(nodeAttachment)
      if (!sessionId) {
        onSessionCreatedAction?.(targetSessionId)
        setSessionId(scopeKey, targetSessionId)
      }
      slashCommand.onValueChange('')
      attachments.clear()
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : String(error))
    }
  }

  const resume = async (approved: boolean, response?: string) => {
    if (!run) return
    const trimmedFeedback = (response ?? feedback).trim()
    const requiresFeedback =
      run.interrupt_payload?.kind === 'questions' ||
      run.interrupt_payload?.kind === 'biodb_acquisition_choice' ||
      (typeof run.interrupt_payload?.question === 'string' &&
        run.interrupt_payload.question.trim().length > 0)
    if (approved && (trimmedFeedback || requiresFeedback)) return
    setLocalError(null)
    try {
      await resumeRun({
        runId: run.uid,
        approved,
        language,
        feedback: approved ? undefined : trimmedFeedback,
      })
      setFeedback('')
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : String(error))
    }
  }

  const retry = async (failedRun: AgentRun) => {
    setLocalError(null)
    try {
      await retryRun({ runId: failedRun.uid, language })
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : String(error))
    }
  }

  const editCancelledMessage = async (
    cancelledRun: AgentRun,
    originalMessage: AgentMessage,
    editedText: string,
  ): Promise<boolean> => {
    if (!sessionId || isBusy) return false
    const parsed = parseAgentCommand(editedText, availableCommands)
    const agentName: AgentName = parsed
      ? parsed.command.key
      : supportsAutoRoute
        ? mode
        : 'tool-generator'
    const prompt = (parsed ? parsed.prompt : editedText).trim()
    if (!prompt) {
      setLocalError(t('command_prompt_required'))
      return false
    }
    const requiresSourceRun = agentName === 'workflow-assistant'
    if (requiresSourceRun && !sourceRunUid) {
      setLocalError(t('run_context_required'))
      return false
    }
    const routesProject = agentName === 'auto' || agentName === 'auto-executor'
    const canEditWorkflow = agentName === 'workflow-editor' || routesProject
    if (canEditWorkflow && workflowUid && hasUnsavedChangesAction?.()) {
      setLocalError(t('save_before_edit'))
      return false
    }
    const passSourceRunUid =
      requiresSourceRun || canEditWorkflow ? sourceRunUid : undefined
    const passDownstreamWorkflowUid =
      !passSourceRunUid &&
      Boolean(downstreamWorkflowUid) &&
      (agentName === 'downstream-builder' || routesProject)
        ? downstreamWorkflowUid
        : undefined
    const images = originalMessage.parts.filter(
      (part): part is AgentImagePart => part.type === 'image',
    )
    const pdfs = originalMessage.parts.filter(
      (part): part is AgentPDFPart => part.type === 'pdf',
    )
    const originalNode = originalMessage.parts.find(
      (part): part is AgentWorkflowNodePart => part.type === 'workflow_node',
    )
    const node: AgentWorkflowNodeReference | undefined =
      originalNode &&
      passSourceRunUid === originalNode.run_uid &&
      sourceGeneration === originalNode.generation
        ? {
            run_uid: originalNode.run_uid,
            generation: originalNode.generation,
            subgraph_path: originalNode.subgraph_path,
            node_id: originalNode.node_id,
          }
        : undefined
    setLocalError(null)
    try {
      await createRun({
        sessionId,
        agentName,
        text: prompt,
        images,
        pdfs,
        node,
        language,
        workflowUid:
          canEditWorkflow && !passSourceRunUid && !passDownstreamWorkflowUid
            ? workflowUid
            : undefined,
        sourceRunUid: passSourceRunUid,
        downstreamWorkflowUid: passDownstreamWorkflowUid,
        retryOfUid: cancelledRun.uid,
      })
      return true
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : String(error))
      return false
    }
  }

  const chooseCommand = (command: AgentSlashCommand) => {
    slashCommand.select(command)
    requestAnimationFrame(() => textareaRef.current?.focus())
  }

  const openCommandMenu = () => {
    slashCommand.onValueChange('/')
    requestAnimationFrame(() => textareaRef.current?.focus())
  }

  const isLoading = Boolean(
    sessionId && (isSessionLoading || isMessagesLoading || isRunsLoading),
  )
  const showCommandHighlight = Boolean(!acceptsInput && parsedCommand)
  const inputLocked =
    inputDisabled ||
    (isBusy && !acceptsInput) ||
    isCreating ||
    isSubmitting ||
    isSendingInput
  const attachmentLocked = inputLocked || isBusy
  const isPlanApproval = run?.interrupt_payload?.kind === 'plan_approval'
  const isBioDbApproval =
    run?.interrupt_payload?.kind === 'biodb_download_approval'
  const isBioDbChoice =
    run?.interrupt_payload?.kind === 'biodb_acquisition_choice'
  const questions =
    run?.interrupt_payload?.kind === 'questions' &&
    Array.isArray(run.interrupt_payload.questions)
      ? run.interrupt_payload.questions
      : []
  const planContent =
    typeof run?.interrupt_payload?.plan === 'string'
      ? run.interrupt_payload.plan
      : ''

  return (
    <div className='flex h-full shrink-0'>
      {scope.projectId && fileSelection && (
        <MessageFileDialog
          projectId={scope.projectId}
          selection={fileSelection}
          onChange={setFileSelection}
        />
      )}
      <button
        type='button'
        aria-label={t('resize')}
        onMouseDown={onResizeStart}
        className='w-1 shrink-0 cursor-col-resize border-l bg-background p-0 transition-colors hover:bg-primary/40'
      />
      <div
        className='flex h-full flex-col overflow-hidden bg-background'
        style={{ width }}
      >
        <header className='flex h-12 shrink-0 items-center gap-2.5 border-b px-3'>
          <span className='flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary'>
            <SparklesIcon className='size-4' />
          </span>
          <div className='min-w-0 flex-1'>
            <h2 className='truncate font-medium text-sm leading-tight'>
              {t('title')}
            </h2>
            {session?.title && (
              <p
                className='truncate text-muted-foreground text-xs leading-tight'
                title={session.title}
              >
                {session.title}
              </p>
            )}
          </div>
          <div className='flex shrink-0 items-center gap-0.5'>
            <Button
              variant='ghost'
              size='icon'
              className='size-7'
              onClick={() => void newChat()}
              disabled={isCreating}
              title={t('new_conversation')}
              aria-label={t('new_conversation')}
            >
              {isCreating ? (
                <Loader2Icon className='size-4 animate-spin' />
              ) : (
                <PlusIcon className='size-4' />
              )}
            </Button>
            <SidebarHistoryMenu
              scope={scope}
              currentSessionId={sessionId}
              onSelect={(uid) => setSessionId(scopeKey, uid)}
              onDeleteActive={() => clearSession(scopeKey)}
            />
          </div>
        </header>

        {activeOtherSession && (
          <div className='flex shrink-0 items-center gap-2 border-b border-primary/20 bg-primary/5 px-3 py-1.5 text-xs'>
            <span
              className='size-2 shrink-0 animate-pulse rounded-full bg-primary'
              aria-hidden='true'
            />
            <span
              className='min-w-0 flex-1 truncate text-foreground'
              title={activeOtherSession.title || t('new_conversation')}
            >
              {t('background_running', {
                title: activeOtherSession.title || t('new_conversation'),
              })}
            </span>
            <Button
              variant='ghost'
              size='xs'
              className='h-6 shrink-0 px-2 text-primary hover:bg-primary/10 hover:text-primary'
              onClick={() => setSessionId(scopeKey, activeOtherSession.uid)}
            >
              {t('view_running')}
            </Button>
          </div>
        )}

        <MessageScrollerProvider
          // Remount per thread so it opens at the latest turn once loaded.
          key={isLoading ? 'loading' : (sessionId ?? 'none')}
          autoScroll
          defaultScrollPosition='last-anchor'
        >
          <MessageScroller className='min-h-0 flex-1'>
            <MessageScrollerViewport>
              <MessageScrollerContent className='gap-6 px-3 py-4'>
                {isLoading ? (
                  <MessageScrollerItem>
                    <ConversationSkeleton label={t('loading')} />
                  </MessageScrollerItem>
                ) : messages.length === 0 && displayRuns.length === 0 ? (
                  <MessageScrollerItem className='flex flex-col gap-5 py-6'>
                    <div className='flex flex-col items-center gap-2 text-center'>
                      <span className='flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary'>
                        <SparklesIcon className='size-5' />
                      </span>
                      <h3 className='font-semibold text-base'>
                        {t('assistant')}
                      </h3>
                      <p className='max-w-72 text-muted-foreground text-sm'>
                        {supportsAutoRoute
                          ? t('auto_empty_description')
                          : t('empty_description')}
                      </p>
                    </div>
                  </MessageScrollerItem>
                ) : (
                  <>
                    {visibleRuns.map((displayRun: AgentRun, runIndex) => {
                      const runMessages = messages.filter(
                        (message) => message.run_uid === displayRun.uid,
                      )
                      const userMessages = runMessages.filter(
                        (message) => message.role === 'user',
                      )
                      const assistantMessages = runMessages.filter(
                        (message) => message.role === 'assistant',
                      )
                      const runEvents = eventHistory[displayRun.uid] ?? []
                      const inputStatuses = agentInputStatuses(
                        displayRun,
                        runEvents,
                      )
                      const wakeup = runEvents.some(
                        (event) =>
                          event.event_type === 'run.queued' &&
                          event.payload.wakeup_payload,
                      )
                      const initialUserMessage = wakeup
                        ? undefined
                        : userMessages[0]
                      // Feedback on an interrupted wakeup is already shown within its trace.
                      const queuedInputMessages = userMessages.filter(
                        (message) => inputStatuses.has(message.uid),
                      )
                      const isLatestRun = runIndex === visibleRuns.length - 1
                      const hideCancelledTrace =
                        displayRun.status === 'cancelled' && !isLatestRun
                      const canEditCancelledRun =
                        isLatestRun &&
                        displayRun.status === 'cancelled' &&
                        !isBusy

                      return (
                        <MessageScrollerItem
                          key={displayRun.uid}
                          messageId={displayRun.uid}
                          scrollAnchor
                          className='flex flex-col gap-3'
                        >
                          {initialUserMessage &&
                            !inputStatuses.has(initialUserMessage.uid) && (
                              <ChatMessage
                                message={initialUserMessage}
                                isSubmittingEdit={isSubmitting}
                                onEditSubmit={
                                  canEditCancelledRun
                                    ? (editedText) =>
                                        editCancelledMessage(
                                          displayRun,
                                          initialUserMessage,
                                          editedText,
                                        )
                                    : undefined
                                }
                              />
                            )}
                          {!hideCancelledTrace && (
                            <AgentRunTrace
                              run={displayRun}
                              events={runEvents}
                              onRetry={
                                isLatestRun && initialUserMessage
                                  ? () => void retry(displayRun)
                                  : undefined
                              }
                              isRetrying={isRetrying}
                            />
                          )}
                          {queuedInputMessages.map((message) => (
                            <ChatMessage
                              key={message.uid}
                              message={message}
                              inputStatus={inputStatuses.get(message.uid)}
                            />
                          ))}
                          {assistantMessages.map((message) => (
                            <ChatMessage
                              key={message.uid}
                              message={message}
                              projectId={scope.projectId}
                              onOpenFile={setFileSelection}
                            />
                          ))}
                          {!hideCancelledTrace && (
                            <AgentRunArtifacts run={displayRun} />
                          )}
                        </MessageScrollerItem>
                      )
                    })}
                    {unmatchedMessages.map((message) => (
                      <MessageScrollerItem
                        key={message.uid}
                        messageId={message.uid}
                        scrollAnchor={message.role === 'user'}
                      >
                        <ChatMessage
                          message={message}
                          projectId={scope.projectId}
                          onOpenFile={setFileSelection}
                        />
                      </MessageScrollerItem>
                    ))}
                  </>
                )}

                {!isLoading && hasWaitingExecution && !isBusy && (
                  <MessageScrollerItem className='flex items-center gap-2 text-muted-foreground text-xs'>
                    <HourglassIcon className='size-3.5 shrink-0' />
                    <output>{t('execution.waiting')}</output>
                  </MessageScrollerItem>
                )}
                {run?.status === 'waiting_input' && (
                  <MessageScrollerItem messageId={`${run.uid}-input`}>
                    {isPlanApproval ? (
                      <PlanApproval
                        plan={planContent}
                        feedback={feedback}
                        isPending={isResuming}
                        onFeedbackChange={setFeedback}
                        onApprove={() => void resume(true)}
                        onSendFeedback={() => void resume(false)}
                      />
                    ) : isBioDbChoice && run.interrupt_payload ? (
                      <BioDbAcquisitionChoice
                        payload={run.interrupt_payload}
                        isPending={isResuming}
                        onSubmit={(response) => void resume(false, response)}
                      />
                    ) : isBioDbApproval && run.interrupt_payload ? (
                      <BioDbDownloadApproval
                        payload={run.interrupt_payload}
                        feedback={feedback}
                        isPending={isResuming}
                        onFeedbackChange={setFeedback}
                        onApprove={() => void resume(true)}
                        onSendFeedback={() => void resume(false)}
                      />
                    ) : questions.length > 0 ? (
                      <QuestionApproval
                        questions={questions}
                        isPending={isResuming}
                        onSubmit={(response) => void resume(false, response)}
                      />
                    ) : (
                      <InterruptApproval
                        payload={run.interrupt_payload}
                        feedback={feedback}
                        isPending={isResuming}
                        onFeedbackChange={setFeedback}
                        onApprove={() => void resume(true)}
                        onSendFeedback={() => void resume(false)}
                      />
                    )}
                  </MessageScrollerItem>
                )}
              </MessageScrollerContent>
            </MessageScrollerViewport>
            <MessageScrollerButton className='data-[direction=end]:bottom-3'>
              <ArrowDownIcon />
              <span className='sr-only'>{t('scroll_to_latest')}</span>
            </MessageScrollerButton>
          </MessageScroller>
        </MessageScrollerProvider>

        <div className='shrink-0 space-y-2 px-3 pt-1 pb-3'>
          {(localError || attachments.error) && (
            <Alert variant='destructive' className='py-2'>
              <AlertDescription className='text-xs'>
                {localError ?? attachments.error}
              </AlertDescription>
            </Alert>
          )}
          {run && (
            <RunTodoQueue run={run} events={eventHistory[run.uid] ?? []} />
          )}
          {workflowSuggestions.length > 0 && !isBusy && !nodeAttachment && (
            <div className='flex scroll-fade-x scrollbar-none gap-2 overflow-x-auto overscroll-x-contain'>
              {workflowSuggestions.map((suggestion) => (
                <Button
                  key={suggestion.agentName}
                  variant='outline'
                  size='sm'
                  className='shrink-0'
                  onClick={() => void runWorkflowSuggestion(suggestion)}
                  disabled={isCreating || isSubmitting}
                >
                  <SparklesIcon />
                  {suggestion.label}
                </Button>
              ))}
            </div>
          )}
          <div className='relative'>
            {!acceptsInput && slashCommand.open && !parsedCommand && (
              <SlashCommandMenu className='absolute inset-x-0 bottom-full z-20 mb-2'>
                {slashCommand.suggestions.map((command, index) => {
                  const Icon = command.icon
                  return (
                    <SlashCommandItem
                      key={command.key}
                      active={index === slashCommand.activeIndex}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => chooseCommand(command)}
                      onMouseEnter={() => slashCommand.setActiveIndex(index)}
                    >
                      {Icon && <Icon className='size-4 shrink-0' />}
                      <SlashCommandItemLabel>
                        /{command.key}
                      </SlashCommandItemLabel>
                      <SlashCommandItemDescription>
                        {command.description}
                      </SlashCommandItemDescription>
                    </SlashCommandItem>
                  )
                })}
              </SlashCommandMenu>
            )}
            <input
              ref={fileInputRef}
              type='file'
              accept={CHAT_ATTACHMENT_ACCEPT}
              multiple
              className='sr-only'
              tabIndex={-1}
              aria-label={t('images.add')}
              disabled={attachmentLocked}
              onChange={(event) => {
                attachments.addFiles(Array.from(event.target.files ?? []))
                event.target.value = ''
              }}
            />
            <InputGroup
              aria-label={t('images.attachments')}
              onDragOver={(event) => {
                if (event.dataTransfer.types.includes('Files'))
                  event.preventDefault()
              }}
              onDrop={(event) => {
                if (event.dataTransfer.files.length === 0) return
                event.preventDefault()
                if (!attachmentLocked)
                  attachments.addFiles(Array.from(event.dataTransfer.files))
              }}
              className='rounded-xl bg-card shadow-sm'
            >
              <DraftAttachments
                drafts={attachments.drafts}
                onRemove={attachments.remove}
                onRetry={attachments.retry}
                disabled={
                  isSubmitting || isSendingInput || (isBusy && !acceptsInput)
                }
                node={nodeAttachment}
                onRemoveNode={onRemoveNodeAction}
              />
              {acceptsInput &&
                (attachments.drafts.length > 0 || nodeAttachment) && (
                  <InputGroupAddon align='block-start'>
                    <output className='font-normal text-muted-foreground text-xs'>
                      {t('input.text_only')}
                    </output>
                  </InputGroupAddon>
                )}
              {nodeError && (
                <InputGroupAddon align='block-start'>
                  <output className='font-normal text-destructive text-xs'>
                    {nodeError}
                  </output>
                </InputGroupAddon>
              )}
              <div className='max-h-60 w-full overflow-y-auto'>
                <div className='grid min-h-16 w-full'>
                  <div
                    aria-hidden='true'
                    className={cn(
                      'pointer-events-none col-start-1 row-start-1 min-h-16 min-w-0 whitespace-pre-wrap wrap-break-word p-3 text-base md:text-sm',
                      !showCommandHighlight && 'invisible',
                    )}
                  >
                    {showCommandHighlight && parsedCommand ? (
                      <>
                        <span className='rounded-sm bg-primary/10 text-primary'>
                          /{parsedCommand.command.key}
                        </span>
                        <span className='text-foreground'>
                          {text.slice(`/${parsedCommand.command.key}`.length)}
                        </span>
                      </>
                    ) : (
                      text
                    )}
                    {text.endsWith('\n') ? '\u200b' : null}
                  </div>
                  <InputGroupTextarea
                    ref={textareaRef}
                    value={text}
                    onChange={(event) =>
                      acceptsInput
                        ? setText(event.target.value)
                        : slashCommand.onValueChange(event.target.value)
                    }
                    onPaste={(event) => {
                      const files = Array.from(event.clipboardData.files)
                      if (files.length === 0) return
                      event.preventDefault()
                      if (!attachmentLocked) attachments.addFiles(files)
                    }}
                    onKeyDown={(event) => {
                      if (!acceptsInput) slashCommand.onKeyDown(event)
                      if (event.defaultPrevented) return
                      if (event.key === 'Enter' && !event.shiftKey) {
                        if (event.nativeEvent.isComposing) return
                        event.preventDefault()
                        void submit()
                      }
                    }}
                    placeholder={
                      inputDisabled
                        ? t('input_unavailable')
                        : acceptsInput
                          ? t('input.placeholder')
                          : supportsAutoRoute
                            ? t('auto_placeholder')
                            : t('command_placeholder')
                    }
                    disabled={inputLocked}
                    className={cn(
                      'col-start-1 row-start-1 min-h-16 min-w-0 overflow-hidden wrap-break-word p-3',
                      showCommandHighlight &&
                        'text-transparent caret-foreground selection:bg-primary/20',
                    )}
                  />
                </div>
              </div>
              <InputGroupAddon align='block-end'>
                <InputGroupButton
                  size='icon-sm'
                  variant='outline'
                  className='rounded-full'
                  disabled={attachmentLocked || attachments.drafts.length >= 4}
                  aria-label={t('images.add')}
                  title={t('images.add')}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <PlusIcon />
                </InputGroupButton>
                {supportsAutoRoute && (
                  <ExecutionModeMenu
                    mode={mode}
                    disabled={
                      inputDisabled || isSubmitting || isCreating || isBusy
                    }
                    onChange={changeMode}
                  />
                )}
                {parsedCommand ? (
                  <ActiveAgentPill command={parsedCommand.command} />
                ) : (
                  !text && (
                    <InputGroupButton
                      size={supportsAutoRoute ? 'icon-sm' : 'sm'}
                      title={t('choose_assistant')}
                      aria-label={t('choose_assistant')}
                      disabled={inputLocked || isBusy}
                      onClick={openCommandMenu}
                    >
                      <BotIcon />
                      {!supportsAutoRoute && t('choose_assistant')}
                    </InputGroupButton>
                  )
                )}
                <div className='ml-auto flex items-center gap-1'>
                  <ContextUsage events={sessionEvents} />
                  {isBusy && run ? (
                    <InputGroupButton
                      size='icon-sm'
                      variant='outline'
                      className='rounded-full'
                      onClick={() => void cancelRun(run.uid)}
                      disabled={
                        isCancelling || run.status === 'cancel_requested'
                      }
                      aria-label={t('cancel')}
                      title={t('cancel')}
                    >
                      <SquareIcon className='size-3 fill-current' />
                    </InputGroupButton>
                  ) : null}
                  {(!isBusy || acceptsInput) && (
                    <InputGroupButton
                      size='icon-sm'
                      variant='default'
                      className='rounded-full'
                      disabled={
                        inputDisabled ||
                        !canSubmit ||
                        isCreating ||
                        isSubmitting ||
                        isSendingInput
                      }
                      aria-label={t(acceptsInput ? 'input.send' : 'send')}
                      title={t(acceptsInput ? 'input.send' : 'send')}
                      onClick={() => void submit()}
                    >
                      {isCreating || isSubmitting || isSendingInput ? (
                        <Loader2Icon className='animate-spin' />
                      ) : (
                        <ArrowUpIcon />
                      )}
                    </InputGroupButton>
                  )}
                </div>
              </InputGroupAddon>
            </InputGroup>
          </div>
        </div>
      </div>
    </div>
  )
}

export function ChatSidebar({
  projectId,
  runUid,
  downstreamWorkflowUid,
  width,
  onResizeStartAction,
  ...nodeProps
}: {
  projectId?: string
  runUid?: string
  downstreamWorkflowUid?: string
  width: number
  onResizeStartAction: (event: React.MouseEvent) => void
} & NodeAttachmentProps) {
  const params = useParams<{ runUid?: string; wfUid?: string }>()
  const sourceRunUid = runUid ?? params.runUid
  const targetDownstreamWorkflowUid = downstreamWorkflowUid ?? params.wfUid
  const scope: AgentScope = projectId
    ? { scope: 'project', projectId }
    : { scope: 'global' }
  const scopeKey = projectId ? `project:${projectId}` : 'global'
  const sessionId = useChatSidebarStore(
    (state) => state.sessions[scopeKey] ?? null,
  )
  return (
    <ChatSidebarInner
      key={`${sessionId || 'new'}:${sourceRunUid ?? 'no-run'}:${targetDownstreamWorkflowUid ?? 'no-ds'}`}
      scope={scope}
      scopeKey={scopeKey}
      sourceRunUid={sourceRunUid}
      downstreamWorkflowUid={targetDownstreamWorkflowUid}
      width={width}
      onResizeStart={onResizeStartAction}
      {...nodeProps}
    />
  )
}
