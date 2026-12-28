import { ShieldAlertIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Alert, AlertDescription } from '@/components/ui/alert'

export function PackageWarnings({ warnings }: { warnings: string[] }) {
  const t = useTranslations('WorkflowPackage')
  if (!warnings.length) return null
  return (
    <Alert variant='warning'>
      <ShieldAlertIcon />
      <AlertDescription>
        {warnings.map((warning) => (
          <div key={warning}>
            {warning === 'Review embedded CODE before running these workflows.'
              ? t('codeWarning')
              : warning ===
                  'Provide external inputs and reference resources before running.'
                ? t('inputsWarning')
                : warning}
          </div>
        ))}
      </AlertDescription>
    </Alert>
  )
}
