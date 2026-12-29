export function formatSeconds(timeInSeconds: number) {
    const totalSeconds = Math.floor(timeInSeconds);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor(totalSeconds / 60) % 60;
    const seconds = String(totalSeconds % 60).padStart(2, '0');
    return hours > 0
        ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}`
        : `${minutes}:${seconds}`;
}

export function getCountDeclination(value: number, words: string[]) {
    value = Math.abs(value) % 100;
    var num = value % 10;
    if (value > 10 && value < 20) return words[2];
    if (num > 1 && num < 5) return words[1];
    if (num == 1) return words[0];
    return words[2];
}

export function formatPlayCount(value: number) {
    const count = new Intl.NumberFormat('ru-RU', {
        notation: 'compact',
        maximumFractionDigits: 1
    }).format(value);
    return `${count} прослушиваний`;
}

export function formatShortPlayCount(value: number) {
    const count = new Intl.NumberFormat('ru-RU', {
        notation: 'compact',
        maximumFractionDigits: 1
    }).format(value);
    return `${count} просл.`;
}
