import axios from 'axios';

export interface TokenProvider {
    getToken(contentBinding: string, refresh?: boolean): Promise<string>;
}

interface PoTokenResponse {
    poToken?: unknown;
    contentBinding?: unknown;
    expiresAt?: unknown;
}

interface CachedToken {
    token: string;
    expiresAt: number;
}

export class HttpTokenProvider implements TokenProvider {
    private readonly endpoint: URL;
    private readonly cache = new Map<string, CachedToken>();
    private readonly pending = new Map<string, { request: Promise<string>; refresh: boolean }>();

    public constructor(baseUrl: string) {
        this.endpoint = new URL('/get_pot', baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`);
    }

    public async getToken(contentBinding: string, refresh = false): Promise<string> {
        const existing = this.pending.get(contentBinding);
        if (existing && (!refresh || existing.refresh)) return existing.request;
        if (refresh) this.cache.delete(contentBinding);
        const cached = this.cache.get(contentBinding);
        if (cached && cached.expiresAt > Date.now() + 60_000) {
            return cached.token;
        }

        // A normal request already in flight may still return the rejected cached token.
        const request = (async () => {
            if (existing) {
                await existing.request.catch(() => undefined);
                this.cache.delete(contentBinding);
            }
            return this.fetchToken(contentBinding, refresh);
        })().finally(() => {
            if (this.pending.get(contentBinding)?.request === request) this.pending.delete(contentBinding);
        });
        this.pending.set(contentBinding, { request, refresh });
        return request;
    }

    private async fetchToken(contentBinding: string, refresh: boolean): Promise<string> {
        let data: PoTokenResponse;
        try {
            const response = await axios.post<PoTokenResponse>(
                this.endpoint.toString(),
                { content_binding: contentBinding, ...(refresh && { bypass_cache: true }) },
                { timeout: 30_000 }
            );
            data = response.data;
        } catch (error) {
            const message = axios.isAxiosError(error)
                ? `${error.response?.status ?? error.code ?? 'request failed'}: ${
                    typeof error.response?.data?.error === 'string'
                        ? error.response.data.error
                        : error.message
                }`
                : (error as Error).message;
            throw new Error(`PO token provider failed for video ${contentBinding}: ${message}`);
        }

        if (typeof data.poToken !== 'string' || !data.poToken) {
            throw new Error('PO token provider returned an invalid response');
        }
        if (data.contentBinding !== contentBinding) {
            throw new Error('PO token provider returned a token for another content binding');
        }

        const expiresAt = typeof data.expiresAt === 'string'
            ? Date.parse(data.expiresAt)
            : Number.NaN;
        this.cache.set(contentBinding, {
            token: data.poToken,
            expiresAt: Number.isFinite(expiresAt) ? expiresAt : Date.now() + 5 * 60_000
        });
        return data.poToken;
    }
}
