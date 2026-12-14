'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createSkill,
  getSkill,
  getSkillCatalog,
  getSkillResource,
  updateSkill,
  updateSkillResource,
} from '@/app/actions/skill'
import { skillQueryKeys } from '@/lib/query-keys'
import type {
  SkillCreate,
  SkillResourceUpdate,
  SkillUpdate,
} from '@/types/skill'

export function useSkillCatalog() {
  return useQuery({
    queryKey: skillQueryKeys.catalog(),
    queryFn: getSkillCatalog,
  })
}

export function useSkill(agentName: string, skillName: string) {
  return useQuery({
    queryKey: skillQueryKeys.detail(agentName, skillName),
    queryFn: () => getSkill(agentName, skillName),
    enabled: Boolean(agentName && skillName),
  })
}

export function useSkillResource(
  agentName: string,
  skillName: string,
  resourcePath: string,
) {
  return useQuery({
    queryKey: skillQueryKeys.resource(agentName, skillName, resourcePath),
    queryFn: () => getSkillResource(agentName, skillName, resourcePath),
    enabled: Boolean(agentName && skillName && resourcePath),
  })
}

export function useCreateSkill() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      agentName,
      data,
    }: {
      agentName: string
      data: SkillCreate
    }) => createSkill(agentName, data),
    onSuccess: (skill) => {
      queryClient.setQueryData(
        skillQueryKeys.detail(skill.agent_name, skill.name),
        skill,
      )
      queryClient.invalidateQueries({ queryKey: skillQueryKeys.catalog() })
    },
  })
}

export function useUpdateSkill() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      agentName,
      skillName,
      data,
    }: {
      agentName: string
      skillName: string
      data: SkillUpdate
    }) => updateSkill(agentName, skillName, data),
    onSuccess: (skill) => {
      queryClient.setQueryData(
        skillQueryKeys.detail(skill.agent_name, skill.name),
        skill,
      )
      queryClient.invalidateQueries({ queryKey: skillQueryKeys.catalog() })
    },
  })
}

export function useUpdateSkillResource() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      agentName,
      skillName,
      resourcePath,
      data,
    }: {
      agentName: string
      skillName: string
      resourcePath: string
      data: SkillResourceUpdate
    }) => updateSkillResource(agentName, skillName, resourcePath, data),
    onSuccess: (resource, variables) => {
      queryClient.setQueryData(
        skillQueryKeys.resource(
          variables.agentName,
          variables.skillName,
          variables.resourcePath,
        ),
        resource,
      )
      queryClient.invalidateQueries({
        queryKey: skillQueryKeys.detail(
          variables.agentName,
          variables.skillName,
        ),
      })
      queryClient.invalidateQueries({ queryKey: skillQueryKeys.catalog() })
    },
  })
}
