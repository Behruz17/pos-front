import { baseApi } from '@/shared/request/baseApi'
import type { TStatisticsOverview, TStatisticsOverviewParams } from '../model/statistics.types'

const statisticsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getStatisticsOverview: build.query<TStatisticsOverview, TStatisticsOverviewParams>({
      query: ({ year, month, store_id }) => ({
        url: '/statistics/overview',
        method: 'GET',
        params: { year, ...(month ? { month } : {}), ...(store_id ? { store_id } : {}) },
      }),
    }),
  }),
})

export const { useGetStatisticsOverviewQuery } = statisticsApi
