// SparkJournal cloud backend (Firebase Auth + Cloud Firestore).
//
// GitHub Pages only serves static files, so the PHP endpoints that used to live in api/
// are answered here, in the browser. app.js and auth-php.js keep calling
// fetch('api/<name>.php') and get back the same JSON the PHP files returned.
//
// Data layout in Firestore (see firestore.rules):
//   users/{uid}                  profile: username, email, displayName, avatar fields
//   users/{uid}/trades/{id}      trades
//   users/{uid}/diary/{date}     diary entries, one per day (YYYY-MM-DD)
//   users/{uid}/captured/{id}    captured diary screenshots (image stored as a compressed data URL)
//   emailIndex/{sha256(email)}   { uid, username }: lets people sign in with their email
//
// Sign-in uses a username. Each username is a Firebase account whose address is
// <username>@users.sparkjournal.invalid; that address never receives mail.
(function () {
    'use strict';

    // Firebase project "SparkJournal" (sparkjournal-2252b). This web config is public by design:
    // access is controlled by firestore.rules and the authorized domains list.
    const FIREBASE_CONFIG = {
        apiKey: 'AIzaSyCSdsG06H_4RsjlNtKbuoZkdLnbc-ARZjY',
        authDomain: 'sparkjournal-2252b.firebaseapp.com',
        projectId: 'sparkjournal-2252b',
        storageBucket: 'sparkjournal-2252b.firebasestorage.app',
        messagingSenderId: '768749913004',
        appId: '1:768749913004:web:70777afad0e13c2fdd3009'
    };

    const SDK_BASE = 'https://www.gstatic.com/firebasejs/13.5.1/';
    const AUTH_EMAIL_DOMAIN = 'users.sparkjournal.invalid';
    const USERNAME_RE = /^(?!.*\.\.)[A-Za-z0-9_-](?:[A-Za-z0-9._-]*[A-Za-z0-9_-])?$/;
    const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const STRONG_PASSWORD_RE = /^(?=.*\d)(?=.*[a-z])(?=.*[A-Z]).{8,}$/;
    const INVALID_LOGIN = { success: false, message: 'Invalid username/email or password' };
    // A Firestore document holds at most 1 MiB, so images are re-encoded to fit.
    const SCREENSHOT_MAX_CHARS = 900 * 1024;
    const SCREENSHOT_MAX_SIDE = 2400;
    const AVATAR_MAX_CHARS = 120 * 1024;
    const AVATAR_MAX_SIDE = 320;
    const BATCH_LIMIT = 400;

    const nativeFetch = window.fetch.bind(window);
    let backendPromise = null;
    let capturedWatch = null;

    // ---------- Firebase loading ----------

    function loadBackend() {
        if (!backendPromise) {
            backendPromise = (async () => {
                const [appSdk, A, F] = await Promise.all([
                    import(SDK_BASE + 'firebase-app.js'),
                    import(SDK_BASE + 'firebase-auth.js'),
                    import(SDK_BASE + 'firebase-firestore.js')
                ]);
                const app = appSdk.initializeApp(FIREBASE_CONFIG);
                const auth = A.getAuth(app);
                let db;
                try {
                    db = F.initializeFirestore(app, {
                        localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() })
                    });
                } catch (e) {
                    db = F.getFirestore(app);
                }
                await auth.authStateReady();
                A.onAuthStateChanged(auth, user => {
                    if (capturedWatch && (!user || user.uid !== capturedWatch.uid)) stopCapturedWatch();
                });
                return { A, F, auth, db };
            })();
            backendPromise.catch(() => { backendPromise = null; });
        }
        return backendPromise;
    }

    // ---------- fetch interception ----------

    window.fetch = function (input, init) {
        const url = typeof input === 'string' ? input : (input && input.url) || '';
        const match = /(?:^|\/)api\/([a-z_]+)\.php(?:\?([^#]*))?(?:#.*)?$/i.exec(url);
        if (!match) return nativeFetch(input, init);
        return handleApiCall(match[1].toLowerCase(), init || {}, new URLSearchParams(match[2] || ''));
    };

    function jsonResponse(body) {
        return new Response(JSON.stringify(body), {
            status: 200,
            headers: { 'Content-Type': 'application/json' }
        });
    }

    function readBody(init) {
        const body = init.body;
        if (!body) return {};
        if (typeof FormData !== 'undefined' && body instanceof FormData) return body;
        if (typeof body === 'string') {
            try { return JSON.parse(body); } catch (e) { return {}; }
        }
        return {};
    }

    function isNetworkError(err) {
        const code = err && err.code;
        return code === 'unavailable' || code === 'auth/network-request-failed' || code === 'deadline-exceeded';
    }

    function friendlyError(err) {
        switch (err && err.code) {
            case 'auth/too-many-requests': return 'Too many attempts. Please wait a few minutes and try again.';
            case 'auth/weak-password': return 'That password is too weak. Use at least 6 characters.';
            case 'auth/requires-recent-login': return 'Please sign out, sign in again, then retry.';
            case 'auth/operation-not-allowed': return 'Sign-in is not switched on for this site yet.';
            case 'permission-denied': return 'The cloud database refused this request.';
            case 'not-found': return 'That record no longer exists. Refresh the page and try again.';
            default: return (err && err.message) || 'Something went wrong. Please try again.';
        }
    }

    async function handleApiCall(name, init, query) {
        const route = ROUTES[name];
        if (!route) return jsonResponse({ success: false, message: 'Unknown endpoint: ' + name });

        let backend;
        try {
            backend = await loadBackend();
        } catch (err) {
            console.error('[SparkJournal cloud] could not load Firebase:', err);
            throw new TypeError('Could not reach the SparkJournal cloud. Check your connection.');
        }

        try {
            return jsonResponse(await route(backend, readBody(init), query));
        } catch (err) {
            if (err && err.unauthorized) return jsonResponse({ success: false, message: 'Unauthorized' });
            console.error('[SparkJournal cloud] ' + name + ' failed:', err);
            // Behave like a failed network request so app.js falls back to its local cache.
            if (isNetworkError(err)) throw new TypeError('Network error');
            return jsonResponse({ success: false, message: friendlyError(err) });
        }
    }

    // ---------- helpers ----------

    function requireUser(b) {
        const user = b.auth.currentUser;
        if (!user) {
            const err = new Error('Unauthorized');
            err.unauthorized = true;
            throw err;
        }
        return user;
    }

    function authEmail(username) {
        return username.trim().toLowerCase() + '@' + AUTH_EMAIL_DOMAIN;
    }

    function usernameFromAuth(user) {
        return String(user.email || '').split('@')[0] || 'user';
    }

    function isBadCredential(err) {
        const code = err && err.code;
        return code === 'auth/invalid-credential' || code === 'auth/wrong-password' ||
            code === 'auth/user-not-found' || code === 'auth/invalid-email' ||
            code === 'auth/invalid-login-credentials';
    }

    async function sha256Hex(text) {
        const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
        return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
    }

    function publicUser(uid, profile) {
        return {
            id: uid,
            username: profile.username,
            email: profile.email || '',
            displayName: profile.displayName || profile.username,
            avatarType: profile.avatarType || 'default',
            presetAvatar: profile.presetAvatar || null,
            profileImage: profile.profileImage || null
        };
    }

    function toNumber(value, fallback) {
        const n = parseFloat(value);
        return Number.isFinite(n) ? n : fallback;
    }

    function toInt(value, fallback) {
        const n = parseInt(value, 10);
        return Number.isFinite(n) ? n : fallback;
    }

    function todayKey() {
        const d = new Date();
        return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }

    function isUsableDocId(id) {
        return typeof id === 'string' && id.length > 0 && id.length <= 100 &&
            !id.includes('/') && id !== '.' && id !== '..' && !/^__.*__$/.test(id);
    }

    function tradeFields(t) {
        return {
            date: String(t.date || todayKey()).slice(0, 10),
            symbol: String(t.symbol || 'UNKNOWN').toUpperCase().slice(0, 20),
            direction: t.direction === 'sell' ? 'sell' : 'buy',
            entry: toNumber(t.entry, 0),
            exit: toNumber(t.exit, 0),
            size: toNumber(t.size, 0),
            positions: toInt(t.positions, 1),
            pnl: toNumber(t.pnl, 0),
            session: String(t.session || ''),
            tags: String(t.tags || ''),
            notes: String(t.notes || '')
        };
    }

    async function commitInChunks(b, operations) {
        for (let i = 0; i < operations.length; i += BATCH_LIMIT) {
            const batch = b.F.writeBatch(b.db);
            operations.slice(i, i + BATCH_LIMIT).forEach(op => op(batch));
            await batch.commit();
        }
    }

    // ---------- images ----------

    function fileToDataUrl(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => reject(new Error('Could not read that image.'));
            reader.readAsDataURL(file);
        });
    }

    function loadImage(src) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => reject(new Error('Could not read that image.'));
            img.src = src;
        });
    }

    // Re-encode an image (File or data URL) so it fits within maxChars as a data URL.
    async function shrinkImage(source, maxSide, maxChars) {
        const src = typeof source === 'string' ? source : await fileToDataUrl(source);
        const img = await loadImage(src);
        const width = img.naturalWidth;
        const height = img.naturalHeight;
        if (src.length <= maxChars && Math.max(width, height) <= maxSide) return src;

        let scale = Math.min(1, maxSide / Math.max(width, height));
        for (let attempt = 0; attempt < 8; attempt++) {
            const w = Math.max(1, Math.round(width * scale));
            const h = Math.max(1, Math.round(height * scale));
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, w, h);
            ctx.drawImage(img, 0, 0, w, h);
            for (const quality of [0.9, 0.8, 0.7, 0.6]) {
                let out = canvas.toDataURL('image/webp', quality);
                if (!out.startsWith('data:image/webp')) out = canvas.toDataURL('image/jpeg', quality);
                if (out.length <= maxChars) return out;
            }
            scale *= 0.75;
        }
        throw new Error('That image is too large to save. Try a smaller one.');
    }

    // ---------- captured diary listener ----------
    // Screenshots are large, so they are kept in a live listener: after the first load
    // only changes are downloaded, instead of every image on every visit.

    function stopCapturedWatch() {
        if (capturedWatch && capturedWatch.stop) capturedWatch.stop();
        capturedWatch = null;
    }

    function watchCaptured(b, uid) {
        if (capturedWatch && capturedWatch.uid === uid) return capturedWatch.ready;
        stopCapturedWatch();
        const watch = { uid, entries: [], stop: null };
        watch.ready = new Promise((resolve, reject) => {
            let settled = false;
            watch.stop = b.F.onSnapshot(
                b.F.collection(b.db, 'users', uid, 'captured'),
                snap => {
                    watch.entries = snap.docs.map(d => {
                        const e = d.data();
                        return {
                            id: d.id,
                            title: e.title || '',
                            caption: e.caption || '',
                            image_path: e.image || '',
                            category: e.category || '',
                            is_favorite: Boolean(e.is_favorite),
                            created_at: e.created_at || null,
                            updated_at: e.updated_at || null
                        };
                    }).sort((x, y) => String(y.created_at).localeCompare(String(x.created_at)));
                    if (!settled) { settled = true; resolve(watch); }
                },
                err => {
                    if (capturedWatch === watch) capturedWatch = null;
                    if (!settled) { settled = true; reject(err); }
                }
            );
        });
        capturedWatch = watch;
        return watch.ready;
    }

    // ---------- endpoints ----------

    const ROUTES = {
        async check_auth(b) {
            const user = b.auth.currentUser;
            if (!user) return { success: true, authenticated: false };
            const snap = await b.F.getDoc(b.F.doc(b.db, 'users', user.uid));
            const profile = snap.exists() ? snap.data() : { username: usernameFromAuth(user) };
            return { success: true, authenticated: true, user: publicUser(user.uid, profile) };
        },

        async login(b, d) {
            const { A, F, auth, db } = b;
            const identifier = String(d.username || '').trim();
            const password = String(d.password || '');
            if (!identifier || !password) {
                return { success: false, message: 'Username and password are required' };
            }

            let username = identifier;
            if (identifier.includes('@')) {
                const index = await F.getDoc(F.doc(db, 'emailIndex', await sha256Hex(identifier.toLowerCase())));
                if (!index.exists()) return INVALID_LOGIN;
                username = index.data().username;
            }
            if (!USERNAME_RE.test(username)) return INVALID_LOGIN;

            await A.setPersistence(auth, d.rememberMe ? A.browserLocalPersistence : A.browserSessionPersistence);
            let credential;
            try {
                credential = await A.signInWithEmailAndPassword(auth, authEmail(username), password);
            } catch (err) {
                if (isBadCredential(err)) return INVALID_LOGIN;
                throw err;
            }

            const uid = credential.user.uid;
            const ref = F.doc(db, 'users', uid);
            const snap = await F.getDoc(ref);
            let profile = snap.exists() ? snap.data() : null;
            if (!profile) {
                profile = { username, email: '', displayName: username, avatarType: 'default', presetAvatar: null, profileImage: null, createdAt: Date.now() };
                await F.setDoc(ref, profile);
            }
            F.setDoc(ref, { lastLogin: Date.now() }, { merge: true }).catch(() => {});
            return { success: true, message: 'Login successful', user: publicUser(uid, profile) };
        },

        async signup(b, d) {
            const { A, F, auth, db } = b;
            const username = String(d.username || '').trim();
            const email = String(d.email || '').trim();
            const password = String(d.password || '');

            if (!username || !email || !password) {
                return { success: false, message: 'Username, email, and password are required' };
            }
            if (username.length < 3 || username.length > 30 || !USERNAME_RE.test(username)) {
                return { success: false, message: 'Username must be 3 to 30 characters and use only letters, numbers, dots, dashes or underscores' };
            }
            if (!EMAIL_RE.test(email)) return { success: false, message: 'Invalid email format' };
            if (!STRONG_PASSWORD_RE.test(password)) {
                return { success: false, message: 'Password must contain at least 8 characters, including uppercase, lowercase, and numbers' };
            }

            const emailRef = F.doc(db, 'emailIndex', await sha256Hex(email.toLowerCase()));
            if ((await F.getDoc(emailRef)).exists()) {
                return { success: false, message: 'Email already registered' };
            }

            let credential;
            try {
                credential = await A.createUserWithEmailAndPassword(auth, authEmail(username), password);
            } catch (err) {
                if (err && err.code === 'auth/email-already-in-use') {
                    return { success: false, message: 'Username already exists' };
                }
                throw err;
            }

            const uid = credential.user.uid;
            try {
                const batch = F.writeBatch(db);
                batch.set(emailRef, { uid, username });
                batch.set(F.doc(db, 'users', uid), {
                    username,
                    email,
                    displayName: username,
                    avatarType: 'default',
                    presetAvatar: null,
                    profileImage: null,
                    createdAt: Date.now()
                });
                await batch.commit();
            } catch (err) {
                await credential.user.delete().catch(() => {});
                if (err && err.code === 'permission-denied') {
                    return { success: false, message: 'Email already registered' };
                }
                throw err;
            }

            // Like the PHP version, signing up does not sign you in: the login form comes next.
            await A.signOut(auth);
            return { success: true, message: 'Account created successfully' };
        },

        async logout(b) {
            stopCapturedWatch();
            await b.A.signOut(b.auth);
            return { success: true, message: 'Logged out successfully' };
        },

        async update_profile(b, d) {
            const user = requireUser(b);
            let profileImage = d.profileImage || null;
            if (profileImage && profileImage.length > AVATAR_MAX_CHARS) {
                profileImage = await shrinkImage(profileImage, AVATAR_MAX_SIDE, AVATAR_MAX_CHARS);
            }
            const changes = {
                displayName: d.displayName || null,
                avatarType: d.avatarType || 'default',
                presetAvatar: d.presetAvatar || null,
                profileImage
            };
            const ref = b.F.doc(b.db, 'users', user.uid);
            await b.F.setDoc(ref, changes, { merge: true });
            const snap = await b.F.getDoc(ref);
            const profile = snap.exists() ? snap.data() : { username: usernameFromAuth(user), ...changes };
            return { success: true, message: 'Profile updated successfully', user: publicUser(user.uid, profile) };
        },

        async update_password(b, d) {
            const { A } = b;
            const user = b.auth.currentUser;
            if (!user) return { success: false, message: 'User not authenticated' };
            const currentPassword = String(d.currentPassword || '');
            const newPassword = String(d.newPassword || '');
            if (!currentPassword || !newPassword) {
                return { success: false, message: 'Both current and new passwords are required' };
            }
            try {
                await A.reauthenticateWithCredential(user, A.EmailAuthProvider.credential(user.email, currentPassword));
            } catch (err) {
                if (isBadCredential(err)) return { success: false, message: 'Incorrect current password' };
                throw err;
            }
            await A.updatePassword(user, newPassword);
            return { success: true, message: 'Password changed successfully!' };
        },

        // ----- trades -----

        async get_trades(b) {
            const user = requireUser(b);
            const snap = await b.F.getDocs(b.F.collection(b.db, 'users', user.uid, 'trades'));
            const rows = snap.docs.map(d => {
                const t = d.data();
                return {
                    created: toNumber(t.createdAt, 0),
                    trade: {
                        id: d.id,
                        date: t.date,
                        symbol: t.symbol,
                        direction: t.direction,
                        size: toNumber(t.size, 0),
                        positions: toInt(t.positions, 1),
                        pnl: toNumber(t.pnl, 0),
                        session: t.session || '',
                        tags: t.tags || '',
                        notes: t.notes || ''
                    }
                };
            });
            rows.sort((x, y) => String(y.trade.date).localeCompare(String(x.trade.date)) || y.created - x.created);
            return { success: true, trades: rows.map(r => r.trade) };
        },

        async save_trade(b, d) {
            const user = requireUser(b);
            const trades = b.F.collection(b.db, 'users', user.uid, 'trades');
            const fields = tradeFields(d);
            if (d.id !== null && d.id !== undefined && d.id !== '') {
                const id = String(d.id);
                await b.F.updateDoc(b.F.doc(trades, id), { ...fields, updatedAt: Date.now() });
                return { success: true, id };
            }
            const ref = b.F.doc(trades);
            await b.F.setDoc(ref, { ...fields, createdAt: Date.now() });
            return { success: true, id: ref.id };
        },

        async save_trades_bulk(b, d) {
            const user = requireUser(b);
            if (!d || !Array.isArray(d.trades)) return { success: false, message: 'No trades provided' };
            const trades = b.F.collection(b.db, 'users', user.uid, 'trades');
            const start = Date.now();
            const ops = d.trades.map((t, i) => {
                // Keep the id the app already uses (restore, CSV import) so later edits find the record.
                const id = t && t.id !== undefined && t.id !== null ? String(t.id) : '';
                const ref = isUsableDocId(id) ? b.F.doc(trades, id) : b.F.doc(trades);
                const data = { ...tradeFields(t || {}), createdAt: start + i };
                return batch => batch.set(ref, data);
            });
            await commitInChunks(b, ops);
            return { success: true, message: 'Successfully processed trades', saved: ops.length, errors: 0 };
        },

        async delete_trade(b, d) {
            const user = requireUser(b);
            if (d.id === undefined || d.id === null || d.id === '') return { success: false, message: 'No ID provided' };
            await b.F.deleteDoc(b.F.doc(b.db, 'users', user.uid, 'trades', String(d.id)));
            return { success: true };
        },

        async reset_data(b) {
            const user = requireUser(b);
            const snap = await b.F.getDocs(b.F.collection(b.db, 'users', user.uid, 'trades'));
            await commitInChunks(b, snap.docs.map(d => batch => batch.delete(d.ref)));
            return { success: true, message: 'All trades deleted successfully' };
        },

        // ----- diary -----

        async get_diary(b) {
            const user = requireUser(b);
            const snap = await b.F.getDocs(b.F.collection(b.db, 'users', user.uid, 'diary'));
            const entries = {};
            snap.docs.forEach(d => {
                const e = d.data();
                entries[d.id] = { text: e.text || '', created: e.created || null, updated: e.updated || null };
            });
            return { success: true, entries };
        },

        async save_diary(b, d) {
            const user = requireUser(b);
            if (!d || !d.date || d.text === undefined) return { success: false, message: 'No data provided' };
            const date = String(d.date).slice(0, 10);
            if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { success: false, message: 'Invalid date' };
            const ref = b.F.doc(b.db, 'users', user.uid, 'diary', date);
            const now = new Date().toISOString();
            const existing = await b.F.getDoc(ref);
            if (existing.exists()) {
                await b.F.setDoc(ref, { text: String(d.text), updated: now }, { merge: true });
            } else {
                await b.F.setDoc(ref, { text: String(d.text), created: now, updated: null });
            }
            return { success: true };
        },

        async delete_diary(b, d) {
            const user = requireUser(b);
            if (!d || !d.date) return { success: false, message: 'No date provided' };
            await b.F.deleteDoc(b.F.doc(b.db, 'users', user.uid, 'diary', String(d.date).slice(0, 10)));
            return { success: true };
        },

        // ----- captured diary (screenshots) -----

        async get_captured_diary(b, d, query) {
            const user = requireUser(b);
            const watch = await watchCaptured(b, user.uid);
            let entries = watch.entries.map(e => ({ ...e, user_id: user.uid }));
            if (query.get('is_favorite') === '1') entries = entries.filter(e => e.is_favorite);
            return { success: true, entries };
        },

        async save_captured_diary(b, form) {
            const user = requireUser(b);
            if (!(form instanceof FormData)) return { success: false, message: 'Invalid request' };
            const title = String(form.get('title') || '').trim();
            const caption = String(form.get('caption') || '');
            const category = String(form.get('category') || '');
            const isFavorite = form.get('is_favorite') === '1';
            const file = form.get('image');

            if (!title) return { success: false, message: 'Title is required' };
            if (!file || typeof file === 'string') return { success: false, message: 'Image is required' };
            if (file.size > 10 * 1024 * 1024) return { success: false, message: 'File size exceeds 10MB limit' };
            if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
                return { success: false, message: 'Invalid file format. Only JPG, PNG, and WEBP are allowed.' };
            }

            const image = await shrinkImage(file, SCREENSHOT_MAX_SIDE, SCREENSHOT_MAX_CHARS);
            const ref = b.F.doc(b.F.collection(b.db, 'users', user.uid, 'captured'));
            const entry = {
                title: title.slice(0, 255),
                caption,
                category,
                image,
                is_favorite: isFavorite,
                created_at: new Date().toISOString(),
                updated_at: null
            };
            await b.F.setDoc(ref, entry);
            return {
                success: true,
                message: 'Entry saved successfully',
                entry: { id: ref.id, title: entry.title, caption, image_path: image, category, is_favorite: isFavorite ? 1 : 0 }
            };
        },

        async toggle_favorite_captured_diary(b, d) {
            const user = requireUser(b);
            if (!d || !d.id || d.is_favorite === undefined || d.is_favorite === null) {
                return { success: false, message: 'Entry ID and favorite status are required' };
            }
            await b.F.updateDoc(b.F.doc(b.db, 'users', user.uid, 'captured', String(d.id)), {
                is_favorite: Boolean(Number(d.is_favorite)),
                updated_at: new Date().toISOString()
            });
            return { success: true, message: 'Favorite status updated successfully' };
        },

        async delete_captured_diary(b, d) {
            const user = requireUser(b);
            if (!d || !d.id) return { success: false, message: 'Entry ID is required' };
            await b.F.deleteDoc(b.F.doc(b.db, 'users', user.uid, 'captured', String(d.id)));
            return { success: true, message: 'Entry deleted successfully' };
        }
    };

    // Used by app.js to shrink a profile photo before it is stored.
    window.SparkCloud = {
        shrinkAvatar: source => shrinkImage(source, AVATAR_MAX_SIDE, AVATAR_MAX_CHARS)
    };
})();
