/// <reference types="vitest" />
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';
/**
 * Security headers applied in the Vite dev server.
 *
 * For production (Vercel / Netlify / Supabase) add these headers in your
 * platform config (vercel.json headers, netlify.toml, etc.).
 *
 * Content-Security-Policy explanation:
 *   default-src 'self'          — block all origins by default
 *   script-src  'self' 'unsafe-inline'  — React requires inline scripts in dev
 *   style-src   'self' 'unsafe-inline' fonts.googleapis.com
 *   font-src    'self' fonts.gstatic.com
 *   connect-src 'self' *.supabase.co api.openai.com — whitelisted API origins
 *   img-src     'self' data:
 *   frame-ancestors 'none'      — blocks clickjacking
 */
const SECURITY_HEADERS = {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'X-XSS-Protection': '1; mode=block',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'Content-Security-Policy': [
        "default-src 'self'",
        "script-src 'self' 'unsafe-inline'",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com",
        "connect-src 'self' https://*.supabase.co https://api.openai.com",
        "img-src 'self' data:",
        "frame-ancestors 'none'",
    ].join('; '),
};
export default defineConfig({
    plugins: [react(), tailwindcss()],
    resolve: {
        alias: {
            '@': path.resolve(__dirname, './src'),
        },
    },
    // Inject security headers in the local dev server
    server: {
        headers: SECURITY_HEADERS,
    },
    // Also apply to the Vite preview server
    preview: {
        headers: SECURITY_HEADERS,
    },
    test: {
        globals: true,
        environment: 'jsdom',
        setupFiles: ['./src/tests/setup.ts'],
    },
});
