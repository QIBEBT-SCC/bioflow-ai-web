'use client'

import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { Loader2Icon, PlayIcon } from 'lucide-react'
import { nanoid } from 'nanoid'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { TemplateVariableField } from '@/components/tool/template-variable-field'
import { ToolFileCard, ToolParamCard } from '@/components/tool/tool-cards'
import { ToolTagBadge } from '@/components/tool/tool-tag-badge'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { LogViewer } from '@/components/workflow/log-viewer'
import { useRunInImage } from '@/hooks/use-tool'
import type { ToolTemplateVariable } from '@/lib/tool-template'
import type {
  DockerToolCreate,
  FileMount,
  ParamDefine,
  ToolGroup,
  ToolTag,
} from '@/types/tool'
import { isAssignableTag, ToolType } from '@/types/tool'

export type ToolConfigValues = Omit<
  DockerToolCreate,
  'tag_ids' | 'immutable_static_params' | 'modifiable_static_params'
> & {
  tags: ToolTag[] // UI 层面使用完整的 ToolTag 对象
  immutable_static_params: string | null // UI 层面允许 null
  modifiable_static_params: string | null // UI 层面允许 null
}

const EMPTY_TAGS: ToolTag[] = []

interface ToolConfigFormProps {
  value: ToolConfigValues
  toolGroups: ToolGroup[]
  availableTags?: ToolTag[]
  onFieldChange: (
    field: keyof ToolConfigValues,
    value:
      | string
      | number
      | boolean
      | null
      | ParamDefine[]
      | FileMount[]
      | ToolTag[],
  ) => void
  onAddDynamicParam: () => void
  onUpdateDynamicParam: (
    index: number,
    field: keyof ParamDefine,
    value: string | number | boolean,
  ) => void
  onRemoveDynamicParam: (index: number) => void
  onAddFileMount: () => void
  onUpdateFileMount: (
    index: number,
    field: keyof FileMount,
    value: string | boolean,
  ) => void
  onRemoveFileMount: (index: number) => void
  onReorderDynamicParams: (newParams: ParamDefine[]) => void
  onReorderFileMounts: (newMounts: FileMount[]) => void
  imageSummary?: {
    name?: string
    version?: string
  }
  imageUid?: string
  requireHelpCommand?: boolean
  showTabBadges?: boolean
  initialTab?: 'basic' | 'params' | 'files'
}

function useSortableRows(
  length: number,
  onAdd: () => void,
  onRemove: (index: number) => void,
) {
  const [ids, setIds] = useState(() => Array.from({ length }, () => nanoid()))
  return {
    ids,
    add() {
      setIds([...ids, nanoid()])
      onAdd()
    },
    remove(index: number) {
      setIds(ids.filter((_, i) => i !== index))
      onRemove(index)
    },
    move(from: number, to: number) {
      setIds(arrayMove(ids, from, to))
    },
  }
}

