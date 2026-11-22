import { baseApi } from '@/shared/request/baseApi'
import type { TDefaultResponse } from '@/shared/types'
import type { TSale, TCreateSale, TRetailDebtor, TRetailDebtorPayment, TRetailDebtorOperation, TRetailDebtorDetail, TCreateSaleDraft, TSaleDraftResponse, TSaleDraftQueryResult, TAddToBlacklistDirect, TRetailDebtHistory, TSalesStatistics, TSalesStatsParams } from '../model/sales.types'

const salesApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getSales: build.query<
      TSale[],
      { store_id?: number; day?: number; month?: number; year?: number; include_customers?: boolean } | void
    >({
      query: (params) => {
        const searchParams = new URLSearchParams();
        if (params && typeof params === 'object') {
          if (params.store_id) searchParams.append('store_id', params.store_id.toString());
          if (params.day) searchParams.append('day', params.day.toString());
          if (params.month) searchParams.append('month', params.month.toString());
          if (params.year) searchParams.append('year', params.year.toString());
          if (params.include_customers) searchParams.append('include_customers', '1');
        }
        const queryString = searchParams.toString();
        return {
          url: `/sales${queryString ? `?${queryString}` : ''}`,
          method: 'GET',
        };
      },
      providesTags: ['Sales'],
    }),
    getSaleById: build.query<TSale, number>({
      query: (id) => ({
        url: `/sales/${id}`,
        method: 'GET',
      }),
      providesTags: (_result, _error, id) => [{ type: 'Sales', id }],
    }),
    getSalesStatistics: build.query<TSalesStatistics, TSalesStatsParams>({
      query: ({ year, month, store_id, mode }) => ({
        url: '/sales/statistics',
        method: 'GET',
        params: { year, mode, ...(month ? { month } : {}), ...(store_id ? { store_id } : {}) },
      }),
      providesTags: ['Sales'],
    }),
    createSale: build.mutation<TSale & TDefaultResponse, TCreateSale>({
      query: (body) => ({
        url: '/sales',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Sales'],
    }),
    getRetailDebtors: build.query<TRetailDebtor[], { store_id?: number } | void>({
      query: (params) => {
        const searchParams = new URLSearchParams();
        if (params && params.store_id) {
          searchParams.append('store_id', params.store_id.toString());
        }
        const queryString = searchParams.toString();
        return {
          url: `/retail-debtors${queryString ? `?${queryString}` : ''}`,
          method: 'GET',
        };
      },
      providesTags: ['RetailDebtors'],
    }),
    getRetailDebtHistory: build.query<TRetailDebtHistory, { store_id: number; from?: string; to?: string }>({
      query: (params) => ({
        url: '/retail-debtors/history',
        method: 'GET',
        params: Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== '')),
      }),
      providesTags: ['RetailDebtors'],
    }),
    createRetailDebtorPayment: build.mutation<TRetailDebtorPayment, { id: number; amount: number; description?: string }>({
      query: ({ id, ...body }) => ({
        url: `/retail-debtors/${id}/payments`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['RetailDebtors'],
    }),
    getRetailDebtorOperations: build.query<TRetailDebtorOperation[], number>({
      query: (id) => ({
        url: `/retail-debtors/${id}/operations`,
        method: 'GET',
      }),
      providesTags: (_result, _error, id) => [{ type: 'RetailDebtors', id }],
    }),
    getRetailDebtorDetail: build.query<TRetailDebtorDetail, number>({
      query: (id) => ({
        url: `/retail-debtors/${id}`,
        method: 'GET',
      }),
      providesTags: (_result, _error, id) => [{ type: 'RetailDebtors', id }],
    }),
    toggleRetailDebtorBlacklist: build.mutation<{ message: string; is_blacklisted: 0 | 1 }, { id: number; is_blacklisted: boolean; blacklist_reason?: string }>({
      query: ({ id, ...body }) => ({
        url: `/retail-debtors/${id}/blacklist`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['RetailDebtors'],
    }),
    updateRetailDebtorDeadline: build.mutation<{ message: string; debt_deadline: string }, { id: number; debt_deadline: string }>({
      query: ({ id, ...body }) => ({
        url: `/retail-debtors/${id}/deadline`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['RetailDebtors'],
    }),
    addToBlacklistDirect: build.mutation<{ message: string; id: number }, TAddToBlacklistDirect>({
      query: (body) => ({
        url: '/retail-debtors/blacklist-direct',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['RetailDebtors'],
    }),
    // Sale Drafts endpoints
    getSaleDrafts: build.query<TSaleDraftQueryResult, { store_id?: number; customer_id?: number } | void>({
      query: (params) => {
        const searchParams = new URLSearchParams();
        if (params && typeof params === 'object') {
          if (params.store_id) searchParams.append('store_id', params.store_id.toString());
          if (params.customer_id) searchParams.append('customer_id', params.customer_id.toString());
        }
        const queryString = searchParams.toString();
        return {
          url: `/sales/drafts${queryString ? `?${queryString}` : ''}`,
          method: 'GET',
        };
      },
      providesTags: ['SaleDrafts'],
    }),
    createSaleDraft: build.mutation<TSaleDraftResponse, TCreateSaleDraft>({
      query: (body) => ({
        url: '/sales/drafts',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['SaleDrafts'],
    }),
    deleteSaleDraft: build.mutation<TDefaultResponse, number>({
      query: (id) => ({
        url: `/sales/drafts/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['SaleDrafts'],
    }),
  }),
})

export const { useCreateSaleMutation, useGetSalesQuery, useGetSaleByIdQuery, useGetSalesStatisticsQuery, useGetRetailDebtorsQuery, useGetRetailDebtHistoryQuery, useCreateRetailDebtorPaymentMutation, useGetRetailDebtorOperationsQuery, useGetRetailDebtorDetailQuery, useToggleRetailDebtorBlacklistMutation, useUpdateRetailDebtorDeadlineMutation, useAddToBlacklistDirectMutation, useGetSaleDraftsQuery, useCreateSaleDraftMutation, useDeleteSaleDraftMutation } = salesApi
