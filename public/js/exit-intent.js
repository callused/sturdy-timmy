/**
 * Sturdy exit-intent overlay — shared across landing page and blog posts.
 * Triggers once per session when user attempts to leave (desktop: mouseleave toward top;
 * mobile: scroll-up-then-pause). Skips if user already signed up or < 5s on page.
 */
(function() {
    var STORAGE_KEY = 'sturdy:exit_intent:v1';
    var SIGNUP_KEY  = 'sturdy:waitlist:signed_up';
    var MIN_TIME_MS = 5000;
    var pageLoadTime = Date.now();
    var overlayShown = false;
    var sessionId = null;

    function getSessionId() {
        if (!sessionId) {
            sessionId = 'ei-' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
        }
        return sessionId;
    }

    function shouldSkip() {
        if (sessionStorage.getItem(STORAGE_KEY)) return true;
        if (localStorage.getItem(SIGNUP_KEY) || document.cookie.indexOf('sturdy_waitlist=1') !== -1) return true;
        if (Date.now() - pageLoadTime < MIN_TIME_MS) return true;
        return false;
    }

    function trackEvent(eventType) {
        fetch('/api/analytics/exit-intent', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                session_id: getSessionId(),
                event_type: eventType,
                page: window.location.pathname
            })
        }).catch(function() {});
    }

    function buildStyles() {
        var s = document.createElement('style');
        s.textContent = [
            '#ei-overlay{position:fixed;inset:0;z-index:9000;display:flex;align-items:center;justify-content:center;padding:20px;opacity:0;transition:opacity 0.3s ease;pointer-events:none;}',
            '#ei-overlay.ei-visible{opacity:1;pointer-events:all;}',
            '#ei-backdrop{position:absolute;inset:0;background:rgba(8,8,16,0.88);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);}',
            '#ei-card{position:relative;background:#0e0e1c;border:1px solid rgba(245,200,66,0.18);border-radius:20px;padding:40px 36px 32px;max-width:440px;width:100%;text-align:center;box-shadow:0 0 80px rgba(245,200,66,0.08),0 24px 64px rgba(0,0,0,0.6);transform:translateY(20px);transition:transform 0.35s cubic-bezier(0.16,1,0.3,1);}',
            '#ei-overlay.ei-visible #ei-card{transform:translateY(0);}',
            '#ei-close{position:absolute;top:14px;right:14px;width:30px;height:30px;background:transparent;border:1px solid rgba(255,255,255,0.08);border-radius:6px;color:rgba(255,255,255,0.4);cursor:pointer;display:flex;align-items:center;justify-content:center;transition:all 0.2s;font-size:18px;line-height:1;}',
            '#ei-close:hover{color:rgba(255,255,255,0.8);border-color:rgba(255,255,255,0.15);}',
            '#ei-timmy-body{width:64px;height:62px;background:#f5c842;border-radius:55% 55% 48% 48%/58% 58% 42% 42%;margin:0 auto 20px;position:relative;box-shadow:0 0 30px rgba(245,200,66,0.4);animation:ei-float 3.5s ease-in-out infinite;}',
            '@keyframes ei-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}',
            '.ei-eyes{position:absolute;top:36%;left:50%;transform:translateX(-50%);display:flex;gap:14px;}',
            '.ei-eye{width:11px;height:14px;background:#0a0a12;border-radius:50%;animation:ei-blink 5s ease-in-out infinite;}',
            '@keyframes ei-blink{0%,42%,58%,100%{transform:scaleY(1)}50%{transform:scaleY(0.08)}}',
            '.ei-mouth{position:absolute;top:62%;left:50%;transform:translateX(-50%);width:10px;height:5px;border-bottom:2.5px solid #0a0a12;border-radius:0 0 50% 50%;}',
            '#ei-eyebrow{font-family:\'DM Mono\',monospace;font-size:0.7rem;text-transform:uppercase;letter-spacing:2px;color:#f5c842;margin-bottom:10px;opacity:0.8;}',
            '#ei-title{font-family:\'Instrument Serif\',serif;font-size:clamp(1.5rem,4vw,1.95rem);font-weight:400;color:#ededf5;line-height:1.2;margin-bottom:12px;letter-spacing:-0.3px;}',
            '#ei-title em{color:#f5c842;font-style:italic;}',
            '#ei-sub{font-family:\'Syne\',sans-serif;font-size:0.92rem;color:#9494b0;line-height:1.65;margin-bottom:28px;}',
            '#ei-form-wrap{display:flex;gap:8px;}',
            '#ei-email{flex:1;padding:12px 16px;font-family:\'Syne\',sans-serif;font-size:0.92rem;color:#ededf5;background:#141428;border:1px solid rgba(255,255,255,0.07);border-radius:10px;outline:none;transition:border-color 0.2s,box-shadow 0.2s;min-width:0;}',
            '#ei-email::placeholder{color:#4a4a68;}',
            '#ei-email:focus{border-color:rgba(245,200,66,0.3);box-shadow:0 0 0 3px rgba(245,200,66,0.06);}',
            '#ei-submit{padding:12px 18px;font-family:\'Syne\',sans-serif;font-size:0.85rem;font-weight:700;color:#080810;background:#f5c842;border:none;border-radius:10px;cursor:pointer;white-space:nowrap;flex-shrink:0;transition:all 0.2s;box-shadow:0 2px 12px rgba(245,200,66,0.3);}',
            '#ei-submit:hover:not(:disabled){transform:translateY(-1px);box-shadow:0 4px 20px rgba(245,200,66,0.45);}',
            '#ei-submit:disabled{opacity:0.6;cursor:not-allowed;}',
            '#ei-msg{margin-top:12px;font-family:\'DM Mono\',monospace;font-size:0.8rem;min-height:20px;transition:color 0.2s;}',
            '#ei-msg.ei-success{color:#3ddc84;}',
            '#ei-msg.ei-error{color:#ff4f64;}',
            '#ei-fine{margin-top:16px;font-family:\'DM Mono\',monospace;font-size:0.72rem;color:#4a4a68;}',
            '@media(max-width:500px){#ei-card{padding:32px 20px 24px}#ei-form-wrap{flex-direction:column}#ei-submit{width:100%;padding:13px}}'
        ].join('');
        return s;
    }

    function buildOverlay(subText) {
        var el = document.createElement('div');
        el.id = 'ei-overlay';
        el.innerHTML = '<div id="ei-backdrop"></div>' +
            '<div id="ei-card" role="dialog" aria-modal="true" aria-labelledby="ei-title">' +
            '<button id="ei-close" aria-label="Close">&times;</button>' +
            '<div id="ei-timmy-body"><div class="ei-eyes"><div class="ei-eye"></div><div class="ei-eye"></div></div><div class="ei-mouth"></div></div>' +
            '<p id="ei-eyebrow">Timmy noticed you leaving</p>' +
            '<h2 id="ei-title">Before you go —<br>meet <em>Timmy.</em></h2>' +
            '<p id="ei-sub">' + subText + '</p>' +
            '<div id="ei-form-wrap">' +
            '<input id="ei-email" type="email" placeholder="your@email.com" autocomplete="email" />' +
            '<button id="ei-submit">Get Early Access</button>' +
            '</div>' +
            '<p id="ei-msg"></p>' +
            '<p id="ei-fine">No spam. Just Timmy news.</p>' +
            '</div>';
        return el;
    }

    function showOverlay(waitlistCount) {
        if (overlayShown || shouldSkip()) return;
        overlayShown = true;
        sessionStorage.setItem(STORAGE_KEY, '1');

        var subText = (waitlistCount && waitlistCount >= 10)
            ? 'The AI gorilla that stops your 2 AM spirals. Join ' + waitlistCount + ' others on the waitlist.'
            : 'The AI gorilla that stops your 2 AM spirals. Be one of the first on the waitlist.';

        // Ensure Syne + Instrument Serif fonts available (blog pages use different fonts)
        if (!document.querySelector('link[href*="Instrument+Serif"]')) {
            var link = document.createElement('link');
            link.rel = 'stylesheet';
            link.href = 'https://fonts.googleapis.com/css2?family=Syne:wght@400;700&family=Instrument+Serif:ital@0;1&family=DM+Mono&display=swap';
            document.head.appendChild(link);
        }

        document.head.appendChild(buildStyles());
        var overlay = buildOverlay(subText);
        document.body.appendChild(overlay);

        requestAnimationFrame(function() {
            requestAnimationFrame(function() { overlay.classList.add('ei-visible'); });
        });

        trackEvent('shown');

        overlay.querySelector('#ei-close').addEventListener('click', function() { dismissOverlay(overlay); });
        overlay.querySelector('#ei-backdrop').addEventListener('click', function() { dismissOverlay(overlay); });

        function onKey(e) { if (e.key === 'Escape') { dismissOverlay(overlay); document.removeEventListener('keydown', onKey); } }
        document.addEventListener('keydown', onKey);

        overlay.querySelector('#ei-submit').addEventListener('click', function() { submitForm(overlay); });
        overlay.querySelector('#ei-email').addEventListener('keydown', function(e) { if (e.key === 'Enter') submitForm(overlay); });
    }

    function dismissOverlay(overlay) {
        trackEvent('dismissed');
        overlay.classList.remove('ei-visible');
        setTimeout(function() { if (overlay.parentNode) overlay.parentNode.removeChild(overlay); }, 350);
    }

    // Read ?ref=CODE from URL once — passed to all waitlist submits from blog pages
    var _refCode = (function() {
        try { return new URLSearchParams(window.location.search).get('ref') || ''; } catch(e) { return ''; }
    }());

    function submitForm(overlay) {
        var emailEl = overlay.querySelector('#ei-email');
        var btn = overlay.querySelector('#ei-submit');
        var msg = overlay.querySelector('#ei-msg');
        var email = emailEl.value.trim();

        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            msg.className = 'ei-error';
            msg.textContent = 'Enter a valid email.';
            return;
        }

        btn.disabled = true;
        btn.textContent = 'Sending...';
        msg.className = '';
        msg.textContent = '';

        var payload = { email: email, source: 'exit_intent' };
        if (_refCode) payload.ref = _refCode;

        fetch('/api/waitlist', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        })
        .then(function(r) { return r.json().then(function(d) { return { ok: r.ok, data: d }; }); })
        .then(function(result) {
            if (result.ok && result.data.success) {
                trackEvent('converted');
                localStorage.setItem(SIGNUP_KEY, '1');
                // New signup → redirect to share page to encourage sharing
                if (result.data.is_new && result.data.share_url) {
                    window.location.href = result.data.share_url;
                    return;
                }
                msg.className = 'ei-success';
                msg.textContent = result.data.message || "You're on the list — Timmy will be in touch.";
                btn.textContent = '✓ On the list';
                emailEl.value = '';
                setTimeout(function() { dismissOverlay(overlay); }, 2200);
            } else {
                msg.className = 'ei-error';
                msg.textContent = result.data.error || 'Something went wrong.';
                btn.disabled = false;
                btn.textContent = 'Get Early Access';
            }
        })
        .catch(function() {
            msg.className = 'ei-error';
            msg.textContent = 'Network error. Try again.';
            btn.disabled = false;
            btn.textContent = 'Get Early Access';
        });
    }

    // ── Detection ────────────────────────────────────────────────────────────
    var waitlistCount = 0;

    fetch('/api/stats/public')
        .then(function(r) { return r.ok ? r.json() : null; })
        .then(function(stats) { if (stats && stats.waitlist_count) waitlistCount = stats.waitlist_count; })
        .catch(function() {});

    // Desktop: mouse exits toward top of viewport
    document.addEventListener('mouseleave', function(e) {
        if (e.clientY <= 0) showOverlay(waitlistCount);
    });

    // Mobile: rapid scroll-up after having scrolled down
    var lastScrollY = window.scrollY;
    var scrollDownCount = 0;
    var scrollUpTimer = null;

    window.addEventListener('scroll', function() {
        var currentY = window.scrollY;
        var delta = currentY - lastScrollY;

        if (delta > 10) {
            scrollDownCount++;
            clearTimeout(scrollUpTimer);
        } else if (delta < -30 && scrollDownCount >= 2) {
            clearTimeout(scrollUpTimer);
            scrollUpTimer = setTimeout(function() {
                if (window.scrollY < 200) showOverlay(waitlistCount);
            }, 1500);
        }

        lastScrollY = currentY;
    }, { passive: true });
})();
