"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { queryKeys } from "@/constants/query-keys"
import { useAuth } from "@/providers/auth-provider"
import {
  addInstanceDomain,
  addInstanceRedirect,
  deleteDomain,
  deleteInstanceDomain,
  getDomains,
  getInstanceDomainConfig,
  getInstanceDomains,
  listInstanceRedirects,
  type AddInstanceDomainPayload,
  type Domain,
  type InstanceDomain,
  type InstanceDomainConfigResponse,
  type InstanceRedirect,
  type InstanceRedirectPayload
} from "../domains"

/* -------------------------------------------------------------------------- */
/*  Queries                                                                    */
/* -------------------------------------------------------------------------- */

/**
 * The signed-in user's domains, or another user's (userId): cylo-api lists
 * another user's domains for admins only.
 */
export function useDomains(userId?: number) {
  const { user } = useAuth()
  return useQuery({
    queryKey:
      userId === undefined
        ? queryKeys.domains.all
        : queryKeys.domains.byUser(userId),
    queryFn: () => getDomains(userId ?? user.id)
  })
}

export function useInstanceDomains(instanceId: number) {
  return useQuery({
    queryKey: queryKeys.domains.byInstance(instanceId),
    queryFn: () => getInstanceDomains(instanceId),
    enabled: instanceId > 0
  })
}

export function useInstanceRedirects(instanceId: number) {
  return useQuery({
    queryKey: queryKeys.domains.redirectsByInstance(instanceId),
    queryFn: () => listInstanceRedirects(instanceId),
    enabled: instanceId > 0
  })
}

/* -------------------------------------------------------------------------- */
/*  Mutations                                                                  */
/* -------------------------------------------------------------------------- */

export function useDeleteDomain() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => deleteDomain(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.domains.all })
    }
  })
}

export function useDeleteInstanceDomain(instanceId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, restartVm }: { id: number; restartVm?: boolean }) =>
      deleteInstanceDomain(instanceId, id, restartVm),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.domains.byInstance(instanceId)
      })
      queryClient.invalidateQueries({ queryKey: queryKeys.domains.all })
    }
  })
}

export function useAddInstanceDomain(instanceId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: AddInstanceDomainPayload) =>
      addInstanceDomain(instanceId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.domains.byInstance(instanceId)
      })
      queryClient.invalidateQueries({ queryKey: queryKeys.domains.all })
    }
  })
}

export function useAddInstanceRedirect(instanceId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: InstanceRedirectPayload) =>
      addInstanceRedirect(instanceId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.domains.redirectsByInstance(instanceId)
      })
      queryClient.invalidateQueries({ queryKey: queryKeys.domains.all })
    }
  })
}

export function useInstanceDomainConfig(instanceId: number) {
  return useMutation({
    mutationFn: (domain: string) => getInstanceDomainConfig(instanceId, domain)
  })
}

export type { Domain }
export type {
  InstanceDomain,
  InstanceDomainConfigResponse,
  AddInstanceDomainPayload,
  InstanceRedirect,
  InstanceRedirectPayload
}
