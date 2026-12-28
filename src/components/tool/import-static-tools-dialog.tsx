'use client'

import { Loader2, UploadIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { PackageFileDropzone } from '@/components/project-workflow/package-file-dropzone'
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
      <DialogContent className='flex flex-col gap-0 overflow-hidden p-0 sm:max-w-lg'>
        <DialogHeader className='border-b px-6 py-4'>
          <DialogTitle>{t('staticTitle')}</DialogTitle>
          <DialogDescription>{t('staticHint')}</DialogDescription>
        </DialogHeader>
        <div className='px-6 py-5'>
          <PackageFileDropzone
            file={file}
            title={t('staticUpload')}
            hint={t('staticUploadSubhint')}
            disabled={registration.isPending}
            onSelect={setFile}
          />
        </div>
        <DialogFooter className='border-t bg-muted/20 px-6 py-3.5'>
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
            {registration.isPending && (
              <Loader2 className='size-4 animate-spin' />
            )}
            {t(registration.isPending ? 'registering' : 'register')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
