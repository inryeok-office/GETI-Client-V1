'use client';

import { useMutation, useMutationState, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  fetchDiscordChannels,
  fetchDiscordDelivery,
  fetchDiscordDeliveryList,
  retryDiscordDelivery,
  sendDiscordDelivery,
  type FetchDiscordDeliveryListParams,
  type RetryDiscordDeliveryParams,
  type SendDiscordDeliveryParams,
} from './discordDeliveryApi';

export const discordDeliveryKeys = {
  all: ['discord-deliveries'] as const,
  list: (params: FetchDiscordDeliveryListParams) =>
    [...discordDeliveryKeys.all, 'list', params] as const,
  detail: (deliveryId: number) => [...discordDeliveryKeys.all, 'detail', deliveryId] as const,
  channels: () => [...discordDeliveryKeys.all, 'channels'] as const,
  retry: () => [...discordDeliveryKeys.all, 'retry'] as const,
};

export function useDiscordDeliveryListQuery(params: FetchDiscordDeliveryListParams = {}) {
  return useQuery({
    queryKey: discordDeliveryKeys.list(params),
    queryFn: () => fetchDiscordDeliveryList(params),
  });
}

/** "채널" 필터 드롭다운 선택지. 자주 바뀌지 않는 목록이라 그대로 캐시한다. */
export function useDiscordChannelsQuery() {
  return useQuery({
    queryKey: discordDeliveryKeys.channels(),
    queryFn: fetchDiscordChannels,
  });
}

/**
 * 단건 상세 조회. `deliveryId`가 null이면(딥링크 아님) 요청하지 않는다. 목록에 이미 있는 항목은
 * 호출부에서 그 값을 우선 쓰고, 목록 범위 밖 딥링크에서만 이 조회 결과가 필요하다.
 */
export function useDiscordDeliveryDetailQuery(deliveryId: number | null) {
  return useQuery({
    queryKey: discordDeliveryKeys.detail(deliveryId ?? 0),
    queryFn: () => fetchDiscordDelivery(deliveryId as number),
    enabled: deliveryId !== null,
  });
}

/** 재시도 성공 시 목록을 다시 불러온다 — 재시도된 항목의 status·canRetry가 바뀌기 때문이다. */
export function useRetryDiscordDeliveryMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: discordDeliveryKeys.retry(),
    mutationFn: (params: RetryDiscordDeliveryParams) => retryDiscordDelivery(params),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: discordDeliveryKeys.all });
    },
  });
}

/**
 * 진행 중인 재시도 전부. `useMutation`의 `isPending`·`variables`는 그 컴포넌트의 마지막 호출만
 * 알고 다시 마운트되면 사라지므로, Mutation 캐시에서 읽는다.
 */
export function usePendingDiscordRetries() {
  return useMutationState({
    filters: { mutationKey: discordDeliveryKeys.retry(), status: 'pending' },
    select: (mutation) => mutation.state.variables as RetryDiscordDeliveryParams,
  });
}

/** 전송 성공 시 목록을 다시 불러온다 — 새로 생긴 Delivery의 status·canRetry를 반영해야 한다. */
export function useSendDiscordDeliveryMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (params: SendDiscordDeliveryParams) => sendDiscordDelivery(params),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: discordDeliveryKeys.all });
    },
  });
}
