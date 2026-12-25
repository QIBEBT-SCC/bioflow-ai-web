export interface BioDbCreate {
  name: string
  description?: string
  path: string
  last_update?: string
}

export interface BioDbUpdate {
  name?: string
  description?: string | null
  path?: string | null
  last_update?: string | null
}

export interface BioDbSimple {
  id: number
  name: string
  path: string
  size?: string | null
}

export interface BioDb {
  id: number
  name: string
  description?: string
  path: string
  size?: string | null
  last_update?: string | null
}

export interface PaginatedBioDbs {
  total: number
  offset: number
  limit: number
  has_more: boolean
  data: BioDb[]
}

export interface PaginatedBioDbSimple {
  total: number
  offset: number
  limit: number
  has_more: boolean
  data: BioDbSimple[]
}
