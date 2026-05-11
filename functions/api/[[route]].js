const CORS = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

function json(data, status = 200) {
    return new Response(JSON.stringify(data), {
        status,
        headers: { ...CORS, 'Content-Type': 'application/json' },
    });
}

function isAuthorized(request, env) {
    const auth = request.headers.get('Authorization') || '';
    return auth === `Bearer ${env.ADMIN_SECRET}`;
}

// ---- POST /api/contact ----
async function handleContact(request, env) {
    let body;
    try { body = await request.json(); }
    catch { return json({ error: 'JSON invalide' }, 400); }

    const { name, email, subject, message } = body;
    if (!name || !email || !message) {
        return json({ error: 'Champs manquants' }, 400);
    }

    await env.DB.prepare(
        'INSERT INTO leads (name, email, subject, message) VALUES (?, ?, ?, ?)'
    ).bind(name.trim(), email.trim(), subject || '', message.trim()).run();

    // Notification email via Resend (optionnel — si RESEND_API_KEY est défini)
    if (env.RESEND_API_KEY) {
        await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${env.RESEND_API_KEY}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                from: 'KolibaPay <noreply@kolibapay.com>',
                to: ['oumar@kolibapay.com'],
                subject: `Nouveau lead KolibaPay : ${name}`,
                html: `<h2>Nouveau message reçu</h2>
                       <p><b>Nom :</b> ${name}</p>
                       <p><b>Email :</b> ${email}</p>
                       <p><b>Sujet :</b> ${subject || '—'}</p>
                       <p><b>Message :</b><br>${message}</p>`,
            }),
        }).catch(() => {});
    }

    return json({ success: true });
}

// ---- GET /api/leads ----
async function handleGetLeads(request, env) {
    if (!isAuthorized(request, env)) return json({ error: 'Non autorisé' }, 401);
    const { results } = await env.DB.prepare(
        'SELECT * FROM leads ORDER BY created_at DESC'
    ).all();
    return json({ leads: results });
}

// ---- PATCH /api/leads/:id ----
async function handleUpdateLead(request, env, id) {
    if (!isAuthorized(request, env)) return json({ error: 'Non autorisé' }, 401);
    let body;
    try { body = await request.json(); }
    catch { return json({ error: 'JSON invalide' }, 400); }
    const { status, notes } = body;
    await env.DB.prepare(
        'UPDATE leads SET status = ?, notes = ? WHERE id = ?'
    ).bind(status, notes ?? '', id).run();
    return json({ success: true });
}

// ---- DELETE /api/leads/:id ----
async function handleDeleteLead(request, env, id) {
    if (!isAuthorized(request, env)) return json({ error: 'Non autorisé' }, 401);
    await env.DB.prepare('DELETE FROM leads WHERE id = ?').bind(id).run();
    return json({ success: true });
}

// ---- Router principal ----
export async function onRequest(context) {
    const { request, env } = context;
    const { pathname } = new URL(request.url);
    const method = request.method;

    if (method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });

    if (pathname === '/api/ping' && method === 'GET')
        return json({ ok: true, secret_set: !!env.ADMIN_SECRET, db_set: !!env.DB });

    if (pathname === '/api/contact' && method === 'POST')
        return handleContact(request, env);

    if (pathname === '/api/leads' && method === 'GET')
        return handleGetLeads(request, env);

    const leadMatch = pathname.match(/^\/api\/leads\/(\d+)$/);
    if (leadMatch && method === 'PATCH')
        return handleUpdateLead(request, env, leadMatch[1]);
    if (leadMatch && method === 'DELETE')
        return handleDeleteLead(request, env, leadMatch[1]);

    return json({ error: 'Route introuvable' }, 404);
}