export function ToolConfigForm({
  value,
  toolGroups,
  availableTags: tags = EMPTY_TAGS,
  onFieldChange,
  onAddDynamicParam,
  onUpdateDynamicParam,
  onRemoveDynamicParam,
  onAddFileMount,
  onUpdateFileMount,
  onRemoveFileMount,
  onReorderDynamicParams,
  onReorderFileMounts,
  imageSummary,
  imageUid,
  requireHelpCommand = true,
  showTabBadges = false,
  initialTab = 'basic',
}: ToolConfigFormProps) {
  const t = useTranslations('tool.ConfigForm')
  const availableTags = tags.filter(isAssignableTag)
  const [showHelpResult, setShowHelpResult] = useState(false)
  const [helpCommandResult, setHelpCommandResult] = useState('')
  const { mutate: runInImage, isPending: isRunning } = useRunInImage()

  const inputPathVariables: ToolTemplateVariable[] = value.file_mounts.flatMap(
    (file) =>
      file.file_type === 'INPUT' &&
      file.name.trim() &&
      !file.file_path.startsWith('value:') &&
      !file.file_path.startsWith('mountlist:')
        ? [
            { name: `${file.name}.name`, kind: 'inputName' as const },
            { name: `${file.name}.stem`, kind: 'inputStem' as const },
            { name: `${file.name}.suffix`, kind: 'inputSuffix' as const },
          ]
        : [],
  )
  const outputTemplateVariables: ToolTemplateVariable[] = [
    { name: 'output_dir', kind: 'outputDir' },
    { name: 'sample_name', kind: 'sampleName' },
    ...inputPathVariables,
  ]
  const runtimeVariables: ToolTemplateVariable[] = [
    ...outputTemplateVariables,
    ...value.file_mounts.map((file) => ({
      name: file.name,
      kind: 'fileMount' as const,
    })),
  ]
  const commandTemplateVariables: ToolTemplateVariable[] = [
    ...runtimeVariables,
    { name: 'optional_params', kind: 'optionalParams' },
    { name: 'position_params', kind: 'positionParams' },
  ]

  const params = useSortableRows(
    value.dynamic_params.length,
    onAddDynamicParam,
    onRemoveDynamicParam,
  )
  const files = useSortableRows(
    value.file_mounts.length,
    onAddFileMount,
    onRemoveFileMount,
  )

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
  )

  const handleParamDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const oldIndex = params.ids.indexOf(active.id as string)
    const newIndex = params.ids.indexOf(over.id as string)
    params.move(oldIndex, newIndex)
    const reordered = arrayMove(value.dynamic_params, oldIndex, newIndex).map(
      (p, i) => ({ ...p, index: i }),
    )
    onReorderDynamicParams(reordered)
  }

  const handleFileDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const oldIndex = files.ids.indexOf(active.id as string)
    const newIndex = files.ids.indexOf(over.id as string)
    files.move(oldIndex, newIndex)
    onReorderFileMounts(arrayMove(value.file_mounts, oldIndex, newIndex))
  }

  const tabBadge = (content?: string | number) =>
    showTabBadges && content ? (
      <Badge variant='outline' className='ml-2'>
        {content}
      </Badge>
    ) : null

  // 处理分组变化,自动更新对应的标签
  const handleGroupChange = (groupId: number) => {
    // 先更新 group_id
    onFieldChange('group_id', groupId)

    // 找到选中的分组
    const selectedGroup = toolGroups.find((g) => g.id === groupId)
    if (!selectedGroup) return

    const groupNames = new Set(toolGroups.map((group) => group.name))
    const tagsWithoutGroupTags = value.tags.filter(
      (tag) => !groupNames.has(tag.name),
    )

    // 找到与新分组同名的标签
    const matchingTag = availableTags.find(
      (tag) => tag.name === selectedGroup.name,
    )

    // 如果找到匹配的标签,添加它
    const newTags = matchingTag
      ? [...tagsWithoutGroupTags, matchingTag]
      : tagsWithoutGroupTags

    // 更新 tags
    onFieldChange('tags', newTags)
  }

  // 测试 help_command
  const handleTestHelpCommand = () => {
    if (!imageUid || !value.help_command) return
    runInImage(
      { uid: imageUid, command: value.help_command },
      {
        onSuccess: (data) => {
          setHelpCommandResult(data.result)
          setShowHelpResult(true)
        },
        onError: (error) => {
          setHelpCommandResult(
            t('helpCommandError', { message: error.message }),
          )
          setShowHelpResult(true)
        },
      },
    )
  }

  return (
    <div>
      {imageSummary && (imageSummary.name || imageSummary.version) && (
        <div className='mb-4 flex items-center gap-2'>
          <span className='text-sm text-muted-foreground'>
            {t('baseImage')}
          </span>
          {imageSummary.name && (
            <Badge variant='outline'>{imageSummary.name}</Badge>
          )}
          {imageSummary.version && (
            <Badge variant='secondary'>{imageSummary.version}</Badge>
          )}
        </div>
      )}

      <Tabs defaultValue={initialTab} className='w-full'>
        <TabsList className='grid w-full grid-cols-3'>
          <TabsTrigger value='basic'>
            {t('tabs.basic')}
            {tabBadge(value.name)}
          </TabsTrigger>
          <TabsTrigger value='params'>
            {t('tabs.params')}
            {tabBadge(value.dynamic_params.length || undefined)}
          </TabsTrigger>
          <TabsTrigger value='files'>
            {t('tabs.files')}
            {tabBadge(value.file_mounts.length || undefined)}
          </TabsTrigger>
        </TabsList>

        <TabsContent value='basic'>
          <BasicConfigTab
            value={value}
            templateVariables={commandTemplateVariables}
            toolGroups={toolGroups}
            availableTags={availableTags}
            imageUid={imageUid}
            requireHelpCommand={requireHelpCommand}
            isRunning={isRunning}
            onFieldChange={onFieldChange}
            onGroupChange={handleGroupChange}
            onTestHelpCommand={handleTestHelpCommand}
          />
        </TabsContent>

        <TabsContent value='params'>
          <ParamsConfigTab
            value={value}
            templateVariables={runtimeVariables}
            paramIds={params.ids}
            sensors={sensors}
            onAdd={params.add}
            onUpdate={onUpdateDynamicParam}
            onRemove={params.remove}
            onDragEnd={handleParamDragEnd}
            onFieldChange={onFieldChange}
          />
        </TabsContent>

        <TabsContent value='files'>
          <FilesConfigTab
            value={value}
            templateVariables={outputTemplateVariables}
            fileIds={files.ids}
            sensors={sensors}
            onAdd={files.add}
            onUpdate={onUpdateFileMount}
            onRemove={files.remove}
            onDragEnd={handleFileDragEnd}
          />
        </TabsContent>
      </Tabs>

      {/* 帮助命令测试结果对话框 */}
      <Dialog open={showHelpResult} onOpenChange={setShowHelpResult}>
        <DialogContent className='sm:max-w-5xl!'>
          <DialogHeader>
            <DialogTitle>{t('helpCommandResult')}</DialogTitle>
          </DialogHeader>
          <LogViewer
            content={helpCommandResult}
            title={value.help_command}
            contentClassName='max-h-[60vh]'
          />
        </DialogContent>
      </Dialog>
    </div>
  )
}

