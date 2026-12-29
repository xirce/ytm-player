import axios, { AxiosError, AxiosRequestConfig } from 'axios';
import { BaseQueryFn } from "@reduxjs/toolkit/query";
import { createApi } from "@reduxjs/toolkit/dist/query/react";
import {
    IAlbum,
    IArtist,
    IPlaylist,
    IPlaylistPage,
    ISearchResponse,
    IArtistInfo,
    IPlaylistInfo,
    ITrackBase,
    IAlbumInfo,
    IPodcastChapter,
    IPodcastDetails,
    IPodcastEpisodesPage,
    IPodcastProgress,
    IPodcastSearch,
    IHomeFeed,
    IHomeSectionPage,
    AppAuthState,
    YouTubeMusicConnectionInput,
    YouTubeMusicConnectionState,
    ITrackPlayback,
    IPlaybackTrackingStart,
    IPlaybackTrackingUpdate,
    ITrackRating,
    TrackRating
} from "../../shared";

export const instance = axios.create({
    headers: {
        "Content-type": "application/json"
    }
})

export const axiosBaseQuery = ({ baseUrl }: { baseUrl: string } = { baseUrl: '' }): BaseQueryFn<{
    url: string
    method: AxiosRequestConfig['method']
    data?: AxiosRequestConfig['data']
    params?: AxiosRequestConfig['params']
    requiresAuth?: boolean
}> => async ({ url, method, data, params, requiresAuth }, queryApi) => {
    try {
        const result = await instance.request({ url: baseUrl + url, method, data, params })
        return { data: result.data }
    } catch (axiosError) {
        let err = axiosError as AxiosError
        if (requiresAuth && (err.response?.status === 401 || err.response?.status === 409)) {
            queryApi.dispatch(api.util.invalidateTags(['Auth']));
        }
        return {
            error: {
                status: err.response?.status,
                data: err.response?.data || err.message,
            },
        }
    }
}

export interface ISearchRequest {
    query: string;
    type?: string;
}

export interface IPlaylistRequest {
    id: string;
    params?: string;
}

export interface IPlaylistContinuationRequest {
    id: string;
    continuation: string;
}

