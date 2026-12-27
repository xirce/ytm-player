import React, { useRef, useState, type RefObject } from 'react';
import IconButton from '@mui/material/IconButton';
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import type { HomeSectionLayout, IHomeItem } from '../../../../shared';
import { HomeSectionItems } from './HomeSectionItems';
import commonStyles from './Home.module.css';
import styles from './MobileHome.module.css';

const PAGE_SIZE = 9;
const MAX_CAROUSEL_ITEMS = 27;

interface HomeCardsProps {
    title: string;
    items: IHomeItem[];
    renderItem: (item: IHomeItem) => React.ReactNode;
}

const ListenAgainCarousel: React.FC<HomeCardsProps> = ({ title, items, renderItem }) => {
    const [activePage, setActivePage] = useState(0);
    const carouselRef = useRef<HTMLDivElement>(null);
    const carouselItems = items.slice(0, MAX_CAROUSEL_ITEMS);
    const pageCount = Math.ceil(carouselItems.length / PAGE_SIZE);

    const goToPage = (page: number) => {
        const target = carouselRef.current;
        if (!target) return;
        const next = Math.max(0, Math.min(pageCount - 1, page));
        target.scrollTo({ left: next * target.clientWidth, behavior: 'smooth' });
    };

    return (
        <>
            <div className={styles.carousel} ref={carouselRef} role='region'
                aria-label={`${title}: карусель`} aria-roledescription='карусель' tabIndex={0}
                onScroll={event => {
                    const target = event.currentTarget;
                    if (target.clientWidth) setActivePage(Math.max(0, Math.min(pageCount - 1,
                        Math.round(target.scrollLeft / target.clientWidth))));
                }}
                onKeyDown={event => {
                    if (event.target !== event.currentTarget) return;
                    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
                        event.preventDefault();
                        goToPage(activePage + (event.key === 'ArrowRight' ? 1 : -1));
                    }
                }}>
                {Array.from({ length: pageCount }, (_, page) => <div
                    className={`${styles.items} ${styles.listenAgainGrid}`} key={page}
                    data-cover-caption='true' role='group' aria-label={`Страница ${page + 1} из ${pageCount}`}>
                    {carouselItems.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).map(renderItem)}
                </div>)}
            </div>
            <div className={styles.pageDots} aria-label='Страницы карусели'>
                {Array.from({ length: pageCount }, (_, page) => <button key={page} type='button'
                    className={styles.pageDot} aria-label={`Страница ${page + 1}`}
                    aria-current={activePage === page ? 'page' : undefined} onClick={() => goToPage(page)} />)}
            </div>
        </>
    );
};

export interface MobileHomeSectionOptions {
    mode: 'grid' | 'carousel' | 'expanded';
    onToggle: () => void;
}

interface MobileHomeSectionProps extends HomeCardsProps, MobileHomeSectionOptions {
    layout?: HomeSectionLayout;
    endRef: RefObject<HTMLDivElement>;
    isFetching: boolean;
    isError: boolean;
    loadMore: () => void;
}

export const MobileHomeSection: React.FC<MobileHomeSectionProps> = ({
    title, items, renderItem, mode, onToggle, layout, endRef, isFetching, isError, loadMore
}) => (
    <section className={commonStyles.section}>
        <div className={`${commonStyles.sectionHeading} ${styles.sectionHeading}`}>
            {mode === 'expanded' && <IconButton onClick={onToggle} aria-label='Назад к разделам' color='inherit'>
                <ArrowBackRounded />
            </IconButton>}
            <h2>{title}</h2>
            {mode === 'carousel' && <IconButton onClick={onToggle} aria-label={`Показать все: ${title}`} color='inherit'>
                <ChevronRightRounded />
            </IconButton>}
        </div>
        {mode === 'carousel' && layout?.type !== 'rows'
            ? <ListenAgainCarousel title={title} items={items} renderItem={renderItem} />
            : <HomeSectionItems title={title} gridClassName={styles.items} layout={layout}>
                {items.map(renderItem)}
            </HomeSectionItems>}
        {mode === 'expanded' && <div ref={endRef} className={commonStyles.loadMore} aria-live='polite'>
            {isFetching && 'Загружаем ещё карточки...'}
            {isError && <button type='button' onClick={loadMore}>
                Не удалось загрузить карточки. Повторить
            </button>}
        </div>}
    </section>
);