interface BasicConfigTabProps {
  value: ToolConfigValues
  templateVariables: ToolTemplateVariable[]
  toolGroups: ToolGroup[]
  availableTags: ToolTag[]
  imageUid?: string
  requireHelpCommand: boolean
  isRunning: boolean
  onFieldChange: ToolConfigFormProps['onFieldChange']
  onGroupChange: (groupId: number) => void
  onTestHelpCommand: () => void
}

function BasicConfigTab({
  value,
  templateVariables,
  toolGroups,
  availableTags,
  imageUid,
  requireHelpCommand,
  isRunning,
  onFieldChange,
  onGroupChange,
  onTestHelpCommand,
}: BasicConfigTabProps) {
  const t = useTranslations('tool.ConfigForm')
  return (
    <Card>
      <CardContent className='gap-6 pt-6'>
        <div className='space-y-2'>
          <Label htmlFor='tool-type'>{t('toolType')}</Label>
          <Select
            value={String(value.tool_type)}
            onValueChange={(type) => onFieldChange('tool_type', Number(type))}
          >
            <SelectTrigger id='tool-type'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={String(ToolType.DOCKER)}>
                {t('docker')}
              </SelectItem>
              <SelectItem value={String(ToolType.DOCKER_PASSTHROUGH)}>
                {t('dockerPassthrough')}
              </SelectItem>
            </SelectContent>
          </Select>
          {value.tool_type === ToolType.DOCKER_PASSTHROUGH && (
            <p className='text-sm text-muted-foreground'>
              {t('passthroughDescription')}
            </p>
          )}
        </div>
        <div className='space-y-2'>
          <Label htmlFor='tool-name'>
            {t('toolName')} <span className='text-destructive'>*</span>
          </Label>
          <Input
            id='tool-name'
            value={value.name}
            onChange={(e) => onFieldChange('name', e.target.value)}
            placeholder={t('toolNamePlaceholder')}
            required
          />
        </div>

        <div className='space-y-2'>
          <Label htmlFor='tool-description'>
            {t('description')} <span className='text-destructive'>*</span>
          </Label>
          <Textarea
            id='tool-description'
            value={value.description}
            onChange={(e) => onFieldChange('description', e.target.value)}
            placeholder={t('descriptionPlaceholder')}
            rows={3}
            required
          />
        </div>

        <div className='space-y-2'>
          <Label htmlFor='tool-command'>
            {t('commandTemplate')} <span className='text-destructive'>*</span>
          </Label>
          <TemplateVariableField
            id='tool-command'
            value={value.command_template}
            onChange={(commandTemplate) =>
              onFieldChange('command_template', commandTemplate)
            }
            variables={templateVariables}
            placeholder={t('commandTemplatePlaceholder', {
              optionalParams: '{optional_params}',
              positionParams: '{position_params}',
            })}
            required
          />
        </div>

        <div className='space-y-2'>
          <Label htmlFor='tool-help-command'>
            {t('helpCommand')}{' '}
            {requireHelpCommand && <span className='text-destructive'>*</span>}
          </Label>
          <div className='flex gap-2'>
            <Input
              id='tool-help-command'
              value={value.help_command}
              onChange={(e) => onFieldChange('help_command', e.target.value)}
              placeholder={t('helpCommandPlaceholder')}
              required={requireHelpCommand}
              className='flex-1'
            />
            {imageUid && (
              <Button
                type='button'
                variant='outline'
                size='icon'
                onClick={onTestHelpCommand}
                disabled={!value.help_command || isRunning}
                title={isRunning ? t('testHelpRunning') : t('testHelp')}
              >
                {isRunning ? (
                  <Loader2Icon className='size-4 animate-spin' />
                ) : (
                  <PlayIcon className='size-4' />
                )}
              </Button>
            )}
          </div>
        </div>

        <div className='space-y-2'>
          <Label htmlFor='tool-group'>{t('toolGroup')}</Label>
          <Select
            value={value.group_id?.toString() || ''}
            onValueChange={(val) => onGroupChange(Number(val))}
          >
            <SelectTrigger id='tool-group'>
              <SelectValue placeholder={t('selectGroup')} />
            </SelectTrigger>
            <SelectContent>
              {toolGroups.map((group) => (
                <SelectItem key={group.id} value={group.id.toString()}>
                  {group.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {availableTags.length > 0 && (
          <div className='space-y-2'>
            <Label>{t('toolTags')}</Label>
            <div className='flex flex-wrap gap-3 rounded-md border bg-muted/30 p-3'>
              {availableTags.map((tag) => {
                const isSelected = value.tags.some((tt) => tt.id === tag.id)
                return (
                  <div key={tag.id} className='flex items-center gap-x-2'>
                    <Checkbox
                      id={`tag-${tag.id}`}
                      checked={isSelected}
                      onCheckedChange={(checked) => {
                        const newTags = checked
                          ? [...value.tags, tag]
                          : value.tags.filter((tt) => tt.id !== tag.id)
                        onFieldChange('tags', newTags)
                      }}
                    />
                    <Label htmlFor={`tag-${tag.id}`} className='cursor-pointer'>
                      <ToolTagBadge name={tag.name} />
                    </Label>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

interface ParamsConfigTabProps {
  value: ToolConfigValues
  templateVariables: ToolTemplateVariable[]
  paramIds: string[]
  sensors: ReturnType<typeof useSensors>
  onAdd: () => void
  onUpdate: (
    index: number,
    field: keyof ParamDefine,
    value: string | number | boolean,
  ) => void
  onRemove: (index: number) => void
  onDragEnd: (event: DragEndEvent) => void
  onFieldChange: ToolConfigFormProps['onFieldChange']
}

function ParamsConfigTab({
  value,
  templateVariables,
  paramIds,
  sensors,
  onAdd,
  onUpdate,
  onRemove,
  onDragEnd,
  onFieldChange,
}: ParamsConfigTabProps) {
  const t = useTranslations('tool.ConfigForm')
  return (
    <Card>
      <CardContent className='gap-6 pt-6'>
        <div className='space-y-2'>
          <Label>{t('dynamicParams')}</Label>
          {value.dynamic_params.length === 0 ? (
            <div className='text-center py-6 text-muted-foreground border rounded-md bg-muted/30'>
              {t('noDynamicParams')}
            </div>
          ) : (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={onDragEnd}
            >
              <SortableContext
                items={paramIds}
                strategy={verticalListSortingStrategy}
              >
                <div className='space-y-4'>
                  {value.dynamic_params.map((param, index) => (
                    <ToolParamCard
                      key={paramIds[index]}
                      id={paramIds[index]}
                      param={param}
                      index={index}
                      onRemoveAction={onRemove}
                      onUpdateAction={onUpdate}
                      templateVariables={templateVariables}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          )}
          <Button
            type='button'
            onClick={onAdd}
            variant='outline'
            className='w-full'
          >
            {t('addDynamicParam')}
          </Button>
        </div>

        <div className='space-y-4'>
          <div className='space-y-2'>
            <Label htmlFor='tool-immutable-static'>
              {t('immutableStaticParams')}
              <span className='text-xs text-muted-foreground ml-2'>
                {t('immutableStaticParamsHint')}
              </span>
            </Label>
            <TemplateVariableField
              id='tool-immutable-static'
              value={value.immutable_static_params || ''}
              onChange={(immutableStaticParams) =>
                onFieldChange(
                  'immutable_static_params',
                  immutableStaticParams || null,
                )
              }
              variables={templateVariables}
              placeholder={t('immutableStaticParamsPlaceholder')}
              multiline
              rows={3}
            />
          </div>
          <div className='space-y-2'>
            <Label htmlFor='tool-modifiable-static'>
              {t('modifiableStaticParams')}
              <span className='text-xs text-muted-foreground ml-2'>
                {t('modifiableStaticParamsHint')}
              </span>
            </Label>
            <TemplateVariableField
              id='tool-modifiable-static'
              value={value.modifiable_static_params || ''}
              onChange={(modifiableStaticParams) =>
                onFieldChange(
                  'modifiable_static_params',
                  modifiableStaticParams || null,
                )
              }
              variables={templateVariables}
              placeholder={t('modifiableStaticParamsPlaceholder', {
                sampleName: '{sample_name}',
              })}
              multiline
              rows={3}
            />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

interface FilesConfigTabProps {
  value: ToolConfigValues
  templateVariables: ToolTemplateVariable[]
  fileIds: string[]
  sensors: ReturnType<typeof useSensors>
  onAdd: () => void
  onUpdate: (
    index: number,
    field: keyof FileMount,
    value: string | boolean,
  ) => void
  onRemove: (index: number) => void
  onDragEnd: (event: DragEndEvent) => void
}

function FilesConfigTab({
  value,
  templateVariables,
  fileIds,
  sensors,
  onAdd,
  onUpdate,
  onRemove,
  onDragEnd,
}: FilesConfigTabProps) {
  const t = useTranslations('tool.ConfigForm')
  return (
    <Card>
      <CardContent className='gap-6 pt-6'>
        <div className='space-y-2'>
          <Label>{t('fileMounts')}</Label>
          {value.file_mounts.length === 0 ? (
            <div className='text-center py-6 text-muted-foreground border rounded-md bg-muted/30'>
              {t('noFileMounts')}
            </div>
          ) : (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={onDragEnd}
            >
              <SortableContext
                items={fileIds}
                strategy={verticalListSortingStrategy}
              >
                <div className='space-y-4'>
                  {value.file_mounts.map((file, index) => (
                    <ToolFileCard
                      key={fileIds[index]}
                      id={fileIds[index]}
                      file={file}
                      allowPassthrough={
                        value.tool_type === ToolType.DOCKER_PASSTHROUGH
                      }
                      index={index}
                      templateVariables={templateVariables}
                      onUpdateAction={onUpdate}
                      onRemoveAction={onRemove}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          )}
          <Button
            type='button'
            onClick={onAdd}
            variant='outline'
            className='w-full'
          >
            {t('addFileMount')}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