const api = createApi({
    reducerPath: 'api',
    baseQuery: axiosBaseQuery({ baseUrl: '/api' }),
    keepUnusedDataFor: 30,
    tagTypes: ['Home', 'History', 'Auth', 'Playlist'],
    endpoints: (build) => ({
        getTrackPlayback: build.query<ITrackPlayback, string>({
            query: (id: string) => ({
                url: `/tracks/${id}/playback`,
                method: 'GET',
                params: { origin: window.location.origin }
            })
        }),
        startPlaybackTracking: build.mutation<IPlaybackTrackingStart, { id: string; startTime: number }>({
            query: ({ id, startTime }) => ({
                url: `/tracks/${id}/playback-tracking`, method: 'POST', data: { startTime }, requiresAuth: true
            }),
            invalidatesTags: (_result, error) => error ? [] : ['History']
        }),
        updatePlaybackTracking: build.mutation<void, { id: string } & IPlaybackTrackingUpdate>({
            query: ({ id, ...data }) => ({
                url: `/tracks/${id}/playback-tracking`, method: 'PUT', data, requiresAuth: true
            })
        }),
        getSearchSuggestions: build.query<string[], string>({
            query: (query: string) => ({
                url: '/search/suggestions',
                method: 'GET',
                params: { q: query }
            })
        }),
        search: build.query<ISearchResponse | IArtistInfo[] | IPlaylistInfo[] | ITrackBase[] | IAlbumInfo[], ISearchRequest>({
            query: (request: ISearchRequest) => ({
                url: `/search${request.type ? `/${request.type}` : ''}`,
                method: 'GET',
                params: { q: request.query }
            })
        }),
        getRadio: build.query<ITrackBase[], string>({
            query: (id: string) => ({ url: `/radios/${id}`, method: 'GET' })
        }),
        searchPodcasts: build.query<IPodcastSearch, string>({
            query: query => ({ url: '/search/podcasts', method: 'GET', params: { q: query } })
        }),
        getPodcast: build.query<IPodcastDetails, string>({
            query: id => ({ url: '/podcasts/shows/' + encodeURIComponent(id), method: 'GET' })
        }),
        getPodcastContinuation: build.query<IPodcastEpisodesPage, { id: string; continuation: string }>({
            query: ({ id, continuation }) => ({
                url: '/podcasts/shows/' + encodeURIComponent(id) + '/continuation', method: 'GET', params: { continuation }
            })
        }),
        getPodcastChapters: build.query<IPodcastChapter[], string>({
            query: id => ({ url: '/podcasts/episodes/' + encodeURIComponent(id) + '/chapters', method: 'GET' })
        }),
        listPodcastProgress: build.query<IPodcastProgress[], string>({
            query: account => ({ url: '/podcasts/progress', method: 'GET', params: { account }, requiresAuth: true })
        }),
        getArtist: build.query<IArtist, string>({
            query: (id: string) => ({ url: `/artists/${id}`, method: 'GET' })
        }),
        getArtistTracks: build.query<IPlaylistPage, string>({
            query: (id: string) => ({ url: `/artists/${id}/tracks`, method: 'GET' })
        }),
        getArtistTracksContinuation: build.query<IPlaylistPage, IPlaylistContinuationRequest>({
            query: request => ({
                url: `/artists/${request.id}/tracks/continuation`,
                method: 'GET',
                params: { continuation: request.continuation }
            })
        }),
        getAlbum: build.query<IAlbum, string>({
            query: (id: string) => ({ url: `/albums/${id}`, method: 'GET' })
        }),
        getPlaylist: build.query<IPlaylist, IPlaylistRequest>({
            query: request => ({
                url: `/playlists/${request.id}`,
                method: 'GET',
                params: request.params ? { params: request.params } : undefined
            }),
            providesTags: (_result, _error, { id }) => [{ type: 'Playlist', id }]
        }),
        getPlaylistContinuation: build.query<IPlaylistPage, IPlaylistContinuationRequest>({
            query: request => ({
                url: `/playlists/${request.id}/continuation`,
                method: 'GET',
                params: { continuation: request.continuation }
            })
        }),
        getHome: build.query<IHomeFeed, void>({
            query: () => ({ url: '/home', method: 'GET', requiresAuth: true }),
            providesTags: ['Home']
        }),
        getHomeContinuation: build.query<IHomeFeed, string>({
            query: cursor => ({
                url: '/home/continuation',
                method: 'GET',
                requiresAuth: true,
                params: { cursor }
            })
        }),
        getHomeSection: build.query<IHomeSectionPage, string>({
            query: cursor => ({ url: '/home/section', method: 'GET', requiresAuth: true, params: { cursor } })
        }),
        setTrackRating: build.mutation<ITrackRating, { id: string; rating: TrackRating }>({
            query: ({ id, rating }) => ({
                url: `/tracks/${id}/rating`, method: 'PUT', data: { rating }, requiresAuth: true
            }),
            async onQueryStarted({ id, rating }, { dispatch, queryFulfilled }) {
                const patch = dispatch(api.util.updateQueryData('getTrackPlayback', id, draft => {
                    draft.rating = rating;
                }));
                try {
                    await queryFulfilled;
                } catch {
                    patch.undo();
                }
            },
            invalidatesTags: (_result, _error, { id: _id }) => [
                { type: 'Playlist', id: 'LM' },
                { type: 'Playlist', id: 'VLLM' }
            ]
        }),
        getHistory: build.query<ITrackBase[], void>({
            query: () => ({ url: '/history', method: 'GET', requiresAuth: true }),
            providesTags: ['History']
        }),
        getYouTubeAuthStatus: build.query<AppAuthState, void>({
            query: () => ({ url: '/auth/status', method: 'GET' }),
            providesTags: ['Auth']
        }),
        signOutYouTube: build.mutation<void, void>({
            query: () => ({ url: '/auth/logout', method: 'POST' }),
            invalidatesTags: ['Auth', 'Home', 'History']
        }),
        getYouTubeMusicConnection: build.query<YouTubeMusicConnectionState, void>({
            query: () => ({ url: '/youtube-music', method: 'GET', requiresAuth: true }),
            providesTags: ['Auth']
        }),
        connectYouTubeMusic: build.mutation<YouTubeMusicConnectionState, YouTubeMusicConnectionInput>({
            query: data => ({ url: '/youtube-music', method: 'PUT', data, requiresAuth: true }),
            invalidatesTags: ['Auth', 'Home', 'History']
        }),
        disconnectYouTubeMusic: build.mutation<void, void>({
            query: () => ({ url: '/youtube-music', method: 'DELETE', requiresAuth: true }),
            invalidatesTags: ['Auth', 'Home', 'History']
        }),
    })
});

export const {
    useGetTrackPlaybackQuery,
    useStartPlaybackTrackingMutation,
    useUpdatePlaybackTrackingMutation,
    useSetTrackRatingMutation,
    useSearchQuery,
    useSearchPodcastsQuery,
    useGetPodcastQuery,
    useLazyGetPodcastContinuationQuery,
    useGetPodcastChaptersQuery,
    useListPodcastProgressQuery,
    useGetSearchSuggestionsQuery,
    useLazyGetRadioQuery,
    useGetArtistQuery,
    useGetArtistTracksQuery,
    useLazyGetArtistTracksContinuationQuery,
    useGetAlbumQuery,
    useGetPlaylistQuery,
    useLazyGetPlaylistContinuationQuery,
    useGetHomeQuery,
    useLazyGetHomeQuery,
    useLazyGetHomeContinuationQuery,
    useLazyGetHomeSectionQuery,
    useGetHistoryQuery,
    useGetYouTubeAuthStatusQuery,
    useSignOutYouTubeMutation,
    useGetYouTubeMusicConnectionQuery,
    useConnectYouTubeMusicMutation,
    useDisconnectYouTubeMusicMutation,
} = api;

export default api;
