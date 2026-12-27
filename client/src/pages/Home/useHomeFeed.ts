import { useCallback, useEffect, useRef, useState } from 'react';
import { skipToken } from '@reduxjs/toolkit/dist/query';
import { useGetHomeQuery, useLazyGetHomeQuery, useLazyGetHomeContinuationQuery } from '../../apiClient';
import type { IHomeSection } from '../../../../shared';
import { mergeSections } from './homeSections';

export const useHomeFeed = (enabled: boolean) => {
    const home = useGetHomeQuery(enabled ? undefined : skipToken);
    const [refreshHome] = useLazyGetHomeQuery();
    const [loadContinuation, continuationState] = useLazyGetHomeContinuationQuery();
    const [sections, setSections] = useState<IHomeSection[]>([]);
    const [continuation, setContinuation] = useState<string | null>(null);
    const [feedRevision, setFeedRevision] = useState(0);
    const loadingRef = useRef(false);
    const feedGenerationRef = useRef(0);

    useEffect(() => {
        feedGenerationRef.current += 1;
        setSections(mergeSections([], home.data?.sections ?? []));
        setContinuation(home.data?.continuation ?? null);
        setFeedRevision(revision => revision + 1);
    }, [home.data]);

    const refresh = async () => {
        // Ignore any continuation response started for the feed being replaced.
        feedGenerationRef.current += 1;
        await refreshHome(undefined, false).unwrap();
    };

    const loadNextPage = useCallback(() => {
        if (!continuation || loadingRef.current) return;
        loadingRef.current = true;
        const generation = feedGenerationRef.current;
        void loadContinuation(continuation, true)
            .unwrap()
            .then(page => {
                if (generation !== feedGenerationRef.current) return;
                setSections(current => mergeSections(current, page.sections));
                setContinuation(page.continuation);
            })
            .catch(() => setContinuation(null))
            .finally(() => { loadingRef.current = false; });
    }, [continuation, loadContinuation]);

    return { home, sections, feedRevision, continuation, continuationState, refresh, loadNextPage };
};
