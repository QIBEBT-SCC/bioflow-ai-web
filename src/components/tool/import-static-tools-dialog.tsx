'use client'

import { UploadIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { useImportStaticTools } from '@/hooks/use-workflow-package'

export function ImportStaticToolsDialog() {
  const t = useTranslations('WorkflowPackage')
  const [open, setOpen] = useState(false)
  const [file, setFile] = useState<File>()
  const registration = useImportStaticTools()
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (registration.isPending) return
        setFile(undefined)
        setOpen(next)
      }}
    >
      <DialogTrigger asChild>
        <Button variant='outline'>
          <UploadIcon />
          {t('staticTitle')}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('staticTitle')}</DialogTitle>
          <DialogDescription>{t('staticHint')}</DialogDescription>
        </DialogHeader>
        <Input
          type='file'
          onChange={(event) => setFile(event.target.files?.[0])}
          accept='.bflow.zip'
          aria-label={t('staticTitle')}
          disabled={registration.isPending}
        />
        <DialogFooter>
          <DialogClose asChild>
            <Button
              type='button'
              variant='outline'
              disabled={registration.isPending}
            >
              {t('cancel')}
            </Button>
          </DialogClose>
          <Button
            disabled={!file || registration.isPending}
            onClick={() =>
              file &&
              registration.mutate(file, {
                onSuccess: () => {
                  setFile(undefined)
                  setOpen(false)
                },
              })
            }
          >
            {t(registration.isPending ? 'registering' : 'register')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
