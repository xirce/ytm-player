import type { IHomeItem, IHomeSection } from '../../../../shared';

export const isListenAgainSection = (section: IHomeSection): boolean =>
    /послушать\s+ещ[её]\s+раз|слушать\s+снова|listen\s+again|speed\s+dial/i.test(section.title);

export const isQuickPicksSection = (section: IHomeSection): boolean =>
    /quick\s*picks|рекомендуем|быстр(?:ый|ые)\s+(?:выбор|подборк)/i.test(section.title);

export const uniqueItems = (items: IHomeItem[]): IHomeItem[] =>
    Array.from(new Map(items.map(item => [`${item.type}:${item.data.id}`, item])).values());

export const mergeSections = (current: IHomeSection[], incoming: IHomeSection[]): IHomeSection[] => {
    const knownTitles = new Set(current.map(section => section.title.trim().toLocaleLowerCase('ru-RU')));
    const merged = [
        ...current,
        ...incoming.filter(section => {
            const key = section.title.trim().toLocaleLowerCase('ru-RU');
            if (knownTitles.has(key)) return false;
            knownTitles.add(key);
            return true;
        })
    ];
    const priority = (section: IHomeSection) => isListenAgainSection(section) ? 0 : isQuickPicksSection(section) ? 1 : 2;
    return merged.sort((left, right) => priority(left) - priority(right));
};
