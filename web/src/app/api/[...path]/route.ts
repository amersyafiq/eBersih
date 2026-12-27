import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

const API_URL = process.env.API_URL;

// Refresh tokens are single-use, so parallel requests must share one refresh
const refreshing = new Map<string, Promise<{ status: number; data?: { access_token: string; refresh_token: string } }>>();

function refreshOnce(token: string) {
    let pending = refreshing.get(token);
    if (!pending) {
        pending = fetch(`${API_URL}/auth/refresh-token`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ refresh_token: token }),
        }).then(async (r) => ({ status: r.status, data: r.ok ? await r.json() : undefined }));
        refreshing.set(token, pending);
        const clear = () => setTimeout(() => refreshing.delete(token), 10_000);
        pending.then(clear, clear);
    }
    return pending;
}

async function handler( req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) 
{
    const { path } = await params;
    const cookieStore = await cookies();
    const accessToken = cookieStore.get("access_token")?.value;
    const refreshToken = cookieStore.get("refresh_token")?.value;

    const search = req.nextUrl.search;
    const url = `${API_URL}/${path.join("/")}${search}`;

    const headers = new Headers(req.headers);
    headers.delete("host");
    headers.delete("content-length");
    headers.delete("connection");

    if (accessToken) {
        headers.set("Authorization", `Bearer ${accessToken}`);
    }

    const options: RequestInit = {
        method: req.method,
        headers,
    };

    if (req.method !== "GET" && req.method !== "HEAD") {
        const bodyText = await req.text();
        if (bodyText) {
            options.body = bodyText;
        }
    }

    let res = await fetch(url, options);

    // 3. If 401 and we have a refresh token, refresh and retry
    if (res.status === 401 && refreshToken) {
        const { status, data } = await refreshOnce(refreshToken);

        if (data) {
            const base = { httpOnly: true, secure: true, sameSite: "strict", path: "/" } as const;
            cookieStore.set("access_token", data.access_token, { ...base, maxAge: 60 * 60 });
            cookieStore.set("refresh_token", data.refresh_token, { ...base, maxAge: 60 * 60 * 24 * 7 });

            headers.set("Authorization", `Bearer ${data.access_token}`);
            res = await fetch(url, { ...options, headers });
        } else if (status === 401) {
            cookieStore.delete("access_token");
            cookieStore.delete("refresh_token");
        }
    }

    const responseData = await res.text();
    return new NextResponse(res.status === 204 ? null : responseData, {
        status: res.status,
        headers: {
            "Content-Type": res.headers.get("Content-Type") || "application/json",
        },
    });
}

export { handler as GET, handler as POST, handler as PUT, handler as PATCH, handler as DELETE };
