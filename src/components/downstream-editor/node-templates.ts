import type {
  DownstreamNode,
  DownstreamNodePayload,
  DownstreamNodeType,
} from '@/types/downstream'

export const DOWNSTREAM_NODE_TYPES: DownstreamNodeType[] = [
  'ds_sample_collection',
  'ds_project_file',
  'ds_transform',
  'ds_plot',
  'ds_export',
  'ds_code',
]

export function generateUniqueNodeId(
  type: DownstreamNodeType,
  existingNodes: DownstreamNode[],
): string {
  const prefixes: Record<DownstreamNodeType, string> = {
    ds_sample_collection: 'samples',
    ds_project_file: 'file_input',
    ds_transform: 'transform',
    ds_plot: 'plot',
    ds_export: 'export_data',
    ds_code: 'code_step',
  }
  const existing = new Set(existingNodes.map((n) => n.id))
  const base = prefixes[type]
  let idx = 1
  while (existing.has(`${base}_${idx}`)) idx += 1
  return `${base}_${idx}`
}

export function createStarterNodePayload(
  type: DownstreamNodeType,
  nodeId: string,
): DownstreamNodePayload {
  switch (type) {
    case 'ds_sample_collection':
      return {
        id: nodeId,
        type,
        mark_name: '',
        label: nodeId,
      }
    case 'ds_project_file':
      return {
        id: nodeId,
        type,
        keyword: '',
        label: nodeId,
      }
    case 'ds_transform':
      return {
        id: nodeId,
        type,
        label: nodeId,
        code: `import polars as pl


def run(df: pl.DataFrame) -> pl.DataFrame:
    return df
`,
      }
    case 'ds_plot':
      return {
        id: nodeId,
        type,
        label: nodeId,
        output: `outputs/${nodeId}.png`,
        code: `import matplotlib.pyplot as plt
import polars as pl
from matplotlib.figure import Figure


def run(df: pl.DataFrame, title: str = '${nodeId}') -> Figure:
    fig, ax = plt.subplots(figsize=(6.4, 4.8), dpi=300)
    ax.set_title(title)
    fig.tight_layout()
    return fig
`,
      }
    case 'ds_export':
      return {
        id: nodeId,
        type,
        label: nodeId,
        code: `from pathlib import Path
import polars as pl


def run(df: pl.DataFrame, output_dir: Path, filename: str = '${nodeId}.tsv') -> Path:
    out_path = output_dir / filename
    df.write_csv(out_path, separator='\\t')
    return out_path
`,
      }
    case 'ds_code':
      return {
        id: nodeId,
        type,
        label: nodeId,
        code: `from pathlib import Path


def run(output_dir: Path) -> None:
    return None
`,
      }
  }
}

export function canConnectDownstreamHandles(
  sourceNode: DownstreamNode | undefined,
  sourceHandle: string | null,
  targetNode: DownstreamNode | undefined,
  targetHandle: string | null,
): boolean {
  if (!sourceNode || !targetNode || sourceNode.id === targetNode.id)
    return false
  if (!sourceHandle || !targetHandle) return false
  const outHandle = sourceNode.output_handles.find(
    (h) => h.name === sourceHandle,
  )
  const inHandle = targetNode.input_handles.find((h) => h.name === targetHandle)
  if (!outHandle || !inHandle) return false
  if (outHandle.kind === 'image') return false
  return outHandle.kind === inHandle.kind
}
