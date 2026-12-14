'use client'

import { cn } from 'cn'
import { useTranslations } from 'next-intl'
import type React from 'react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useCreateDB, useUpdateDB } from '@/hooks/use-resource'
import type { BioDb } from '@/types/resource'

interface DatabaseFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Existing entry to edit; omit to create a new one. */
  database?: BioDb
  onSaved?: (database: BioDb) => void
}

type FormValues = {
  name: string
  description: string
  path: string
  last_update: string
}

type FormErrors = { name?: string; path?: string }

function toFormValues(database?: BioDb): FormValues {
  return {
    name: database?.name ?? '',
    description: database?.description ?? '',
    path: database?.path ?? '',
    last_update: database?.last_update ?? '',
  }
}

const errorInputClass = 'border-destructive focus-visible:ring-destructive'

export function DatabaseFormDialog({
  open,
  onOpenChange,
  database,
  onSaved,
}: DatabaseFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='max-h-[90vh] overflow-y-auto sm:max-w-xl'>
        {/* DialogContent unmounts on close, so the form re-initialises on every open. */}
        <DatabaseForm
          database={database}
          onCancel={() => onOpenChange(false)}
          onSaved={(saved) => {
            onOpenChange(false)
            onSaved?.(saved)
          }}
        />
      </DialogContent>
    </Dialog>
  )
}

function DatabaseForm({
  database,
  onCancel,
  onSaved,
}: {
  database?: BioDb
  onCancel: () => void
  onSaved: (database: BioDb) => void
}) {
  const t = useTranslations('resource')
  const isEdit = database !== undefined
  const [values, setValues] = useState(() => toFormValues(database))
  const [errors, setErrors] = useState<FormErrors>({})
  const createMutation = useCreateDB()
  const updateMutation = useUpdateDB()
  const isPending = createMutation.isPending || updateMutation.isPending

  const setField = (field: keyof FormValues, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }))
    if (field === 'name' && errors.name) {
      setErrors((prev) => ({ ...prev, name: undefined }))
    }
    if (field === 'path' && errors.path) {
      setErrors((prev) => ({ ...prev, path: undefined }))
    }
  }

  const handleError = (error: Error & { status?: number }) => {
    if (error.status === 409) setErrors({ name: t('name_exists') })
    else if (error.status === 422) setErrors({ path: t('source_required') })
    else setErrors({ path: error.message || t('save_failed') })
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = Object.fromEntries(
      Object.entries(values).map(([key, value]) => [key, value.trim()]),
    ) as FormValues

    if (!trimmed.name) {
      setErrors({ name: t('name_required') })
      return
    }
    if (!trimmed.path) {
      setErrors({ path: t('source_required') })
      return
    }
    setErrors({})

    if (isEdit) {
      // Blank optional fields are sent as null so they are cleared.
      updateMutation.mutate(
        {
          id: database.id,
          data: {
            name: trimmed.name,
            description: trimmed.description || null,
            path: trimmed.path,
            last_update: trimmed.last_update || null,
          },
        },
        { onSuccess: onSaved, onError: handleError },
      )
      return
    }

    createMutation.mutate(
      {
        name: trimmed.name,
        description: trimmed.description || undefined,
        path: trimmed.path,
        last_update: trimmed.last_update || undefined,
      },
      { onSuccess: onSaved, onError: handleError },
    )
  }

  return (
    <form onSubmit={handleSubmit} className='min-w-0 space-y-6'>
      <DialogHeader>
        <DialogTitle>
          {isEdit ? t('edit_database') : t('add_new_database')}
        </DialogTitle>
        <DialogDescription>
          {isEdit ? t('edit_database_desc') : t('add_new_database_desc')}
        </DialogDescription>
      </DialogHeader>

      <fieldset disabled={isPending} className='min-w-0 space-y-4'>
        <legend className='sr-only'>{t('basic_info')}</legend>
        <div className='space-y-2'>
          <Label htmlFor='db-name'>
            {t('database_name')} <span className='text-destructive'>*</span>
          </Label>
          <Input
            id='db-name'
            value={values.name}
            onChange={(e) => setField('name', e.target.value)}
            required
            aria-invalid={Boolean(errors.name)}
            className={cn(errors.name && errorInputClass)}
          />
          {errors.name && (
            <p className='text-sm text-destructive'>{errors.name}</p>
          )}
        </div>

        <div className='space-y-2'>
          <Label htmlFor='db-description'>{t('description_label')}</Label>
          <Textarea
            id='db-description'
            value={values.description}
            onChange={(e) => setField('description', e.target.value)}
            className='min-h-20'
          />
        </div>

        <div className='space-y-2'>
          <Label htmlFor='db-last-update'>{t('update_time')}</Label>
          <Input
            id='db-last-update'
            value={values.last_update}
            placeholder={t('update_time_placeholder')}
            onChange={(e) => setField('last_update', e.target.value)}
          />
        </div>
      </fieldset>

      <fieldset
        disabled={isPending}
        className='min-w-0 space-y-4 border-t pt-5'
      >
        <legend className='sr-only'>{t('data_source')}</legend>
        <div className='space-y-1'>
          <p className='text-sm font-medium'>{t('data_source')}</p>
          <p className='text-xs text-muted-foreground'>{t('source_hint')}</p>
        </div>

        <div className='space-y-2'>
          <Label htmlFor='db-path'>
            {t('file_path')} <span className='text-destructive'>*</span>
          </Label>
          <Input
            id='db-path'
            value={values.path}
            placeholder={t('path_placeholder')}
            onChange={(e) => setField('path', e.target.value)}
            required
            aria-invalid={Boolean(errors.path)}
            className={cn('font-mono', errors.path && errorInputClass)}
          />
          {errors.path && (
            <p className='text-sm text-destructive'>{errors.path}</p>
          )}
        </div>
      </fieldset>

      <DialogFooter>
        <Button
          type='button'
          variant='outline'
          onClick={onCancel}
          disabled={isPending}
        >
          {t('cancel')}
        </Button>
        <Button type='submit' disabled={isPending}>
          {isEdit
            ? isPending
              ? t('saving')
              : t('save')
            : isPending
              ? t('adding')
              : t('add_database')}
        </Button>
      </DialogFooter>
    </form>
  )
}
