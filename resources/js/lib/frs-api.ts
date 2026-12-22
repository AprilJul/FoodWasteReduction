export type ApiFailure = Error & {
    status?: number;
    errors?: Record<string, string[]>;
};

function csrfToken(): string | undefined {
    const token = document.cookie
        .split('; ')
        .find((cookie) => cookie.startsWith('XSRF-TOKEN='))
        ?.slice('XSRF-TOKEN='.length);

    return token ? decodeURIComponent(token) : undefined;
}

export async function frsApi<T>(
    url: string,
    init: RequestInit = {},
): Promise<T> {
    const headers = new Headers(init.headers);
    headers.set('Accept', 'application/json');
    headers.set('X-Requested-With', 'XMLHttpRequest');
    if (init.body) headers.set('Content-Type', 'application/json');

    const token = csrfToken();
    if (token) headers.set('X-XSRF-TOKEN', token);

    const response = await fetch(url, {
        ...init,
        headers,
        credentials: 'same-origin',
    });
    if (response.status === 204) return undefined as T;

    const payload = (await response.json().catch(() => ({}))) as {
        message?: string;
        errors?: Record<string, string[]>;
    };
    if (!response.ok) {
        const error = new Error(
            payload.message || `Permintaan gagal (${response.status}).`,
        ) as ApiFailure;
        error.status = response.status;
        error.errors = payload.errors;
        throw error;
    }

    return payload as T;
}

export function newFrsId(prefix: string, dated = true): string {
    const random = new Uint32Array(1);
    crypto.getRandomValues(random);
    const width = dated ? 5 : 3;
    const sequence = (random[0] % 10 ** width).toString().padStart(width, '0');
    const date = new Date();
    const day = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`;

    return `${prefix}${dated ? day : ''}${sequence}`;
}

export function errorMessage(error: unknown): string {
    if (error && typeof error === 'object' && 'errors' in error) {
        const errors = (error as ApiFailure).errors;
        const first = errors && Object.values(errors).flat()[0];
        if (first) return first;
    }

    return error instanceof Error
        ? error.message
        : 'Terjadi kesalahan. Silakan coba lagi.';
}
