import React, { lazy } from 'react';
import { Routes, Route, BrowserRouter, Navigate } from 'react-router-dom';
import { Provider } from "react-redux";
import { PlaylistPage } from './pages/Playlist/PlaylistPage';
import { SearchPage } from './pages/Search/SearchPage';
import { ProgressBar } from "./components/ProgressBar/ProgressBar";
import { AlbumPage } from './pages/Album/AlbumPage';
import { ArtistPage } from './pages/Artist/ArtistPage';
import { ArtistTracksPage } from './pages/Artist/ArtistTracksPage';
import { AsyncView } from './components/AsyncView/AsyncView';
import { FilteredSearchPage } from './pages/Search/FilteredSearchPage';
import { PodcastSearchPage } from './pages/Search/PodcastSearchPage';
import { PodcastPage } from './pages/Podcast/PodcastPage';
import { HomePage } from './pages/Home/HomePage';
import { HistoryPage } from './pages/History/HistoryPage';
import { LibraryPage } from './pages/Library/LibraryPage';
import { AccountPage } from './pages/Account/AccountPage';
import { Layout } from "./layouts/Default/Layout";
import { SearchLayout } from './pages/Search/SearchLayout';
import { BackNavigationLayout } from './layouts/BackNavigation/BackNavigationLayout';
import { store } from "./store";
import './App.css';

const QueuePage = lazy(() => import(/* webpackChunkName: "queue-page" */ './pages/Queue/QueuePage')
    .then(({ QueuePage }) => ({ default: QueuePage })));

export const App: React.FC = () => {
    return (
        <BrowserRouter>
            <Provider store={store}>
                <ProgressBar />
                <Routes>
                    <Route path="/" element={<Layout />}>
                        <Route index element={<HomePage />} />
                        <Route path="library" element={<LibraryPage />} />
                        <Route path="history" element={<HistoryPage />} />
                        <Route path="account" element={<AccountPage />} />
                        <Route path="search" element={<SearchLayout />}>
                            <Route index element={<SearchPage />} />
                            <Route path="podcasts" element={<PodcastSearchPage />} />
                            <Route path=":type" element={<FilteredSearchPage />} />
                        </Route>
                        <Route element={<BackNavigationLayout />}>
                            <Route path="playlist/:id" element={<PlaylistPage />} />
                            <Route path="album/:id" element={<AlbumPage />} />
                            <Route path="artist/:id" element={<ArtistPage />} />
                            <Route path="artist/:id/tracks" element={<ArtistTracksPage />} />
                            <Route path="podcast/:id" element={<PodcastPage />} />
                        </Route>
                        <Route path="queue" element={
                            <AsyncView pending={<p role='status'>Загружаем очередь...</p>}>
                                <QueuePage />
                            </AsyncView>
                        } />
                        <Route path='*' element={<Navigate to="/" replace />} />
                    </Route>
                </Routes>
            </Provider>
        </BrowserRouter>
    );
}
